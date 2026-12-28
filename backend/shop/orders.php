<?php
namespace Shop;
require_once __DIR__.'/catalog.php';

require_once __DIR__.'/payments.php';

function mockEnabled(): bool {
    return in_array(getenv('APP_ENV'),['test','development','staging'],true) && getenv('SHOP_MOCK_UPI') === '1';
}

function basket($input): array {
    check(is_array($input['cart'] ?? null) && count($input['cart']) <= 80 && is_array($input['saved'] ?? null) && count($input['saved']) <= 200,'Invalid basket.');
    $cart = [];
    foreach ($input['cart'] as $sku=>$qty) $cart[identifier($sku,96)] = number($qty,1,99);
    ksort($cart);
    return ['cart'=>$cart, 'saved'=>array_values(array_unique(array_map(fn($slug)=>identifier($slug),$input['saved'])))];
}

function quote($db, $input, $reserve = false): array {
    $cart = basket(['cart'=>$input['cart'] ?? null,'saved'=>[]])['cart'];
    check($cart,'Add a product first.');
    $lines = [];
    $subtotal = 0;
    $eligible = $gift = false;
    foreach ($cart as $sku=>$qty) {
        $row = query($db,"SELECT v.sku,v.label,v.price,v.stock,p.slug,p.name,p.category
          FROM shop_variants v JOIN shop_products p ON p.slug=v.slug
          WHERE v.sku=? AND p.state='published'".($reserve ? lockRows($db) : ''),[$sku])->fetch();
        check($row && $row['stock'] >= $qty, 'An item is unavailable. Refresh your cart.',409);
        $subtotal += $qty * $row['price'];
        if ($row['category'] === 'gifts') $gift = true;
        elseif (!in_array($row['label'],['30 kg','50 kg'],true)) $eligible = true;
        unset($row['stock']);
        $lines[] = $row + ['qty'=>$qty];
    }
    $code = strtoupper(field($input['coupon'] ?? '',24,true));
    $discount = 0;
    if ($code !== '') {
        $percent = query($db,'SELECT percent_off FROM shop_coupons WHERE code=? AND remaining>0'.($reserve ? lockRows($db) : ''),[$code])->fetchColumn();
        check($percent,'Offer unavailable.');
        $discount = intdiv($subtotal * $percent,100);
    }
    $rules = settings($db);
    $wrap = $eligible && ($input['wrap'] ?? false) === true ? $rules['wrap_fee'] : 0;
    $note = $wrap || $gift ? field($input['note'] ?? '',640,true) : '';
    $shipping = $subtotal >= $rules['free_from'] ? 0 : $rules['delivery_fee'];
    $total = $subtotal + $shipping + $wrap - $discount;
    $currency = 'INR';
    return compact('lines','subtotal','code','discount','wrap','note','shipping','total','currency');
}

function ref(): string { return bin2hex(random_bytes(12)); }

function findOrder($db, $uid, $ref, $admin = false) {
    $row = query($db,'SELECT * FROM shop_orders WHERE reference=?'.($admin ? '' : ' AND user_id=?').lockRows($db),
        $admin ? [$ref] : [$ref,$uid])->fetch();
    check($row,'Order unavailable.',404);
    return $row;
}

function attempt($db, $order) {
    $attempt = ref();
    query($db,"INSERT INTO shop_attempts(attempt,order_ref,amount,state) VALUES (?,?,?,'pending')",[$attempt,$order['reference'],$order['total']]);
    return ['reference'=>$order['reference'],'attempt'=>$attempt,'total'=>$order['total'],'state'=>'pending'];
}

function adjust($db,$uid,$snapshot,$direction,$test = false) {
    // Test orders reserve nothing: real stock and coupon allowances stay untouched.
    if ($test) {
        audit($db,$uid,'test-order',$direction > 0 ? 'test release' : 'test reserve',0);
        return;
    }
    foreach ($snapshot['lines'] as $line) {
        $delta = $direction * $line['qty'];
        $stmt = query($db,'UPDATE shop_variants SET stock=stock+? WHERE sku=? AND stock>=?',[$delta,$line['sku'],max(0,-$delta)]);
        check($stmt->rowCount() === 1,'Inventory changed.',409);
        audit($db,$uid,$line['sku'],$direction > 0 ? 'release' : 'reserve',$delta);
    }
    if ($snapshot['code']) query($db,'UPDATE shop_coupons SET remaining=remaining+? WHERE code=?',[$direction,$snapshot['code']]);
}

function checkout($db, $uid, $input) {
    check(mockEnabled(),'Checkout is disabled.',403);
    $key = field($input['key'] ?? '',64);
    check(preg_match('/^[a-z0-9-]{16,64}$/D',$key),'Invalid request ID.');
    // Serialize duplicate submissions by the same customer before pricing.
    query($db,'SELECT id FROM users WHERE id=?'.lockRows($db),[$uid])->fetch();
    $prior = query($db,'SELECT o.reference,o.state,o.total,a.attempt FROM shop_orders o LEFT JOIN shop_attempts a ON a.order_ref=o.reference AND a.state=?
        WHERE o.user_id=? AND o.request_key=?',['pending',$uid,$key])->fetch();
    if ($prior) return $prior;
    $address = query($db,'SELECT address FROM shop_addresses WHERE id=? AND user_id=?',[$input['address'] ?? 0,$uid])->fetchColumn();
    check($address,'Choose your delivery address.');
    $bill = quote($db,$input,true);
    check(hash_equals(hash('sha256',json_encode($bill)), $input['quoteId'] ?? ''),'Your quote changed. Review again.',409);
    $bill['address'] = json_decode($address,true);
    $bill['delivery'] = deliveryEstimate((string)($bill['address']['pin'] ?? ''));
    $provider = paymentProvider();
    $test = $provider['test'];
    adjust($db,$uid,$bill,-1,$test);
    $ref = ref();
    query($db,"INSERT INTO shop_orders(reference,user_id,request_key,snapshot,total,state,provider,is_test,expires) VALUES (?,?,?,?,?,'pending',?,?,?)",
        [$ref,$uid,$key,json_encode($bill),$bill['total'],$provider['name'],(int)$test,time()+900]);
    audit($db,$uid,$ref,'created');
    return attempt($db,['reference'=>$ref,'total'=>$bill['total']]);
}

function transition($db,$uid,$order,$state,$tracking = '') {
    $ref = $order['reference'];
    if ($order['state'] === $state) return;
    $allowed = ['pending'=>['cancelled','expired','paid','failed'], 'failed'=>['pending','cancelled','expired'],
        'paid'=>['packed','refund requested','refunded'],'packed'=>['shipped','refund requested','refunded'],
        'shipped'=>['delivered'],'delivered'=>['refund requested'],'refund requested'=>['refunded']];
    check(in_array($state,$allowed[$order['state']] ?? [],true),'Order status changed. Refresh orders.',409);
    if (in_array($state,['cancelled','expired','refunded'],true)) {
        adjust($db,$uid,json_decode($order['snapshot'],true),1,!empty($order['is_test']));
        query($db,"UPDATE shop_attempts SET state=? WHERE order_ref=? AND state='pending'",[$state,$ref]);
    }
    query($db,'UPDATE shop_orders SET state=?,tracking=? WHERE reference=?',[$state,$tracking ?: $order['tracking'],$ref]);
    audit($db,$uid,$ref,$state);
}

function expireOrders($db) {
    $rows = query($db,"SELECT * FROM shop_orders WHERE state IN ('pending','failed') AND expires<=? ORDER BY expires LIMIT 100".lockRows($db),[time()])->fetchAll();
    foreach ($rows as $order) transition($db,null,$order,'expired');
    return count($rows);
}

function payment($db,$uid,$data) {
    check(mockEnabled(),'Test UPI is disabled.',403);
    $order = findOrder($db,$uid,$data['reference'] ?? '');
    $a = query($db,'SELECT * FROM shop_attempts WHERE attempt=? AND order_ref=?'.lockRows($db),[$data['attempt'] ?? '',$order['reference']])->fetch();
    check($a && (int)$a['amount'] === (int)$order['total'] && $order['provider'] === 'mock','Invalid test payment.');
    if ($a['state'] !== 'pending') return ['state'=>$a['state']];
    check($order['state']==='pending' && $order['expires'] > time(),'Reservation expired.',409);
    // Only the explicitly enabled sandbox adapter can issue a simulated result.
    $result = ['success'=>'paid','failure'=>'failed','cancel'=>'cancelled','pending'=>'pending'][$data['scenario'] ?? ''] ?? null;
    check($result,'Invalid test scenario.');
    // A pending bank response leaves the attempt open until a later simulated result.
    if ($result === 'pending') return ['state'=>'pending','reference'=>$order['reference'],'attempt'=>$a['attempt'],'total'=>(int)$order['total']];
    query($db,'UPDATE shop_attempts SET state=? WHERE attempt=?',[$result,$a['attempt']]);
    transition($db,$uid,$order,$result);
    return ['state'=>$result];
}

const RETURN_REASONS = ['damaged','wrong-item','missing-item','not-as-described','no-longer-needed'];

/** A return can be requested once per delivered order within seven days of delivery. */
function requestReturn($db,$uid,$data) {
    $order = findOrder($db,$uid,$data['reference'] ?? '');
    check($order['state'] === 'delivered','Returns open once an order is delivered.');
    $delivered = query($db,"SELECT MAX(created_at) FROM shop_events WHERE entity=? AND event='delivered'",[$order['reference']])->fetchColumn();
    check(!$delivered || strtotime($delivered) >= time() - 7 * 86400,'The 7-day return window has closed.');
    $reason = $data['reason'] ?? '';
    check(in_array($reason,RETURN_REASONS,true),'Choose a return reason.');
    query($db,'INSERT INTO shop_returns(order_ref,user_id,reason,details) VALUES (?,?,?,?)',[$order['reference'],$uid,$reason,field($data['details'] ?? '',500,true)]);
    transition($db,$uid,$order,'refund requested');
}

/** Admin decision on a return: approval refunds the order, rejection restores it to delivered. */
function resolveReturn($db,$uid,$data) {
    $row = query($db,"SELECT * FROM shop_returns WHERE id=? AND state='requested'".lockRows($db),[$data['id'] ?? 0])->fetch();
    check($row,'Return request unavailable.',404);
    $approve = ($data['decision'] ?? '') === 'approve';
    check($approve || ($data['decision'] ?? '') === 'reject','Choose approve or reject.');
    $order = findOrder($db,$uid,$row['order_ref'],true);
    if ($approve) transition($db,$uid,$order,'refunded');
    else query($db,"UPDATE shop_orders SET state='delivered' WHERE reference=? AND state='refund requested'",[$order['reference']]);
    query($db,'UPDATE shop_returns SET state=? WHERE id=?',[$approve ? 'approved' : 'rejected',$row['id']]);
    audit($db,$uid,$order['reference'],$approve ? 'return approved' : 'return rejected');
}
