<?php
// Scratch card rewards. A successful activity earns one card per activity type
// per day; the coins are chosen here and paid only when the card is scratched.

function pnapana_ensure_scratch_cards(PDO $pdo): void {
    $pdo->exec("CREATE TABLE IF NOT EXISTS reward_scratch_cards (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        activity VARCHAR(30) NOT NULL,
        earned_on DATE NOT NULL,
        coins SMALLINT UNSIGNED NOT NULL,
        scratched_at DATETIME DEFAULT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_scratch_daily (user_id, activity, earned_on),
        CONSTRAINT fk_scratch_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

function pnapana_scratch_coins(): int {
    $roll = random_int(1, 100);
    if ($roll <= 70) return random_int(5, 15);
    if ($roll <= 95) return random_int(16, 30);
    return random_int(31, 50);
}

/** Never throws: a reward problem must not fail the activity that earned it. */
function pnapana_grant_scratch_card(PDO $pdo, int $userId, string $activity): void {
    try {
        $insert = function () use ($pdo, $userId, $activity) {
            $pdo->prepare('INSERT IGNORE INTO reward_scratch_cards (user_id, activity, earned_on, coins) VALUES (?, ?, ?, ?)')
                ->execute([$userId, $activity, date('Y-m-d'), pnapana_scratch_coins()]);
        };
        try {
            $insert();
        } catch (PDOException $missing) {
            if ($missing->getCode() !== '42S02') throw $missing;
            pnapana_ensure_scratch_cards($pdo);
            $insert();
        }
    } catch (Throwable $e) {
        error_log('Scratch card could not be granted: ' . $e->getMessage());
    }
}
