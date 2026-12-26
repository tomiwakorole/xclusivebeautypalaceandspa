// Storage for bookings and staff settings.
// Vercel: Postgres through DATABASE_URL.
// Local server (preview / Tensor): SQLite in ./data.

export function databaseUrl() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.NEON_DATABASE_URL ||
    ""
  );
}

export function usePostgres() {
  return Boolean(databaseUrl());
}

let sqliteDb;
let schemaReady;

export async function getSqlite() {
  if (sqliteDb) return sqliteDb;
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdirSync } = await import("node:fs");
  const { join } = await import("node:path");
  const dataDir = process.env.DATA_DIR || join(process.cwd(), "data");
  mkdirSync(dataDir, { recursive: true });
  sqliteDb = new DatabaseSync(join(dataDir, "bookings.db"));
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT NOT NULL UNIQUE,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings (date, time);
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return sqliteDb;
}

let pool;

async function getPool() {
  if (pool) return pool;
  const { default: pg } = await import("pg");
  const url = databaseUrl();
  pool = new pg.Pool({
    connectionString: url,
    max: 3,
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false },
  });
  return pool;
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const p = await getPool();
      await p.query(`
        CREATE TABLE IF NOT EXISTS bookings (
          id SERIAL PRIMARY KEY,
          reference TEXT NOT NULL UNIQUE,
          service_id TEXT NOT NULL,
          service_name TEXT NOT NULL,
          date TEXT NOT NULL,
          time TEXT NOT NULL,
          name TEXT NOT NULL,
          phone TEXT NOT NULL,
          email TEXT NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings (date, time);
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  await schemaReady;
}

async function pgQuery(text, params = []) {
  await ensureSchema();
  const p = await getPool();
  return p.query(text, params);
}

// Bookings per time slot on one date.
export async function slotCounts(date) {
  if (usePostgres()) {
    const { rows } = await pgQuery(
      "SELECT time, COUNT(*)::int AS count FROM bookings WHERE date = $1 AND status != 'cancelled' GROUP BY time",
      [date],
    );
    return new Map(rows.map((r) => [r.time, Number(r.count)]));
  }
  const db = await getSqlite();
  const rows = db
    .prepare("SELECT time, COUNT(*) AS count FROM bookings WHERE date = ? AND status != 'cancelled' GROUP BY time")
    .all(date);
  return new Map(rows.map((r) => [r.time, Number(r.count)]));
}

// Bookings per date for one month (YYYY-MM).
export async function monthCounts(month) {
  if (usePostgres()) {
    const { rows } = await pgQuery(
      "SELECT date, COUNT(*)::int AS count FROM bookings WHERE date LIKE $1 AND status != 'cancelled' GROUP BY date",
      [`${month}-%`],
    );
    return new Map(rows.map((r) => [r.date, Number(r.count)]));
  }
  const db = await getSqlite();
  const rows = db
    .prepare("SELECT date, COUNT(*) AS count FROM bookings WHERE date LIKE ? AND status != 'cancelled' GROUP BY date")
    .all(`${month}-%`);
  return new Map(rows.map((r) => [r.date, Number(r.count)]));
}

export async function insertBooking(b) {
  if (usePostgres()) {
    await pgQuery(
      `INSERT INTO bookings (reference, service_id, service_name, date, time, name, phone, email, notes, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10)`,
      [b.reference, b.serviceId, b.serviceName, b.date, b.time, b.name, b.phone, b.email, b.notes, b.createdAt],
    );
    return;
  }
  const db = await getSqlite();
  db.prepare(
    `INSERT INTO bookings (reference, service_id, service_name, date, time, name, phone, email, notes, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  ).run(b.reference, b.serviceId, b.serviceName, b.date, b.time, b.name, b.phone, b.email, b.notes, b.createdAt);
}

export async function getSetting(key) {
  if (usePostgres()) {
    const { rows } = await pgQuery("SELECT value FROM settings WHERE key = $1", [key]);
    return rows[0] ? rows[0].value : "";
  }
  const db = await getSqlite();
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
  return row ? row.value : "";
}

export async function setSetting(key, value) {
  if (usePostgres()) {
    await pgQuery(
      "INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
      [key, value],
    );
    return;
  }
  const db = await getSqlite();
  db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, value);
}

export async function bookingsForDate(date) {
  if (usePostgres()) {
    const { rows } = await pgQuery(
      "SELECT * FROM bookings WHERE date = $1 ORDER BY time ASC, created_at ASC",
      [date],
    );
    return rows;
  }
  const db = await getSqlite();
  return db.prepare("SELECT * FROM bookings WHERE date = ? ORDER BY time ASC, created_at ASC").all(date);
}

export async function updateBookingStatus(id, status) {
  if (usePostgres()) {
    const result = await pgQuery("UPDATE bookings SET status = $1 WHERE id = $2", [status, id]);
    return result.rowCount;
  }
  const db = await getSqlite();
  return db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, id).changes;
}
