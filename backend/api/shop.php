<?php
namespace Shop;

require_once __DIR__.'/../db.php';
require_once __DIR__.'/../rate_limiter.php';
require_once __DIR__.'/../shop/orders.php';
header('Cache-Control: private, no-store');
$action = $_GET['action'] ?? 'catalog';

function handle($db,$uid,$action,$data) {
    switch ($action) {
        case 'account':
            $row = query($db,'SELECT basket,revision FROM shop_accounts WHERE user_id=?',[$uid])->fetch();
            return ['basket'=>$row ? json_decode($row['basket'],true) : ['cart'=>[],'saved'=>[]],
                'revision'=>(int)($row['revision'] ?? 0),
                'addresses'=>query($db,'SELECT id,address FROM shop_addresses WHERE user_id=? ORDER BY id DESC',[$uid])->fetchAll()];
        case 'sync':
            $revision = number($data['revision'] ?? null,0,PHP_INT_MAX);
            $encoded = json_encode(basket($data));
            if (!$revision) {
                query($db,'INSERT INTO shop_accounts(basket,user_id,revision) VALUES (?,?,1)',[$encoded,$uid]);
            } else {
                $updated = query($db,'UPDATE shop_accounts SET basket=?,revision=revision+1 WHERE user_id=? AND revision=?',[$encoded,$uid,$revision]);
                check($updated->rowCount() === 1,'Cart changed on another device. Refresh to sync.',409);
            }
            return ['revision'=>$revision+1];
        case 'address':
            $address = [];
            foreach (['name'=>80,'street'=>200,'city'=>100,'state'=>80,'pin'=>6,'phone'=>10] as $key=>$size) {
                $address[$key] = field($data[$key] ?? '',$size);
            }
            check(preg_match('/^[1-9][0-9]{5}$/D',$address['pin']) && preg_match('/^[6-9][0-9]{9}$/D',$address['phone']),'Check phone and PIN code.');
            check(query($db,'SELECT COUNT(*) FROM shop_addresses WHERE user_id=?',[$uid])->fetchColumn() < 10,'Remove an address first.');
            query($db,'INSERT INTO shop_addresses(user_id,address) VALUES (?,?)',[$uid,json_encode($address)]);
            return ['id'=>$db->lastInsertId()];
        case 'forget':
            query($db,'DELETE FROM shop_addresses WHERE user_id=? AND id=?',[$uid,$data['id'] ?? 0]);
            break;
        case 'quote':
            check(mockEnabled(),'Checkout is disabled.',403);
            $bill = quote($db,$data);
            return $bill + ['quoteId'=>hash('sha256',json_encode($bill))];
        case 'checkout': return checkout($db,$uid,$data);
        case 'pay': return payment($db,$uid,$data);
        case 'retry':
            check(mockEnabled(),'Test UPI is disabled.',403);
            $order = findOrder($db,$uid,$data['reference'] ?? '');
            check($order['state'] === 'failed' && $order['expires'] > time(),'Cannot retry this order.');
            transition($db,$uid,$order,'pending');
            return attempt($db,$order);
        case 'orders':
        case 'admin.orders':
            $admin = $action === 'admin.orders';
            $rows = query($db,"SELECT o.reference,o.state,o.total,o.tracking,o.created_at,o.snapshot,a.attempt
                FROM shop_orders o LEFT JOIN shop_attempts a ON a.order_ref=o.reference AND a.state='pending' "
                .($admin ? '' : 'WHERE o.user_id=? ').'ORDER BY o.created_at DESC LIMIT 100',$admin ? [] : [$uid])->fetchAll();
            foreach ($rows as &$row) $row['snapshot'] = json_decode($row['snapshot'],true);
            return ['orders'=>$rows];
        case 'cancel':
        case 'admin.fulfil':
            $admin = $action === 'admin.fulfil';
            $order = findOrder($db,$uid,$data['reference'] ?? '',$admin);
            $next = $admin ? ($data['state'] ?? '') : (in_array($order['state'],['pending','failed','cancelled'],true) ? 'cancelled' : 'refund requested');
            if ($admin) check(in_array($next,['packed','shipped','delivered','refunded','cancelled'],true),'Invalid fulfilment step.');
            transition($db,$uid,$order,$next,$next === 'shipped' ? field($data['tracking'] ?? '',120) : '');
            break;
        case 'review':
            $order = findOrder($db,$uid,$data['reference'] ?? '');
            $slug = identifier($data['slug'] ?? '');
            check($order['state'] === 'delivered' && in_array($slug,array_column(json_decode($order['snapshot'],true)['lines'],'slug'),true),'Only delivered items can be reviewed.');
            query($db,'INSERT INTO shop_reviews(user_id,slug,stars,comment) VALUES (?,?,?,?)',
                [$uid,$slug,number($data['stars'] ?? null,1,5),field($data['comment'] ?? '',500)]);
            break;
        case 'admin.overview':
            return ['products'=>catalog($db,true),
                'counts'=>query($db,'SELECT state,COUNT(*) AS n FROM shop_orders GROUP BY state')->fetchAll(),
                'attempts'=>query($db,'SELECT * FROM shop_attempts ORDER BY created_at DESC LIMIT 50')->fetchAll(),
                'reviews'=>query($db,'SELECT * FROM shop_reviews ORDER BY visible LIMIT 100')->fetchAll(),
                'coupons'=>query($db,'SELECT * FROM shop_coupons')->fetchAll()];
        case 'admin.product': saveProduct($db,$uid,$data); break;
        case 'admin.photo': return ['image'=>uploadPhoto($_FILES['image'] ?? [])];
        case 'admin.moderate':
            $slug = identifier($data['slug'] ?? '');
            query($db,'UPDATE shop_reviews SET visible=? WHERE user_id=? AND slug=?',[number($data['visible'] ?? null,0,1),$data['user_id'] ?? 0,$slug]);
            audit($db,$uid,$slug,'moderation');
            break;
        case 'admin.coupon':
            $code = strtoupper(field($data['code'] ?? '',24));
            check(preg_match('/^[A-Z0-9-]{3,24}$/D',$code),'Enter a valid coupon code.');
            query($db,'INSERT INTO shop_coupons(code,percent_off,remaining) VALUES (?,?,?)',[$code,number($data['percent'] ?? null,1,90),number($data['uses'] ?? null,1,10000)]);
            audit($db,$uid,$code,'coupon created');
            break;
        default: check(false,'Unknown shop action.',404);
    }
    return [];
}

