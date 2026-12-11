/* Customer emails through Resend (switches on when RESEND_API_KEY and NOTIFY_FROM are set in Netlify,
   e.g. NOTIFY_FROM = "Juntu Market <orders@yourdomain.com>" on a domain verified in Resend).
   If not configured, nothing is sent and the order page still shows the status. */
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const emailOn = () => !!(process.env.RESEND_API_KEY && process.env.NOTIFY_FROM);
export function message(kind, o, origin) {
  const first = esc((o.name || "").split(" ")[0] || "there"), track = `${origin}/#track?no=${encodeURIComponent(o.no)}&email=${encodeURIComponent(o.email || "")}`;
  const fx = o.tracking ? `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(o.tracking)}` : "";
  const T = {
    shipped: [`Your Juntu Market order ${o.no} is on its way`, `<p>Hi ${first},</p><p>Good news: your order <b>${esc(o.no)}</b> is packed and on its way with FedEx.</p><p>FedEx tracking number: <b>${esc(o.tracking)}</b><br><a href="${fx}">Track it on FedEx</a> · <a href="${track}">See your order</a></p>`],
    delivered: [`Your Juntu Market order ${o.no} was delivered`, `<p>Hi ${first},</p><p>FedEx shows your order <b>${esc(o.no)}</b> as delivered. Thank you for shopping with Juntu Market!</p><p><a href="${track}">See your order</a></p>`],
    received: [`Order ${o.no} confirmed: thank you for shopping at Juntu Market`, `<p>Hi ${first},</p><p>Thank you! We received your order <b>${esc(o.no)}</b> and your payment.</p>${(o.items || []).length ? `<p>${(o.items || []).map(esc).join("<br>")}</p>` : ""}${o.total != null ? `<p>Total paid: <b>$${Number(o.total).toFixed(2)}</b></p>` : ""}<p>${o.mode === "pickup" ? "Pickup at Juntu African Market, 3826 E Shelby Dr, Memphis, TN 38118. We'll let you know when your order is ready; please wait for that message before coming to the store." : "We'll email you the FedEx tracking number as soon as your package ships."}</p><p><a href="${track}">See your order</a></p>`],
    ready: [`Your Juntu Market order ${o.no} is ready for pickup`, `<p>Hi ${first},</p><p>Your order <b>${esc(o.no)}</b> is ready. Pick it up at Juntu African Market, 3826 E Shelby Dr, Memphis, TN 38118.</p><p><a href="${track}">See your order</a></p>`]
  }[kind];
  return T ? { subject: T[0], html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#141414">${T[1]}<p style="color:#666;font-size:13px">Questions? Call (901) 691-2274.</p></div>` } : null;
}
export async function notify(kind, o, origin) {
  if (!emailOn() || !o.email) return false;
  const m = message(kind, o, origin); if (!m) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.NOTIFY_FROM, to: [o.email], subject: m.subject, html: m.html }) });
    if (!r.ok) { console.error("email_failed", o.no, kind, r.status); return false; }
    return true;
  } catch (e) { console.error("email_failed", o.no, kind, String(e)); return false; }
}

/* New-order alert to the store (OWNER_EMAIL in Netlify, e.g. Jamila's email). */
export async function notifyOwner(o, origin) {
  const to = process.env.OWNER_EMAIL;
  if (!emailOn() || !to) return false;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5">
<p><b>New order ${esc(o.no)}</b> · ${o.mode === "pickup" ? "STORE PICKUP" : "SHIP WITH FEDEX"}</p>
<p>${esc(o.name)} · ${esc(o.phone)} · ${esc(o.email)}</p>
<p>${(o.items || []).map(esc).join("<br>")}</p>
<p>Total paid: <b>$${Number(o.total || 0).toFixed(2)}</b></p>
${o.ship ? `<p>Ship to: ${esc([o.ship.name, o.ship.line1, o.ship.line2, o.ship.city, o.ship.state, o.ship.postal_code].filter(Boolean).join(", "))}</p>` : ""}
${o.alert ? `<p style="color:#C8292F"><b>${esc(o.alert)}</b></p>` : ""}
<p><a href="${origin}/owner.html">Open the orders page</a></p></div>`;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.NOTIFY_FROM, to: [to], subject: `New order ${o.no} (${o.mode === "pickup" ? "pickup" : "ship"}) · $${Number(o.total || 0).toFixed(2)}`, html }) });
    return r.ok;
  } catch { return false; }
}
