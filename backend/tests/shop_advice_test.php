<?php
namespace Shop;
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/../shop/advice.php';
foreach ([
    ["Check the soil first.\nSUPPLY=meters", 'Check the soil first.', 'meters'],
    ["No purchase needed.\nSUPPLY=none", 'No purchase needed.', null],
    ["Check the leaves.\nSUPPLY=remedies",'Check the leaves.',null],
    ["Useful advice.\nSUPPLY=https://example.org",'Useful advice.',null],
    ['No category','No category',null],
] as [$raw,$text,$category]) {
    if (adviceResult($raw) !== ['answer'=>$text,'category'=>$category]) throw new \Exception('Unexpected advice response');
}
echo "PASS bounded supply links and plain advice\n";
