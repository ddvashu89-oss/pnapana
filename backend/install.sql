-- =====================================================================
--  Pnapana - complete database install
--
--  Import this ONE file through phpMyAdmin. It creates every table and
--  seeds the subscription plans and default settings.
--
--  It replaces the CLI migration scripts, which need SSH that most shared
--  cPanel plans do not provide.
--
--  Safe to re-run: every statement is guarded.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `app_settings` (
  `id` int(11) NOT NULL DEFAULT 1,
  `site_name` varchar(255) NOT NULL DEFAULT 'Pnapana',
  `support_email` varchar(255) NOT NULL DEFAULT 'support@pnapana.com',
  `allow_signups` tinyint(1) NOT NULL DEFAULT 1,
  `ai_scanning_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `community_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `maintenance_mode` tinyint(1) NOT NULL DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `upi_id` varchar(255) NOT NULL DEFAULT '',
  `upi_payee_name` varchar(255) NOT NULL DEFAULT 'Pnapana',
  `gemini_api_key` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `care_events` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `plant_id` int(11) DEFAULT NULL,
  `event_type` varchar(50) NOT NULL,
  `details` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `care_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `plant_id` int(11) NOT NULL,
  `action` varchar(255) NOT NULL,
  `log_date` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `plant_id` (`plant_id`),
  CONSTRAINT `care_logs_ibfk_1` FOREIGN KEY (`plant_id`) REFERENCES `plants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `community_posts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `plant_id` int(11) DEFAULT NULL,
  `plant_name` varchar(255) DEFAULT NULL,
  `caption` text NOT NULL,
  `image_url` mediumtext DEFAULT NULL,
  `likes_count` int(11) NOT NULL DEFAULT 0,
  `coins_earned` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `plant_id` (`plant_id`),
  CONSTRAINT `community_posts_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `community_posts_ibfk_2` FOREIGN KEY (`plant_id`) REFERENCES `plants` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `category` varchar(50) DEFAULT 'general',
  `subject` varchar(255) DEFAULT NULL,
  `message` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `requested_ip` varchar(45) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_token_hash` (`token_hash`),
  KEY `idx_resets_user` (`user_id`),
  CONSTRAINT `fk_resets_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `payment_requests` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `plan_id` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `reference` varchar(100) DEFAULT NULL COMMENT 'UPI transaction reference typed by the user',
  `screenshot_path` varchar(255) NOT NULL COMMENT 'Filename only; files live outside the web root',
  `status` varchar(20) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING / APPROVED / REJECTED / EXPIRED',
  `admin_note` text DEFAULT NULL,
  `submitted_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `verified_at` datetime DEFAULT NULL,
  `verified_by` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_payments_status` (`status`),
  KEY `idx_payments_user` (`user_id`),
  KEY `fk_payments_plan` (`plan_id`),
  KEY `fk_payments_verifier` (`verified_by`),
  CONSTRAINT `fk_payments_plan` FOREIGN KEY (`plan_id`) REFERENCES `subscription_plans` (`id`),
  CONSTRAINT `fk_payments_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_payments_verifier` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `plant_scans` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `plant_id` int(11) DEFAULT NULL,
  `image_url` mediumtext DEFAULT NULL,
  `ai_analysis` text DEFAULT NULL,
  `status` varchar(50) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `plants` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `species` varchar(255) NOT NULL,
  `image_url` mediumtext DEFAULT NULL,
  `status` varchar(50) DEFAULT 'Thriving',
  `status_color` varchar(50) DEFAULT 'green',
  `native_region` varchar(255) DEFAULT NULL,
  `light_requirement` varchar(255) DEFAULT NULL,
  `water_requirement` varchar(255) DEFAULT NULL,
  `humidity` varchar(255) DEFAULT NULL,
  `pet_friendly` tinyint(1) DEFAULT 0,
  `water_freq` int(11) DEFAULT 7,
  `light_req` varchar(50) DEFAULT 'Medium',
  `last_watered` datetime DEFAULT current_timestamp(),
  `care_plan` text DEFAULT NULL,
  `purchased_on` date DEFAULT NULL,
  `is_favorite` tinyint(1) NOT NULL DEFAULT 0,
  `placement` varchar(20) DEFAULT NULL,
  `setup_completed` tinyint(1) NOT NULL DEFAULT 0,
  `setup_completed_at` datetime DEFAULT NULL,
  `setup_data` longtext DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `plants_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `vacation_modes` (
  `user_id` int(11) NOT NULL,
  `enabled` tinyint(1) NOT NULL DEFAULT 0,
  `starts_on` date DEFAULT NULL,
  `ends_on` date DEFAULT NULL,
  `instructions` varchar(1000) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `vacation_modes_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `post_likes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `post_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_like` (`post_id`,`user_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `post_likes_ibfk_1` FOREIGN KEY (`post_id`) REFERENCES `community_posts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `post_likes_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `subscription_plans` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `code` varchar(30) NOT NULL,
  `name` varchar(100) NOT NULL,
  `price_inr` decimal(10,2) NOT NULL DEFAULT 0.00,
  `billing_days` int(11) NOT NULL DEFAULT 30,
  `max_plants` int(11) DEFAULT NULL COMMENT 'NULL means unlimited',
  `ai_diagnosis` tinyint(1) NOT NULL DEFAULT 0,
  `ai_chat` tinyint(1) NOT NULL DEFAULT 0,
  `weather_care` tinyint(1) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `subscriptions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `plan_id` int(11) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / EXPIRED / CANCELLED',
  `started_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `expires_at` datetime DEFAULT NULL COMMENT 'NULL means never expires (free tier)',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_subscriptions_user` (`user_id`),
  KEY `idx_subscriptions_status` (`status`),
  KEY `fk_subscriptions_plan` (`plan_id`),
  CONSTRAINT `fk_subscriptions_plan` FOREIGN KEY (`plan_id`) REFERENCES `subscription_plans` (`id`),
  CONSTRAINT `fk_subscriptions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `token` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `coins` int(11) NOT NULL DEFAULT 0,
  `is_admin` tinyint(1) NOT NULL DEFAULT 0,
  `customer_id` varchar(20) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `uniq_customer_id` (`customer_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `plant_journal_entries` (
  `id` int NOT NULL AUTO_INCREMENT, `user_id` int NOT NULL, `plant_id` int NOT NULL,
  `entry_type` varchar(30) NOT NULL DEFAULT 'growth', `title` varchar(120) NOT NULL,
  `notes` text DEFAULT NULL, `image_url` varchar(500) DEFAULT NULL, `height_cm` decimal(7,2) DEFAULT NULL,
  `compared_entry_id` int DEFAULT NULL, `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`), KEY `idx_journal_user_plant` (`user_id`,`plant_id`,`created_at`),
  CONSTRAINT `fk_journal_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_journal_plant` FOREIGN KEY (`plant_id`) REFERENCES `plants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_journal_compare` FOREIGN KEY (`compared_entry_id`) REFERENCES `plant_journal_entries` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `disease_cases` (
  `id` int NOT NULL AUTO_INCREMENT, `user_id` int NOT NULL, `plant_id` int NOT NULL,
  `diagnosis` varchar(255) NOT NULL, `treatment` text DEFAULT NULL, `initial_image_url` varchar(500) DEFAULT NULL,
  `follow_up_due_at` datetime NOT NULL, `follow_up_image_url` varchar(500) DEFAULT NULL,
  `follow_up_notes` text DEFAULT NULL, `followed_up_at` datetime DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'monitoring', `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`), KEY `idx_disease_due` (`user_id`,`status`,`follow_up_due_at`),
  CONSTRAINT `fk_disease_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_disease_plant` FOREIGN KEY (`plant_id`) REFERENCES `plants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `plant_care_profiles` (
  `plant_id` int NOT NULL, `user_id` int NOT NULL, `soil_type` varchar(120) DEFAULT NULL,
  `pot_size_cm` decimal(6,2) DEFAULT NULL, `pot_material` varchar(40) DEFAULT NULL, `has_drainage` tinyint(1) NOT NULL DEFAULT 1,
  `last_repotted_on` date DEFAULT NULL, `repot_interval_months` smallint DEFAULT 12, `next_repot_on` date DEFAULT NULL,
  `fertilizer_name` varchar(120) DEFAULT NULL, `fertilizer_interval_days` smallint DEFAULT 30,
  `last_fertilized_on` date DEFAULT NULL, `next_fertilizer_on` date DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`plant_id`), KEY `idx_care_profile_due` (`user_id`,`next_repot_on`,`next_fertilizer_on`),
  CONSTRAINT `fk_care_profile_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_care_profile_plant` FOREIGN KEY (`plant_id`) REFERENCES `plants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `caregiver_invites` (
  `id` int NOT NULL AUTO_INCREMENT, `owner_user_id` int NOT NULL, `caregiver_user_id` int NOT NULL,
  `starts_on` date NOT NULL, `ends_on` date NOT NULL, `status` varchar(20) NOT NULL DEFAULT 'pending',
  `message` varchar(500) DEFAULT NULL, `created_at` datetime NOT NULL DEFAULT current_timestamp(), `responded_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`), UNIQUE KEY `uniq_caregiver_trip` (`owner_user_id`,`caregiver_user_id`,`starts_on`,`ends_on`), KEY `idx_caregiver_inbox` (`caregiver_user_id`,`status`),
  CONSTRAINT `fk_caregiver_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_caregiver_user` FOREIGN KEY (`caregiver_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `caregiver_tasks` (
  `id` int NOT NULL AUTO_INCREMENT, `invite_id` int NOT NULL, `plant_id` int NOT NULL, `task_type` varchar(40) NOT NULL,
  `instructions` varchar(500) DEFAULT NULL, `due_on` date NOT NULL, `completed_at` datetime DEFAULT NULL, `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`), KEY `idx_caregiver_tasks_due` (`invite_id`,`due_on`,`completed_at`),
  CONSTRAINT `fk_caregiver_task_invite` FOREIGN KEY (`invite_id`) REFERENCES `caregiver_invites` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_caregiver_task_plant` FOREIGN KEY (`plant_id`) REFERENCES `plants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `analytics_events` (
  `id` bigint NOT NULL AUTO_INCREMENT, `user_id` int DEFAULT NULL, `event_name` varchar(80) NOT NULL,
  `metadata` text DEFAULT NULL, `created_at` datetime NOT NULL DEFAULT current_timestamp(), PRIMARY KEY (`id`),
  KEY `idx_analytics_name_date` (`event_name`,`created_at`), KEY `idx_analytics_user_date` (`user_id`,`created_at`),
  CONSTRAINT `fk_analytics_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ai_usage_events` (
  `id` bigint NOT NULL AUTO_INCREMENT, `user_id` int DEFAULT NULL, `operation` varchar(50) NOT NULL, `provider` varchar(30) NOT NULL,
  `success` tinyint(1) NOT NULL DEFAULT 1, `confidence` decimal(5,4) DEFAULT NULL, `estimated_cost_usd` decimal(12,6) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(), PRIMARY KEY (`id`), KEY `idx_ai_usage_date` (`created_at`,`operation`,`provider`),
  CONSTRAINT `fk_ai_usage_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `account_deletion_requests` (
  `id` int NOT NULL AUTO_INCREMENT, `user_id` int NOT NULL, `requested_at` datetime NOT NULL DEFAULT current_timestamp(),
  `scheduled_for` datetime NOT NULL, `cancelled_at` datetime DEFAULT NULL, `completed_at` datetime DEFAULT NULL, `status` varchar(20) NOT NULL DEFAULT 'pending',
  PRIMARY KEY (`id`), UNIQUE KEY `uniq_active_deletion_user` (`user_id`), KEY `idx_deletion_schedule` (`status`,`scheduled_for`),
  CONSTRAINT `fk_deletion_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `plant_identification_events` (
  `id` char(32) NOT NULL, `user_id` int NOT NULL, `image_count` tinyint unsigned NOT NULL,
  `kindwise_top_species` varchar(180) DEFAULT NULL, `kindwise_probability` decimal(7,6) DEFAULT NULL,
  `kindwise_candidates` longtext DEFAULT NULL, `gemini_species` varchar(180) DEFAULT NULL,
  `gemini_confidence` decimal(7,6) DEFAULT NULL, `providers_agree` tinyint(1) NOT NULL DEFAULT 0,
  `auto_accepted` tinyint(1) NOT NULL DEFAULT 0, `selected_species` varchar(180) DEFAULT NULL,
  `selected_common_name` varchar(180) DEFAULT NULL, `selected_probability` decimal(7,6) DEFAULT NULL,
  `corrected` tinyint(1) DEFAULT NULL, `confirmed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(), PRIMARY KEY (`id`),
  KEY `idx_identification_user_date` (`user_id`,`created_at`),
  KEY `idx_identification_corrections` (`corrected`,`created_at`),
  CONSTRAINT `fk_identification_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
--  Seed data
-- ---------------------------------------------------------------------

-- Subscription plans. Change the price here, not in code.
INSERT INTO subscription_plans (code, name, price_inr, billing_days, max_plants, ai_diagnosis, ai_chat, weather_care)
VALUES
    ('FREE',    'Free',    0.00,  0,  5,    0, 0, 0),
    ('PREMIUM', 'Premium', 1.00, 30, NULL, 1, 1, 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), max_plants = VALUES(max_plants), price_inr = VALUES(price_inr);

-- Default site settings. Set your UPI ID from Admin > Settings after logging in.
INSERT INTO app_settings (id) VALUES (1)
ON DUPLICATE KEY UPDATE id = id;

-- ---------------------------------------------------------------------
--  Backfill (harmless on a fresh install, useful when upgrading)
-- ---------------------------------------------------------------------

-- Human-facing customer IDs: PNP-<year>-<zero-padded id>
UPDATE users
   SET customer_id = CONCAT('PNP-', YEAR(created_at), '-', LPAD(id, 6, '0'))
 WHERE customer_id IS NULL;

-- Put every account without a subscription on the Free plan.
INSERT INTO subscriptions (user_id, plan_id, status, expires_at)
SELECT u.id, (SELECT id FROM subscription_plans WHERE code = 'FREE'), 'ACTIVE', NULL
  FROM users u
 WHERE NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = u.id);

-- No admin account is created here on purpose. Create yours through
-- setup_admin.php once, then delete that file. See DEPLOYMENT.md.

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
