import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const ROOT = import.meta.dirname;
const PUBLIC_DIR = join(ROOT, "public");
const DATA_DIR = process.env.DATA_DIR || join(ROOT, "data");
const PORT = Number(process.env.PORT) || 3000;

mkdirSync(DATA_DIR, { recursive: true });

function localSecret(file, bytes) {
  const path = join(DATA_DIR, file);
  if (existsSync(path)) return readFileSync(path, "utf8").trim();
  const value = randomBytes(bytes).toString("hex");
  writeFileSync(path, value, { mode: 0o600 });
  return value;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || localSecret("session-secret.txt", 32);

const config = JSON.parse(await readFile(join(ROOT, "config.json"), "utf8"));
const servicesFile = JSON.parse(await readFile(join(ROOT, "services.json"), "utf8"));
const services = Array.isArray(servicesFile) ? servicesFile : servicesFile.services || [];
const serviceById = new Map(services.map((s) => [s.id, s]));

async function currentServices() {
  const file = JSON.parse(await readFile(join(ROOT, "services.json"), "utf8"));
  return Array.isArray(file) ? file : file.services || [];
}

const db = new DatabaseSync(join(DATA_DIR, "bookings.db"));
db.exec(`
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

function passcodeHash() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'admin_passcode'").get();
  return row ? row.value : "";
}

function hashPasscode(passcode) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(passcode, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPasscode(passcode) {
  if (process.env.ADMIN_PASSCODE) return safeEqual(passcode, process.env.ADMIN_PASSCODE);
  const stored = passcodeHash();
  if (!stored) return false;
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = scryptSync(String(passcode), salt, 64).toString("hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function lagosNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value || "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

function dayName(dateStr) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  return DAY_NAMES[d.getUTCDay()];
}

function validDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(`${dateStr}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dateStr;
}

function minutesOf(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function hhmmOf(mins) {
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}

function slotsForDate(dateStr) {
  if (!validDate(dateStr)) return { closed: true, reason: "Choose a valid date.", slots: [] };
  const now = lagosNow();
  if (dateStr < now.date) return { closed: true, reason: "This date has passed.", slots: [] };
  const hours = config.hours[dayName(dateStr)];
  if (!hours) return { closed: true, reason: "We are closed on this day.", slots: [] };

  const rows = db
    .prepare("SELECT time, COUNT(*) AS count FROM bookings WHERE date = ? AND status != 'cancelled' GROUP BY time")
    .all(dateStr);
  const taken = new Map(rows.map((r) => [r.time, Number(r.count)]));
  const open = minutesOf(hours.open);
  const close = minutesOf(hours.close);
  const step = config.slotMinutes;
  const slots = [];
  for (let m = open; m + step <= close; m += step) {
    const time = hhmmOf(m);
    const past = dateStr === now.date && m < minutesOf(now.time) + config.leadMinutes;
    const count = taken.get(time) || 0;
    slots.push({ time, available: !past && count < config.capacity, left: Math.max(0, config.capacity - count) });
  }
  return { closed: false, reason: "", slots };
}

function sign(value) {
  return createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
}

function makeSession() {
  const expires = String(Date.now() + 8 * 60 * 60 * 1000);
  const token = `${expires}.${sign(expires)}`;
  return `xbp_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`;
}

function checkSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)xbp_admin=([^;]+)/);
  if (!match) return false;
  const [expires, sig] = decodeURIComponent(match[1]).split(".");
  if (!expires || !sig || Number(expires) < Date.now()) return false;
  const expected = sign(expires);
  if (sig.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

async function readJson(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 100_000) throw new Error("Too large");
  }
  if (!body) return {};
  return JSON.parse(body);
}

function json(res, status, data, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(JSON.stringify(data));
}

