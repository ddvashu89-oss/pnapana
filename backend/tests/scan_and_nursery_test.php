<?php
require_once __DIR__ . '/../kindwise_helper.php';
require_once __DIR__ . '/../nursery_context.php';
function check($ok, $name) { if (!$ok) { fwrite(STDERR,"FAIL: $name\n"); exit(1); } echo "PASS: $name\n"; }
check(function_exists('imagecreatefromstring'), 'GD decoder available');
$root = __DIR__ . '/../../frontend/public/';
foreach (['monstera.png', 'plants/monstera.webp'] as $file) {
    $bytes = file_get_contents($root . $file);
    $payload = base64_encode($bytes);
    if (str_ends_with($file, '.webp') && !function_exists('imagecreatefromwebp')) {
        check(kindwise_image_payload($payload) === null, 'unsupported WebP decoder fails closed (web UI sends JPEG)');
    } else check(kindwise_image_payload($payload) === $payload, "valid $file");
    check(kindwise_image_payload(base64_encode(substr($bytes,0,200))) === null, "truncated $file rejected");
}
$bitmap = imagecreatetruecolor(32,32); ob_start(); imagejpeg($bitmap); $jpeg=ob_get_clean(); imagedestroy($bitmap);
check(kindwise_image_payload('data:image/jpeg;base64,'.base64_encode($jpeg)) !== null, 'valid JPEG');
check(kindwise_image_payload('data:image/png;base64,'.base64_encode($jpeg)) === null, 'MIME mismatch');
check(kindwise_image_payload(base64_encode('this is not an image')) === null, 'non-image rejected');
check(kindwise_image_payload('%%%%%') === null, 'malformed base64');
check(kindwise_image_payload(base64_encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')) === null, 'SVG rejected');
check(kindwise_image_payload(str_repeat('A',12*1024*1024+1)) === null, 'oversize rejected');
check(kindwise_image_payload(chunk_split(base64_encode($jpeg))) === base64_encode($jpeg), 'canonical duplicate encoding');
$indoor=pnapana_nursery_light_context('bedroom','bright',3,'open');
check(str_contains($indoor,'bright indirect') && !str_contains($indoor,'3') && str_contains($indoor,'not applicable'), 'indoor ignores hidden balcony hours and exposure');
check(str_contains(pnapana_nursery_light_context('balcony','bright',3,'covered'),'3–5 hours'), 'balcony preserves range');
check(str_contains(pnapana_nursery_light_context('balcony','bright',null,'open'),'unknown'), 'unknown hours not fabricated');
