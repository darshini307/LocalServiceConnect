const pool = require('../db');

async function setLocations() {
  const updates = [
    { id: 1, lat: 40.7128, lon: -74.0060 },
    { id: 2, lat: 40.6782, lon: -73.9442 },
    { id: 3, lat: 40.7282, lon: -73.7949 },
    { id: 4, lat: 40.7831, lon: -73.9712 },
    { id: 5, lat: 40.8448, lon: -73.8648 },
    { id: 6, lat: 40.5795, lon: -74.1502 },
    { id: 7, lat: 40.7831, lon: -73.9712 }
  ];
  try {
    for (const u of updates) {
      await pool.query('UPDATE users SET latitude = ?, longitude = ? WHERE id = ?', [u.lat, u.lon, u.id]);
    }
    console.log('User locations updated.');
    process.exit(0);
  } catch (err) {
    console.error('Error updating user locations:', err.message || err);
    process.exit(1);
  }
}

setLocations();
