<?php
namespace Shop;

const SCHEMA_VERSION = 15;

function schemaVersion(\PDO $db): int {
    try {
        $exists = $db->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'mysql'
            ? $db->query("SHOW TABLES LIKE 'shop_schema'")->fetchColumn()
            : $db->query("SELECT name FROM sqlite_master WHERE type='table' AND name='shop_schema'")->fetchColumn();
        return $exists ? (int)$db->query('SELECT MAX(version) FROM shop_schema')->fetchColumn() : 0;
    } catch (\PDOException $e) {
        return 0;
    }
}

function runMigration(\PDO $db, string $file): void {
    $migration = file_get_contents(__DIR__.'/../migrations/'.$file);
    if (!$migration) throw new \RuntimeException('Missing shop migration.');
    $migration = preg_replace('/^--.*$/m', '', $migration);
    foreach (explode(';', $migration) as $sql) {
        if (trim($sql) !== '') $db->exec($sql);
    }
}

/** Install or upgrade only the bundled, additive shop tables. MySQL DDL auto-commits. */
function installSchema(\PDO $db): void {
    $version = schemaVersion($db);
    if ($version === SCHEMA_VERSION) return;
    if ($version !== 0 && $version !== 14) throw new \DomainException('Unexpected shop schema version.', 409);
    if ($version === 0) runMigration($db, '014_shop.sql');
    runMigration($db, '015_shop_growth.sql');
    if (schemaVersion($db) !== SCHEMA_VERSION) throw new \RuntimeException('Shop setup incomplete.');
}
