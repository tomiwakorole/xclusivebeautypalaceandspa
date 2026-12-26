// Vercel function: every /api/* request runs through the shared API.
import { api } from "../lib/api.js";

export default async function handler(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  try {
    await api(req, res, url);
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: "Something went wrong on our side. Please try again." }));
  }
}

export const config = { runtime: "nodejs" };
