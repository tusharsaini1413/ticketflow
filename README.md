# TicketFlow 🎫

A high-concurrency ticket booking backend that demonstrates real-world database locking, Kafka async processing, and idempotent consumers — the patterns behind systems like BookMyShow and Ticketmaster.

## What This Demonstrates

- **Pessimistic Locking** — `SELECT ... FOR UPDATE` to prevent double-booking under high concurrency
- **Optimistic Locking** — Version-based Compare-And-Swap (CAS) with retry logic
- **Kafka Async Processing** — Fire-and-forget event publishing after booking commit
- **Idempotent Consumers** — Exactly-once processing despite Kafka's at-least-once delivery
- **Connection Pooling** — Shared pg Pool with dedicated connections for transactions
- **Structured Logging** — Pino JSON logging with request correlation IDs
- **Load Testing** — Concurrent request simulation proving zero double-bookings

## Tech Stack

| Component | Technology | Why |
|-----------|-----------|-----|
| Runtime | Node.js + Express 5 | Fast async I/O |
| Database | PostgreSQL 17 | Row-level locking, ACID transactions |
| Messaging | Kafka 3.9.2 (KRaft) | Async event processing, no ZooKeeper |
| DB Driver | pg (raw SQL) | Visible locking — no ORM abstraction |
| Logging | Pino | Structured JSON, request IDs |
| Infra | Docker Compose | One command for Postgres + Kafka |

## Quick Start

```bash
# 1. Start infrastructure
docker compose up -d

# 2. Install dependencies
npm install

# 3. Create tables
npm run migrate

# 4. Seed sample data (4 events, 50+ seats)
npm run seed

# 5. Start API server
npm run dev

# 6. Open browser
open http://localhost:3000

# 7. (Optional) Start Kafka worker in another terminal
npm run worker
```

## Architecture

```
┌─────────────┐     ┌──────────────────────────────────────────┐
│   Browser    │────▶│  API Server (Express)                    │
│   / curl     │◀────│  Routes → Controllers → Services → Models│
└─────────────┘     └──────────────────┬───────────────────────┘
                                       │
                    ┌──────────────────▼───────────────────────┐
                    │        PostgreSQL 17 (:5433)             │
                    │  users | events | seats | bookings       │
                    │  SELECT ... FOR UPDATE (pessimistic)     │
                    │  WHERE version = N     (optimistic)      │
                    └──────────────────────────────────────────┘
                                       │
                    ┌──────────────────▼───────────────────────┐
                    │        Kafka (KRaft, :29092)             │
                    │  Topic: booking-events                   │
                    └──────────────────┬───────────────────────┘
                                       │
                    ┌──────────────────▼───────────────────────┐
                    │     Worker Process (npm run worker)       │
                    │  Idempotent consumer → email, analytics  │
                    └──────────────────────────────────────────┘
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/metrics` | Server metrics (requests, bookings, latency) |
| GET | `/api/events` | List all events with seat availability |
| GET | `/api/events/:id/seats` | Event details + seat map |
| POST | `/api/book` | Book a seat (pessimistic locking) |
| POST | `/api/book-optimistic` | Book a seat (optimistic locking) |
| GET | `/api/bookings?userId=1` | User's booking history |
| POST | `/api/admin/reset` | Reset all data (re-seed) |

## Load Testing

```bash
# 20 concurrent requests at one seat — expects exactly 1 winner
node loadtest/quick.js 20 pessimistic
node loadtest/quick.js 20 optimistic

# Full stress test — 200 requests, 50 concurrent
node loadtest/stress.js 50 200
```

## Multi-Device Testing

Both devices must be on the same WiFi network.

```bash
# Find your local IP
ipconfig getifaddr en0    # macOS
# Example output: 192.168.1.105

# Other device opens:
# http://192.168.1.105:3000
```

## Project Structure

```
ticketflow/
  src/
    config/          — DB pool, Kafka client, Pino logger
    db/migrations/   — SQL schema files
    models/          — Raw SQL queries (database layer)
    services/        — Business logic (locking lives here)
    controllers/     — HTTP request/response handling
    routes/          — URL → controller mapping
    kafka/           — Producer + idempotency helpers
    middleware/      — Error handler, request logger, metrics
    index.js         — Express app entry point
  workers/           — Kafka consumer process
  loadtest/          — Stress test scripts
  public/            — Frontend (BookMyShow-style UI)
  docker-compose.yml — Postgres + Kafka containers
```

## Key Design Decisions

1. **Raw SQL over ORM** — The locking SQL (`FOR UPDATE`, `WHERE version = N`) is the whole point. An ORM would hide it.

2. **Kafka after COMMIT** — Events are sent after the database transaction commits. If Kafka is down, the booking is still safe — only the async notification is delayed.

3. **Fire-and-forget producer** — The API doesn't wait for Kafka acknowledgment. The booking response is fast; async processing happens eventually.

4. **Separate web + worker** — API stays fast and stateless. Slow work (email, analytics) runs in a separate process behind Kafka.

5. **Port 5433 for Postgres** — Remapped to avoid conflict with local Homebrew PostgreSQL on port 5432.

---

Built by Tushar Saini
