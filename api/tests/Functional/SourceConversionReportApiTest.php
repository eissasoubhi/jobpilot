<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Entity\Application;
use App\Entity\JobOffer;
use App\Entity\JobSourceOccurrence;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class SourceConversionReportApiTest extends WebTestCase
{
    public function testReportAttributesApplicationOutcomeCompensationAndMatchingQuality(): void
    {
        $client = static::createClient();
        $em = static::getContainer()->get(EntityManagerInterface::class);

        $job = (new JobOffer())->fill([
            'source' => 'Report Test',
            'sourceCode' => 'report-primary',
            'externalId' => 'report-job-1',
            'title' => 'Senior Symfony Developer',
            'company' => 'Example',
            'contractType' => 'Reporting Freelance',
            'workMode' => 'Reporting Hybrid',
        ]);
        $job->setEvaluation('fr', 90, [], 500, 60000, 'PREPARED', null);
        $first = new JobSourceOccurrence($job, 'report-primary', 'Report Primary', 'report-job-1');
        $second = new JobSourceOccurrence($job, 'report-secondary', 'Report Secondary', 'report-job-2');
        $application = (new Application($job))->fill([
            'status' => 'INTERVIEW',
            'submittedAt' => '2026-08-06T09:00:00+00:00',
        ]);

        $em->persist($job);
        $em->persist($first);
        $em->persist($second);
        $em->persist($application);
        $em->flush();

        $client->request('GET', '/api/reporting/source-conversion');
        self::assertResponseIsSuccessful();
        $payload = json_decode((string) $client->getResponse()->getContent(), true, 512, JSON_THROW_ON_ERROR);
        $rows = [];
        foreach ($payload['sources'] as $row) {
            $rows[$row['code']] = $row;
        }

        foreach (['report-primary', 'report-secondary'] as $code) {
            self::assertSame(1, $rows[$code]['offers']);
            self::assertSame(1, $rows[$code]['applications']);
            self::assertSame(1, $rows[$code]['submitted']);
            self::assertSame(1, $rows[$code]['responses']);
            self::assertSame(1, $rows[$code]['interviews']);
            self::assertEquals(100.0, $rows[$code]['interviewRate']);
            self::assertEquals(90.0, $rows[$code]['averageMatchingScore']);
            self::assertSame(1, $rows[$code]['strongMatches']);
            self::assertEquals(100.0, $rows[$code]['strongMatchRate']);
            self::assertSame(1, $rows[$code]['tjmProposalCount']);
            self::assertSame(500, $rows[$code]['averageProposedTjm']);
            self::assertSame(1, $rows[$code]['salaryProposalCount']);
            self::assertSame(60000, $rows[$code]['averageProposedSalary']);
        }

        $contractTypes = [];
        foreach ($payload['contractTypes'] as $row) {
            $contractTypes[$row['code']] = $row;
        }

        self::assertArrayHasKey('reporting freelance', $contractTypes);
        $contractType = $contractTypes['reporting freelance'];
        self::assertSame('Reporting Freelance', $contractType['name']);
        self::assertSame(1, $contractType['offers']);
        self::assertSame(1, $contractType['applications']);
        self::assertSame(1, $contractType['interviews']);
        self::assertEquals(90.0, $contractType['averageMatchingScore']);
        self::assertSame(1, $contractType['strongMatches']);
        self::assertEquals(100.0, $contractType['strongMatchRate']);
        self::assertSame(1, $contractType['tjmProposalCount']);
        self::assertSame(1, $contractType['salaryProposalCount']);

        $workModes = [];
        foreach ($payload['workModes'] as $row) {
            $workModes[$row['code']] = $row;
        }

        self::assertArrayHasKey('reporting hybrid', $workModes);
        $workMode = $workModes['reporting hybrid'];
        self::assertSame('Reporting Hybrid', $workMode['name']);
        self::assertSame(1, $workMode['offers']);
        self::assertSame(1, $workMode['applications']);
        self::assertSame(1, $workMode['interviews']);
        self::assertEquals(90.0, $workMode['averageMatchingScore']);
        self::assertSame(1, $workMode['strongMatches']);
        self::assertEquals(100.0, $workMode['strongMatchRate']);
        self::assertSame(1, $workMode['tjmProposalCount']);
        self::assertSame(1, $workMode['salaryProposalCount']);
    }

    public function testReportDoesNotHydrateLargePayloadsAndPreservesCanonicalAttribution(): void
    {
        $client = static::createClient();
        $em = static::getContainer()->get(EntityManagerInterface::class);
        $suffix = bin2hex(random_bytes(5));
        $code = 'projection-'.$suffix;
        $legacy = 'Legacy '.$suffix;
        $rawData = ['payload' => str_repeat('synthetic-content-', 4096)];
        $count = 80;

        for ($i = 0; $i < $count; ++$i) {
            $job = (new JobOffer())->fill([
                'source' => 'Projection',
                'sourceCode' => $code,
                'externalId' => $suffix.'-'.$i,
                'title' => 'Synthetic reporting offer',
                'contractType' => 'Projection '.$suffix,
                'workMode' => 'Hybrid '.$suffix,
                'description' => str_repeat('synthetic-description ', 1024),
                'rawData' => $rawData,
            ]);
            $job->setEvaluation('fr', 75, [], 450, null, 'PREPARED', null);
            $occurrence = new JobSourceOccurrence($job, $code, 'Projection', $suffix.'-'.$i);
            $occurrence->refresh(['rawData' => $rawData + ['alertPlatform' => 'Synthetic Board']], 'PRIMARY', 100);
            $em->persist($job);
            $em->persist($occurrence);

            if ($i === 0) {
                $duplicate = new JobSourceOccurrence($job, $code, 'Projection', $suffix.'-duplicate');
                $duplicate->refresh(['rawData' => $rawData + ['alertPlatform' => 'Synthetic Board']], 'PRIMARY', 100);
                $em->persist($duplicate);
                $em->persist((new Application($job))->fill(['status' => 'INTERVIEW', 'submittedAt' => '2026-08-06T09:00:00+00:00']));
                $em->persist((new Application($job))->fill(['status' => 'DRAFT']));
            }
        }
        $legacyJob = (new JobOffer())->fill(['source' => $legacy, 'title' => 'Legacy offer without occurrence']);
        $em->persist($legacyJob);
        $em->flush();
        $em->clear();

        $report = static::getContainer()->get(\App\Service\SourceConversionReportService::class)->report();
        // A report must not attach full offers, occurrences, applications or CVs
        // to the ORM identity map, regardless of the volume of raw data.
        self::assertSame([], $em->getUnitOfWork()->getIdentityMap());
        $sources = array_column($report['sources'], null, 'code');
        $row = $sources[$code];
        self::assertSame('Synthetic Board via Projection', $row['name']);
        self::assertSame($count, $row['offers']);
        self::assertSame(2, $row['applications']);
        self::assertSame(1, $row['submitted']);
        self::assertSame(1, $row['responses']);
        self::assertSame(1, $row['interviews']);
        self::assertSame(450, $row['averageProposedTjm']);
        self::assertEquals(75.0, $row['averageMatchingScore']);
        self::assertSame(1, $sources['legacy-'.$suffix]['offers']);
        self::assertSame(0, $sources['legacy-'.$suffix]['applications']);
        $contracts = array_column($report['contractTypes'], null, 'code');
        self::assertSame($count, $contracts['projection '.$suffix]['offers']);
        self::assertSame(2, $contracts['projection '.$suffix]['applications']);

        $client->request('GET', '/api/reporting/source-conversion');
        self::assertResponseIsSuccessful();
        self::assertStringContainsString('application/json', (string) $client->getResponse()->headers->get('Content-Type'));
        $payload = json_decode((string) $client->getResponse()->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertEquals($report, $payload);
    }

    public function testProjectionAtCatalogScale(): void
    {
        $client = static::createClient();
        $client->disableReboot(); // Keep the isolated fixture transaction visible to the HTTP kernel.
        $em = static::getContainer()->get(EntityManagerInterface::class);
        $connection = $em->getConnection();
        $service = static::getContainer()->get(\App\Service\SourceConversionReportService::class);

        // Independent, rolled-back fixtures; bootstrap already enforces a local
        // PostgreSQL database whose name ends in _test.
        foreach ([100, 1000, 10000] as $count) {
            $code = 'scale-'.bin2hex(random_bytes(6));
            $connection->beginTransaction();
            try {
                $connection->executeStatement(<<<'SQL'
                    WITH params AS (
                        SELECT CAST(:code AS text) AS code, CAST(:count AS int) AS amount
                    ), inserted AS (
                        INSERT INTO job_offer (
                            source, source_code, external_id, title, company, location,
                            contract_type, work_mode, language, description, discovered_at,
                            score, score_reasons, status, raw_data
                        )
                        SELECT code, code, code || '-' || n, 'Synthetic offer', 'Example', 'Paris',
                            'Freelance', 'Hybrid', 'fr', repeat('x', 8192), CURRENT_TIMESTAMP,
                            75, '[]'::json, 'DISCOVERED', json_build_object('payload', repeat('y', 8192))
                        FROM params CROSS JOIN LATERAL generate_series(1, amount) AS series(n)
                        RETURNING id, source_code, external_id
                    )
                    INSERT INTO job_source_occurrence (
                        job_offer_id, source_code, source_name, external_id, match_type,
                        match_score, match_reasons, raw_data, first_seen_at, last_seen_at
                    )
                    SELECT id, source_code, 'Synthetic source', external_id, 'PRIMARY',
                        100, '[]'::json, json_build_object('payload', repeat('z', 8192)),
                        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
                    FROM inserted
                    SQL, ['code' => $code, 'count' => $count]);

                gc_collect_cycles();
                $before = memory_get_usage(true);
                memory_reset_peak_usage();
                $start = hrtime(true);
                $report = $service->report();
                $elapsedMs = (hrtime(true) - $start) / 1e6;
                $additionalBytes = max(0, memory_get_peak_usage(true) - $before);

                $sources = array_column($report['sources'], null, 'code');
                self::assertSame($count, $sources[$code]['offers']);
                self::assertSame(0, $sources[$code]['applications']);
                self::assertEquals(75.0, $sources[$code]['averageMatchingScore']);
                self::assertSame([], $em->getUnitOfWork()->getIdentityMap());
                // Bound incremental PHP allocation, rather than a flaky wall-clock threshold.
                self::assertLessThan(32 * 1024 * 1024, $additionalBytes, 'Projection allocation budget at '.$count.' offers');
                fwrite(STDERR, sprintf("Reporting projection: %d synthetic offers, %.1f ms, %.2f MiB additional PHP allocation\n",
                    $count, $elapsedMs, $additionalBytes / 1048576));
                // Exercise the HTTP kernel with the same uncommitted synthetic fixtures.
                $previousLimit = ini_get('memory_limit');
                self::assertNotFalse($previousLimit);
                self::assertNotFalse(ini_set('memory_limit', '128M'));
                try {
                    memory_reset_peak_usage();
                    $client->request('GET', '/api/reporting/source-conversion');
                    $httpPeak = memory_get_peak_usage(true);
                    self::assertResponseStatusCodeSame(200);
                    self::assertStringContainsString('application/json', (string) $client->getResponse()->headers->get('Content-Type'));
                    $payload = json_decode((string) $client->getResponse()->getContent(), true, 512, JSON_THROW_ON_ERROR);
                    self::assertEquals($report, $payload);
                    self::assertLessThan(128 * 1024 * 1024, $httpPeak);
                    fwrite(STDERR, sprintf("Reporting HTTP kernel: %d synthetic offers, %.2f MiB total PHP peak\\n", $count, $httpPeak / 1048576));
                    unset($payload);
                } finally {
                    ini_set('memory_limit', $previousLimit);
                }
                unset($report, $sources);
            } finally {
                $connection->rollBack();
            }
        }
    }

}
