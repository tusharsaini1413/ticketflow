// src/controllers/eventController.js
const eventService = require('../services/eventService');

async function listEvents(req, res, next) {
  try {
    const events = await eventService.listEvents();
    res.json(events);
  } catch (err) {
    next(err);
  }
}

async function getEventWithSeats(req, res, next) {
  try {
    const eventId = parseInt(req.params.id, 10);
    if (isNaN(eventId)) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }

    const event = await eventService.getEventWithSeats(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    res.json(event);
  } catch (err) {
    next(err);
  }
}

module.exports = { listEvents, getEventWithSeats };
