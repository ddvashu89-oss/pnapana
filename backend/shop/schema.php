<?php
namespace Shop;

/** Install only the bundled, additive shop tables. MySQL DDL auto-commits. */
function installSchema(\PDO $db): void {
    $exists = $db->query("SHOW TABLES LIKE 'shop_schema'")->fetchColumn();
    if ($exists) {
        $version = $db->query('SELECT MAX(version) FROM shop_schema')->fetchColumn();
        if ((int)$version === 14) return;
        if ($version !== null) throw new \DomainException('Unexpected shop schema version.',409);
    }
    $migration = file_get_contents(__DIR__.'/../migrations/014_shop.sql');
    if (!$migration) throw new \RuntimeException('Missing shop migration.');
    foreach (explode(';',$migration) as $sql) {
        if (trim($sql) !== '') $db->exec($sql);
    }
    if ((int)$db->query('SELECT MAX(version) FROM shop_schema')->fetchColumn() !== 14) {
        throw new \RuntimeException('Shop setup incomplete.');
    }
}
