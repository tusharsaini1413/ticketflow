// src/kafka/producer.js
const { producer } = require('../config/kafka');

let isConnected = false;

async function connectProducer() {
  if (!isConnected) {
    await producer.connect();
    isConnected = true;
    console.log('Kafka producer connected');
  }
}

async function sendBookingEvent(booking) {
  await connectProducer();

  const message = {
    key: String(booking.id),
    value: JSON.stringify({
      eventType: 'BOOKING_CONFIRMED',
      bookingId: booking.id,
      userId: booking.user_id,
      eventId: booking.event_id,
      seatId: booking.seat_id,
      timestamp: new Date().toISOString(),
    }),
  };

  await producer.send({
    topic: 'booking-events',
    messages: [message],
  });

  console.log(`Sent booking event for booking ${booking.id}`);
}

module.exports = { sendBookingEvent, connectProducer };
