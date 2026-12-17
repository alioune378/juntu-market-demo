/* Loads config.js, data.js and catalog.js (the same files the website uses) on the server. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
function load(name) {
  for (const dir of [process.cwd(), path.resolve(process.cwd(), ".."), "/var/task"]) {
    const p = path.join(dir, name);
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8");
  }
  throw new Error("missing " + name);
}
let SITE;
export function site() {
  if (SITE) return SITE;
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(load("config.js"), sandbox);
  for (const f of ["data.js", "catalog.js"]) { try { vm.runInContext(load(f), sandbox); } catch (e) { console.error("site_load", f, String(e)); } }
  const products = new Map((sandbox.window.JUNTU_PRODUCTS || []).map(p => [p.id, p]));
  SITE = { cfg: sandbox.window.JUNTU_CONFIG || {}, quote: sandbox.window.JUNTU_SHIP_QUOTE, products };
  return SITE;
}
