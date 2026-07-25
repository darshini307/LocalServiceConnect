const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../db');

// Create a booking (seeker books a service)
router.post('/', async (req, res) => {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ message: 'No token, authorization denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const seekerId = decoded.id;
    const { provider_id, service_id, scheduled_at } = req.body;
    const [result] = await pool.query(
      'INSERT INTO bookings (seeker_id, provider_id, service_id, scheduled_at, status, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
      [seekerId, provider_id, service_id || null, scheduled_at || null, 'pending']
    );
    const [rows] = await pool.query('SELECT * FROM bookings WHERE id = ?', [result.insertId]);
    // emit real-time event
    const io = req.app.get('io');
    if (io) io.emit('booking_created', rows[0]);
    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get bookings for current user (seeker's bookings or provider's incoming requests)
router.get('/', async (req, res) => {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ message: 'No token, authorization denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id;
    const role = decoded.role;
    let query = '';
    let params = [];
    if (role === 'provider') {
      query = `SELECT b.*, s.title, u.name AS seeker_name, u.email AS seeker_email FROM bookings b JOIN users u ON b.seeker_id = u.id LEFT JOIN services s ON b.service_id = s.id WHERE b.provider_id = ? ORDER BY b.created_at DESC`;
      params = [userId];
    } else {
      query = `SELECT b.*, s.title, u.name AS provider_name, u.email AS provider_email FROM bookings b JOIN users u ON b.provider_id = u.id LEFT JOIN services s ON b.service_id = s.id WHERE b.seeker_id = ? ORDER BY b.created_at DESC`;
      params = [userId];
    }
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update booking status (provider accepts/completes or seeker cancels)
router.put('/:id', async (req, res) => {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ message: 'No token, authorization denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id;
    const role = decoded.role;
    const { status } = req.body;
    const bookingId = req.params.id;

    // Basic authorization: providers can update bookings where they are provider, seekers where they are seeker
    const [existing] = await pool.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    if (existing.length === 0) return res.status(404).json({ message: 'Booking not found' });
    const booking = existing[0];
    if (role === 'provider' && booking.provider_id !== userId && role !== 'admin') return res.status(403).json({ message: 'Not authorized' });
    if (role === 'seeker' && booking.seeker_id !== userId) return res.status(403).json({ message: 'Not authorized' });

    await pool.query('UPDATE bookings SET status = ? WHERE id = ?', [status, bookingId]);
    const [rows] = await pool.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    const io = req.app.get('io');
    if (io) io.emit('booking_updated', rows[0]);
    res.json(rows[0]);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;
