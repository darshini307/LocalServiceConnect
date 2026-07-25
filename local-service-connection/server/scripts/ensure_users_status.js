const pool = require('../db');

async function ensureStatusColumn() {
  try {
    const [rows] = await pool.query(`
      SELECT COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'status'
    `);
    if (rows.length === 0) {
      console.log('Adding status column to users table...');
      await pool.query(`ALTER TABLE users ADD COLUMN status ENUM('available','busy','offline') NOT NULL DEFAULT 'available'`);
      console.log('status column added.');
    } else {
      console.log('status column already exists.');
    }
    process.exit(0);
  } catch (err) {
    console.error('Error ensuring status column:', err.message || err);
    process.exit(1);
  }
}

ensureStatusColumn();
