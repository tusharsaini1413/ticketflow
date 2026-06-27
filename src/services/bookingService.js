// src/services/bookingService.js
const pool = require('../config/db');
const bookingModel = require('../models/bookingModel');
const { sendBookingEvent } = require('../kafka/producer');
const logger = require('../config/logger');
const { recordBooking } = require('../middleware/metrics');

async function bookSeatPessimistic(userId, eventId, seatId, idempotencyKey) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (idempotencyKey) {
      const existing = await bookingModel.findBookingByIdempotencyKey(client, idempotencyKey);
      if (existing) {
        await client.query('COMMIT');
        return { booking: existing, alreadyExisted: true };
      }
    }

    const seat = await bookingModel.getSeatForUpdate(client, seatId);

    if (!seat) {
      await client.query('ROLLBACK');
      return { error: 'Seat not found', status: 404 };
    }

    if (seat.status !== 'available') {
      await client.query('ROLLBACK');
      recordBooking('pessimistic', 'conflict');
      return { error: `Seat is already ${seat.status}`, status: 409 };
    }

    await bookingModel.updateSeatStatus(client, seatId, 'booked');

    const booking = await bookingModel.createBooking(
      client, userId, eventId, seatId, idempotencyKey
    );

    await client.query('COMMIT');

    recordBooking('pessimistic', 'success');
    logger.info({ bookingId: booking.id, seatId, userId }, 'pessimistic booking confirmed');

    sendBookingEvent({ ...booking, user_id: userId, event_id: eventId, seat_id: seatId })
      .catch(err => logger.error({ err: err.message }, 'kafka send failed (non-fatal)'));

    return { booking, alreadyExisted: false };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const MAX_RETRIES = 3;

async function bookSeatOptimistic(userId, eventId, seatId, idempotencyKey) {
  const client = await pool.connect();
  try {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      await client.query('BEGIN');

      if (idempotencyKey) {
        const existing = await bookingModel.findBookingByIdempotencyKey(client, idempotencyKey);
        if (existing) {
          await client.query('COMMIT');
          return { booking: existing, alreadyExisted: true };
        }
      }

      const seatResult = await client.query(
        'SELECT id, event_id, status, version FROM seats WHERE id = $1',
        [seatId]
      );
      const seat = seatResult.rows[0];

      if (!seat) {
        await client.query('ROLLBACK');
        return { error: 'Seat not found', status: 404 };
      }

      if (seat.status !== 'available') {
        await client.query('ROLLBACK');
        recordBooking('optimistic', 'conflict');
        return { error: `Seat is already ${seat.status}`, status: 409 };
      }

      const updated = await bookingModel.updateSeatOptimistic(
        client, seatId, seat.version
      );

      if (updated === 0) {
        await client.query('ROLLBACK');
        recordBooking('optimistic', 'retry');
        logger.warn({ seatId, attempt, maxRetries: MAX_RETRIES }, 'optimistic conflict, retrying');
        continue;
      }

      const booking = await bookingModel.createBooking(
        client, userId, eventId, seatId, idempotencyKey
      );

      await client.query('COMMIT');

      recordBooking('optimistic', 'success');
      logger.info({ bookingId: booking.id, seatId, userId, attempt }, 'optimistic booking confirmed');

      sendBookingEvent({ ...booking, user_id: userId, event_id: eventId, seat_id: seatId })
        .catch(err => logger.error({ err: err.message }, 'kafka send failed (non-fatal)'));

      return { booking, alreadyExisted: false };
    }

    recordBooking('optimistic', 'conflict');
    return { error: 'Seat booking conflict, please retry', status: 409 };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { bookSeatPessimistic, bookSeatOptimistic };
