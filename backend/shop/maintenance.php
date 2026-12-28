<?php
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/../db.php';
require __DIR__.'/orders.php';
$command = $argv[1] ?? '';
if ($command === 'migrate') {
    require_once __DIR__.'/schema.php';
    Shop\installSchema($pdo);
    echo "Shop schema ".Shop\SCHEMA_VERSION." ready.\n";
} elseif ($command === 'expire') {
    do {
        $pdo->beginTransaction();
        $count = Shop\expireOrders($pdo);
        $pdo->commit();
    } while ($count === 100);
} else exit("Use migrate or expire.\n");
