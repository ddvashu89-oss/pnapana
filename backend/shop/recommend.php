<?php
namespace Shop;

/**
 * Deterministic, rule-based supply matching. It is free for every customer and is
 * also the server-side guard for AI suggestions: only real, in-stock catalogue
 * products are ever returned, and prices always come from the catalogue.
 */

const CARE_TAGS = ['nutrition','pale-leaves','yellow-leaves','pests','sticky-leaves','fungus','leaf-spots','fungus-gnats',
    'overwatering','drainage','dry-soil','watering','vacation','humidity','dry-air','dusty-leaves','low-light','leggy',
    'scorch','repot','compacted-soil','pruning','support','climbers','monitoring','flowering','roses','orchid','succulent',
    'vegetables','indoor','balcony','beginner','budget','summer','monsoon','winter','decor','storage'];

/** Keyword phrases (English, Hinglish and Hindi) mapped to care tags. */
function textTags(string $text): array {
    $text = mb_strtolower($text, 'UTF-8');
    $rules = [
        'yellow-leaves' => ['yellow','pila','peela','पीला','पीली','turning yellow'],
        'pale-leaves' => ['pale','light green','slow growth','not growing','stunted','weak growth','feed','fertili','khad','खाद','nutrient'],
        'overwatering' => ['overwater','soggy','root rot','waterlogged','too much water','mushy','wet soil'],
        'drainage' => ['drain','water sits','standing water','saucer'],
        'dry-soil' => ['underwater','dry soil','wilting','crispy','droopy','drooping','sukh','सूख'],
        'pests' => ['pest','insect','bug','aphid','mealy','mite','whitefly','scale','कीड़','keede','keeda'],
        'sticky-leaves' => ['sticky','honeydew'],
        'fungus' => ['fungus','fungal','mildew','mould','mold','powdery'],
        'leaf-spots' => ['spot','blotch','brown patch'],
        'fungus-gnats' => ['gnat','small flies','fruit fl'],
        'humidity' => ['humid','mist','brown tips','crispy edges'],
        'dry-air' => [' ac ','air condition','heater','dry air'],
        'dusty-leaves' => ['dust','dirty leaves','clean leaves','shine'],
        'low-light' => ['low light','dark room','no sun','not enough light','north facing','kam roshni'],
        'leggy' => ['leggy','stretch','reaching'],
        'scorch' => ['scorch','sunburn','burnt','burned','harsh sun','heatwave','heat wave'],
        'repot' => ['repot','pot size','root bound','rootbound','roots coming out','new pot','soil mix','potting'],
        'compacted-soil' => ['compact','hard soil','crust'],
        'pruning' => ['prune','trim','cut','dead leaves'],
        'support' => ['support','falling over','leaning','stake'],
        'climbers' => ['climb','moss pole','money plant','pothos','monstera','philodendron'],
        'monitoring' => ['meter','measure','check moisture','how often','when to water','tester','ph'],
        'watering' => ['water','watering can','sinchai','पानी'],
        'vacation' => ['vacation','holiday','travel','away','trip','going out'],
        'flowering' => ['flower','bloom','bud','hibiscus','jasmine','marigold'],
        'roses' => ['rose','gulab','गुलाब'],
        'orchid' => ['orchid'],
        'succulent' => ['succulent','cactus','snake plant','sansevieria','aloe','jade','zz plant'],
        'vegetables' => ['vegetable','tomato','chilli','chili','herb','tulsi','basil','mint','kitchen garden'],
        'indoor' => ['indoor','houseplant','room','office','desk','windowsill'],
        'balcony' => ['balcony','terrace','outdoor','railing'],
        'beginner' => ['beginner','first plant','starting','starter','new to'],
        'tools' => ['tool','tools','equipment'],
    ];
    $tags = [];
    foreach ($rules as $tag => $needles) {
        foreach ($needles as $needle) {
            if (str_contains(' '.$text.' ', $needle)) { $tags[] = $tag; break; }
        }
    }
    // "Tools" is a request for kit, not a care condition.
    if (in_array('tools', $tags, true)) $tags = array_merge(array_diff($tags, ['tools']), ['pruning','repot','beginner']);
    return array_values(array_unique($tags));
}

