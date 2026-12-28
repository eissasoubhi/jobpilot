<?php

declare(strict_types=1);

namespace App\Service;

use Doctrine\ORM\EntityManagerInterface;

final class SourceConversionReportService
{
    private const STRONG_MATCH_THRESHOLD = 60;

    public function __construct(private EntityManagerInterface $em)
    {
    }

    /** @return array{sources: list<array<string, int|string|float|null>>, contractTypes: list<array<string, int|string|float|null>>, workModes: list<array<string, int|string|float|null>>, totals: array<string, int>} */
    public function report(): array
    {
        $sourceRows = [];
        $contractTypeRows = [];
        $workModeRows = [];
        // PostgreSQL read projection: aggregate applications once, and select only
        // the offer/occurrence fields needed for reporting. Do not hydrate managed
        // entities or load raw payloads, descriptions, CVs and message bodies.
        $rows = $this->em->getConnection()->iterateAssociative(<<<'SQL'
            WITH application_counts AS (
                SELECT job_offer_id,
                    COUNT(*) AS applications,
                    COUNT(*) FILTER (WHERE submitted_at IS NOT NULL OR status IN (
                        'SUBMITTED', 'APPLICATION_CONFIRMED', 'RESPONSE_RECEIVED',
                        'INFORMATION_REQUESTED', 'INTERVIEW', 'REJECTED'
                    )) AS submitted,
                    COUNT(*) FILTER (WHERE status IN (
                        'RESPONSE_RECEIVED', 'INFORMATION_REQUESTED', 'INTERVIEW', 'REJECTED'
                    )) AS responses,
                    COUNT(*) FILTER (WHERE status = 'INTERVIEW') AS interviews,
                    COUNT(*) FILTER (WHERE status = 'REJECTED') AS rejections
                FROM application
                GROUP BY job_offer_id
            )
            SELECT j.id AS job_id, j.source, j.source_code AS legacy_source_code,
                j.contract_type, j.work_mode, j.score, j.proposed_tjm, j.proposed_salary,
                o.id AS occurrence_id, o.source_code, o.source_name,
                CASE WHEN json_typeof(o.raw_data::json->'alertPlatform') IN ('string', 'number', 'boolean')
                    THEN o.raw_data->>'alertPlatform' ELSE NULL END AS origin_platform,
                COALESCE(a.applications, 0) AS applications,
                COALESCE(a.submitted, 0) AS submitted,
                COALESCE(a.responses, 0) AS responses,
                COALESCE(a.interviews, 0) AS interviews,
                COALESCE(a.rejections, 0) AS rejections
            FROM job_offer j
            LEFT JOIN application_counts a ON a.job_offer_id = j.id
            LEFT JOIN job_source_occurrence o ON o.job_offer_id = j.id
            ORDER BY j.id ASC, o.first_seen_at ASC, o.id ASC
            SQL);

        $lastJobId = null;
        $seenCodes = [];
        $offerCount = 0;
        $applicationCount = 0;
        foreach ($rows as $job) {
            $jobId = (int) $job['job_id'];
            if ($jobId !== $lastJobId) {
                $lastJobId = $jobId;
                $seenCodes = [];
                ++$offerCount;
                $applicationCount += (int) $job['applications'];
                $this->accumulateByStoredValue($contractTypeRows, $job['contract_type'], $job);
                $this->accumulateByStoredValue($workModeRows, $job['work_mode'], $job);
            }

            // Preserve the legacy fallback and one attribution per source per offer.
            if ($job['occurrence_id'] === null) {
                $code = $job['legacy_source_code'] ?? strtolower(preg_replace('/[^a-z0-9]+/i', '-', $job['source']) ?? 'manual');
                $name = $job['source'];
            } else {
                $code = $job['source_code'];
                $name = $job['source_name'];
                $platform = trim((string) ($job['origin_platform'] ?? ''));
                if ($platform !== '') {
                    $name = mb_substr($platform, 0, 120).' via '.$name;
                }
            }

            $code = strtolower(trim($code));
            if ($code === '' || isset($seenCodes[$code])) {
                continue;
            }
            $seenCodes[$code] = true;
            $name = trim($name);
            $this->accumulate($sourceRows, $code, $name !== '' ? $name : $code, $job);
        }

        $sources = $this->finalizeRows($sourceRows);
        $contractTypes = $this->finalizeRows($contractTypeRows);
        $workModes = $this->finalizeRows($workModeRows);

        return [
            'sources' => $sources,
            'contractTypes' => $contractTypes,
            'workModes' => $workModes,
            'totals' => [
                'offers' => $offerCount,
                'applications' => $applicationCount,
                'sources' => count($sources),
                'contractTypes' => count($contractTypes),
                'workModes' => count($workModes),
            ],
        ];
    }

