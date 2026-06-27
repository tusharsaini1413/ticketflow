// src/controllers/bookingController.js
const bookingService = require('../services/bookingService');

async function bookSeat(req, res, next) {
  try {
    const { userId, eventId, seatId, idempotencyKey } = req.body;

    if (!userId || !eventId || !seatId) {
      return res.status(400).json({
        error: 'userId, eventId, and seatId are required',
      });
    }

    const result = await bookingService.bookSeatPessimistic(
      userId, eventId, seatId, idempotencyKey
    );

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    const httpStatus = result.alreadyExisted ? 200 : 201;
    res.status(httpStatus).json({ booking: result.booking });
  } catch (err) {
    next(err);
  }
}

async function bookSeatOptimistic(req, res, next) {
  try {
    const { userId, eventId, seatId, idempotencyKey } = req.body;

    if (!userId || !eventId || !seatId) {
      return res.status(400).json({
        error: 'userId, eventId, and seatId are required',
      });
    }

    const result = await bookingService.bookSeatOptimistic(
      userId, eventId, seatId, idempotencyKey
    );

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    const httpStatus = result.alreadyExisted ? 200 : 201;
    res.status(httpStatus).json({ booking: result.booking });
  } catch (err) {
    next(err);
  }
}

module.exports = { bookSeat, bookSeatOptimistic };
