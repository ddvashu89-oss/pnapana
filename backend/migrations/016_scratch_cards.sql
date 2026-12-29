-- Scratch card rewards. The app also creates this table on first use.
CREATE TABLE IF NOT EXISTS reward_scratch_cards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    activity VARCHAR(30) NOT NULL,
    earned_on DATE NOT NULL,
    coins SMALLINT UNSIGNED NOT NULL,
    scratched_at DATETIME DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_scratch_daily (user_id, activity, earned_on),
    CONSTRAINT fk_scratch_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
