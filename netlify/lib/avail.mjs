/* Product availability shared by the availability API and the checkout function.
   Stored in Netlify Blobs (store "juntu-availability", key "map") as
   { "<product id>": { status: "in" | "ask" | "out", qty: number|null, at: ISO date } }.
   "in" = Available, "ask" = Subject to availability (default), "out" = Sold out.
   Quantities are for the owner only; the storefront never shows a number. */
export const STATUSES = ["in", "ask", "out"];
async function store() {
  const { getStore } = await import("@netlify/blobs");
  return getStore("juntu-availability");
}
export async function readAvailability() {
  try { return (await (await store()).get("map", { type: "json" })) || {}; }
  catch { return null; } // storage unavailable: callers fall back to "Subject to availability"
}
export async function writeAvailability(map) {
  await (await store()).setJSON("map", map);
}
