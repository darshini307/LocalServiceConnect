const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const path = require('path');

// Load .env from server directory (works when run from project root or server/)
dotenv.config({ path: path.join(__dirname, '.env') });

const pool = require('./db');
const bcrypt = require('bcryptjs');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// expose io to routes via app locals
app.set('io', io);

// Middleware — in production set CORS_ORIGIN to your frontend origin
const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());
// Capture raw body for Twilio signature validation
app.use(express.urlencoded({
  extended: true,
  verify: (req, _res, buf) => {
    req.rawBody = buf?.toString('utf8');
  }
}));
app.use(express.static(path.join(__dirname, '../client/dist')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/services', require('./routes/services'));
app.use('/api/chats', require('./routes/chats'));
app.use('/api/emergencies', require('./routes/emergencies'));
app.use('/api/workers', require('./routes/workers'));
app.use('/api/recommendations', require('./routes/recommendations'));
app.use('/api/sms', require('./routes/sms'));

// Health check
app.get('/api', (req, res) => res.send('API is running...'));

// API 404 handler (must come after API routes)
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  next();
});

// SPA fallback — serve index.html for any non-API route
app.get(/^.*$/, (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'), (err) => {
    if (err) res.status(500).send('Server error');
  });
});

// Socket.io for real-time features
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('join_room', (roomId) => socket.join(roomId));
  socket.on('send_message', (data) => { if (data?.room) socket.to(data.room).emit('receive_message', data); });
  socket.on('callUser', (data) => { if (data?.userToCall) io.to(data.userToCall).emit('callUser', { signal: data.signalData, from: data.from, name: data.name }); });
  socket.on('answerCall', (data) => { if (data?.to) io.to(data.to).emit('callAccepted', data.signal); });
  socket.on('service_updated', (data) => io.emit('service_update', data));
  socket.on('user_status_changed', (data) => io.emit('user_status_update', data));
  socket.on('disconnect', () => io.emit('user_disconnected', { socketId: socket.id }));
});

const PORT = process.env.PORT || 3000;

// Ensure any plaintext passwords from seed data are hashed on startup
async function ensureHashedPasswords() {
  try {
    const [users] = await pool.query('SELECT id, password FROM users');
    for (const u of users) {
      const pwd = u.password || '';
      if (!/^\$2[aby]\$/.test(pwd)) {
        const salt = await bcrypt.genSalt(10);
        const hashed = await bcrypt.hash(pwd, salt);
        await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashed, u.id]);
        console.log(`Hashed password for user id ${u.id}`);
      }
    }
  } catch (err) {
    console.error('Error ensuring hashed passwords:', err.message || err);
  }
}

(async () => {
  try {
    await ensureHashedPasswords();
  } catch (err) {
    console.error('Database warning (server will still start):', err.message);
  }

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Stop the other process or set PORT in .env.`);
    } else {
      console.error('Server error:', err);
    }
    process.exit(1);
  });

  server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
})();
