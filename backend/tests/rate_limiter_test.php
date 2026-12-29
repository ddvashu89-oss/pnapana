<?php
// A caller must not get a fresh limit by sending a different X-Forwarded-For.
require __DIR__ . '/../rate_limiter.php';

// Use a private temp folder: the web server's limit files may belong to another user.
$tmp = __DIR__ . '/tmp_' . bin2hex(random_bytes(6));
mkdir($tmp);
putenv('TMPDIR=' . $tmp);

$action = 'test_' . bin2hex(random_bytes(8));
$_SERVER['REMOTE_ADDR'] = '203.0.113.10';
$file = sys_get_temp_dir() . '/pnapana_ratelimits/' . md5($_SERVER['REMOTE_ADDR'] . '_' . $action) . '.json';

foreach (['198.51.100.1', '198.51.100.2'] as $spoofed) {
    $_SERVER['HTTP_X_FORWARDED_FOR'] = $spoofed;
    check_rate_limit($action, 5, 60);
}
$count = is_file($file) ? count(json_decode(file_get_contents($file), true)) : 0;
@unlink($file);
@rmdir($tmp . '/pnapana_ratelimits');
@rmdir($tmp);

if ($count !== 2) {
    fwrite(STDERR, "FAIL: spoofed addresses changed the rate limit bucket\n");
    exit(1);
}
echo "PASS: X-Forwarded-For does not change the rate limit bucket\n";
