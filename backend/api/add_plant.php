<?php
require_once __DIR__ . '/../cors.php';
pnapana_cors('POST, OPTIONS');
header('Content-Type: application/json');

require_once '../db.php';
require_once '../account_helper.php';
require_once '../plant_setup_helper.php';
require_once '../gemini_helper.php';
require_once '../care_weather_helper.php';
require_once '../activity_logger.php';
require_once '../botanical_catalog.php';
require_once '../plant_care_plan_helper.php';
require_once '../kindwise_helper.php';
require_once __DIR__ . '/../scratch_cards_helper.php';
require_once 'auth.php';

// Authenticate user using token
$user = authenticate($pdo);
$user_id = $user['id'];

// Get POST body
$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['name']) || !isset($data['species'])) {
    echo json_encode(["status" => "error", "message" => "Missing required fields"]);
    exit();
}

try {
    $setup = pnapana_normalize_plant_setup($data['setup'] ?? null);
} catch (InvalidArgumentException $e) {
    http_response_code(400);
    echo json_encode(["status" => "error", "code" => "SETUP_REQUIRED", "message" => $e->getMessage()]);
    exit();
}

// Enforce the plant allowance of the user's current plan. max_plants NULL
// means unlimited, which is what the paid tier grants.
$plan = get_active_plan($pdo, $user_id);
$maxPlants = ($plan && array_key_exists('max_plants', $plan)) ? $plan['max_plants'] : 5;
if ($maxPlants !== null) {
    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM plants WHERE user_id = ?");
    $countStmt->execute([$user_id]);
    $currentCount = (int)$countStmt->fetchColumn();
    if ($currentCount >= (int)$maxPlants) {
        http_response_code(402);
        echo json_encode([
            "status" => "error",
            "code" => "PLAN_LIMIT_REACHED",
            "message" => "Your " . ($plan['name'] ?? 'Free') . " plan covers " . $maxPlants
                . " plants. Upgrade to Premium to add more.",
            "limit" => (int)$maxPlants,
            "current_count" => $currentCount
        ]);
        exit();
    }
}

$setup['moisture_checked_at'] = $setup['moisture_level'] !== 'not-sure' ? date(DATE_ATOM) : null;
$name = $data['name'];
$species = $data['species'];
$image_url = isset($data['image_url']) && !empty($data['image_url']) ? $data['image_url'] : 'https://images.unsplash.com/photo-1485955900006-10f4d324d411';
if (is_string($image_url) && str_starts_with($image_url, 'data:') && kindwise_image_payload($image_url) === null) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'This plant photo is damaged or unsupported. Please upload a fresh photo.']);
    exit;
}

$water_freq = $setup['soil_check_days'];
$light_req = $setup['light'];

$location = is_array($data['weather_location'] ?? null) ? $data['weather_location'] : [];
$latitude = filter_var($location['lat'] ?? null, FILTER_VALIDATE_FLOAT);
$longitude = filter_var($location['lon'] ?? null, FILTER_VALIDATE_FLOAT);
$weather = null;
$weatherAvailable = false;
$city = mb_substr(trim((string)($location['city'] ?? 'your area')), 0, 100);
if ($latitude !== false && $longitude !== false && $latitude !== null && $longitude !== null) {
    $weather = pnapana_care_weather_context((float)$latitude, (float)$longitude);
    $weatherAvailable = is_array($weather);
}
// Baseline species requirements are kept separate from live daily weather guidance.
$plan = pnapana_generate_care_plan($species, $setup, $pdo);
if ($plan === null) {
    http_response_code(503);
    echo json_encode(['status'=>'error','message'=>'The plant is identified, but a complete care plan could not be generated. Please retry; no incomplete plan has been saved.']);
    exit;
}
$native_region = $plan['native_region'] ?? null;
$light_requirement = $plan['light']['detail'] ?? null;
$water_requirement = $plan['water']['instructions'] ?? null;
$humidity = $plan['humidity']['level'] ?? null;
$pet_friendly = !empty($plan['toxicity']['pet_friendly']) ? 1 : 0;
$care_plan = json_encode($plan);
// Keep the confirmed soil-check reminder; the species interval is only baseline guidance.
$water_freq = $setup['soil_check_days'];
$light_req = $plan['light']['level'] ?? $light_req;
$purchased_on = isset($data['purchased_on']) && $data['purchased_on'] !== '' ? $data['purchased_on'] : null;
$placement = $setup['placement'];
$parsedPurchaseDate = $purchased_on === null ? null : DateTime::createFromFormat('!Y-m-d', $purchased_on);
if ($purchased_on !== null && (!$parsedPurchaseDate || $parsedPurchaseDate->format('Y-m-d') !== $purchased_on || $purchased_on > date('Y-m-d'))) {
    echo json_encode(["status" => "error", "message" => "Choose a valid purchase date."]);
    exit();
}
if ($care_plan === false) {
    $care_plan = null;
}

try {
    $pdo->beginTransaction();
    $stmt = $pdo->prepare("INSERT INTO plants (user_id, name, species, image_url, water_freq, light_req,
        native_region, light_requirement, water_requirement, humidity, pet_friendly, care_plan, purchased_on, placement,
        setup_completed, setup_completed_at, setup_data, last_watered)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), ?, ?)");
    $lastWatered = pnapana_setup_last_watered_at($setup['last_watered']);
    $stmt->execute([$user_id, $name, $species, $image_url, $water_freq, $light_req,
        $native_region, $light_requirement, $water_requirement, $humidity, $pet_friendly, $care_plan, $purchased_on, $placement,
        json_encode($setup), $lastWatered]);

    $plant_id = $pdo->lastInsertId();
    $eventStmt = $pdo->prepare("INSERT INTO care_events (user_id, plant_id, event_type) VALUES (?, ?, 'add_plant')");
    $eventStmt->execute([$user_id, $plant_id]);
    $pdo->commit();
    pnapana_log_user_activity($pdo, (int)$user_id, $weatherAvailable ? 'weather_aware_care_plan_created' : 'baseline_care_plan_created', ['plant_id' => (int)$plant_id, 'weather_city' => $city]);

    pnapana_grant_scratch_card($pdo, (int)$user['id'], 'add_plant');
    echo json_encode([
        "status" => "success", 
        "message" => "Plant added successfully",
        "plant_id" => $plant_id,
        "care_plan" => $plan,
        "care_plan_complete" => true,
        "weather_available" => $weatherAvailable
    ]);
} catch(PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    // Log the detail for the operator; never expose schema internals to the client.
    error_log("add_plant error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Something went wrong. Please try again."]);
}
?>
