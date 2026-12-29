<?php
require_once __DIR__ . '/../cors.php';
pnapana_cors('GET, POST, OPTIONS');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../scratch_cards_helper.php';
require_once __DIR__ . '/auth.php';

$user = authenticate($pdo);
$userId = (int)$user['id'];

try {
    pnapana_ensure_scratch_cards($pdo);

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        // Coin values stay on the server until a card is scratched.
        $stmt = $pdo->prepare('SELECT id, activity FROM reward_scratch_cards WHERE user_id = ? AND scratched_at IS NULL ORDER BY id DESC LIMIT 50');
        $stmt->execute([$userId]);
        echo json_encode(['status' => 'success', 'cards' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    $data = json_decode(file_get_contents('php://input'), true);
    $cardId = (int)($data['id'] ?? 0);

    $pdo->beginTransaction();
    // The scratched_at guard makes a card pay out once, even with parallel requests.
    $claim = $pdo->prepare('UPDATE reward_scratch_cards SET scratched_at = NOW() WHERE id = ? AND user_id = ? AND scratched_at IS NULL');
    $claim->execute([$cardId, $userId]);
    if ($claim->rowCount() !== 1) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode(['status' => 'error', 'message' => 'This card is not available.']);
        exit;
    }
    $stmt = $pdo->prepare('SELECT coins FROM reward_scratch_cards WHERE id = ?');
    $stmt->execute([$cardId]);
    $coins = (int)$stmt->fetchColumn();
    $pdo->prepare('UPDATE users SET coins = coins + ? WHERE id = ?')->execute([$coins, $userId]);
    $stmt = $pdo->prepare('SELECT coins FROM users WHERE id = ?');
    $stmt->execute([$userId]);
    $balance = (int)$stmt->fetchColumn();
    $pdo->commit();

    echo json_encode(['status' => 'success', 'coins' => $coins, 'balance' => $balance]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('scratch_cards error: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Something went wrong. Please try again.']);
}
