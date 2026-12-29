<?php
require_once __DIR__ . '/../cors.php';
pnapana_cors('POST, OPTIONS');
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . '/../db.php';
if (file_exists(__DIR__ . '/../config.php')) {
    require_once __DIR__ . '/../config.php';
}
require_once __DIR__ . '/../gemini_helper.php';
require_once __DIR__ . '/../kindwise_helper.php';
require_once __DIR__ . '/../botanical_catalog.php';
require_once __DIR__ . '/../growth_schema.php';
require_once __DIR__ . '/../rate_limiter.php';
require_once __DIR__ . '/../scratch_cards_helper.php';
require_once __DIR__ . '/auth.php';

$user = authenticate($pdo);
pnapana_ensure_growth_schema($pdo);
check_rate_limit('plant_identification', 60, 3600);

$rawInput = file_get_contents('php://input');
if (empty($rawInput) && php_sapi_name() === 'cli') {
    $rawInput = file_get_contents('php://stdin');
}
$data = json_decode($rawInput, true) ?? [];

// Support multiple ways image can be passed across mobile/web frontends
$imageBase64 = null;
if (!empty($data['image_base64'])) {
    $imageBase64 = $data['image_base64'];
} elseif (!empty($data['images']) && is_array($data['images'])) {
    if (isset($data['images'][0]['image_base64'])) {
        $imageBase64 = $data['images'][0]['image_base64'];
    } elseif (is_string($data['images'][0])) {
        $imageBase64 = $data['images'][0];
    }
} elseif (!empty($data['image'])) {
    $imageBase64 = $data['image'];
} elseif (!empty($data['image_url']) && strpos($data['image_url'], 'data:image') === 0) {
    $imageBase64 = $data['image_url'];
}

if (empty($imageBase64)) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Image is required."]);
    exit;
}

try {
    $pdo->prepare("INSERT INTO analytics_events (user_id, event_name) VALUES (?, 'plant_scan_attempted')")->execute([$user['id']]);
} catch (Throwable $ignored) {}

$hint = trim($data['hint'] ?? $data['name'] ?? '');
$lang = strtolower(trim($data['lang'] ?? 'en'));
$metrics = $data['metrics'] ?? null;

// Use Kindwise as the primary identifier when configured. Gemini remains useful
// for the richer care plan this endpoint returns, but cannot override the species.
$kindwiseMatch = null;
$kindwiseResponse = kindwise_identify($imageBase64, $lang);
if (!empty($kindwiseResponse['ok'])) {
    $parsedIdentification = kindwise_top_identification($kindwiseResponse['data']);
    if (empty($parsedIdentification['is_plant'])) {
        http_response_code(422);
        echo json_encode(["status" => "error", "message" => "That doesn't look like a plant. Try a clearer photo."]);
        exit;
    }
    $kindwiseMatch = $parsedIdentification['suggestion'] ?? null;
}

$prompt = "You are an expert botanist. Identify the plant in this photo and provide a complete care plan. "
    . (!empty($kindwiseMatch['species']) ? "Kindwise's plant-identification API identified this as '{$kindwiseMatch['species']}' (common name '{$kindwiseMatch['common_name']}'). Treat that identity as authoritative; do not substitute another species. Focus on a reliable species-specific care plan. " : "")
    . (!empty($hint) ? "The user suggests this plant may be: '$hint'. Verify and prioritize if accurate. " : "")
    . "Respond with ONLY a JSON object matching exactly this shape (no markdown, no commentary): "
    . '{"is_plant": boolean, "species": string, "common_name": string, "confidence": "high"|"medium"|"low", '
    . '"description": string, "care_plan": {"native_region": string, '
    . '"light": {"level": "High"|"Medium"|"Low", "detail": string}, '
    . '"water": {"frequency_days": number, "instructions": string}, '
    . '"humidity": {"level": "High"|"Medium"|"Low", "detail": string}, '
    . '"soil": string, "temperature": string, "fertilizing": string, "pruning": string, '
    . '"toxicity": {"pet_friendly": boolean, "detail": string}, '
    . '"common_issues": [{"issue": string, "solution": string}]}}. '
    . "If the image does not clearly show a plant, set is_plant to false and leave other fields as best-effort or empty strings.";

