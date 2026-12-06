// Schema, safe to re-run. Add new columns via COLUMNS, not by editing a CREATE.

const TABLES = [
  `CREATE TABLE IF NOT EXISTS Users (
     user_id INT AUTO_INCREMENT PRIMARY KEY,
     username VARCHAR(64) NOT NULL,
     password VARCHAR(255) NOT NULL,
     name VARCHAR(64) NULL,
     dob DATE NULL,
     is_admin TINYINT(1) NOT NULL DEFAULT 0,
     grounded TINYINT(1) NOT NULL DEFAULT 0,
     internet_Enabled TINYINT(1) NOT NULL DEFAULT 1,
     Current_Internet_Status TINYINT(1) NOT NULL DEFAULT 0,
     extra_time_end TIMESTAMP NULL DEFAULT NULL,
     holiday_mode TINYINT(1) NOT NULL DEFAULT 0,
     override TINYINT(1) NOT NULL DEFAULT 0,
     unifi_wlan_id VARCHAR(64) NULL,
     unifi_wlan_name VARCHAR(64) NULL,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     UNIQUE KEY uniq_username (username)
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS Chores (
     chore_id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NOT NULL,
     chore_name VARCHAR(128) NOT NULL,
     time_of_day VARCHAR(16) NOT NULL,
     days VARCHAR(128) NOT NULL,
     is_holiday_required TINYINT(1) NOT NULL DEFAULT 0,
     is_enabled TINYINT(1) NOT NULL DEFAULT 1,
     INDEX (user_id)
   ) DEFAULT CHARSET=utf8mb4`,

  // Unique key so the generator can run every minute.
  `CREATE TABLE IF NOT EXISTS UserChores (
     user_chore_id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NOT NULL,
     chore_id INT NOT NULL,
     is_done TINYINT(1) NOT NULL DEFAULT 0,
     is_confirmed TINYINT(1) NOT NULL DEFAULT 0,
     date_assigned DATE NOT NULL,
     date_updated TIMESTAMP NULL DEFAULT NULL,
     UNIQUE KEY uniq_user_chore_day (user_id, chore_id, date_assigned),
     INDEX (date_assigned)
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS InternetSchedules (
     id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NOT NULL,
     day VARCHAR(16) NOT NULL,
     time_of_day VARCHAR(16) NOT NULL,
     start_time TIME NOT NULL,
     end_time TIME NOT NULL,
     holiday_start_time TIME NOT NULL,
     holiday_end_time TIME NOT NULL,
     UNIQUE KEY uniq_slot (user_id, day, time_of_day)
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS Queue (
     id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NOT NULL,
     user VARCHAR(64) NULL,
     task_type VARCHAR(32) NOT NULL,
     target_state TINYINT(1) NULL,
     status VARCHAR(16) NOT NULL DEFAULT 'pending',
     attempts INT NOT NULL DEFAULT 0,
     next_attempt_at TIMESTAMP NULL DEFAULT NULL,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     INDEX (status)
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS SystemSettings (
     name VARCHAR(64) PRIMARY KEY,
     Status TINYINT(1) NOT NULL DEFAULT 0,
     String VARCHAR(255) NULL
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS internet_automation_logs (
     id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NULL,
     datetime TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     data TEXT NULL,
     status TINYINT(1) NOT NULL DEFAULT 1,
     INDEX (datetime)
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS UserPreferences (
     user_id INT PRIMARY KEY,
     primary_color VARCHAR(16) NOT NULL DEFAULT '#000000',
     secondary_color VARCHAR(16) NOT NULL DEFAULT '#A9A9A9',
     accent_color VARCHAR(16) NOT NULL DEFAULT '#FF4500',
     background_color VARCHAR(16) NOT NULL DEFAULT '#F5F5F5',
     ui_theme VARCHAR(8) NOT NULL DEFAULT 'n',
     color_mode VARCHAR(8) NOT NULL DEFAULT 'auto'
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ActivityLog (
     id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NULL,
     kind VARCHAR(32) NOT NULL,
     text VARCHAR(255) NOT NULL,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     INDEX (created_at)
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS PushSubscriptions (
     id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NOT NULL,
     endpoint VARCHAR(700) NOT NULL,
     p256dh VARCHAR(255) NOT NULL,
     auth VARCHAR(255) NOT NULL,
     user_agent VARCHAR(255) NULL,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     UNIQUE KEY uniq_endpoint (endpoint(255)),
     INDEX (user_id)
   ) DEFAULT CHARSET=utf8mb4`,

  // Entities that switch a child's Wi-Fi. purpose leaves room for other uses.
  `CREATE TABLE IF NOT EXISTS UserEntities (
     user_id INT NOT NULL,
     purpose VARCHAR(16) NOT NULL DEFAULT 'wifi',
     entity_id VARCHAR(255) NOT NULL,
     PRIMARY KEY (user_id, purpose, entity_id)
   ) DEFAULT CHARSET=utf8mb4`,

  // A child's PC, unlocked by typing their PIN over VNC. Secrets are sealed (see sealed.js).
  `CREATE TABLE IF NOT EXISTS UserPcs (
     user_id INT PRIMARY KEY,
     host VARCHAR(255) NOT NULL,
     port INT NOT NULL DEFAULT 5900,
     vnc_password TEXT NULL,
     pin TEXT NULL,
     press_enter TINYINT(1) NOT NULL DEFAULT 0,
     lock_keys VARCHAR(16) NOT NULL DEFAULT 'win_l',
     lock_when_time_ends TINYINT(1) NOT NULL DEFAULT 1,
     locked_sensor VARCHAR(255) NULL,
     unlocked_at TIMESTAMP NULL DEFAULT NULL,
     unlocked_by_parent TINYINT(1) NOT NULL DEFAULT 0,
     lock_tries INT NOT NULL DEFAULT 0
   ) DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS NotificationPrefs (
     user_id INT PRIMARY KEY,
     prefs TEXT NOT NULL
   ) DEFAULT CHARSET=utf8mb4`,
];

// Columns added after a table was first released: [table, column, definition].
const COLUMNS = [];

// INSERT IGNORE keeps saved values.
const SETTINGS = () => [
  ["Registration", 0, null],
  ["InternetControlMethod", 0, process.env.SUPERVISOR_TOKEN || (process.env.HA_URL && process.env.HA_TOKEN) ? "homeassistant" : "none"],
];

async function addColumn(query, table, column, definition) {
  const [rows] = await query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  if (rows.length) return;
  try {
    await query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`Added ${table}.${column}`);
  } catch (e) {
    if (e?.code !== "ER_DUP_FIELDNAME") throw e;
  }
}

async function ensureSchema(query) {
  for (const sql of TABLES) await query(sql);
  for (const [table, column, def] of COLUMNS) await addColumn(query, table, column, def);
  for (const [name, status, str] of SETTINGS()) {
    await query("INSERT IGNORE INTO SystemSettings (name, Status, String) VALUES (?, ?, ?)", [name, status, str]);
  }
}

module.exports = { ensureSchema, addColumn };
