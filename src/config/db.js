// src/config/db.js
const { Pool } = require('pg');

// PRIMARY — all writes (bookings, seat updates) and any read that must be fresh.
const primaryPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
});

// REPLICA — read-only queries (event list, seat map).
// Falls back to the primary if no replica is configured, so the app still
// runs anywhere (e.g. a hosting provider without replicas).
const hasReplica = Boolean(process.env.DATABASE_URL_REPLICA);

const replicaPool = hasReplica
  ? new Pool({ connectionString: process.env.DATABASE_URL_REPLICA, max: 20 })
  : primaryPool;

// Default export stays the primary pool so existing code keeps working.
module.exports = primaryPool;
module.exports.primary = primaryPool;
module.exports.replica = replicaPool;
module.exports.hasReplica = hasReplica;
