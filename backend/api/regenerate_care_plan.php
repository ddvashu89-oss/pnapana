<?php
require_once __DIR__ . '/../cors.php';
pnapana_cors('POST, OPTIONS');
header('Content-Type: application/json');
header('Cache-Control: no-store');
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/../rate_limiter.php';
require_once __DIR__ . '/../plant_care_plan_helper.php';
$user = authenticate($pdo);
check_rate_limit('care_plan_refresh', 10, 3600);
$data = json_decode(file_get_contents('php://input'), true) ?: [];
$id = filter_var($data['plant_id'] ?? null, FILTER_VALIDATE_INT);
if (!$id || $id < 1) { http_response_code(400); echo json_encode(['status'=>'error','message'=>'Choose a valid plant.']); exit; }
$stmt = $pdo->prepare('SELECT species, setup_data FROM plants WHERE id=? AND user_id=?');
$stmt->execute([$id,$user['id']]);
$plant = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$plant) { http_response_code(404); echo json_encode(['status'=>'error','message'=>'Plant not found.']); exit; }
$setup = json_decode((string)$plant['setup_data'],true) ?: [];
$plan = pnapana_generate_care_plan($plant['species'],$setup,$pdo);
if ($plan === null) { http_response_code(503); echo json_encode(['status'=>'error','message'=>'A complete care plan is unavailable right now. Your existing plan has been kept. Please retry later.']); exit; }
try {
    // Reject a stale generation if the user changed the species or setup while it was running.
    $stmt = $pdo->prepare('UPDATE plants SET care_plan=?, light_requirement=?, water_requirement=?, humidity=?, native_region=?, pet_friendly=? WHERE id=? AND user_id=? AND species=? AND setup_data <=> ?');
    $stmt->execute([json_encode($plan),$plan['light']['detail'],$plan['water']['instructions'],$plan['humidity']['level'] ?? null,$plan['native_region'] ?? null,($plan['toxicity']['pet_friendly'] ?? null) === true ? 1 : 0,$id,$user['id'],$plant['species'],$plant['setup_data']]);
    if (!$stmt->rowCount()) { http_response_code(409); echo json_encode(['status'=>'error','message'=>'Plant details changed. Reload and generate the plan again.']); exit; }
    $saved = $pdo->prepare('SELECT * FROM plants WHERE id=? AND user_id=?');
    $saved->execute([$id, $user['id']]);
    echo json_encode(['status'=>'success','care_plan'=>$plan,'plant'=>pnapana_plant_care_view($saved->fetch(PDO::FETCH_ASSOC))]);
} catch (PDOException $e) { http_response_code(500); echo json_encode(['status'=>'error','message'=>'Could not save the updated plan. Please retry.']); }
