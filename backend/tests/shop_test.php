<?php
namespace Shop;
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/../shop/orders.php';
require __DIR__.'/../shop/schema.php';
require __DIR__.'/../shop/recommend.php';
require __DIR__.'/../shop/advice.php';
require __DIR__.'/../shop/analytics.php';
$db = new \PDO('sqlite::memory:',null,null,[\PDO::ATTR_DEFAULT_FETCH_MODE=>\PDO::FETCH_ASSOC,\PDO::ATTR_ERRMODE=>\PDO::ERRMODE_EXCEPTION]);
$db->exec('CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT); INSERT INTO users(id) VALUES (1),(2);');
function sqlite($file) {
    $sql = preg_replace('/^--.*$/m','',file_get_contents(__DIR__.'/../migrations/'.$file));
    return preg_replace(['/\) ENGINE=InnoDB[^;]*/','/,\s*INDEX \w+ \([^)]+\)/','/(?:BIG)?INT AUTO_INCREMENT PRIMARY KEY/'],[')','','INTEGER PRIMARY KEY AUTOINCREMENT'],$sql);
}
$db->exec(sqlite('014_shop.sql'));
$db->exec(sqlite('014_shop.sql'));
$db->exec(sqlite('015_shop_growth.sql'));
function test($ok,$what) {
    if (!$ok) throw new \Exception($what);
    echo "PASS $what\n";
}
function denied($fn,$what) {
    try { $fn(); } catch (\DomainException $e) { test(true,$what); return; }
    throw new \Exception($what);
}
test(schemaVersion($db) === 15,'schema 15 installed after 14');
$stock = fn() => catalog($db)[0]['packs'][0]['stock'];
$p = ['slug'=>'mix','name'=>'Soil','category'=>'soil','description'=>'Potting mix','space'=>'both','image'=>3,'state'=>'draft',
    'tags'=>['repot','drainage','Bad Tag!'],'pairs'=>['mix','perlite'],'packs'=>[['sku'=>'mix-small','price'=>20000,'stock'=>2,'label'=>'500 g']]];
saveProduct($db,1,$p);
test(!catalog($db),'draft hidden');
$p['state']='published';
$p['packs'][0]['previous']=2;
denied(fn()=>saveProduct($db,1,$p),'publication requires supplies review');
$p['suppliesOnly']=true;
denied(fn()=>saveProduct($db,1,['name'=>'Live plant']+$p),'no live plants');
denied(fn()=>saveProduct($db,1,['description'=>'Rooted cuttings of pothos']+$p),'no rooted cuttings');
denied(fn()=>saveProduct($db,1,['image'=>'../../config.php']+$p),'image path traversal refused');
saveProduct($db,1,$p);
$row = catalog($db)[0];
test($row['tags'] === ['repot','drainage'] && $row['pairs'] === ['perlite'],'tags and pairs are normalised');

$db->exec("INSERT INTO shop_addresses(user_id,address) VALUES (1,'{\"pin\":\"110001\"}'); INSERT INTO shop_coupons VALUES ('TEST',10,1)");
$input = ['cart'=>['mix-small'=>2],'address'=>1,'key'=>str_repeat('a',20),'coupon'=>'TEST','wrap'=>true,'total'=>1];
$bill = quote($db,$input);
test($bill['total']===50800,'server totals and discount ignore supplied total');
$db->exec("INSERT INTO shop_settings(name,value) VALUES ('free_from','30000'),('wrap_fee','0')");
test(quote($db,$input)['shipping']===0 && quote($db,$input)['wrap']===0,'delivery and wrap rules come from settings');
$db->exec('DELETE FROM shop_settings');
$input['quoteId']=hash('sha256',json_encode($bill));
denied(fn()=>quote($db,['cart'=>['mix-small'=>3]]),'quantity above stock refused');
putenv('SHOP_MOCK_UPI=1');
putenv('APP_ENV=production');
denied(fn()=>checkout($db,1,$input),'production disabled');
putenv('APP_ENV=test');
denied(fn()=>checkout($db,2,$input),'address ownership');
denied(fn()=>checkout($db,1,['quoteId'=>'old']+$input),'stale quote');
$pay = checkout($db,1,$input);
test(checkout($db,1,$input)['attempt']===$pay['attempt'],'idempotent checkout');
$order = findOrder($db,1,$pay['reference']);
test((int)$order['is_test']===1 && $order['provider']==='mock','orders from the sandbox are flagged as test');
test($stock()===2,'test orders do not reserve real stock');
test((int)$db->query("SELECT remaining FROM shop_coupons WHERE code='TEST'")->fetchColumn()===1,'test orders do not use coupon allowance');
test(json_decode($order['snapshot'],true)['delivery']['zone']==='Metro','delivery estimate stored from PIN rules');
denied(fn()=>payment($db,2,$pay+['scenario'=>'success']),'order ownership');
denied(fn()=>payment($db,1,['attempt'=>'invalid']+$pay),'attempt validation');
denied(fn()=>payment($db,1,$pay+['scenario'=>'refund']),'unknown scenario refused');
test(payment($db,1,$pay+['scenario'=>'pending'])['state']==='pending','pending simulation keeps the attempt open');
payment($db,1,$pay+['scenario'=>'failure']);
$order = findOrder($db,1,$pay['reference']);
transition($db,1,$order,'pending');
$retry = attempt($db,$order);
test(payment($db,1,$pay+['scenario'=>'success'])['state']==='failed','old attempt stays failed');
payment($db,1,$retry+['scenario'=>'success']);
payment($db,1,$retry+['scenario'=>'success']);
$order = findOrder($db,1,$pay['reference']);
test($order['state']==='paid','duplicate payment is ignored');
denied(fn()=>transition($db,1,$order,'delivered'),'invalid transition');
denied(fn()=>requestReturn($db,1,['reference'=>$order['reference'],'reason'=>'damaged']),'returns need delivery');
foreach (['packed','shipped','delivered'] as $next) { transition($db,1,findOrder($db,1,$pay['reference'],true),$next); audit($db,1,$pay['reference'],$next); }
denied(fn()=>requestReturn($db,2,['reference'=>$pay['reference'],'reason'=>'damaged']),'return ownership');
denied(fn()=>requestReturn($db,1,['reference'=>$pay['reference'],'reason'=>'bored']),'return reason validated');
requestReturn($db,1,['reference'=>$pay['reference'],'reason'=>'damaged','details'=>'Cracked pot']);
test(findOrder($db,1,$pay['reference'])['state']==='refund requested','return request recorded');
denied(fn()=>requestReturn($db,1,['reference'=>$pay['reference'],'reason'=>'damaged']),'one return per order');
resolveReturn($db,1,['id'=>1,'decision'=>'approve']);
test(findOrder($db,1,$pay['reference'])['state']==='refunded' && $stock()===2,'approved return refunds without touching stock');

