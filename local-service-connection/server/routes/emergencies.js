const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../db');

function auth(req, res, next) {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ message: 'No token, authorization denied' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ message: 'Token is not valid' });
  }
}

// Create an emergency (protected)
router.post('/', auth, async (req, res) => {
  try {
    const requesterId = req.user.id;
    const { latitude, longitude, description } = req.body;

    const [result] = await pool.query(
      'INSERT INTO emergencies (requester_id, latitude, longitude, description, status) VALUES (?, ?, ?, ?, ?)',
      [requesterId, latitude || null, longitude || null, description || null, 'open']
    );
    const [rows] = await pool.query(
      'SELECT e.*, u.name AS requester_name, u.phone AS requester_phone FROM emergencies e JOIN users u ON u.id = e.requester_id WHERE e.id = ?',
      [result.insertId]
    );
    const io = req.app.get('io');
    if (io) io.emit('emergency_created', rows[0]);
    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// List emergencies: for current user only, or all open (e.g. for providers) via query
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;
    const { status, mine } = req.query;

    let query = `
      SELECT e.*, u.name AS requester_name, u.phone AS requester_phone, u.location AS requester_location
      FROM emergencies e
      JOIN users u ON u.id = e.requester_id
    `;
    const params = [];

    if (mine === 'true' || mine === '1') {
      query += ' WHERE e.requester_id = ?';
      params.push(userId);
    } else if (role === 'provider') {
      query += ' WHERE 1=1';
    } else {
      query += ' WHERE e.requester_id = ?';
      params.push(userId);
    }

    if (status) {
      query += params.length ? ' AND e.status = ?' : ' WHERE e.status = ?';
      params.push(status);
    }
    query += ' ORDER BY e.created_at DESC';

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get open emergencies nearby (for providers) - optional latitude, longitude, radius
router.get('/nearby', auth, async (req, res) => {
  try {
    const { latitude, longitude, radius = 10 } = req.query;
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'latitude and longitude are required' });
    }
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    const r = parseFloat(radius);

    const [rows] = await pool.query(
      `SELECT e.*, u.name AS requester_name, u.phone AS requester_phone,
        (6371 * acos(cos(radians(?)) * cos(radians(e.latitude)) * cos(radians(e.longitude) - radians(?)) + sin(radians(?)) * sin(radians(e.latitude)))) AS distance
       FROM emergencies e
       JOIN users u ON u.id = e.requester_id
       WHERE e.status = 'open' AND e.latitude IS NOT NULL AND e.longitude IS NOT NULL
       HAVING distance <= ?
       ORDER BY distance ASC`,
      [lat, lon, lat, r]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update emergency status (requester or provider can resolve)
router.put('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;
    const emergencyId = req.params.id;
    const { status } = req.body;

    if (!['open', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'status must be open or resolved' });
    }

    const [existing] = await pool.query('SELECT * FROM emergencies WHERE id = ?', [emergencyId]);
    if (existing.length === 0) return res.status(404).json({ message: 'Emergency not found' });
    const emergency = existing[0];

    if (emergency.requester_id !== userId && role !== 'provider') {
      return res.status(403).json({ message: 'Not authorized to update this emergency' });
    }

    await pool.query('UPDATE emergencies SET status = ? WHERE id = ?', [status, emergencyId]);
    const [rows] = await pool.query(
      'SELECT e.*, u.name AS requester_name, u.phone AS requester_phone FROM emergencies e JOIN users u ON u.id = e.requester_id WHERE e.id = ?',
      [emergencyId]
    );
    const io = req.app.get('io');
    if (io) io.emit('emergency_updated', rows[0]);
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