function publicConfig() {
  return {
    name: config.name,
    address: config.address,
    phone: config.phone,
    phoneDisplay: config.phoneDisplay,
    whatsapp: config.whatsapp,
    email: config.email,
    mapsQuery: config.mapsQuery,
    mapsUrl: config.mapsUrl,
    instagram: config.instagram,
    tiktok: config.tiktok,
    facebook: config.facebook,
    hours: config.hours,
    byAppointment: config.byAppointment || [],
    slotMinutes: config.slotMinutes,
    capacity: config.capacity,
    bookingWindowDays: config.bookingWindowDays,
  };
}

function makeReference() {
  return `XBP-${randomBytes(3).toString("hex").toUpperCase()}`;
}

async function api(req, res, url) {
  const { pathname } = url;

  if (pathname === "/api/services" && req.method === "GET") {
    return json(res, 200, { services: await currentServices(), config: publicConfig() });
  }

  if (pathname === "/api/availability" && req.method === "GET") {
    const date = url.searchParams.get("date") || "";
    const service = url.searchParams.get("service") || "";
    const live = new Map((await currentServices()).map((s) => [s.id, s]));
    if (service && !live.has(service)) return json(res, 400, { error: "Unknown service." });
    return json(res, 200, { date, ...slotsForDate(date) });
  }

  if (pathname === "/api/availability/month" && req.method === "GET") {
    const month = url.searchParams.get("month") || "";
    if (!/^\d{4}-\d{2}$/.test(month)) return json(res, 400, { error: "Choose a valid month." });
    const [year, mon] = month.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    const counts = new Map(
      db
        .prepare(
          "SELECT date, COUNT(*) AS count FROM bookings WHERE date LIKE ? AND status != 'cancelled' GROUP BY date",
        )
        .all(`${month}-%`)
        .map((r) => [r.date, Number(r.count)]),
    );
    const now = lagosNow();
    const days = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${month}-${String(d).padStart(2, "0")}`;
      const hours = config.hours[dayName(date)];
      const past = date < now.date;
      let available = 0;
      if (hours && !past) {
        const total = Math.floor(
          (minutesOf(hours.close) - minutesOf(hours.open)) / config.slotMinutes,
        );
        const capacity = total * config.capacity;
        const booked = counts.get(date) || 0;
        available = Math.max(0, capacity - booked);
        if (date === now.date) {
          const passed = Math.ceil(
            Math.max(0, minutesOf(now.time) + config.leadMinutes - minutesOf(hours.open)) / config.slotMinutes,
          );
          available = Math.max(0, available - passed * config.capacity);
        }
      }
      days.push({ date, closed: !hours, past, available });
    }
    return json(res, 200, { month, days });
  }

  if (pathname === "/api/bookings" && req.method === "POST") {
    let body;
    try {
      body = await readJson(req);
    } catch {
      return json(res, 400, { error: "We could not read that request. Please try again." });
    }
    const live = new Map((await currentServices()).map((s) => [s.id, s]));
    const service = live.get(String(body.serviceId || ""));
    const date = String(body.date || "");
    const time = String(body.time || "");
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim();
    const notes = String(body.notes || "").trim().slice(0, 800);

    if (!service) return json(res, 400, { error: "Choose a service to continue." });
    if (!validDate(date)) return json(res, 400, { error: "Choose a valid date." });
    if (!/^\d{2}:\d{2}$/.test(time)) return json(res, 400, { error: "Choose a time slot." });
    if (name.length < 2) return json(res, 400, { error: "Enter your name." });
    if (!/^[+()\d\s-]{7,20}$/.test(phone)) return json(res, 400, { error: "Enter a phone number we can reach you on." });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { error: "Enter a valid email address, or leave it blank." });

    const availability = slotsForDate(date);
    if (availability.closed) return json(res, 400, { error: availability.reason });
    const slot = availability.slots.find((s) => s.time === time);
    if (!slot) return json(res, 400, { error: "That time is not in our opening hours." });
    if (!slot.available) return json(res, 409, { error: "That time was just taken. Please choose another." });

    let reference = makeReference();
    const insert = db.prepare(`
      INSERT INTO bookings (reference, service_id, service_name, date, time, name, phone, email, notes, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `);
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        insert.run(reference, service.id, service.name, date, time, name, phone, email, notes, new Date().toISOString());
        break;
      } catch (error) {
        if (!String(error.message).includes("UNIQUE") || attempt === 3) throw error;
        reference = makeReference();
      }
    }
    return json(res, 201, {
      booking: { reference, serviceId: service.id, serviceName: service.name, date, time, name, phone, email, notes },
    });
  }

  if (pathname === "/api/admin/login" && req.method === "POST") {
    const body = await readJson(req).catch(() => ({}));
    if (!verifyPasscode(body.passcode || "")) {
      return json(res, 401, { error: "That passcode is not correct." });
    }
    return json(res, 200, { ok: true }, { "Set-Cookie": makeSession() });
  }

  if (pathname === "/api/admin/setup" && req.method === "POST") {
    const body = await readJson(req).catch(() => ({}));
    if (process.env.ADMIN_PASSCODE) {
      return json(res, 409, { error: "The passcode is set in the project's environment variables." });
    }
    if (passcodeHash()) return json(res, 409, { error: "A staff passcode is already set." });
    const passcode = String(body.passcode || "");
    if (passcode.length < 6) return json(res, 400, { error: "Use at least 6 characters." });
    db.prepare("INSERT INTO settings (key, value) VALUES ('admin_passcode', ?)").run(hashPasscode(passcode));
    return json(res, 200, { ok: true }, { "Set-Cookie": makeSession() });
  }

  if (pathname === "/api/admin/logout" && req.method === "POST") {
    return json(res, 200, { ok: true }, { "Set-Cookie": "xbp_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });
  }

  if (pathname === "/api/admin/session" && req.method === "GET") {
    return json(res, 200, {
      signedIn: checkSession(req),
      setupRequired: !process.env.ADMIN_PASSCODE && !passcodeHash(),
    });
  }

  if (pathname === "/api/admin/bookings" && req.method === "GET") {
    if (!checkSession(req)) return json(res, 401, { error: "Sign in to view bookings." });
    const date = url.searchParams.get("date") || lagosNow().date;
    if (!validDate(date)) return json(res, 400, { error: "Choose a valid date." });
    const rows = db
      .prepare("SELECT * FROM bookings WHERE date = ? ORDER BY time ASC, created_at ASC")
      .all(date);
    return json(res, 200, { date, bookings: rows });
  }

  if (pathname === "/api/admin/status" && req.method === "POST") {
    if (!checkSession(req)) return json(res, 401, { error: "Sign in to view bookings." });
    const body = await readJson(req).catch(() => ({}));
    const status = String(body.status || "");
    if (!["pending", "confirmed", "cancelled"].includes(status)) return json(res, 400, { error: "Unknown status." });
    const result = db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, Number(body.id));
    if (!result.changes) return json(res, 404, { error: "Booking not found." });
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: "Not found." });
}

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === "/") rel = "/index.html";
  let filePath;
  if (!extname(rel)) {
    filePath = normalize(join(ROOT, `${rel}.html`));
  } else if (rel.endsWith(".html")) {
    filePath = normalize(join(ROOT, rel));
  } else {
    filePath = normalize(join(PUBLIC_DIR, rel));
  }
  if (!filePath.startsWith(ROOT) || filePath.startsWith(DATA_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("Not a file");
    const data = await readFile(filePath);
    const ext = extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-cache, must-revalidate",
    });
    res.end(data);
  } catch {
    if (existsSync(join(ROOT, "404.html")) && rel !== "/404.html") {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(await readFile(join(ROOT, "404.html")));
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    return await serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error(error);
    json(res, 500, { error: "Something went wrong on our side. Please try again." });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Xclusive Beauty Palace & Spa running on http://localhost:${PORT}`);
  if (!process.env.ADMIN_PASSCODE && !passcodeHash()) {
    console.warn("No staff passcode yet. Open /admin to create one, or set ADMIN_PASSCODE.");
  }
});
