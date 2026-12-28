<?php
namespace Shop;

// The first eight are the store departments. The rest stay valid for products created earlier.
const CATEGORIES = ['fertilisers','soil','tools','watering','meters','protection','planters','kits',
    'remedies','gifts','compost','gloves','supports','irrigation','accessories'];
const IMAGE_PATTERN = '/^(?:[a-f0-9]{32}\.jpg|products\/[a-z0-9-]{1,80}\.webp)$/D';

/** The bundled sample catalogue. It is served only while no product is published. */
function sampleCatalog(): array {
    static $sample = null;
    if ($sample !== null) return $sample;
    foreach ([__DIR__.'/../../shop-art/catalog.json', __DIR__.'/../../frontend/public/shop-art/catalog.json'] as $file) {
        if (is_readable($file)) {
            $data = json_decode((string)file_get_contents($file), true);
            if (is_array($data['products'] ?? null)) return $sample = $data;
        }
    }
    return $sample = ['sample'=>true, 'products'=>[], 'coupons'=>[]];
}

function imageExists(string $image): bool {
    if (str_starts_with($image, 'products/')) {
        return is_file(__DIR__.'/../../shop-art/'.$image) || is_file(__DIR__.'/../../frontend/public/shop-art/'.$image);
    }
    return is_file(__DIR__.'/../uploads/shop/'.$image);
}

function validImage($image): bool {
    return (is_int($image) && $image >= 0 && $image < 36) ||
        (is_string($image) && preg_match(IMAGE_PATTERN, $image) && imageExists($image));
}

const SETTING_DEFAULTS = ['free_from'=>79900, 'delivery_fee'=>6900, 'wrap_fee'=>7900, 'low_stock'=>5, 'ai_products'=>1, 'banner'=>''];

/** Store settings with safe defaults. The table exists from schema 15. */
function settings(\PDO $db): array {
    $out = SETTING_DEFAULTS;
    try {
        foreach (query($db,'SELECT name,value FROM shop_settings') as $row) {
            if (!array_key_exists($row['name'], $out)) continue;
            $out[$row['name']] = is_int(SETTING_DEFAULTS[$row['name']]) ? (int)$row['value'] : (string)$row['value'];
        }
    } catch (\PDOException $e) {
        // Schema 14 has no settings table; defaults apply.
    }
    return $out;
}

/** Published products, or the labelled sample catalogue when nothing is published. */
function activeCatalog(\PDO $db, int $version): array {
    $products = $version >= 14 ? catalog($db) : [];
    if ($products) return ['products'=>$products, 'sample'=>false];
    return ['products'=>sampleCatalog()['products'], 'sample'=>true];
}

/** Indicative delivery window from configured PIN-zone rules. Not a carrier promise. */
function deliveryEstimate(string $pin): ?array {
    if (!preg_match('/^[1-9][0-9]{5}$/D', $pin)) return null;
    $metro = ['11','40','56','60','70','50','41','38'];
    $two = substr($pin, 0, 2);
    [$min, $max, $zone] = in_array($two, $metro, true) ? [2, 3, 'Metro'] : (in_array($pin[0], ['7','8'], true) ? [5, 7, 'East & North-East'] : ($pin[0] === '9' ? [7, 10, 'Army postal'] : [3, 5, 'Regional']));
    return ['min'=>$min, 'max'=>$max, 'zone'=>$zone];
}

function words(string $csv): array {
    return array_values(array_filter(array_map('trim', explode(',', $csv)), 'strlen'));
}

function check($ok, string $reason, int $status = 422) {
    if (!$ok) throw new \DomainException($reason, $status);
}

function field($value, int $max, bool $optional = false): string {
    check(is_string($value) && ($optional || trim($value) !== '') && strlen($value) <= $max, 'Check the form fields and lengths.');
    return trim($value);
}