/** Budget in paise from phrases such as "under ₹500", "below 1000 rs" or "₹750 tak". */
function budgetFrom(string $text): ?int {
    if (preg_match('/(?:under|below|less than|within|max(?:imum)?|upto|up to|budget(?: of)?|ke andar|tak)\s*(?:₹|rs\.?|inr)?\s*([0-9][0-9,]{1,6})/iu', $text, $m)
        || preg_match('/(?:₹|rs\.?|inr)\s*([0-9][0-9,]{1,6})\s*(?:ke andar|tak|or less|max)/iu', $text, $m)) {
        $rupees = (int)str_replace(',', '', $m[1]);
        return $rupees >= 10 && $rupees <= 1000000 ? $rupees * 100 : null;
    }
    return null;
}

function cheapestPack(array $product): ?array {
    $packs = array_values(array_filter($product['packs'] ?? [], fn($a) => (int)$a['stock'] > 0));
    usort($packs, fn($a, $b) => $a['price'] <=> $b['price']);
    return $packs[0] ?? null;
}

/** Public card fields only. Description and admin data stay out of AI and widget payloads. */
function card(array $p): array {
    $pack = cheapestPack($p) ?? ($p['packs'][0] ?? null);
    return ['slug'=>$p['slug'], 'name'=>$p['name'], 'category'=>$p['category'], 'image'=>$p['image'],
        'space'=>$p['space'], 'sku'=>$pack['sku'] ?? '', 'label'=>$pack['label'] ?? '',
        'price'=>(int)($pack['price'] ?? 0), 'stock'=>(int)($pack['stock'] ?? 0)];
}

/**
 * Rank products by overlap with the requested care tags. Treatments (protection)
 * are only offered when the tags name a pest or disease, never by default.
 */
function recommend(array $products, array $tags, array $options = []): array {
    $tags = array_values(array_intersect($tags, CARE_TAGS));
    $budget = $options['budget'] ?? null;
    $limit = max(1, min(12, (int)($options['limit'] ?? 4)));
    $exclude = $options['exclude'] ?? [];
    $treatment = (bool)array_intersect($tags, ['pests','sticky-leaves','fungus','leaf-spots','fungus-gnats']);
    $scored = [];
    foreach ($products as $p) {
        if (in_array($p['slug'], $exclude, true)) continue;
        $pack = cheapestPack($p);
        if (!$pack || ($budget && $pack['price'] > $budget)) continue;
        if ($p['category'] === 'protection' && !$treatment && !array_intersect($tags, ['scorch','dusty-leaves'])) continue;
        $own = $p['tags'] ?? [];
        $score = count(array_intersect($own, $tags)) * 10;
        if (!$tags) $score = !empty($p['essential']) ? 5 : (!empty($p['featured']) ? 3 : 0);
        if (in_array('indoor', $tags, true) && $p['space'] === 'outdoor') continue;
        if (in_array('balcony', $tags, true) && $p['space'] === 'indoor') $score -= 4;
        if ($score <= 0) continue;
        $score += !empty($p['essential']) ? 1 : 0;
        $scored[] = [$score, -$pack['price'], $p];
    }
    usort($scored, fn($a, $b) => [$b[0], $b[1]] <=> [$a[0], $a[1]]);
    return array_map(fn($row) => card($row[2]), array_slice($scored, 0, $limit));
}

/** Tags for the season in India by month, used for seasonal essentials. */
function seasonTags(int $month): array {
    if ($month >= 3 && $month <= 6) return ['summer','scorch','dry-soil','vacation'];
    if ($month >= 7 && $month <= 9) return ['monsoon','drainage','overwatering','monitoring'];
    return ['winter','dry-air','humidity','pale-leaves'];
}
