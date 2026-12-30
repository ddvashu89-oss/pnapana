<?php
require_once __DIR__ . '/../cors.php';
pnapana_cors('POST, OPTIONS');
header('Content-Type: application/json; charset=UTF-8');
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../activity_logger.php';
require_once __DIR__ . '/../kindwise_helper.php';
require_once __DIR__ . '/../gemini_identify_helper.php';
require_once __DIR__ . '/../growth_schema.php';
require_once __DIR__ . '/../rate_limiter.php';
require_once __DIR__ . '/../scratch_cards_helper.php';
require_once __DIR__ . '/auth.php';

$user = authenticate($pdo);
pnapana_ensure_growth_schema($pdo);
check_rate_limit('plant_identification', 40, 3600);
$data = json_decode(file_get_contents('php://input'), true) ?: [];
$dailyLimit = max(1, min(30, (int)(getenv('PLANT_ID_DAILY_LIMIT') ?: 12)));
$dailyStmt = $pdo->prepare('SELECT COUNT(*) FROM plant_identification_events WHERE user_id=? AND created_at >= CURDATE()');
$dailyStmt->execute([$user['id']]);
if ((int)$dailyStmt->fetchColumn() >= $dailyLimit) {
    http_response_code(429);
    echo json_encode(['status' => 'error', 'message' => "You have used today’s {$dailyLimit} identification scans. Please try again tomorrow."]);
    exit;
}
$rawImages = $data['images'] ?? null;
if (!is_array($rawImages) || count($rawImages) < 3 || count($rawImages) > 4) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Add 3 to 4 clear photos of the same plant: whole plant, close-up leaf, and stem or flower.']);
    exit;
}
$images = [];
$imageHashes = [];
foreach ($rawImages as $image) {
    $value = is_array($image) ? ($image['image_base64'] ?? null) : $image;
    $payload = kindwise_image_payload($value);
    if ($payload === null) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Each photo must be a valid image under 9 MB.']);
        exit;
    }
    $images[] = $value;
    $imageHashes[] = hash('sha256', $payload ?: '');
}
if (count(array_unique($imageHashes)) < 3) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Use three different views of the same plant: whole plant, close-up leaf, and stem or flower.']);
    exit;
}

pnapana_log_user_activity($pdo, (int)$user['id'], 'plant_identification_requested', ['image_count' => count($images)]);
$started = microtime(true);
$context = [];
if (!empty($data['location_consent']) && isset($data['latitude'], $data['longitude']) && is_numeric($data['latitude']) && is_numeric($data['longitude'])) {
    $latitude = (float)$data['latitude']; $longitude = (float)$data['longitude'];
    if ($latitude >= -90 && $latitude <= 90 && $longitude >= -180 && $longitude <= 180) $context = ['latitude' => $latitude, 'longitude' => $longitude, 'datetime' => gmdate('c')];
}
$category = in_array(($data['category'] ?? ''), ['houseplant', 'outdoor', 'herb'], true) ? $data['category'] : 'unknown';
$response = kindwise_identify($images, strtolower((string)($data['lang'] ?? 'en')), $context);
$duration = (int)round((microtime(true) - $started) * 1000);
$candidates = !empty($response['ok']) ? kindwise_identification_candidates($response['data']) : [];
$isPlant = $response['data']['result']['is_plant']['binary'] ?? null;
pnapana_log_api_request($pdo, (int)$user['id'], 'kindwise', 'plant_identification', $response['http_status'] ?? null, $duration, !empty($response['ok']) && $isPlant !== false && count($candidates) > 0, $response['error_code'] ?? null, ['image_count' => count($images), 'candidate_count' => count($candidates)]);

$provider = 'kindwise';
$configured = !empty($response['configured']);
$providerStatus = $response['http_status'] ?? null;
$providerError = $response['error_code'] ?? null;
// Kindwise could not answer: ask Gemini instead. A clear "not a plant" answer is kept.
if (!$candidates && $isPlant !== false) {
    $backup = pnapana_gemini_identify($images, pnapana_shared_gemini_key($pdo));
    if ($backup['configured']) {
        $configured = true;
        pnapana_log_api_request($pdo, (int)$user['id'], 'gemini', 'plant_identification_backup', $backup['http_status'], $backup['duration_ms'], count($backup['candidates']) > 0, $backup['error_code'], ['image_count' => count($images), 'candidate_count' => count($backup['candidates']), 'kindwise_error' => $providerError]);
    }
    if ($backup['is_plant'] === false) $isPlant = false;
    if ($backup['candidates']) { $candidates = $backup['candidates']; $provider = 'gemini'; }
}

