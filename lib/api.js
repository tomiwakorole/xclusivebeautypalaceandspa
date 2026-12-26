// Shared API for the local server (server.js) and the Vercel function (api/index.js).
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  bookingsForDate,
  getSetting,
  insertBooking,
  monthCounts,
  setSetting,
  slotCounts,
  updateBookingStatus,
} from "./store.js";

function readProjectJson(name) {
  const candidates = [new URL(`../${name}`, import.meta.url), join(process.cwd(), name)];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return JSON.parse(readFileSync(candidate, "utf8"));
  }
  throw new Error(`${name} not found`);
}

const config = readProjectJson("config.json");
const servicesFile = readProjectJson("services.json");
const services = Array.isArray(servicesFile) ? servicesFile : servicesFile.services || [];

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

async function slotsForDate(dateStr) {
  if (!validDate(dateStr)) return { closed: true, reason: "Choose a valid date.", slots: [] };
  const now = lagosNow();
  if (dateStr < now.date) return { closed: true, reason: "This date has passed.", slots: [] };
  const hours = config.hours[dayName(dateStr)];
  if (!hours) return { closed: true, reason: "We are closed on this day.", slots: [] };

  const taken = await slotCounts(dateStr);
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

function fallbackSecret() {
  const dataDir = process.env.DATA_DIR || join(process.cwd(), "data");
  try {
    mkdirSync(dataDir, { recursive: true });
    const path = join(dataDir, "session-secret.txt");
    if (existsSync(path)) return readFileSync(path, "utf8").trim();
    const value = randomBytes(32).toString("hex");
    writeFileSync(path, value, { mode: 0o600 });
    return value;
  } catch {
    return "";
  }
}

let sessionSecretCache;
async function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (sessionSecretCache) return sessionSecretCache;
  let value = await getSetting("session_secret").catch(() => "");
  if (!value) {
    value = fallbackSecret();
    if (!value) value = randomBytes(32).toString("hex");
    await setSetting("session_secret", value).catch(() => {});
  }
  sessionSecretCache = value;
  return value;
}

async function sign(value) {
  return createHmac("sha256", await sessionSecret()).update(value).digest("hex");
}

async function makeSession() {
  const expires = String(Date.now() + 8 * 60 * 60 * 1000);
  const token = `${expires}.${await sign(expires)}`;
  return `xbp_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800; Secure`;
}

async function checkSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)xbp_admin=([^;]+)/);
  if (!match) return false;
  const [expires, sig] = decodeURIComponent(match[1]).split(".");
  if (!expires || !sig || Number(expires) < Date.now()) return false;
  const expected = await sign(expires);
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
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return req.body ? JSON.parse(req.body) : {};
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 100_000) throw new Error("Too large");
  }
  if (!body) return {};
  return JSON.parse(body);
}

function json(res, status, data, headers = {}) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(payload);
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

