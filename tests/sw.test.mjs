// R06: la cache offline elenca solo file che esistono (altrimenti l'installazione del service worker fallisce
// e i telefoni non ricevono più aggiornamenti) e tutti i moduli di js/ (altrimenti l'app offline si rompe).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const core = JSON.parse(sw.match(/const CORE = (\[[\s\S]*?\]);/)[1]);
const here = p => new URL("../" + p, import.meta.url);
const jsFiles = dir => fs.readdirSync(here(dir)).filter(f => f.endsWith(".js")).map(f => dir + "/" + f);

test("sw.js: ogni file della cache esiste", () => {
  // Nel modello di app-forge le icone non ci sono ancora: le crea npm run icons alla nascita dell'app.
  const noIcons = !fs.existsSync(here("icons"));
  for (const f of core) if (f !== "./" && !(noIcons && f.startsWith("icons/"))) assert.ok(fs.existsSync(here(f)), `manca ${f}: il service worker non si installerebbe`);
});
test("sw.js: tutti i moduli di js/ sono in cache", () => {
  for (const f of [...jsFiles("js"), ...jsFiles("js/logic")]) assert.ok(core.includes(f), `${f} non è in CORE di sw.js`);
});
