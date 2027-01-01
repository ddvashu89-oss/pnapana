-- 017: My Garden, Community threads and Pnapana Grove.
-- Only adds columns and tables: nothing is removed or rewritten, and the site
-- that is live before this runs keeps working after it.
-- Portable to MySQL 5.7+ / MariaDB and safe to import again.

-- 1. New columns on existing tables -----------------------------------------

SET @pnapana_sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'plants' AND COLUMN_NAME = 'space_id') = 0,
  'ALTER TABLE plants ADD COLUMN catalog_id SMALLINT DEFAULT NULL, ADD COLUMN space_id INT DEFAULT NULL, ADD COLUMN care_notes VARCHAR(500) DEFAULT NULL, ADD COLUMN assigned_to VARCHAR(40) DEFAULT NULL, ADD COLUMN open_issue VARCHAR(80) DEFAULT NULL',
  'SELECT ''plants already updated'''
);
PREPARE pnapana_migration FROM @pnapana_sql;
EXECUTE pnapana_migration;
DEALLOCATE PREPARE pnapana_migration;

SET @pnapana_sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'care_events' AND COLUMN_NAME = 'happened_on') = 0,
  'ALTER TABLE care_events ADD COLUMN happened_on DATE DEFAULT NULL, ADD COLUMN task VARCHAR(12) DEFAULT NULL, ADD COLUMN outcome VARCHAR(12) DEFAULT NULL, ADD COLUMN title VARCHAR(80) DEFAULT NULL, ADD COLUMN note VARCHAR(700) DEFAULT NULL, ADD COLUMN by_name VARCHAR(255) DEFAULT NULL, ADD COLUMN photo_url VARCHAR(500) DEFAULT NULL, ADD KEY idx_care_events_garden (user_id, plant_id, created_at)',
  'SELECT ''care_events already updated'''
);
PREPARE pnapana_migration FROM @pnapana_sql;
EXECUTE pnapana_migration;
DEALLOCATE PREPARE pnapana_migration;

SET @pnapana_sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'plant_journal_entries' AND COLUMN_NAME = 'by_name') = 0,
  'ALTER TABLE plant_journal_entries ADD COLUMN by_name VARCHAR(255) DEFAULT NULL',
  'SELECT ''plant_journal_entries already updated'''
);
PREPARE pnapana_migration FROM @pnapana_sql;
EXECUTE pnapana_migration;
DEALLOCATE PREPARE pnapana_migration;

SET @pnapana_sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vacation_modes' AND COLUMN_NAME = 'caretaker') = 0,
  'ALTER TABLE vacation_modes ADD COLUMN caretaker VARCHAR(40) DEFAULT NULL',
  'SELECT ''vacation_modes already updated'''
);
PREPARE pnapana_migration FROM @pnapana_sql;
EXECUTE pnapana_migration;
DEALLOCATE PREPARE pnapana_migration;

SET @pnapana_sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'community_posts' AND COLUMN_NAME = 'topic') = 0,
  'ALTER TABLE community_posts ADD COLUMN topic TINYINT UNSIGNED NOT NULL DEFAULT 0, ADD COLUMN title VARCHAR(120) DEFAULT NULL',
  'SELECT ''community_posts already updated'''
);
PREPARE pnapana_migration FROM @pnapana_sql;
EXECUTE pnapana_migration;
DEALLOCATE PREPARE pnapana_migration;

SET @pnapana_sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'post_likes' AND COLUMN_NAME = 'downvoted') = 0,
  'ALTER TABLE post_likes ADD COLUMN downvoted TINYINT(1) NOT NULL DEFAULT 0',
  'SELECT ''post_likes already updated'''
);
PREPARE pnapana_migration FROM @pnapana_sql;
EXECUTE pnapana_migration;
DEALLOCATE PREPARE pnapana_migration;

-- 2. My Garden ----------------------------------------------------------------

-- One row per person: reminder settings, Grove theme and best scores.
CREATE TABLE IF NOT EXISTS garden_profiles (
  user_id INT NOT NULL PRIMARY KEY,
  active_member_id INT NOT NULL DEFAULT 0,
  reminder_time CHAR(5) NOT NULL DEFAULT '08:30',
  reminder_alerts TINYINT(1) NOT NULL DEFAULT 1,
  theme VARCHAR(12) NOT NULL DEFAULT 'day',
  unlocked_themes VARCHAR(80) NOT NULL DEFAULT 'day',
  best_pairs SMALLINT UNSIGNED DEFAULT NULL,
  best_tiles SMALLINT UNSIGNED DEFAULT NULL,
  show_in_league TINYINT(1) NOT NULL DEFAULT 1,
  last_undo LONGTEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_garden_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Rooms and balconies with their light and exposure.
CREATE TABLE IF NOT EXISTS garden_spaces (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(40) NOT NULL,
  light VARCHAR(10) NOT NULL DEFAULT 'filtered',
  sun_hours VARCHAR(20) NOT NULL DEFAULT 'Under 1 hour',
  direction VARCHAR(12) NOT NULL DEFAULT 'Not sure',
  exposure VARCHAR(16) NOT NULL DEFAULT 'Indoors',
  airflow VARCHAR(20) NOT NULL DEFAULT 'Natural',
  UNIQUE KEY uniq_garden_space (user_id, name),
  CONSTRAINT fk_garden_space_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Household names used when logging care. These are labels, not logins.
CREATE TABLE IF NOT EXISTS garden_members (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(40) NOT NULL,
  UNIQUE KEY uniq_garden_member (user_id, name),
  CONSTRAINT fk_garden_member_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Next date for each routine: soil, leaves, turn, review.
CREATE TABLE IF NOT EXISTS plant_schedules (
  plant_id INT NOT NULL,
  task VARCHAR(12) NOT NULL,
  next_on DATE NOT NULL,
  PRIMARY KEY (plant_id, task),
  CONSTRAINT fk_plant_schedule_plant FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Saved plants from the Explore library.
CREATE TABLE IF NOT EXISTS garden_favorites (
  user_id INT NOT NULL,
  catalog_id SMALLINT NOT NULL,
  PRIMARY KEY (user_id, catalog_id),
  CONSTRAINT fk_garden_favorite_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Community ------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS community_replies (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  user_id INT NOT NULL,
  parent_id INT DEFAULT NULL,
  body VARCHAR(1000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_reply_post (post_id, id),
  CONSTRAINT fk_reply_post FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_reply_parent FOREIGN KEY (parent_id) REFERENCES community_replies(id) ON DELETE CASCADE,
  CONSTRAINT fk_reply_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_saved_posts (
  user_id INT NOT NULL,
  post_id INT NOT NULL,
  PRIMARY KEY (user_id, post_id),
  CONSTRAINT fk_saved_post_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_post_post FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_topic_follows (
  user_id INT NOT NULL,
  topic TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, topic),
  CONSTRAINT fk_topic_follow_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Pnapana Grove ----------------------------------------------------------------

-- One award per activity per day. The points themselves are users.coins.
CREATE TABLE IF NOT EXISTS garden_rewards (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  earned_on DATE NOT NULL,
  code VARCHAR(20) NOT NULL,
  points SMALLINT UNSIGNED NOT NULL,
  UNIQUE KEY uniq_garden_reward (user_id, earned_on, code),
  KEY idx_garden_reward_week (earned_on, user_id),
  CONSTRAINT fk_garden_reward_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS garden_stamps (
  user_id INT NOT NULL,
  catalog_id SMALLINT NOT NULL,
  earned_on DATE NOT NULL,
  PRIMARY KEY (user_id, catalog_id),
  CONSTRAINT fk_garden_stamp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
