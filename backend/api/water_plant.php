<?php
require_once __DIR__ . '/../cors.php';
pnapana_cors('POST, OPTIONS');
header('Content-Type: application/json');

require_once '../db.php';
require_once __DIR__ . '/../scratch_cards_helper.php';
require_once __DIR__ . '/../garden_helper.php';
require_once 'auth.php';

$user = authenticate($pdo);
$user_id = $user['id'];

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['id'])) {
    echo json_encode(["status" => "error", "message" => "Plant ID is required"]);
    exit();
}

$plant_id = $data['id'];

try {
    $ownerStmt = $pdo->prepare("SELECT id FROM plants WHERE id = ? AND user_id = ?");
    $ownerStmt->execute([$plant_id, $user_id]);
    if (!$ownerStmt->fetchColumn()) {
        http_response_code(404);
        echo json_encode(["status" => "error", "message" => "Plant not found in your garden."]);
        exit();
    }
    $stmt = $pdo->prepare("UPDATE plants SET last_watered = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?");
    $stmt->execute([$plant_id, $user_id]);

    $eventStmt = $pdo->prepare("INSERT INTO care_events (user_id, plant_id, event_type, details) VALUES (?, ?, 'water', ?)");
    $eventStmt->execute([$user_id, $plant_id, null]);

    pnapana_garden_watered($pdo, (int)$plant_id);
    pnapana_grant_scratch_card($pdo, (int)$user['id'], 'water_plant');
    echo json_encode([
        "status" => "success",
        "message" => "Plant watered successfully!"
    ]);
} catch(PDOException $e) {
    // Log the detail for the operator; never expose schema internals to the client.
    error_log("water_plant error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Something went wrong. Please try again."]);
}
?>
