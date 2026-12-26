<?php
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/../db.php';
require __DIR__.'/orders.php';
$command = $argv[1] ?? '';
if ($command === 'migrate') {
    $exists = $pdo->query("SHOW TABLES LIKE 'shop_schema'")->fetchColumn();
    if ($exists && (int)$pdo->query('SELECT MAX(version) FROM shop_schema')->fetchColumn() !== 14) {
        throw new RuntimeException('Unexpected shop schema version.');
    }
    foreach (explode(';',file_get_contents(__DIR__.'/../migrations/014_shop.sql')) as $sql) {
        if (trim($sql) !== '') $pdo->exec($sql);
    }
    echo "Shop schema 14 ready.\n";
} elseif ($command === 'expire') {
    do {
        $pdo->beginTransaction();
        $count = Shop\expireOrders($pdo);
        $pdo->commit();
    } while ($count === 100);
} else exit("Use migrate or expire.\n");
