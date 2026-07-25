const pool = require('../db');

async function addFutureBookings() {
  const bookings = [
    // seeker_id, provider_id, service_id, status, daysFromNow
    [1, 2, 1, 'pending', 2],
    [1, 3, 3, 'accepted', 5],
    [1, 7, 8, 'pending', 1],
    [1, 5, 6, 'pending', 7]
  ];

  try {
    for (const b of bookings) {
      const [res] = await pool.query(
        'INSERT INTO bookings (seeker_id, provider_id, service_id, status, scheduled_at) VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
        b
      );
      console.log('Inserted booking id', res.insertId);
    }
    console.log('Future bookings added.');
    process.exit(0);
  } catch (err) {
    console.error('Error inserting future bookings:', err.message || err);
    process.exit(1);
  }
}

addFutureBookings();
