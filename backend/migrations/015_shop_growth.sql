-- Garden Shop growth: additive only. Requires 014_shop.sql. Never drops or rewrites data.
ALTER TABLE shop_products ADD COLUMN gallery TEXT NULL;
ALTER TABLE shop_products ADD COLUMN featured TINYINT NOT NULL DEFAULT 0;
ALTER TABLE shop_products ADD COLUMN tags VARCHAR(240) NOT NULL DEFAULT '';
ALTER TABLE shop_products ADD COLUMN pairs VARCHAR(400) NOT NULL DEFAULT '';
ALTER TABLE shop_products ADD COLUMN care VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE shop_products ADD COLUMN created_at TIMESTAMP NULL DEFAULT NULL;

-- Test orders never touch real inventory, coupons, fulfilment or revenue reports.
ALTER TABLE shop_orders ADD COLUMN is_test TINYINT NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS shop_returns (
 id INT AUTO_INCREMENT PRIMARY KEY,
 order_ref CHAR(24) NOT NULL,
 user_id INT NOT NULL,
 reason VARCHAR(40) NOT NULL,
 details VARCHAR(500) NOT NULL DEFAULT '',
 state VARCHAR(16) NOT NULL DEFAULT 'requested',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE (order_ref),
 INDEX shop_return_state (state,created_at),
 FOREIGN KEY (order_ref) REFERENCES shop_orders(reference),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS shop_stock_alerts (
 user_id INT NOT NULL,
 sku VARCHAR(96) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id,sku),
 INDEX shop_alert_sku (sku),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS shop_recent (
 user_id INT NOT NULL,
 slug VARCHAR(80) NOT NULL,
 viewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id,slug),
 INDEX shop_recent_time (user_id,viewed_at),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS shop_settings (
 name VARCHAR(40) PRIMARY KEY,
 value VARCHAR(2000) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per set of AI-suggested products shown to a customer, for conversion reports.
CREATE TABLE IF NOT EXISTS shop_ai_events (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 user_id INT NULL,
 source VARCHAR(16) NOT NULL,
 slugs VARCHAR(400) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX shop_ai_time (created_at),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO shop_schema (version) SELECT 15 WHERE NOT EXISTS (SELECT 1 FROM shop_schema WHERE version = 15);
