// src/models/eventModel.js
const pool = require('../config/db');

async function getAllEvents() {
  const result = await pool.query(
    `SELECT e.id, e.name, e.venue, e.event_time, e.description, e.category, e.price, e.image_url, e.total_seats,
            COUNT(CASE WHEN s.status = 'available' THEN 1 END)::int AS available_seats,
            COUNT(CASE WHEN s.status = 'booked' THEN 1 END)::int AS booked_seats
     FROM events e
     LEFT JOIN seats s ON s.event_id = e.id
     GROUP BY e.id
     ORDER BY e.event_time`
  );
  return result.rows;
}

async function getEventById(eventId) {
  const result = await pool.query(
    'SELECT id, name, venue, event_time, description, category, price, image_url, total_seats, created_at FROM events WHERE id = $1',
    [eventId]
  );
  return result.rows[0] || null;
}

module.exports = { getAllEvents, getEventById };
