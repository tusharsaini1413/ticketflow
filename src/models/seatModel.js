// src/models/seatModel.js
const pool = require('../config/db');

async function getSeatsByEventId(eventId) {
  const result = await pool.query(
    `SELECT id, seat_number, status, version
     FROM seats
     WHERE event_id = $1
     ORDER BY seat_number`,
    [eventId]
  );
  return result.rows;
}

module.exports = { getSeatsByEventId };
