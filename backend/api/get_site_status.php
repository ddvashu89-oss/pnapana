<?php
require_once __DIR__ . '/../cors.php';
pnapana_cors('GET, OPTIONS');
header('Content-Type: application/json');
header('Cache-Control: no-store');

// This endpoint runs on every page load. Keep a short, server-side copy so
// anonymous page views do not each consume a MySQL connection.
$cachePath = __DIR__ . '/../storage/site_status_cache.json';
$cacheAge = is_file($cachePath) ? time() - (int) filemtime($cachePath) : PHP_INT_MAX;
if ($cacheAge >= 0 && $cacheAge < 60) {
    $cached = @file_get_contents($cachePath);
    if (is_string($cached)) {
        $decoded = json_decode($cached, true);
        if (($decoded['status'] ?? null) === 'success' && isset($decoded['settings']['maintenance_mode'])) {
            echo $cached;
            exit;
        }
    }
}

require_once '../db.php';

// Public, unauthenticated: any visitor (including anonymous ones on marketing
// pages) needs to know whether the site is in maintenance mode.
try {
    $stmt = $pdo->query("SELECT site_name, support_email, maintenance_mode FROM app_settings WHERE id = 1");
    $settings = $stmt->fetch(PDO::FETCH_ASSOC);
    $settings['maintenance_mode'] = (bool)$settings['maintenance_mode'];

    $response = json_encode(["status" => "success", "settings" => $settings]);
    if ($response !== false) {
        $temporary = @tempnam(dirname($cachePath), 'site-status-');
        if ($temporary !== false) {
            if (@file_put_contents($temporary, $response) !== false) {
                @rename($temporary, $cachePath);
            }
            @unlink($temporary);
        }
        echo $response;
    }
} catch (PDOException $e) {
    // Log the detail for the operator; never expose schema internals to the client.
    error_log("get_site_status error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Something went wrong. Please try again."]);
}
?>
