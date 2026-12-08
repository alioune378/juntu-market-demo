/* Loads config.js / data.js / catalog.js (the same files the website uses) on the server. */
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
  SITE = { cfg: sandbox.window.JUNTU_CONFIG || {}, quote: sandbox.window.JUNTU_SHIP_QUOTE };
  return SITE;
}
