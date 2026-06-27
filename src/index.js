// src/index.js
require('dotenv').config();

const path = require('path');
const express = require('express');
const eventRoutes = require('./routes/eventRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const errorHandler = require('./middleware/errorHandler');
const requestLogger = require('./middleware/requestLogger');
const { metricsMiddleware, getMetrics } = require('./middleware/metrics');
const logger = require('./config/logger');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(requestLogger);
app.use(metricsMiddleware);
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/metrics', (req, res) => {
  res.json(getMetrics());
});

// User bookings
app.get('/api/bookings', async (req, res, next) => {
  try {
    const pool = require('./config/db');
    const userId = parseInt(req.query.userId) || 1;
    const result = await pool.query(
      `SELECT b.id, b.status, b.created_at,
              e.name AS event_name, e.venue, e.event_time,
              s.seat_number, s.price
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       JOIN seats s ON s.id = b.seat_id
       WHERE b.user_id = $1
       ORDER BY b.created_at DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

// Admin reset
app.post('/api/admin/reset', async (req, res) => {
  const { exec } = require('child_process');
  exec('npm run seed', { cwd: path.join(__dirname, '..') }, (err, stdout) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ status: 'reset', message: stdout.trim() });
  });
});

app.use('/api', eventRoutes);
app.use('/api', bookingRoutes);
app.use(errorHandler);

app.listen(PORT, '0.0.0.0', () => {
  logger.info({ port: PORT }, 'TicketFlow API running');
  console.log(`\n  🎬 Open in browser: http://localhost:${PORT}\n`);
});