function hashPasscode(passcode) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(passcode, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

async function passcodeHash() {
  return getSetting("admin_passcode");
}

async function verifyPasscode(passcode) {
  if (process.env.ADMIN_PASSCODE) return safeEqual(passcode, process.env.ADMIN_PASSCODE);
  const stored = await passcodeHash();
  if (!stored) return false;
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = scryptSync(String(passcode), salt, 64).toString("hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

export async function api(req, res, url) {
  const { pathname } = url;

  if (pathname === "/api/services" && req.method === "GET") {
    return json(res, 200, { services, config: publicConfig() });
  }

  if (pathname === "/api/availability" && req.method === "GET") {
    const date = url.searchParams.get("date") || "";
    const service = url.searchParams.get("service") || "";
    if (service && !services.some((s) => s.id === service)) return json(res, 400, { error: "Unknown service." });
    return json(res, 200, { date, ...(await slotsForDate(date)) });
  }

  if (pathname === "/api/availability/month" && req.method === "GET") {
    const month = url.searchParams.get("month") || "";
    if (!/^\d{4}-\d{2}$/.test(month)) return json(res, 400, { error: "Choose a valid month." });
    const [year, mon] = month.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    const counts = await monthCounts(month);
    const now = lagosNow();
    const days = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${month}-${String(d).padStart(2, "0")}`;
      const hours = config.hours[dayName(date)];
      const past = date < now.date;
      let available = 0;
      if (hours && !past) {
        const total = Math.floor((minutesOf(hours.close) - minutesOf(hours.open)) / config.slotMinutes);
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
    const service = services.find((s) => s.id === String(body.serviceId || ""));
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

    const availability = await slotsForDate(date);
    if (availability.closed) return json(res, 400, { error: availability.reason });
    const slot = availability.slots.find((s) => s.time === time);
    if (!slot) return json(res, 400, { error: "That time is not in our opening hours." });
    if (!slot.available) return json(res, 409, { error: "That time was just taken. Please choose another." });

    let reference = makeReference();
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        await insertBooking({
          reference,
          serviceId: service.id,
          serviceName: service.name,
          date,
          time,
          name,
          phone,
          email,
          notes,
          createdAt: new Date().toISOString(),
        });
        break;
      } catch (error) {
        const message = String(error?.message || "");
        const isDuplicate = message.includes("UNIQUE") || message.includes("duplicate key");
        if (!isDuplicate || attempt === 3) throw error;
        reference = makeReference();
      }
    }
    return json(res, 201, {
      booking: { reference, serviceId: service.id, serviceName: service.name, date, time, name, phone, email, notes },
    });
  }

  if (pathname === "/api/admin/login" && req.method === "POST") {
    const body = await readJson(req).catch(() => ({}));
    if (!(await verifyPasscode(body.passcode || ""))) {
      return json(res, 401, { error: "That passcode is not correct." });
    }
    return json(res, 200, { ok: true }, { "Set-Cookie": await makeSession() });
  }

  if (pathname === "/api/admin/setup" && req.method === "POST") {
    const body = await readJson(req).catch(() => ({}));
    if (process.env.ADMIN_PASSCODE) {
      return json(res, 409, { error: "The passcode is set in the project's environment variables." });
    }
    if (await passcodeHash()) return json(res, 409, { error: "A staff passcode is already set." });
    const passcode = String(body.passcode || "");
    if (passcode.length < 6) return json(res, 400, { error: "Use at least 6 characters." });
    await setSetting("admin_passcode", hashPasscode(passcode));
    return json(res, 200, { ok: true }, { "Set-Cookie": await makeSession() });
  }

  if (pathname === "/api/admin/logout" && req.method === "POST") {
    return json(res, 200, { ok: true }, { "Set-Cookie": "xbp_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });
  }

  if (pathname === "/api/admin/session" && req.method === "GET") {
    return json(res, 200, {
      signedIn: await checkSession(req),
      setupRequired: !process.env.ADMIN_PASSCODE && !(await passcodeHash()),
    });
  }

  if (pathname === "/api/admin/bookings" && req.method === "GET") {
    if (!(await checkSession(req))) return json(res, 401, { error: "Sign in to view bookings." });
    const date = url.searchParams.get("date") || lagosNow().date;
    if (!validDate(date)) return json(res, 400, { error: "Choose a valid date." });
    const rows = await bookingsForDate(date);
    return json(res, 200, { date, bookings: rows });
  }

  if (pathname === "/api/admin/status" && req.method === "POST") {
    if (!(await checkSession(req))) return json(res, 401, { error: "Sign in to view bookings." });
    const body = await readJson(req).catch(() => ({}));
    const status = String(body.status || "");
    if (!["pending", "confirmed", "cancelled"].includes(status)) return json(res, 400, { error: "Unknown status." });
    const changes = await updateBookingStatus(Number(body.id), status);
    if (!changes) return json(res, 404, { error: "Booking not found." });
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: "Not found." });
}
