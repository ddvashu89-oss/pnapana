<?php
namespace Shop;

const REVENUE_STATES = ['paid','packed','shipped','delivered','refund requested'];

/**
 * Store analytics from real rows only. Test and live orders are reported separately
 * and are never mixed. Totals are in paise.
 */
function analytics(\PDO $db, bool $test, array $rules): array {
    $orders = query($db,'SELECT reference,user_id,state,total,snapshot,created_at FROM shop_orders WHERE is_test=? ORDER BY created_at DESC LIMIT 5000',[(int)$test])->fetchAll();
    $revenue = 0; $paid = 0; $created = count($orders); $abandoned = 0;
    $products = []; $categories = []; $daily = []; $monthly = []; $buyers = [];
    $since = strtotime('-29 days midnight');
    for ($d = 0; $d < 30; $d++) $daily[date('Y-m-d', $since + $d * 86400)] = 0;
    foreach ($orders as $o) {
        if (in_array($o['state'],['expired','cancelled'],true)) $abandoned++;
        if (!in_array($o['state'],REVENUE_STATES,true)) continue;
        $paid++;
        $revenue += (int)$o['total'];
        $buyers[$o['user_id']] = true;
        $time = strtotime($o['created_at']);
        $day = date('Y-m-d',$time);
        if (isset($daily[$day])) $daily[$day] += (int)$o['total'];
        $month = date('Y-m',$time);
        $monthly[$month] = ($monthly[$month] ?? 0) + (int)$o['total'];
        foreach ((json_decode($o['snapshot'],true)['lines'] ?? []) as $line) {
            $amount = (int)$line['price'] * (int)$line['qty'];
            $key = $line['slug'];
            $products[$key] ??= ['slug'=>$key,'name'=>$line['name'],'qty'=>0,'revenue'=>0];
            $products[$key]['qty'] += (int)$line['qty'];
            $products[$key]['revenue'] += $amount;
            $cat = $line['category'] ?? 'other';
            $categories[$cat] = ($categories[$cat] ?? 0) + $amount;
        }
    }
    usort($products, fn($a,$b) => $b['qty'] <=> $a['qty']);
    arsort($categories);
    ksort($monthly);
    // Carts with items whose owner has never completed an order of this kind.
    $carts = 0; $openCarts = 0;
    foreach (query($db,'SELECT user_id,basket FROM shop_accounts') as $row) {
        $cart = json_decode($row['basket'],true)['cart'] ?? [];
        if (!$cart) continue;
        $carts++;
        if (!isset($buyers[$row['user_id']])) $openCarts++;
    }
    // AI conversions: a paid order containing a product suggested to that customer in the 7 days before.
    $suggested = 0; $converted = 0;
    $events = query($db,'SELECT user_id,slugs,created_at FROM shop_ai_events ORDER BY created_at DESC LIMIT 5000')->fetchAll();
    $suggested = count($events);
    foreach ($orders as $o) {
        if (!in_array($o['state'],REVENUE_STATES,true)) continue;
        $lines = array_column(json_decode($o['snapshot'],true)['lines'] ?? [],'slug');
        $time = strtotime($o['created_at']);
        foreach ($events as $e) {
            $at = strtotime($e['created_at']);
            if ((int)$e['user_id'] === (int)$o['user_id'] && $at <= $time && $at >= $time - 7 * 86400 && array_intersect(explode(',',$e['slugs']),$lines)) {
                $converted++;
                break;
            }
        }
    }
    return [
        'mode'=>$test ? 'test' : 'live',
        'revenue'=>$revenue, 'orders'=>$paid, 'created'=>$created,
        'aov'=>$paid ? intdiv($revenue,$paid) : 0,
        'best'=>array_slice($products,0,8),
        'categories'=>array_map(fn($k,$v) => ['category'=>$k,'revenue'=>$v], array_keys($categories), $categories),
        'daily'=>array_map(fn($k,$v) => ['date'=>$k,'revenue'=>$v], array_keys($daily), $daily),
        'monthly'=>array_map(fn($k,$v) => ['month'=>$k,'revenue'=>$v], array_keys($monthly), $monthly),
        'checkoutAbandonment'=>$created ? round($abandoned / $created * 100, 1) : null,
        'cartAbandonment'=>$carts ? round($openCarts / $carts * 100, 1) : null,
        'stockAlerts'=>(int)query($db,'SELECT COUNT(*) FROM shop_variants WHERE stock<=?',[$rules['low_stock']])->fetchColumn(),
        'aiSuggestions'=>$suggested, 'aiConversions'=>$converted,
    ];
}