$activeKey = pnapana_shared_gemini_key($pdo);

$result = null;

if (!empty($activeKey)) {
    $result = gemini_vision_json_call($imageBase64, $prompt, $activeKey);
}

// If AI determined it is explicitly not a plant and no hint was provided
if ($result !== null && isset($result['is_plant']) && $result['is_plant'] === false && empty($hint)) {
    http_response_code(422);
    echo json_encode(["status" => "error", "message" => "That doesn't look like a plant. Try a clearer photo."]);
    exit;
}

// If AI vision failed, was unconfigured, or returned an incomplete shape, seamlessly use the botanical classifier
if ($result === null || empty($result['species']) || !isset($result['care_plan'])) {
    $result = identify_plant_fallback($imageBase64, $hint, $lang, $metrics);
}

if ($kindwiseMatch !== null) {
    $result['is_plant'] = true;
    $result['species'] = $kindwiseMatch['species'];
    $result['common_name'] = $kindwiseMatch['common_name'];
    $result['confidence'] = $kindwiseMatch['confidence'];
    if (empty($result['description'])) {
        $result['description'] = $kindwiseMatch['description'];
    }
    $result['alternatives'] = [];
    foreach (($kindwiseResponse['data']['result']['classification']['suggestions'] ?? []) as $alternative) {
        if (!is_array($alternative) || empty($alternative['name']) || $alternative['name'] === $kindwiseMatch['species']) continue;
        $alternativeNames = $alternative['details']['common_names'] ?? [];
        $result['alternatives'][] = [
            'species' => $alternative['name'],
            'common_name' => is_array($alternativeNames) ? ($alternativeNames[0] ?? $alternative['name']) : $alternative['name']
        ];
        if (count($result['alternatives']) >= 3) break;
    }
}

// Log care event for user streak and activity tracking
try {
    $eventStmt = $pdo->prepare("INSERT INTO care_events (user_id, plant_id, event_type) VALUES (?, NULL, 'ai_scan')");
    $eventStmt->execute([$user['id']]);
    $provider = $kindwiseMatch !== null && !empty($activeKey) ? 'kindwise+gemini' : ($kindwiseMatch !== null ? 'kindwise' : (!empty($activeKey) ? 'gemini' : 'fallback'));
    $confidenceMap = ['high' => 0.9, 'medium' => 0.65, 'low' => 0.35];
    $confidenceValue = is_numeric($result['confidence'] ?? null) ? (float)$result['confidence'] : ($confidenceMap[$result['confidence'] ?? ''] ?? null);
    $kindwiseCost = (float)(getenv('KINDWISE_COST_PER_SCAN_USD') ?: 0);
    $geminiCost = (float)(getenv('GEMINI_COST_PER_SCAN_USD') ?: 0);
    $estimatedCost = ($kindwiseMatch !== null ? $kindwiseCost : 0) + (!empty($activeKey) ? $geminiCost : 0);
    $pdo->prepare("INSERT INTO ai_usage_events (user_id, operation, provider, success, confidence, estimated_cost_usd) VALUES (?, 'identify', ?, 1, ?, ?)")->execute([$user['id'], $provider, $confidenceValue, $estimatedCost]);
    $pdo->prepare("INSERT INTO analytics_events (user_id, event_name, metadata) VALUES (?, 'plant_scan_succeeded', ?)")->execute([$user['id'], json_encode(['provider' => $provider])]);
} catch (Exception $e) {
    // Continue even if logging fails
}

pnapana_grant_scratch_card($pdo, (int)$user['id'], 'identify');
echo json_encode([
    "status" => "success",
    "identification" => [
        "species" => $result['species'] ?? '',
        "common_name" => $result['common_name'] ?? ($result['species'] ?? ''),
        "confidence" => $result['confidence'] ?? 'high',
        "description" => $result['description'] ?? ''
    ],
    "care_plan" => $result['care_plan'] ?? [],
    "alternatives" => $result['alternatives'] ?? [],
    "uncertain" => !empty($result['uncertain']),
    "hint_applied" => !empty($result['hint_applied'])
]);
