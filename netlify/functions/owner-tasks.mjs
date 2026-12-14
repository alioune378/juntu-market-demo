/* Owner checklist (owner-tasks.html). Every call needs header x-owner-pin = OWNER_PIN, or
   x-task-key = OWNER_TASKS_KEY (the secret in Jamila's private link; it opens this checklist only,
   never orders or stock).
   GET  /api/owner-tasks                 -> { ok, answers, photos: [{ sku, at, bytes }] }
   GET  /api/owner-tasks?photo=JM-123    -> the saved photo (image/jpeg)
   POST /api/owner-tasks  JSON { sku, size?, price?, photoSent?, skipped? }  -> saves one answer
   PUT  /api/owner-tasks?photo=JM-123    body = JPEG (max 5 MB)  -> saves the photo for that product
   Stored in Netlify Blobs, store "juntu-owner-tasks": one key per answer "answer/<SKU>" (JSON) and
   "photo/<SKU>". The old single "answers" key is still read, so earlier answers are kept. One key per
   product means two answers sent at the same moment can no longer overwrite each other. */
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const env = k => (globalThis.Netlify?.env?.get?.(k)) || process.env[k] || "";
const SKU = /^JM-\d{3}$/;
const MAX = 5 * 1024 * 1024;
async function store() {
  const { getStore } = await import("@netlify/blobs");
  return getStore("juntu-owner-tasks");
}
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

export default async (req) => {
  const pin = env("OWNER_PIN"), key = env("OWNER_TASKS_KEY");
  if (!pin && !key) return json(503, { error: "not_configured" });
  const okPin = pin && (req.headers.get("x-owner-pin") || "") === pin;
  const okKey = key && key.length >= 16 && (req.headers.get("x-task-key") || "") === key;
  if (!okPin && !okKey) { await new Promise(r => setTimeout(r, 800)); return json(401, { error: "wrong_pin" }); }
  let s;
  try { s = await store(); } catch { return json(503, { error: "storage_unavailable" }); }
  const url = new URL(req.url);
  const photo = url.searchParams.get("photo");
  try {
    if (req.method === "GET" && photo) {
      if (!SKU.test(photo)) return json(400, { error: "bad_sku" });
      const b = await s.get("photo/" + photo, { type: "arrayBuffer" });
      if (!b) return json(404, { error: "not_found" });
      return new Response(b, { headers: { "content-type": "image/jpeg", "cache-control": "no-store" } });
    }
    if (req.method === "GET") {
      const answers = (await s.get("answers", { type: "json" })) || {};
      const { blobs: ab } = await s.list({ prefix: "answer/" });
      for (const b of ab) {
        const v = await s.get(b.key, { type: "json" });
        if (v) answers[b.key.slice(7)] = { ...(answers[b.key.slice(7)] || {}), ...v };
      }
      const { blobs } = await s.list({ prefix: "photo/" });
      const photos = [];
      for (const b of blobs) {
        const m = await s.getMetadata(b.key);
        photos.push({ sku: b.key.slice(6), at: m?.metadata?.at || "", bytes: m?.metadata?.bytes || 0 });
      }
      return json(200, { ok: true, answers, photos });
    }
    if (req.method === "PUT" && photo) {
      if (!SKU.test(photo)) return json(400, { error: "bad_sku" });
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > MAX) return json(413, { error: "bad_size" });
      const head = new Uint8Array(buf.slice(0, 3));
      if (!(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) return json(415, { error: "not_jpeg" });
      await s.set("photo/" + photo, buf, { metadata: { at: new Date().toISOString(), bytes: buf.byteLength } });
      return json(200, { ok: true });
    }
    if (req.method === "POST") {
      const b = await req.json().catch(() => null);
      if (!b || !SKU.test(b.sku || "")) return json(400, { error: "bad_request" });
      let a = await s.get("answer/" + b.sku, { type: "json" });
      if (!a) a = ((await s.get("answers", { type: "json" })) || {})[b.sku] || {};
      // An empty box never wipes an answer already saved.
      for (const k of ["size", "price"]) if (b[k] != null && clean(b[k], 40)) a[k] = clean(b[k], 40);
      for (const k of ["photoSent", "skipped"]) if (b[k] != null) a[k] = !!b[k];
      a.at = new Date().toISOString();
      await s.setJSON("answer/" + b.sku, a);
      return json(200, { ok: true });
    }
    return json(405, { error: "method_not_allowed" });
  } catch {
    return json(503, { error: "storage_unavailable" });
  }
};

export const config = { path: "/api/owner-tasks" };
