const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

// Register User
router.post('/register', async (req, res) => {
    const { name, email, password, role, profession, hourlyRate, latitude, longitude, location } = req.body;

    try {
        // Check if user exists
        const [existing] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Insert user
        // Insert user
        const [result] = await pool.query(
            'INSERT INTO users (name, email, password, role, profession, latitude, longitude, location, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())',
            [name, email, hashedPassword, role, profession || null, latitude || null, longitude || null, location || null]
        );

        // Create JWT
        const token = jwt.sign({ id: result.insertId, role: role }, process.env.JWT_SECRET, { expiresIn: '1h' });

        res.status(201).json({
            token,
            user: { id: result.insertId, name, email, role, profession }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Login User
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        // Check if user exists
        const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const user = users[0];

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Create JWT
        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });

        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar,
                profession: user.profession
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get Current User (Protected)
router.get('/me', async (req, res) => {
    // Simple check for token presence in header
    const token = req.header('x-auth-token');
    if (!token) return res.status(401).json({ message: 'No token, authorization denied' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const [users] = await pool.query('SELECT id, name, email, role, avatar, profession, latitude, longitude, location FROM users WHERE id = ?', [decoded.id]);
        res.json(users[0]);
    } catch (error) {
        res.status(400).json({ message: 'Token is not valid' });
    }
});

// Get current user and nearby providers/services
router.get('/me/nearby', async (req, res) => {
    const token = req.header('x-auth-token');
    if (!token) return res.status(401).json({ message: 'No token, authorization denied' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const [users] = await pool.query('SELECT id, name, email, role, avatar, profession, latitude, longitude, location FROM users WHERE id = ?', [decoded.id]);
        const user = users[0];

        if (!user) return res.status(404).json({ message: 'User not found' });

        const radius = parseFloat(req.query.radius || '5');

        if (!user.latitude || !user.longitude) {
            return res.json({ user, nearby: [] });
        }

        const query = `
            SELECT 
                s.*, 
                u.name, u.email, u.phone, u.location, u.rating, u.profession,
                u.availability AS provider_availability,
                u.status AS provider_status,
                u.latitude, u.longitude,
                (u.availability = TRUE AND u.status = 'available') AS availability,
                (6371 * acos(cos(radians(?)) * cos(radians(u.latitude)) * 
                cos(radians(u.longitude) - radians(?)) + 
                sin(radians(?)) * sin(radians(u.latitude)))) AS distance
            FROM services s
            JOIN users u ON s.provider_id = u.id
            WHERE u.role = 'provider' AND u.availability = TRUE AND u.status <> 'offline'
            HAVING distance <= ?
            ORDER BY distance ASC
        `;

        const [nearby] = await pool.query(query, [user.latitude, user.longitude, user.latitude, radius]);
        res.json({ user, nearby });
    } catch (error) {
        res.status(400).json({ message: 'Token is not valid' });
    }
});

// Update user's location
router.post('/location', async (req, res) => {
    const token = req.header('x-auth-token');
    if (!token) return res.status(401).json({ message: 'No token, authorization denied' });

    const { latitude, longitude, location } = req.body;
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        await pool.query('UPDATE users SET latitude = ?, longitude = ?, location = ? WHERE id = ?', [latitude || null, longitude || null, location || null, decoded.id]);
        const [users] = await pool.query('SELECT id, name, email, role, avatar, profession, latitude, longitude, location FROM users WHERE id = ?', [decoded.id]);
        res.json(users[0]);
    } catch (error) {
        res.status(400).json({ message: 'Token is not valid' });
    }
});

module.exports = router;

