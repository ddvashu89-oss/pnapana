<?php
namespace Shop;

require_once __DIR__.'/../db.php';
require_once __DIR__.'/../rate_limiter.php';
require_once __DIR__.'/../shop/orders.php';
require_once __DIR__.'/../shop/schema.php';
require_once __DIR__.'/../shop/recommend.php';
require_once __DIR__.'/../shop/analytics.php';
header('Cache-Control: private, no-store');
$action = $_GET['action'] ?? 'catalog';

const PUBLIC_ACTIONS = ['catalog', 'recommend', 'estimate'];

function publicSettings(array $s): array {
    return ['free_from'=>$s['free_from'], 'delivery_fee'=>$s['delivery_fee'], 'wrap_fee'=>$s['wrap_fee'],
        'low_stock'=>$s['low_stock'], 'banner'=>$s['banner']];
}

function handlePublic($db, $action, int $version) {
    $active = activeCatalog($db, $version);
    $rules = settings($db);
    if ($action === 'estimate') {
        $estimate = deliveryEstimate((string)($_GET['pin'] ?? ''));
        check($estimate, 'Enter a valid 6-digit PIN code.');
        return ['estimate'=>$estimate];
    }
    if ($action === 'recommend') {
        $tags = array_slice(array_filter(explode(',', (string)($_GET['tags'] ?? '')), fn($t) => preg_match('/^[a-z-]{2,24}$/D', $t)), 0, 12);
        $text = mb_substr((string)($_GET['q'] ?? ''), 0, 300);
        if ($text !== '') $tags = array_merge($tags, textTags($text));
        if (($_GET['season'] ?? '') === '1') $tags = array_merge($tags, seasonTags((int)date('n')));
        $budget = isset($_GET['budget']) ? number((int)$_GET['budget'], 1, 1000000) * 100 : budgetFrom($text);
        $exclude = array_slice(array_filter(explode(',', (string)($_GET['exclude'] ?? '')), fn($s) => preg_match('/^[a-z0-9-]{1,80}$/D', $s)), 0, 20);
        return ['products'=>recommend($active['products'], array_values(array_unique($tags)),
            ['budget'=>$budget, 'limit'=>(int)($_GET['limit'] ?? 4), 'exclude'=>$exclude]),
            'tags'=>array_values(array_unique($tags)), 'budget'=>$budget, 'sample'=>$active['sample']];
    }
    return ['products'=>$active['products'], 'sample'=>$active['sample'], 'mock'=>$version === SCHEMA_VERSION && mockEnabled(),
        'ready'=>$version >= 14, 'version'=>$version, 'settings'=>publicSettings($rules),
        'coupons'=>$active['sample'] ? (sampleCatalog()['coupons'] ?? []) : [],
        'testUpi'=>TEST_UPI_ID];
}

function ordersFor($db, $uid, bool $admin, array $filter = []) {
    $where = []; $params = [];
    if (!$admin) { $where[] = 'o.user_id=?'; $params[] = $uid; }
    if ($admin && !empty($filter['user'])) { $where[] = 'o.user_id=?'; $params[] = (int)$filter['user']; }
    $rows = query($db,"SELECT o.reference,o.state,o.total,o.tracking,o.created_at,o.snapshot,o.is_test,o.provider,a.attempt,r.state AS return_state,r.reason AS return_reason"
        .($admin ? ',o.user_id,u.name AS customer' : '')
        ." FROM shop_orders o LEFT JOIN shop_attempts a ON a.order_ref=o.reference AND a.state='pending'"
        ." LEFT JOIN shop_returns r ON r.order_ref=o.reference"
        .($admin ? ' LEFT JOIN users u ON u.id=o.user_id' : '')
        .($where ? ' WHERE '.implode(' AND ',$where) : '').' ORDER BY o.created_at DESC LIMIT 100',$params)->fetchAll();
    foreach ($rows as &$row) {
        $row['snapshot'] = json_decode($row['snapshot'],true);
        $row['is_test'] = (bool)$row['is_test'];
        $row['events'] = query($db,'SELECT event,created_at FROM shop_events WHERE entity=? ORDER BY id',[$row['reference']])->fetchAll();
    }
    return $rows;
}