    /** @param array<string, array<string, int|string>> $rows
     *  @param array<string, mixed> $job
     */
    private function accumulateByStoredValue(array &$rows, string $value, array $job): void
    {
        $trimmedValue = trim($value);
        $this->accumulate(
            $rows,
            $trimmedValue === '' ? 'unknown' : mb_strtolower($trimmedValue),
            $trimmedValue === '' ? 'Non renseigné' : $trimmedValue,
            $job,
        );
    }

    /** @param array<string, array<string, int|string>> $rows
     *  @param array<string, mixed> $job
     */
    private function accumulate(array &$rows, string $code, string $name, array $job): void
    {
        $rows[$code] ??= [
            'code' => $code,
            'name' => $name,
            'offers' => 0,
            'applications' => 0,
            'submitted' => 0,
            'responses' => 0,
            'interviews' => 0,
            'rejections' => 0,
            'tjmProposalCount' => 0,
            'salaryProposalCount' => 0,
            'proposedTjmTotal' => 0,
            'proposedSalaryTotal' => 0,
            'matchingScoreTotal' => 0,
            'strongMatches' => 0,
        ];
        ++$rows[$code]['offers'];
        $rows[$code]['matchingScoreTotal'] += (int) $job['score'];
        if ((int) $job['score'] >= self::STRONG_MATCH_THRESHOLD) {
            ++$rows[$code]['strongMatches'];
        }

        $proposedTjm = $job['proposed_tjm'] === null ? null : (int) $job['proposed_tjm'];
        if ($proposedTjm !== null) {
            ++$rows[$code]['tjmProposalCount'];
            $rows[$code]['proposedTjmTotal'] += $proposedTjm;
        }

        $proposedSalary = $job['proposed_salary'] === null ? null : (int) $job['proposed_salary'];
        if ($proposedSalary !== null) {
            ++$rows[$code]['salaryProposalCount'];
            $rows[$code]['proposedSalaryTotal'] += $proposedSalary;
        }

        foreach (['applications', 'submitted', 'responses', 'interviews', 'rejections'] as $metric) {
            $rows[$code][$metric] += (int) $job[$metric];
        }
    }

    /** @param array<string, array<string, int|string>> $rows
     *  @return list<array<string, int|string|float|null>>
     */
    private function finalizeRows(array $rows): array
    {
        $finalRows = array_values(array_map(static function (array $row): array {
            $row['applicationRate'] = $row['offers'] > 0 ? round($row['applications'] * 100 / $row['offers'], 1) : 0.0;
            $row['responseRate'] = $row['submitted'] > 0 ? round($row['responses'] * 100 / $row['submitted'], 1) : 0.0;
            $row['interviewRate'] = $row['submitted'] > 0 ? round($row['interviews'] * 100 / $row['submitted'], 1) : 0.0;
            $row['averageMatchingScore'] = $row['offers'] > 0
                ? round($row['matchingScoreTotal'] / $row['offers'], 1)
                : 0.0;
            $row['strongMatchRate'] = $row['offers'] > 0
                ? round($row['strongMatches'] * 100 / $row['offers'], 1)
                : 0.0;
            $row['averageProposedTjm'] = $row['tjmProposalCount'] > 0
                ? (int) round($row['proposedTjmTotal'] / $row['tjmProposalCount'])
                : null;
            $row['averageProposedSalary'] = $row['salaryProposalCount'] > 0
                ? (int) round($row['proposedSalaryTotal'] / $row['salaryProposalCount'])
                : null;
            unset($row['matchingScoreTotal'], $row['proposedTjmTotal'], $row['proposedSalaryTotal']);

            return $row;
        }, $rows));

        usort($finalRows, static fn (array $a, array $b): int => [$b['applications'], $b['offers'], $a['name']] <=> [$a['applications'], $a['offers'], $b['name']]);

        return $finalRows;
    }
}
