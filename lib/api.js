// Shared API for the local server and the Vercel functions.
// Bookings are sent straight to WhatsApp, so the API only serves the service
// catalogue and opening hours. No database is needed.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

function slotsForDate(dateStr) {
  if (!validDate(dateStr)) return { closed: true, reason: "Choose a valid date.", slots: [] };
  const now = lagosNow();
  if (dateStr < now.date) return { closed: true, reason: "This date has passed.", slots: [] };
  const hours = config.hours[dayName(dateStr)];
  if (!hours) return { closed: true, reason: "We are closed on this day.", slots: [] };

  const open = minutesOf(hours.open);
  const close = minutesOf(hours.close);
  const step = config.slotMinutes;
  const slots = [];
  for (let m = open; m + step <= close; m += step) {
    const time = hhmmOf(m);
    const past = dateStr === now.date && m < minutesOf(now.time) + config.leadMinutes;
    slots.push({ time, available: !past, left: past ? 0 : config.capacity });
  }
  return { closed: false, reason: "", slots };
}

function json(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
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

export async function api(req, res, url) {
  const { pathname } = url;

  if (pathname === "/api/services" && req.method === "GET") {
    return json(res, 200, { services, config: publicConfig() });
  }

  if (pathname === "/api/availability" && req.method === "GET") {
    const date = url.searchParams.get("date") || "";
    const service = url.searchParams.get("service") || "";
    if (service && !services.some((s) => s.id === service)) return json(res, 400, { error: "Unknown service." });
    return json(res, 200, { date, ...slotsForDate(date) });
  }

  if (pathname === "/api/availability/month" && req.method === "GET") {
    const month = url.searchParams.get("month") || "";
    if (!/^\d{4}-\d{2}$/.test(month)) return json(res, 400, { error: "Choose a valid month." });
    const [year, mon] = month.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    const now = lagosNow();
    const days = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${month}-${String(d).padStart(2, "0")}`;
      const hours = config.hours[dayName(date)];
      const past = date < now.date;
      let available = 0;
      if (hours && !past) {
        const total = Math.floor((minutesOf(hours.close) - minutesOf(hours.open)) / config.slotMinutes);
        available = total * config.capacity;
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

  return json(res, 404, { error: "Not found." });
}
