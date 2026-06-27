// src/models/bookingModel.js

async function getSeatForUpdate(client, seatId) {
  const result = await client.query(
    'SELECT id, event_id, seat_number, status, version FROM seats WHERE id = $1 FOR UPDATE',
    [seatId]
  );
  return result.rows[0] || null;
}

async function updateSeatStatus(client, seatId, status) {
  await client.query(
    `UPDATE seats SET status = $1, version = version + 1, updated_at = now()
     WHERE id = $2`,
    [status, seatId]
  );
}

async function updateSeatOptimistic(client, seatId, expectedVersion) {
  const result = await client.query(
    `UPDATE seats
     SET status = 'booked', version = version + 1, updated_at = now()
     WHERE id = $1 AND status = 'available' AND version = $2`,
    [seatId, expectedVersion]
  );
  return result.rowCount;
}

async function createBooking(client, userId, eventId, seatId, idempotencyKey) {
  const result = await client.query(
    `INSERT INTO bookings (user_id, event_id, seat_id, status, idempotency_key)
     VALUES ($1, $2, $3, 'confirmed', $4)
     RETURNING id, status, created_at`,
    [userId, eventId, seatId, idempotencyKey]
  );
  return result.rows[0];
}

async function findBookingByIdempotencyKey(client, idempotencyKey) {
  const result = await client.query(
    'SELECT id, user_id, event_id, seat_id, status, created_at FROM bookings WHERE idempotency_key = $1',
    [idempotencyKey]
  );
  return result.rows[0] || null;
}

module.exports = {
  getSeatForUpdate,
  updateSeatStatus,
  updateSeatOptimistic,
  createBooking,
  findBookingByIdempotencyKey,
};