function handle($db,$uid,$action,$data) {
    switch ($action) {
        case 'account':
            $row = query($db,'SELECT basket,revision FROM shop_accounts WHERE user_id=?',[$uid])->fetch();
            return ['basket'=>$row ? json_decode($row['basket'],true) : ['cart'=>[],'saved'=>[]],
                'revision'=>(int)($row['revision'] ?? 0),
                'addresses'=>query($db,'SELECT id,address FROM shop_addresses WHERE user_id=? ORDER BY id DESC',[$uid])->fetchAll(),
                'recent'=>query($db,'SELECT slug FROM shop_recent WHERE user_id=? ORDER BY viewed_at DESC LIMIT 12',[$uid])->fetchAll(\PDO::FETCH_COLUMN),
                'alerts'=>query($db,'SELECT a.sku,COALESCE(v.stock,0) AS stock FROM shop_stock_alerts a LEFT JOIN shop_variants v ON v.sku=a.sku WHERE a.user_id=?',[$uid])->fetchAll()];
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
        case 'viewed':
            $slug = identifier($data['slug'] ?? '');
            query($db,'DELETE FROM shop_recent WHERE user_id=? AND slug=?',[$uid,$slug]);
            query($db,'INSERT INTO shop_recent(user_id,slug) VALUES (?,?)',[$uid,$slug]);
            $old = query($db,'SELECT slug FROM shop_recent WHERE user_id=? ORDER BY viewed_at DESC LIMIT 100 OFFSET 20',[$uid])->fetchAll(\PDO::FETCH_COLUMN);
            foreach ($old as $stale) query($db,'DELETE FROM shop_recent WHERE user_id=? AND slug=?',[$uid,$stale]);
            break;
        case 'alert':
            $sku = identifier($data['sku'] ?? '',96);
            check(query($db,'SELECT sku FROM shop_variants WHERE sku=?',[$sku])->fetchColumn(),'Product unavailable.',404);
            query($db,'DELETE FROM shop_stock_alerts WHERE user_id=? AND sku=?',[$uid,$sku]);
            if (($data['on'] ?? false) === true) {
                check(query($db,'SELECT COUNT(*) FROM shop_stock_alerts WHERE user_id=?',[$uid])->fetchColumn() < 50,'Remove an alert first.');
                query($db,'INSERT INTO shop_stock_alerts(user_id,sku) VALUES (?,?)',[$uid,$sku]);
            }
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
            return ['orders'=>ordersFor($db,$uid,false)];
        case 'admin.orders':
            return ['orders'=>ordersFor($db,$uid,true,['user'=>$data['user'] ?? null])];
        case 'cancel':
        case 'admin.fulfil':
            $admin = $action === 'admin.fulfil';
            $order = findOrder($db,$uid,$data['reference'] ?? '',$admin);
            $next = $admin ? ($data['state'] ?? '') : (in_array($order['state'],['pending','failed','cancelled'],true) ? 'cancelled' : 'refund requested');
            if ($admin) check(in_array($next,['packed','shipped','delivered','refunded','cancelled'],true),'Invalid fulfilment step.');
            else check($order['state'] !== 'delivered','Use a return request for delivered orders.');
            transition($db,$uid,$order,$next,$next === 'shipped' ? field($data['tracking'] ?? '',120) : '');
            break;
        case 'return': requestReturn($db,$uid,$data); break;
        case 'review':
            $order = findOrder($db,$uid,$data['reference'] ?? '');
            $slug = identifier($data['slug'] ?? '');
            check($order['state'] === 'delivered' && in_array($slug,array_column(json_decode($order['snapshot'],true)['lines'],'slug'),true),'Only delivered items can be reviewed.');
            query($db,'INSERT INTO shop_reviews(user_id,slug,stars,comment) VALUES (?,?,?,?)',
                [$uid,$slug,number($data['stars'] ?? null,1,5),field($data['comment'] ?? '',500)]);
            break;
        case 'admin.overview':
            $rules = settings($db);
            return ['products'=>catalog($db,true),
                'counts'=>query($db,'SELECT state,is_test,COUNT(*) AS n FROM shop_orders GROUP BY state,is_test')->fetchAll(),
                'attempts'=>query($db,'SELECT * FROM shop_attempts ORDER BY created_at DESC LIMIT 50')->fetchAll(),
                'reviews'=>query($db,'SELECT * FROM shop_reviews ORDER BY visible LIMIT 100')->fetchAll(),
                'coupons'=>query($db,'SELECT * FROM shop_coupons')->fetchAll(),
                'returns'=>query($db,"SELECT r.*,u.name AS customer FROM shop_returns r LEFT JOIN users u ON u.id=r.user_id ORDER BY r.state='requested' DESC,r.created_at DESC LIMIT 100")->fetchAll(),
                'lowStock'=>query($db,'SELECT v.sku,v.slug,v.label,v.stock,(SELECT COUNT(*) FROM shop_stock_alerts a WHERE a.sku=v.sku) AS waiting FROM shop_variants v WHERE v.stock<=? ORDER BY v.stock LIMIT 100',[$rules['low_stock']])->fetchAll(),
                'settings'=>$rules,
                'sampleCount'=>count(sampleCatalog()['products'])];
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
        case 'admin.return': resolveReturn($db,$uid,$data); break;
        case 'admin.settings':
            $limits = ['free_from'=>[0,10000000],'delivery_fee'=>[0,100000],'wrap_fee'=>[0,100000],'low_stock'=>[0,1000],'ai_products'=>[0,1]];
            foreach (SETTING_DEFAULTS as $name=>$default) {
                if (!array_key_exists($name,$data)) continue;
                $value = is_int($default) ? number($data[$name],$limits[$name][0],$limits[$name][1]) : field($data[$name],160,true);
                query($db,'DELETE FROM shop_settings WHERE name=?',[$name]);
                query($db,'INSERT INTO shop_settings(name,value) VALUES (?,?)',[$name,(string)$value]);
            }
            audit($db,$uid,'settings','settings updated');
            break;
        case 'admin.analytics':
            return analytics($db,($data['mode'] ?? 'live') === 'test',settings($db));
        case 'admin.seed':
            // Import the reviewed sample catalogue as drafts. Existing products are never changed.
            $added = 0;
            foreach (sampleCatalog()['products'] as $p) {
                if (query($db,'SELECT slug FROM shop_products WHERE slug=?',[$p['slug']])->fetchColumn()) continue;
                saveProduct($db,$uid,['state'=>'draft','suppliesOnly'=>true] + $p);
                $added++;
            }
            return ['added'=>$added];
        default: check(false,'Unknown shop action.',404);
    }
    return [];
}

try {
    check(is_string($action) && strlen($action)<=32,'Invalid action.');
    $public = in_array($action, PUBLIC_ACTIONS, true);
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
    $version = schemaVersion($pdo);
    if ($public) {
        $out = handlePublic($pdo, $action, $version);
    } elseif ($action === 'admin.setup') {
        check(in_array($data['confirm'] ?? null,['install-014','install-015'],true),'Confirm shop setup.');
        installSchema($pdo);
        $out = ['ready'=>true,'version'=>SCHEMA_VERSION];
    } else {
        check($version === SCHEMA_VERSION,'The shop database needs its latest upgrade. An administrator can run it from Admin › Shop.',503);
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
    if (!$known && !$duplicate) error_log('Shop error: '.$e->getMessage());
    http_response_code($known ? $e->getCode() : ($duplicate ? 409 : 500));
    echo json_encode(['status'=>'error','message'=>$known ? $e->getMessage() : ($duplicate ? 'Already exists. Refresh before retrying.' : 'Shop unavailable. Try again later.')]);
}