function number($value, int $min, int $max): int {
    check(is_int($value) && $value >= $min && $value <= $max, 'Number outside allowed range.');
    return $value;
}

function query(\PDO $db, string $sql, array $params = []) {
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

function lockRows(\PDO $db): string {
    return $db->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
}

function audit($db, $uid, $entity, $event, $delta = 0) {
    query($db, 'INSERT INTO shop_events(actor,entity,event,delta) VALUES (?,?,?,?)', [$uid,$entity,$event,$delta]);
}

function catalog($db, bool $admin = false): array {
    $where = $admin ? '' : " WHERE p.state='published'";
    $items = [];
    $sql = 'SELECT p.*,v.sku,v.label,v.price,v.stock FROM shop_products p JOIN shop_variants v ON v.slug=p.slug'
        . $where . ' ORDER BY p.essential DESC,p.name,v.price';
    foreach (query($db,$sql) as $row) {
        $slug = $row['slug'];
        if (!isset($items[$slug])) {
            $item = array_diff_key($row,array_flip(['sku','label','price','stock']));
            $item['essential'] = (bool)$item['essential'];
            if (is_numeric($item['image'])) $item['image'] = (int)$item['image'];
            $item['featured'] = !empty($item['featured']);
            $item['gallery'] = array_values(array_filter(json_decode((string)($item['gallery'] ?? ''), true) ?: [], 'is_string'));
            $item['tags'] = words((string)($item['tags'] ?? ''));
            $item['pairs'] = words((string)($item['pairs'] ?? ''));
            $item['care'] = (string)($item['care'] ?? '');
            $items[$slug] = $item + ['packs'=>[], 'reviews'=>[]];
        }
        $items[$slug]['packs'][] = ['sku'=>$row['sku'],'label'=>$row['label'],'price'=>(int)$row['price'],'stock'=>(int)$row['stock']];
    }
    // Reviews can only be written for delivered orders, so every visible review is a verified purchase.
    foreach (query($db,'SELECT slug,stars,comment FROM shop_reviews WHERE visible=1') as $review) {
        if (isset($items[$review['slug']])) $items[$review['slug']]['reviews'][] = ['stars'=>(int)$review['stars'],'comment'=>$review['comment'],'verified'=>true];
    }
    return array_values($items);
}

function identifier($value, $max = 80): string {
    check(is_string($value) && strlen($value) <= $max && preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D',$value), 'Use lowercase letters, numbers and hyphens.');
    return $value;
}

function saveProduct($db, $uid, $p) {
    $slug = identifier($p['slug'] ?? '');
    $name = field($p['name'] ?? '',120);
    check(in_array($p['category'] ?? '',CATEGORIES,true) && in_array($p['space'] ?? '', ['indoor','outdoor','both'],true), 'Select a supplies category and growing space.');
    check(in_array($p['state'] ?? '',['draft','published','archived'],true), 'Invalid product state.');
    check(!preg_match('/\b(?:plants?|houseplants?|saplings?|seedlings?)$/i',$name) && !preg_match('/\b(live plants?|potted plants?|saplings?|seedlings?|rooted cuttings?|indoor plant$|houseplant$)\b/i',$name.' '.($p['description'] ?? ''))
        && ($p['state'] !== 'published' || ($p['suppliesOnly'] ?? false) === true), 'Only reviewed gardening supplies can be published.');
    $image = $p['image'] ?? null;
    check(validImage($image), 'Invalid product photo.');
    $gallery = $p['gallery'] ?? [];
    check(is_array($gallery) && count($gallery) <= 6 && !array_filter($gallery, fn($g) => !is_string($g) || !validImage($g)), 'Invalid gallery photo.');
    $tags = array_slice(array_values(array_unique(array_filter(array_map(fn($t) => is_string($t) ? strtolower(trim($t)) : '', (array)($p['tags'] ?? [])), fn($t) => preg_match('/^[a-z0-9-]{2,24}$/D', $t)))), 0, 12);
    $pairs = array_slice(array_values(array_unique(array_filter((array)($p['pairs'] ?? []), fn($t) => is_string($t) && preg_match('/^[a-z0-9-]{1,80}$/D', $t) && $t !== ($p['slug'] ?? '')))), 0, 4);
    $fields = [$name,$p['category'],field($p['description'] ?? '',2000),$p['space'],$image,(int)!empty($p['essential']),
        field($p['words'] ?? '',240,true),field($p['contents'] ?? '',500,true),$p['state'],
        json_encode(array_values($gallery)),(int)!empty($p['featured']),implode(',',$tags),implode(',',$pairs),field($p['care'] ?? '',500,true),$slug];
    $exists = query($db,'SELECT slug FROM shop_products WHERE slug=?'.lockRows($db),[$slug])->fetchColumn();
    $sql = $exists ? 'UPDATE shop_products SET name=?,category=?,description=?,space=?,image=?,essential=?,words=?,contents=?,state=?,gallery=?,featured=?,tags=?,pairs=?,care=? WHERE slug=?'
        : 'INSERT INTO shop_products(name,category,description,space,image,essential,words,contents,state,gallery,featured,tags,pairs,care,slug) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
    query($db,$sql,$fields);
    if (!$exists) query($db,'UPDATE shop_products SET created_at=CURRENT_TIMESTAMP WHERE slug=?',[$slug]);
    check(is_array($p['packs'] ?? null) && count($p['packs']) && count($p['packs']) <= 20, 'Add 1–20 packs.');
    $prior = query($db,'SELECT sku,stock FROM shop_variants WHERE slug=? ORDER BY sku'.lockRows($db),[$slug])->fetchAll(\PDO::FETCH_KEY_PAIR);
    $seen = [];
    foreach ($p['packs'] as $pack) {
        $sku = identifier($pack['sku'] ?? '',96);
        check(!isset($seen[$sku]), 'Duplicate SKU.');
        $seen[$sku] = true;
        $stock = number($pack['stock'] ?? null,0,100000);
        $price = number($pack['price'] ?? null,1,10000000);
        $label = field($pack['label'] ?? '',40);
        if (isset($prior[$sku])) {
            check(($pack['previous'] ?? null) === (int)$prior[$sku], 'Inventory changed. Refresh before editing.',409);
            query($db,'UPDATE shop_variants SET label=?,price=?,stock=? WHERE sku=?',[$label,$price,$stock,$sku]);
        } else {
            query($db,'INSERT INTO shop_variants(label,price,stock,sku,slug) VALUES (?,?,?,?,?)',[$label,$price,$stock,$sku,$slug]);
        }
        audit($db,$uid,$sku,'stock adjusted',$stock - ($prior[$sku] ?? 0));
    }
    check(!array_diff_key($prior,$seen),'Keep existing SKUs. Set discontinued stock to zero.');
    audit($db,$uid,$slug,$p['state']);
}

function uploadPhoto($file): string {
    check(function_exists('imagecreatefromstring') && is_uploaded_file($file['tmp_name'] ?? '') && $file['size'] <= 3000000, 'Choose a JPEG or PNG under 3 MB. GD must be enabled.');
    $path = $file['tmp_name'];
    $meta = @getimagesize($path);
    check($meta && $meta[0]*$meta[1] <= 9000000 && in_array($meta['mime'],['image/jpeg','image/png'],true)
        && (new \finfo(FILEINFO_MIME_TYPE))->file($path) === $meta['mime'], 'Invalid photo.');
    $image = @imagecreatefromstring(file_get_contents($path));
    $dir = __DIR__.'/../uploads/shop';
    $name = bin2hex(random_bytes(16)).'.jpg';
    check($image && (is_dir($dir) || mkdir($dir,0755,true)) && imagejpeg($image,"$dir/$name",87),'Could not save photo.');
    return $name;
}
