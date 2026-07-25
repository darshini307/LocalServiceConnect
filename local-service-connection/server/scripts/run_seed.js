const fs = require('fs');
const path = require('path');
const pool = require('../db');

async function runSeed() {
  try {
    // First ensure schema is applied
    const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
    const schemaParts = schemaSql.split(/;\s*\n/);
    for (let p of schemaParts) {
      p = p.trim();
      if (!p) continue;
      try {
        await pool.query(p);
      } catch (err) {
        // Ignore already exists errors
        if (err && (err.code === 'ER_TABLE_EXISTS_ERROR' || err.errno === 1050)) {
          continue;
        }
        throw err;
      }
    }

    const sql = fs.readFileSync(path.join(__dirname, '..', 'seed_data.sql'), 'utf8');
    // Remove USE statements and split on semicolons
    const cleaned = sql.replace(/USE\s+[^;]+;/gi, '');
    const parts = cleaned.split(/;\s*\n/);
    for (let p of parts) {
      p = p.trim();
      if (!p) continue;
      try {
        await pool.query(p);
      } catch (err) {
        // Ignore duplicate entry errors so seeding is idempotent
        if (err && err.code === 'ER_DUP_ENTRY') {
          console.log('Skipping duplicate entry during seed.');
          continue;
        }
        throw err;
      }
    }
    console.log('Seed data applied successfully.');
    process.exit(0);
  } catch (err) {
    console.error('Error applying seed:', err.message || err);
    process.exit(1);
  }
}

runSeed();
