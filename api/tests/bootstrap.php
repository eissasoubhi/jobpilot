<?php

declare(strict_types=1);

require dirname(__DIR__).'/vendor/autoload.php';

$testDatabaseUrl = trim((string) (
    $_SERVER['TEST_DATABASE_URL']
    ?? $_ENV['TEST_DATABASE_URL']
    ?? getenv('TEST_DATABASE_URL')
    ?: $_SERVER['DATABASE_URL']
    ?? $_ENV['DATABASE_URL']
    ?? getenv('DATABASE_URL')
    ?: ''
));

if ($testDatabaseUrl === '') {
    throw new RuntimeException(
        'A test database URL is required for PHPUnit. Refusing to boot without an isolated database.',
    );
}

$databasePath = parse_url($testDatabaseUrl, PHP_URL_PATH);
$databaseName = is_string($databasePath) ? rawurldecode(ltrim($databasePath, '/')) : '';

if ($databaseName === '' || !str_ends_with($databaseName, '_test')) {
    throw new RuntimeException(sprintf(
        'Unsafe PHPUnit database "%s". Tests may only run against a database whose name ends in "_test".',
        $databaseName !== '' ? $databaseName : '(unknown)',
    ));
}

// Doctrine accepts connection overrides in the URL query. Reject them rather
// than validating a path that may not be the effective database.
$parts = parse_url($testDatabaseUrl);
if (!is_array($parts)
    || !in_array($parts['scheme'] ?? '', ['postgres', 'postgresql'], true)
    || !in_array($parts['host'] ?? '', ['db', 'localhost', '127.0.0.1', '[::1]'], true)
    || isset($parts['fragment'])
    || !preg_match('/^[a-zA-Z0-9_]+_test$/D', $databaseName)
) {
    throw new RuntimeException('Unsafe PHPUnit connection: expected an isolated local PostgreSQL test database.');
}

foreach (explode('&', $parts['query'] ?? '') as $parameter) {
    if ($parameter === '') {
        continue;
    }
    $key = rawurldecode(explode('=', $parameter, 2)[0]);
    if (!in_array($key, ['serverVersion', 'charset'], true)) {
        throw new RuntimeException('Unsafe PHPUnit connection: unexpected database URL query parameter.');
    }
}

putenv('DATABASE_URL='.$testDatabaseUrl);
$_ENV['DATABASE_URL'] = $testDatabaseUrl;
$_SERVER['DATABASE_URL'] = $testDatabaseUrl;
