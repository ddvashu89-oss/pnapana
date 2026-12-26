<?php
namespace Shop;
require_once __DIR__.'/../db.php';
require_once __DIR__.'/../rate_limiter.php';
require_once __DIR__.'/../shop/catalog.php';
check_rate_limit('shop_pages',120,60);
header('Cache-Control: no-cache');
header('Content-Type: text/html; charset=UTF-8');
$kind = $_GET['kind'] ?? '';
$slug = $_GET['slug'] ?? '';
$root = 'https://pnapana.live/shop/';
function html($value) { return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function missing() {
    http_response_code(404);
    exit('<title>Unavailable · Pnapana</title><p>Page unavailable. <a href="/shop/">Browse garden supplies</a></p>');
}
if (!is_string($slug) || !in_array($kind,['category','product','sitemap'],true)) missing();
$ready = $pdo->query("SHOW TABLES LIKE 'shop_schema'")->fetchColumn();
if ($kind === 'sitemap') {
    header('Content-Type: application/xml; charset=UTF-8');
    echo '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
    $urls = [$root];
    if ($ready) {
        foreach (query($pdo,"SELECT category,slug FROM shop_products WHERE state='published'") as $p) {
            $urls[] = $root.'category/'.$p['category'].'/';
            $urls[] = $root.'product/'.$p['slug'].'/';
        }
    }
    foreach (array_unique($urls) as $url) echo '<url><loc>'.html($url).'</loc></url>';
    exit('</urlset>');
}
if (!$ready || !preg_match('/^[a-z0-9-]{1,80}$/D',$slug)) missing();
$single = $kind === 'product';
$field = $single ? 'slug' : 'category';
$rows = query($pdo,"SELECT p.slug,p.name,p.description,p.image,MIN(v.price) AS price FROM shop_products p
    JOIN shop_variants v ON v.slug=p.slug WHERE p.state='published' AND p.$field=?
    GROUP BY p.slug,p.name,p.description,p.image ORDER BY p.name",[$slug])->fetchAll();
if (!$rows) missing();
$title = $single ? $rows[0]['name'] : ucfirst($slug);
$description = $single ? $rows[0]['description'] : "Explore $title at Pnapana.";
$canonical = $root.$kind.'/'.$slug.'/';
$schema = ['@context'=>'https://schema.org','@type'=>$single?'Product':'CollectionPage','name'=>$title,'url'=>$canonical,'description'=>$description];
if ($single && !is_numeric($rows[0]['image'])) $schema['image']='https://pnapana.live/backend/uploads/shop/'.$rows[0]['image'];
?>
<!doctype html><html lang="en-IN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?=html($title)?> · Pnapana</title>
<meta name="description" content="<?=html($description)?>">
<link rel="canonical" href="<?=html($canonical)?>">
<script type="application/ld+json"><?=json_encode($schema,JSON_HEX_TAG|JSON_HEX_AMP)?></script>
<style>
@font-face{font-family:Fraunces;src:url(/shop-art/fraunces.ttf)}
@font-face{font-family:DM;src:url(/shop-art/dm.ttf)}
body{background:#fffefa;color:#172f24;font:1rem/1.5 DM,sans-serif;max-width:960px;margin:auto;padding:5vw}
h1,h2{font:2.6rem/1.1 Fraunces,serif;color:#113d2a}h2{font-size:1.75rem}
img{width:min(100%,380px);border-radius:18px}article{margin:2rem 0;border-top:1px solid #dce2d9;padding-top:2rem}
a{color:#164c34}article a{display:inline-block;background:#164c34;color:white;border-radius:2rem;padding:12px 22px;text-decoration:none}
</style></head><body>
<a href="/shop/">Pnapana / Garden store</a><h1><?=html($title)?></h1>
<?php foreach ($rows as $p): ?><article>
<?php if (!is_numeric($p['image'])): ?><img alt="<?=html($p['name'])?>" src="/backend/uploads/shop/<?=html($p['image'])?>"><?php endif ?>
<?php if (!$single): ?><h2><?=html($p['name'])?></h2><?php endif ?>
<p><?=html($p['description'])?></p>
<p>From ₹<?=intdiv($p['price'],100)?>.<?=sprintf('%02d',$p['price']%100)?></p>
<a href="/shop/?product=<?=html($p['slug'])?>">View in shop</a></article><?php endforeach ?>
</body></html>