if ($isPlant === false) {
    http_response_code(422);
    echo json_encode(['status' => 'error', 'message' => 'That does not look like a plant. Try clearer photos.']);
    exit;
}
if (!$candidates) {
    $message = $configured ? 'Plant identification is temporarily unavailable. Please try again shortly.' : 'Plant identification is being set up. Please try again shortly.';
    pnapana_write_application_log($pdo, 'error', 'kindwise_identification_failed', $message, (int)$user['id'], ['image_count' => count($images), 'provider_status' => $providerStatus, 'provider_error' => $providerError], 503);
    http_response_code(503);
    header('Retry-After: 30');
    echo json_encode(['status' => 'error', 'message' => $message, 'reference_id' => pnapana_log_request_id()]);
    exit;
}

$top = $candidates[0];
$second = (float)($candidates[1]['probability'] ?? 0);
// Gemini's score is its own estimate, so a backup match is never pre-selected.
$fromKindwise = $provider === 'kindwise';
$strong = $fromKindwise && $top['probability'] >= .80 && ($top['probability'] - $second) >= .15;
$scanId = bin2hex(random_bytes(16));
try {
    $pdo->prepare('INSERT INTO plant_identification_events (id,user_id,image_count,kindwise_top_species,kindwise_probability,kindwise_candidates,gemini_species,gemini_confidence,auto_accepted) VALUES (?,?,?,?,?,?,?,?,?)')
        ->execute([$scanId, $user['id'], count($images), $fromKindwise ? $top['species'] : null, $fromKindwise ? $top['probability'] : null, json_encode($candidates),
            $fromKindwise ? null : $top['species'], $fromKindwise ? null : $top['probability'], 0]);
    $pdo->prepare("INSERT INTO ai_usage_events (user_id,operation,provider,success,confidence,estimated_cost_usd) VALUES (?, 'identify', ?, 1, ?, ?)")
        ->execute([$user['id'], $provider, $top['probability'], (float)(getenv($fromKindwise ? 'KINDWISE_COST_PER_SCAN_USD' : 'GEMINI_COST_PER_SCAN_USD') ?: 0)]);
    $pdo->prepare("INSERT INTO analytics_events (user_id,event_name,metadata) VALUES (?, 'plant_scan_succeeded', ?)")
        ->execute([$user['id'], json_encode(['provider' => $provider, 'image_count' => count($images), 'strong_match' => $strong, 'category' => $category, 'location_used' => !empty($context), 'quality' => $data['quality'] ?? []])]);
} catch (Throwable $error) {
    pnapana_write_application_log($pdo, 'error', 'identification_save_failed', 'Could not save plant identification.', (int)$user['id'], ['image_count' => count($images)], 503);
    http_response_code(503);
    echo json_encode(['status' => 'error', 'message' => 'Could not save this identification. Please try again.', 'reference_id' => pnapana_log_request_id()]);
    exit;
}
pnapana_log_user_activity($pdo, (int)$user['id'], 'plant_identification_completed', ['image_count' => count($images), 'strong_match' => $strong, 'candidate_count' => count($candidates)]);
pnapana_grant_scratch_card($pdo, (int)$user['id'], 'identify');
echo json_encode([
    'status' => 'success', 'scan_id' => $scanId, 'image_count' => count($images),
    'strong_match' => $strong, 'requires_confirmation' => true, 'providers_agree' => false, 'provider' => $provider,
    'identification' => ['species' => $top['species'], 'common_name' => $top['common_name'],
        'confidence' => $top['probability'] >= .75 ? 'high' : ($top['probability'] >= .45 ? 'medium' : 'low'),
        'confidence_score' => $top['probability'], 'description' => $top['description']],
    'candidates' => $candidates, 'alternatives' => array_slice($candidates, 1),
    'uncertain' => !$strong, 'care_plan' => null
]);
