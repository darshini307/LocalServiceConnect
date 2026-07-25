const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../db');

// Create a review for a booking
router.post('/', async (req, res) => {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ message: 'No token, authorization denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const reviewerId = decoded.id;
    const { booking_id, reviewee_id, rating, comment } = req.body;

    const [result] = await pool.query(
      'INSERT INTO reviews (booking_id, reviewer_id, reviewee_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
      [booking_id, reviewerId, reviewee_id, rating, comment || null]
    );
    const [rows] = await pool.query('SELECT * FROM reviews WHERE id = ?', [result.insertId]);
    const io = req.app.get('io');
    if (io) io.emit('review_created', rows[0]);
    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get reviews for a given user (reviewee) or booking
router.get('/', async (req, res) => {
  try {
    const { reviewee_id, booking_id } = req.query;
    let query = 'SELECT r.*, u.name AS reviewer_name FROM reviews r JOIN users u ON r.reviewer_id = u.id';
    const params = [];
    const where = [];
    if (reviewee_id) {
      where.push('r.reviewee_id = ?');
      params.push(reviewee_id);
    }
    if (booking_id) {
      where.push('r.booking_id = ?');
      params.push(booking_id);
    }
    if (where.length) query += ' WHERE ' + where.join(' AND ');
    query += ' ORDER BY r.created_at DESC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
