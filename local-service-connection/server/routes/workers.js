const express = require('express');
const router = express.Router();
const pool = require('../db');
const auth = require('../middleware/auth');

// Nearby workers (providers) with optional category filter
router.get('/nearby', async (req, res) => {
  try {
    const { latitude, longitude, radius = 10, category } = req.query;
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'latitude and longitude are required' });
    }
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    const r = parseFloat(radius);

    const params = [lat, lon, lat];
    let categoryJoin = '';
    let categoryWhere = '';
    if (category) {
      categoryJoin = 'JOIN services s ON s.provider_id = u.id';
      categoryWhere = ' AND s.category = ?';
      params.push(category);
    }
    params.push(r);

    const query = `
      SELECT 
        u.id, u.name, u.email, u.phone, u.location, u.profession, u.rating,
        u.availability, u.status, u.latitude, u.longitude,
        (u.availability = TRUE AND u.status = 'available') AS is_available,
        (6371 * acos(
          cos(radians(?)) * cos(radians(u.latitude)) * 
          cos(radians(u.longitude) - radians(?)) + 
          sin(radians(?)) * sin(radians(u.latitude))
        )) AS distance
      FROM users u
      ${categoryJoin}
      WHERE u.role = 'provider' AND u.latitude IS NOT NULL AND u.longitude IS NOT NULL
        AND u.status <> 'offline'
        ${categoryWhere}
      HAVING distance <= ?
      ORDER BY is_available DESC, u.rating DESC, distance ASC
    `;

    const [rows] = await pool.query(query, params);

    // attach schedule windows (lightweight) for returned users
    if (!rows.length) return res.json([]);
    const ids = rows.map((r2) => r2.id);
    const [sched] = await pool.query(
      `SELECT user_id, day_of_week, start_time, end_time, timezone
       FROM worker_schedules
       WHERE user_id IN (${ids.map(() => '?').join(',')})
       ORDER BY user_id, day_of_week, start_time`,
      ids
    );
    const byUser = new Map();
    for (const s of sched) {
      const arr = byUser.get(s.user_id) || [];
      arr.push(s);
      byUser.set(s.user_id, arr);
    }

    res.json(rows.map((w) => ({ ...w, schedule: byUser.get(w.id) || [] })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update current provider status (available/busy/offline)
router.put('/me/status', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { status } = req.body;
    if (!['available', 'busy', 'offline'].includes(status)) {
      return res.status(400).json({ error: 'status must be available, busy, or offline' });
    }
    await pool.query('UPDATE users SET status = ? WHERE id = ?', [status, userId]);
    const io = req.app.get('io');
    if (io) io.emit('user_status_update', { userId, status });
    res.json({ ok: true, userId, status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get a user's schedule
router.get('/:id/schedule', async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!userId) return res.status(400).json({ error: 'Invalid user id' });
    const [rows] = await pool.query(
      'SELECT user_id, day_of_week, start_time, end_time, timezone FROM worker_schedules WHERE user_id = ? ORDER BY day_of_week, start_time',
      [userId]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Replace current user's schedule (provider)
router.put('/me/schedule', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const windows = Array.isArray(req.body?.windows) ? req.body.windows : [];

    // Basic validate
    for (const w of windows) {
      if (typeof w.day_of_week !== 'number' || w.day_of_week < 0 || w.day_of_week > 6) {
        return res.status(400).json({ error: 'Invalid day_of_week in windows' });
      }
      if (!w.start_time || !w.end_time) return res.status(400).json({ error: 'start_time and end_time required' });
    }

    await pool.query('DELETE FROM worker_schedules WHERE user_id = ?', [userId]);
    if (windows.length) {
      const values = windows.map((w) => [userId, w.day_of_week, w.start_time, w.end_time, w.timezone || 'UTC']);
      await pool.query(
        'INSERT INTO worker_schedules (user_id, day_of_week, start_time, end_time, timezone) VALUES ?',
        [values]
      );
    }

    const [rows] = await pool.query(
      'SELECT user_id, day_of_week, start_time, end_time, timezone FROM worker_schedules WHERE user_id = ? ORDER BY day_of_week, start_time',
      [userId]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

