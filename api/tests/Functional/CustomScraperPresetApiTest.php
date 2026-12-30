<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Service\CustomScraperPresetCatalog;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class CustomScraperPresetApiTest extends WebTestCase
{
    #[DataProvider('reviewDates')]
    public function testPresetCatalogIsPubliclyReadableButStillRequiresExplicitAuthorization(string $today, bool $fresh): void
    {
        $client = static::createClient();
        static::getContainer()->set(CustomScraperPresetCatalog::class, new CustomScraperPresetCatalog(null, $today));

        $client->request('GET', '/api/custom-scrapers/presets');
        self::assertResponseIsSuccessful();
        $presets = json_decode((string) $client->getResponse()->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($presets);
        self::assertNotEmpty($presets);

        $apec = null;
        $freeWork = null;
        foreach ($presets as $preset) {
            if (($preset['slug'] ?? null) === 'apec-php-symfony') {
                $apec = $preset;
            }
            if (($preset['slug'] ?? null) === 'free-work-symfony') {
                $freeWork = $preset;
            }
        }

        self::assertIsArray($apec);
        self::assertSame($fresh, $apec['canPrefill']);
        self::assertSame($fresh, $apec['reviewFresh']);
        self::assertSame('AUTHORIZATION_REQUIRED', $apec['complianceStatus']);
        self::assertIsArray($freeWork);
        self::assertSame($fresh, $freeWork['canPrefill']);
        self::assertSame($fresh, $freeWork['reviewFresh']);
        self::assertSame('AUTHORIZATION_REQUIRED', $freeWork['complianceStatus']);

        foreach ([$apec, $freeWork] as $preset) {
            $client->jsonRequest('POST', '/api/custom-scrapers', [
                'name' => $preset['name'],
                'listingUrl' => $preset['listingUrl'],
                'mode' => $preset['mode'],
                'enabled' => true,
                'authorizationConfirmed' => false,
            ]);
            self::assertResponseStatusCodeSame(400);
            self::assertStringContainsString('confirmer', (string) $client->getResponse()->getContent());
        }
    }

    public static function reviewDates(): iterable
    {
        yield 'fresh review' => ['2026-08-10', true];
        yield 'due date' => ['2026-11-08', true];
        yield 'expired review' => ['2026-11-09', false];
    }
}