try {
    check(is_string($action) && strlen($action)<=32,'Invalid action.');
    $public = $action === 'catalog';
    check_rate_limit('shop_'.($public ? 'catalog' : 'private'),$public ? 120 : 90,60);
    check($_SERVER['REQUEST_METHOD'] === ($public ? 'GET' : 'POST'),'Invalid method.',405);
    if (!$public) {
        require_once __DIR__.'/auth.php';
        check(preg_match('/^Bearer \S+$/iD',$_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''),'Sign in to continue.',401);
        $user = authenticate($pdo);
        if (str_starts_with($action,'admin.')) require_admin($user);
        check(($_SERVER['CONTENT_LENGTH'] ?? 0) <= ($action === 'admin.photo' ? 3200000 : 64000),'Request too large.',413);
        $data = $action === 'admin.photo' ? [] : json_decode(file_get_contents('php://input'),true);
        check(is_array($data),'Invalid request body.');
    }
    $ready = $pdo->query("SHOW TABLES LIKE 'shop_schema'")->fetchColumn() && (int)$pdo->query('SELECT MAX(version) FROM shop_schema')->fetchColumn() === 14;
    if ($public) {
        $out = ['products'=>$ready ? catalog($pdo) : [], 'mock'=>$ready && mockEnabled(),'ready'=>(bool)$ready];
    } elseif ($action === 'admin.setup') {
        check(($data['confirm'] ?? null) === 'install-014','Confirm shop setup.');
        require_once __DIR__.'/../shop/schema.php';
        installSchema($pdo);
        $out = ['ready'=>true];
    } else {
        check($ready,'Shop schema 014 must be installed before using this feature.',503);
        if (mockEnabled() && in_array($action,['checkout','orders','admin.orders','pay','retry'],true)) {
            $pdo->beginTransaction();
            expireOrders($pdo);
            $pdo->commit();
        }
        $pdo->beginTransaction();
        $out = handle($pdo,(int)$user['id'],$action,$data);
        $pdo->commit();
    }
    echo json_encode(['status'=>'success'] + $out);
} catch (\Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    $known = $e instanceof \DomainException;
    $duplicate = $e instanceof \PDOException && $e->getCode() === '23000';
    http_response_code($known ? $e->getCode() : ($duplicate ? 409 : 500));
    echo json_encode(['status'=>'error','message'=>$known ? $e->getMessage() : ($duplicate ? 'Already exists. Refresh before retrying.' : 'Shop unavailable. Try again later.')]);
}
