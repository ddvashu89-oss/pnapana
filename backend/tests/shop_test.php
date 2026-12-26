<?php
namespace Shop;
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/../shop/orders.php';
$db = new \PDO('sqlite::memory:',null,null,[\PDO::ATTR_DEFAULT_FETCH_MODE=>\PDO::FETCH_ASSOC,\PDO::ATTR_ERRMODE=>\PDO::ERRMODE_EXCEPTION]);
$db->exec('CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users VALUES (1),(2);');
$sql = file_get_contents(__DIR__.'/../migrations/014_shop.sql');
$sql = preg_replace(['/\) ENGINE=InnoDB[^;]*/','/,\s*INDEX \w+ \([^)]+\)/','/(?:BIG)?INT AUTO_INCREMENT PRIMARY KEY/'],[')','','INTEGER PRIMARY KEY AUTOINCREMENT'],$sql);
$db->exec($sql);
$db->exec($sql);
function test($ok,$what) {
    if (!$ok) throw new \Exception($what);
    echo "PASS $what\n";
}
function denied($fn,$what) {
    try { $fn(); } catch (\DomainException $e) { test(true,$what); return; }
    throw new \Exception($what);
}
$p = ['slug'=>'mix','name'=>'Soil','category'=>'soil','description'=>'Potting mix','space'=>'both','image'=>3,'state'=>'draft',
    'packs'=>[['sku'=>'mix-small','price'=>20000,'stock'=>2,'label'=>'500 g']]];
saveProduct($db,1,$p);
test(!catalog($db),'draft hidden');
$p['state']='published';
$p['packs'][0]['previous']=2;
denied(fn()=>saveProduct($db,1,$p),'publication requires supplies review');
$p['suppliesOnly']=true;
denied(fn()=>saveProduct($db,1,['name'=>'Live plant']+$p),'no live plants');
saveProduct($db,1,$p);
$db->exec("INSERT INTO shop_addresses(user_id,address) VALUES (1,'{}'); INSERT INTO shop_coupons VALUES ('TEST',10,1)");
$input = ['cart'=>['mix-small'=>2],'address'=>1,'key'=>str_repeat('a',20),'coupon'=>'TEST','wrap'=>true,'total'=>1];
$bill = quote($db,$input);
test($bill['total']===50800,'server totals and discount ignore supplied total');
$input['quoteId']=hash('sha256',json_encode($bill));
putenv('SHOP_MOCK_UPI=1');
putenv('APP_ENV=production');
denied(fn()=>checkout($db,1,$input),'production disabled');
putenv('APP_ENV=test');
denied(fn()=>checkout($db,2,$input),'address ownership');
denied(fn()=>checkout($db,1,['quoteId'=>'old']+$input),'stale quote');
$pay = checkout($db,1,$input);
test(checkout($db,1,$input)['attempt']===$pay['attempt'],'idempotent checkout');
denied(fn()=>quote($db,$input),'no oversell');
denied(fn()=>payment($db,2,$pay+['scenario'=>'success']),'order ownership');
denied(fn()=>payment($db,1,['attempt'=>'invalid']+$pay),'attempt validation');
payment($db,1,$pay+['scenario'=>'failure']);
$order = findOrder($db,1,$pay['reference']);
transition($db,1,$order,'pending');
$retry = attempt($db,$order);
test(payment($db,1,$pay+['scenario'=>'success'])['state']==='failed','old attempt stays failed');
payment($db,1,$retry+['scenario'=>'success']);
payment($db,1,$retry+['scenario'=>'success']);
$order = findOrder($db,1,$pay['reference']);
test($order['state']==='paid' && catalog($db)[0]['packs'][0]['stock']===0,'duplicate payment');
denied(fn()=>transition($db,1,$order,'delivered'),'invalid transition');
transition($db,1,$order,'refunded');
test(catalog($db)[0]['packs'][0]['stock']===2,'refund releases inventory');
$pay=checkout($db,1,['key'=>str_repeat('b',20)]+$input);
payment($db,1,$pay+['scenario'=>'cancel']);
test(catalog($db)[0]['packs'][0]['stock']===2,'cancel releases stock and coupon');
checkout($db,1,['key'=>str_repeat('c',20)]+$input);
$db->exec('UPDATE shop_orders SET expires=0');
test(expireOrders($db)===1 && expireOrders($db)===0 && catalog($db)[0]['packs'][0]['stock']===2,'expiry runs once');
