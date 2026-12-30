<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Entity\JobOffer;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class CatalogPageParityTest extends WebTestCase
{
    public function testPagesPreserveLegacyPayloadAndCanonicalOrder(): void
    {
        $client = static::createClient();
        $em = static::getContainer()->get(EntityManagerInterface::class);
        $status = 'PAGE_PARITY_'.strtoupper(bin2hex(random_bytes(4)));

        foreach (['First', 'Second', 'Third'] as $title) {
            $em->persist((new JobOffer())->fill([
                'source' => 'Synthetic catalog parity',
                'title' => $title.' '.$status,
                'company' => 'Synthetic fixture',
                'description' => 'Synthetic catalog pagination fixture.',
                'contractType' => 'CDI',
                'status' => $status,
            ]));
        }
        $em->flush();

        $url = '/api/jobs?status='.$status;
        $client->request('GET', $url);
        self::assertResponseIsSuccessful();
        $legacy = json_decode((string) $client->getResponse()->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertCount(3, $legacy);

        foreach ([1, 2, 3] as $page) {
            $client->request('GET', $url.'&page='.$page.'&limit=2');
            self::assertResponseIsSuccessful();
            $response = json_decode((string) $client->getResponse()->getContent(), true, 512, JSON_THROW_ON_ERROR);
            self::assertSame(array_slice($legacy, ($page - 1) * 2, 2), $response['items']);
            self::assertSame(['page' => $page, 'limit' => 2, 'total' => 3, 'totalPages' => 2], $response['pagination']);
        }
    }
}
