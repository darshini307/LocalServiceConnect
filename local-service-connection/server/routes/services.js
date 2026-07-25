const express = require('express');
const router = express.Router();
const pool = require('../db');

// Get services nearby (Haversine)
router.get('/nearby', async (req, res) => {
  try {
    const { latitude, longitude, radius = 5 } = req.query;
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    const latNum = parseFloat(latitude);
    const lonNum = parseFloat(longitude);
    const radiusNum = parseFloat(radius);

    const query = `
      SELECT 
        s.*, 
        u.name, u.email, u.phone, u.location, u.rating, u.profession,
        u.availability AS provider_availability,
        u.status AS provider_status,
        u.latitude, u.longitude,
        (SELECT COUNT(*) FROM bookings b WHERE b.service_id = s.id AND b.status <> 'cancelled') AS booking_count,
        (SELECT MIN(b.scheduled_at) FROM bookings b WHERE b.service_id = s.id AND b.scheduled_at > NOW()) AS next_booking_at,
        (SELECT b2.id FROM bookings b2 WHERE b2.service_id = s.id AND b2.scheduled_at > NOW() ORDER BY b2.scheduled_at ASC LIMIT 1) AS next_booking_id,
        (SELECT b2.seeker_id FROM bookings b2 WHERE b2.service_id = s.id AND b2.scheduled_at > NOW() ORDER BY b2.scheduled_at ASC LIMIT 1) AS next_booking_seeker_id,
        (SELECT (SELECT u2.name FROM users u2 WHERE u2.id = (
            SELECT b3.seeker_id FROM bookings b3 WHERE b3.service_id = s.id AND b3.scheduled_at > NOW() ORDER BY b3.scheduled_at ASC LIMIT 1
          )) ) AS next_booking_seeker_name,
        (SELECT (SELECT u2.phone FROM users u2 WHERE u2.id = (
            SELECT b3.seeker_id FROM bookings b3 WHERE b3.service_id = s.id AND b3.scheduled_at > NOW() ORDER BY b3.scheduled_at ASC LIMIT 1
          )) ) AS next_booking_seeker_phone,
        (SELECT (SELECT u2.email FROM users u2 WHERE u2.id = (
            SELECT b3.seeker_id FROM bookings b3 WHERE b3.service_id = s.id AND b3.scheduled_at > NOW() ORDER BY b3.scheduled_at ASC LIMIT 1
          )) ) AS next_booking_seeker_email,
        (SELECT b2.status FROM bookings b2 WHERE b2.service_id = s.id AND b2.scheduled_at > NOW() ORDER BY b2.scheduled_at ASC LIMIT 1) AS next_booking_status,
        (u.availability = TRUE AND u.status = 'available') AS availability,
        (6371 * acos(
          cos(radians(?)) * cos(radians(u.latitude)) * 
          cos(radians(u.longitude) - radians(?)) + 
          sin(radians(?)) * sin(radians(u.latitude))
        )) AS distance
      FROM services s
      JOIN users u ON s.provider_id = u.id
      WHERE u.role = 'provider' AND u.availability = TRUE AND u.status <> 'offline'
      HAVING distance <= ?
      ORDER BY distance ASC
    `;

    const [results] = await pool.query(query, [latNum, lonNum, latNum, radiusNum]);

    const mapped = results.map(r => {
      if (r.next_booking_at) {
        r.next_booking = {
          id: r.next_booking_id || null,
          scheduled_at: r.next_booking_at,
          status: r.next_booking_status || null,
          seeker: {
            id: r.next_booking_seeker_id,
            name: r.next_booking_seeker_name,
            phone: r.next_booking_seeker_phone,
            email: r.next_booking_seeker_email || null
          }
        };
      } else {
        r.next_booking = null;
      }
      delete r.next_booking_at;
      delete r.next_booking_id;
      delete r.next_booking_seeker_id;
      delete r.next_booking_seeker_name;
      delete r.next_booking_seeker_phone;
      delete r.next_booking_seeker_email;
      delete r.next_booking_status;
      return r;
    });

    res.json(mapped);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all services
router.get('/', async (req, res) => {
  try {
    const query = `
      SELECT s.*, u.name, u.email, u.phone, u.location, u.rating, u.profession,
             u.availability AS provider_availability,
             u.status AS provider_status,
             (u.availability = TRUE AND u.status = 'available') AS availability
      FROM services s
      JOIN users u ON s.provider_id = u.id
      WHERE u.availability = TRUE AND u.status <> 'offline'
      ORDER BY u.rating DESC
    `;
    const [results] = await pool.query(query);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
