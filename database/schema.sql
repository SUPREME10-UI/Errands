CREATE TABLE IF NOT EXISTS users (
  uid VARCHAR(255) PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'user',
  name VARCHAR(255),
  phone VARCHAR(100),
  address TEXT,
  profile_picture MEDIUMBLOB,
  profile_picture_mime VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS services (
  id VARCHAR(255) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  badge VARCHAR(100),
  desc_text TEXT,
  icon_name VARCHAR(100),
  base_price DECIMAL(10,2) DEFAULT 0,
  bullets JSON,
  workflow_config JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(255) PRIMARY KEY,
  category VARCHAR(255) NOT NULL,
  pickup_location TEXT,
  dropoff_location TEXT,
  service_details JSON,
  description TEXT,
  urgency VARCHAR(100),
  client_name VARCHAR(255),
  client_phone VARCHAR(100),
  client_email VARCHAR(255),
  user_id VARCHAR(255),
  status VARCHAR(100) DEFAULT 'Pending Assignment',
  rider_id VARCHAR(255),
  rider_name VARCHAR(255),
  rider_phone VARCHAR(100),
  rider_vehicle_type VARCHAR(100),
  rider_plate VARCHAR(100),
  rider_color VARCHAR(100),
  rider_latitude DOUBLE,
  rider_longitude DOUBLE,
  rider_location_updated_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contact_messages (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(100),
  subject VARCHAR(255),
  message TEXT,
  country_of_residence VARCHAR(255),
  service_category VARCHAR(255),
  preferred_date DATE,
  assignment_location TEXT,
  preferred_contact VARCHAR(50),
  privacy_consent BOOLEAN NOT NULL DEFAULT FALSE,
  rating TINYINT CHECK (rating BETWEEN 1 AND 5),
  status VARCHAR(50) DEFAULT 'unread',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chat_messages (
  id VARCHAR(255) PRIMARY KEY,
  order_id VARCHAR(255),
  `channel` VARCHAR(20) NOT NULL DEFAULT 'frontdesk',
  text TEXT NOT NULL,
  sender_name VARCHAR(255),
  sender_type VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chat_messages_order_channel_created (order_id, `channel`, created_at),
  CONSTRAINT chat_messages_order_fk
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS riders (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(100),
  vehicle_type VARCHAR(100),
  plate VARCHAR(100),
  color VARCHAR(100),
  status VARCHAR(100) DEFAULT 'active',
  staff_type VARCHAR(50) DEFAULT 'rider',
  ghana_card_number VARCHAR(20),
  profile_picture MEDIUMBLOB,
  profile_picture_mime VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS staff_chat_messages (
  id VARCHAR(255) PRIMARY KEY,
  staff_id VARCHAR(255) NOT NULL,
  sender_uid VARCHAR(255) NOT NULL,
  sender_name VARCHAR(255),
  sender_type VARCHAR(50) NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_staff_chat_messages_staff_created (staff_id, created_at),
  CONSTRAINT staff_chat_messages_staff_fk
    FOREIGN KEY (staff_id) REFERENCES riders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS staff_activity_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  staff_uid VARCHAR(255) NOT NULL,
  staff_id VARCHAR(255),
  staff_name VARCHAR(255) NOT NULL,
  staff_email VARCHAR(255),
  staff_type VARCHAR(50) NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  summary VARCHAR(500) NOT NULL,
  order_id VARCHAR(255),
  order_category VARCHAR(255),
  occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP NULL,
  duration_seconds INTEGER,
  session_id VARCHAR(255) UNIQUE,
  last_seen_at TIMESTAMP NULL
) ENGINE=InnoDB;