$pay=checkout($db,1,['key'=>str_repeat('b',20)]+$input);
payment($db,1,$pay+['scenario'=>'cancel']);
test($stock()===2,'cancel leaves stock unchanged');
checkout($db,1,['key'=>str_repeat('c',20)]+$input);
$db->exec('UPDATE shop_orders SET expires=0');
test(expireOrders($db)===1 && expireOrders($db)===0,'expiry runs once');

// A future live gateway reserves and releases real stock through the same path.
$live = quote($db,['cart'=>['mix-small'=>2],'coupon'=>'TEST']);
adjust($db,1,$live,-1,false);
test($stock()===0 && (int)$db->query("SELECT remaining FROM shop_coupons WHERE code='TEST'")->fetchColumn()===0,'live reservation deducts stock and coupon');
denied(fn()=>adjust($db,1,$live,-1,false),'no oversell for live orders');
adjust($db,1,$live,1,false);
test($stock()===2,'live release restores stock');

$report = analytics($db,false,settings($db));
$testReport = analytics($db,true,settings($db));
test($report['orders']===0 && $report['revenue']===0,'live analytics exclude test orders');
test($testReport['created']===3 && $testReport['orders']===0,'test analytics count test orders separately');

// The bundled sample catalogue passes the same server validation as admin products.
$sample = sampleCatalog()['products'];
test(count($sample) >= 50,'sample catalogue has at least 50 products');
foreach ($sample as $product) saveProduct($db,1,['state'=>'draft','suppliesOnly'=>true] + $product);
test(count(catalog($db,true)) === count($sample) + 1,'every sample product imports as a valid draft');
$cats = array_unique(array_column($sample,'category'));
test(!array_diff(['fertilisers','soil','tools','watering','meters','protection','planters','kits'],$cats),'all eight departments are stocked');

// Rule-based matching never offers treatments without a pest or disease signal.
$picks = recommend($sample, textTags('My money plant leaves are turning yellow'));
test($picks && !array_filter($picks, fn($c) => $c['category'] === 'protection'),'yellow leaves do not trigger pesticide');
$pests = recommend($sample, textTags('tiny white bugs and sticky leaves'));
test((bool)array_filter($pests, fn($c) => $c['category'] === 'protection'),'confirmed pests can show protection');
$cheap = recommend($sample, textTags('beginner balcony kit under ₹500'), ['budget'=>budgetFrom('beginner balcony kit under ₹500'),'limit'=>12]);
test($cheap && !array_filter($cheap, fn($c) => $c['price'] > 50000),'budget limit respected');
test(budgetFrom('suggest a kit under rs 1,200') === 120000 && budgetFrom('no budget') === null,'budget parsing');
test(!array_filter(recommend($sample, ['indoor','nutrition'], ['limit'=>12]), fn($c) => $c['space'] === 'outdoor'),'indoor requests skip outdoor-only supplies');
test(in_array('vacation', textTags('going on a trip for a week'), true),'travel maps to vacation care');
echo "All shop checks passed\n";
