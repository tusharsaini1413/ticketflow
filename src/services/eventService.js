// src/services/eventService.js
const eventModel = require('../models/eventModel');
const seatModel = require('../models/seatModel');

async function listEvents() {
  return eventModel.getAllEvents();
}

async function getEventWithSeats(eventId) {
  const event = await eventModel.getEventById(eventId);
  if (!event) return null;

  const seats = await seatModel.getSeatsByEventId(eventId);
  return { ...event, seats };
}

module.exports = { listEvents, getEventWithSeats };
