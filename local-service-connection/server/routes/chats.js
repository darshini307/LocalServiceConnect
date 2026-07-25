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

// List conversations for current user (unique other users with last message)
router.get('/conversations', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT 
        u.id AS other_id, u.name AS other_name, u.email AS other_email,
        (SELECT message FROM chats c2 WHERE (c2.sender_id = ? AND c2.receiver_id = u.id) OR (c2.sender_id = u.id AND c2.receiver_id = ?) ORDER BY c2.created_at DESC LIMIT 1) AS last_message,
        (SELECT created_at FROM chats c2 WHERE (c2.sender_id = ? AND c2.receiver_id = u.id) OR (c2.sender_id = u.id AND c2.receiver_id = ?) ORDER BY c2.created_at DESC LIMIT 1) AS last_at
       FROM users u
       WHERE u.id IN (
         SELECT sender_id FROM chats WHERE receiver_id = ?
         UNION
         SELECT receiver_id FROM chats WHERE sender_id = ?
       )
       ORDER BY last_at DESC`,
      [userId, userId, userId, userId, userId, userId]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get messages between current user and another user
router.get('/messages/:otherId', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const otherId = parseInt(req.params.otherId, 10);
    if (!otherId) return res.status(400).json({ error: 'Invalid user id' });

    const [rows] = await pool.query(
      `SELECT c.id, c.sender_id, c.receiver_id, c.message, c.is_read, c.created_at,
              u.name AS sender_name
       FROM chats c
       JOIN users u ON u.id = c.sender_id
       WHERE (c.sender_id = ? AND c.receiver_id = ?) OR (c.sender_id = ? AND c.receiver_id = ?)
       ORDER BY c.created_at ASC`,
      [userId, otherId, otherId, userId]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Send a message
router.post('/messages', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { receiver_id, message } = req.body;
    if (!receiver_id || message == null || message === '') {
      return res.status(400).json({ error: 'receiver_id and message are required' });
    }
    const receiverId = parseInt(receiver_id, 10);
    if (!receiverId) return res.status(400).json({ error: 'Invalid receiver_id' });

    const [result] = await pool.query(
      'INSERT INTO chats (sender_id, receiver_id, message, is_read) VALUES (?, ?, ?, FALSE)',
      [userId, receiverId, String(message)]
    );
    const [rows] = await pool.query('SELECT c.*, u.name AS sender_name FROM chats c JOIN users u ON u.id = c.sender_id WHERE c.id = ?', [result.insertId]);
    const io = req.app.get('io');
    if (io) io.emit('receive_message', { room: `chat_${userId}_${receiverId}`, ...rows[0] });
    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark messages from a user as read
router.put('/messages/read/:otherId', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const otherId = parseInt(req.params.otherId, 10);
    if (!otherId) return res.status(400).json({ error: 'Invalid user id' });

    await pool.query(
      'UPDATE chats SET is_read = TRUE WHERE sender_id = ? AND receiver_id = ?',
      [otherId, userId]
    );
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
