const pool = require('../db');

async function test() {
  const lat = 40.7128;
  const lon = -74.0060;
  const query = `
    SELECT s.id, u.latitude, u.longitude,
      (6371 * acos(
        cos(radians(?)) * cos(radians(u.latitude)) *
        cos(radians(u.longitude) - radians(?)) +
        sin(radians(?)) * sin(radians(u.latitude))
      )) AS distance
    FROM services s
    JOIN users u ON s.provider_id = u.id
    LIMIT 10
  `;
  try {
    const [rows] = await pool.query(query, [lat, lon, lat]);
    console.log(rows);
    process.exit(0);
  } catch (err) {
    console.error('Error testing distance:', err.message || err);
    process.exit(1);
  }
}

test();
