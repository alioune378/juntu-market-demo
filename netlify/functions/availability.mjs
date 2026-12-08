/* GET  /api/availability  -> { ok, map }            (public; used by the storefront)
   POST /api/availability  -> header x-owner-pin, body { updates: [{ id, status, qty }] }
   The PIN is the OWNER_PIN environment variable in Netlify. */
import { readAvailability, writeAvailability, STATUSES } from "../lib/avail.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const envPin = () => (globalThis.Netlify?.env?.get?.("OWNER_PIN")) || process.env.OWNER_PIN || "";

export default async (req) => {
  if (req.method === "GET") {
    const map = await readAvailability();
    return json(200, { ok: map !== null, map: map || {} });
  }
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const pin = envPin();
  if (!pin) return json(503, { error: "not_configured" });
  if ((req.headers.get("x-owner-pin") || "") !== pin) {
    await new Promise(r => setTimeout(r, 800)); // slow down guessing
    return json(401, { error: "wrong_pin" });
  }
  let body; try { body = await req.json(); } catch { return json(400, { error: "bad_json" }); }
  if (body && body.check) return json(200, { ok: true }); // PIN check only
  const ups = Array.isArray(body?.updates) ? body.updates : [];
  if (!ups.length || ups.length > 1000) return json(400, { error: "no_updates" });
  for (const u of ups) {
    if (typeof u?.id !== "string" || !/^[a-z0-9-]{1,80}$/.test(u.id)) return json(400, { error: "bad_id", id: u?.id });
    if (!STATUSES.includes(u.status)) return json(400, { error: "bad_status", id: u.id });
    if (u.qty != null && !(Number.isInteger(u.qty) && u.qty >= 0 && u.qty <= 99999)) return json(400, { error: "bad_qty", id: u.id });
  }
  const map = await readAvailability();
  if (map === null) return json(503, { error: "storage_unavailable" });
  const at = new Date().toISOString();
  for (const u of ups) map[u.id] = { status: u.status, qty: u.qty ?? null, at };
  await writeAvailability(map);
  return json(200, { ok: true, map });
};

export const config = { path: "/api/availability" };
