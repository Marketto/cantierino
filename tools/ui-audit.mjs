// R09–R11: controllo dell'interfaccia con Playwright + axe-core (WCAG 2.2 AA).
// Larghezze 320, 390, 768, 1280, 1920 · temi chiaro, scuro, alto contrasto, daltonici · più consenso, wizard,
// tema automatico (sistema scuro e «contrasto alto») e arabo da destra a sinistra.
// Per ogni stato: scorrimento orizzontale, controlli fuori schermo, controlli sovrapposti, bersagli < 44 px, regole axe.
//   node tools/ui-audit.mjs [--shots cartella] [--quick]     → «UI OK» oppure un problema per riga (uscita 1)
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { join, extname, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { routeGitHub } from "./ui-fixtures.mjs";

const ROOT = resolve(process.cwd());
const AXE = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg("--shots"), QUICK = process.argv.includes("--quick");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const srv = createServer(async (q, s) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  const file = resolve(join(ROOT, p.endsWith("/") ? p + "index.html" : p));
  if (!file.startsWith(ROOT + sep)) { s.writeHead(403); return s.end(); }
  try { const b = await readFile(file); s.writeHead(200, { "content-type": MIME[extname(p)] || "text/html" }); s.end(b); }
  catch { s.writeHead(404); s.end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r)); // solo in locale
const URL0 = `http://127.0.0.1:${srv.address().port}/`;
const ID = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8")).name;
const WIDTHS = QUICK ? [390, 1280] : [320, 390, 768, 1280, 1920];
const THEMES = QUICK ? ["light", "dark"] : ["light", "dark", "contrast", "cb"];
// Stati in più: tema automatico con il sistema scuro e con «contrasto alto», e arabo (da destra a sinistra).
const EXTRA = QUICK ? [] : [{ theme: "auto", colorScheme: "dark", w: 390 }, { theme: "auto", contrast: "more", w: 390 }, { theme: "light", lang: "ar", w: 390 }, { theme: "light", lang: "ar", w: 1280 }];
const issues = new Map();
const add = (k, v) => { if (!issues.has(k)) issues.set(k, v); };

// Eseguito nella pagina: problemi di layout.
const layout = () => {
  const out = [], W = innerWidth, name = el => (el.getAttribute("aria-label") || el.textContent || el.id || el.tagName).trim().slice(0, 30);
  if (document.documentElement.scrollWidth > W + 1) out.push(`scorrimento orizzontale (${document.documentElement.scrollWidth}px > ${W}px)`);
  const ctl = [...document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=button]")]
    .filter(el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width && r.height && cs.visibility !== "hidden" && !el.closest(".skip,[hidden]"); });
  const top = document.querySelector("dialog[open], .tour");
  const scope = top ? ctl.filter(el => top.contains(el)) : ctl;
  for (const el of scope) {
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.push(`fuori schermo: ${name(el)}`);
    const small = el.matches("input[type=radio], input[type=checkbox]") ? false : (r.width < 43.5 || r.height < 43.5);
    if (small && !el.closest("p, li > span")) out.push(`bersaglio < 44px: ${name(el)} (${Math.round(r.width)}×${Math.round(r.height)})`);
  }
  for (let i = 0; i < scope.length; i++) for (let j = i + 1; j < scope.length; j++) {
    const a = scope[i].getBoundingClientRect(), b = scope[j].getBoundingClientRect();
    // La barra delle schede è fissa in basso: il contenuto le scorre sotto per scelta, non è una sovrapposizione.
    if (!!scope[i].closest(".tabbar") !== !!scope[j].closest(".tabbar")) continue;
    if (scope[i].contains(scope[j]) || scope[j].contains(scope[i]) || scope[i].closest("label") === scope[j].closest("label") && scope[i].closest("label")) continue;
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 2 && oy > 2) out.push(`sovrapposti: ${name(scope[i])} / ${name(scope[j])}`);
  }
  return out;
};

async function audit(page, where) {
  for (const p of await page.evaluate(layout)) add(`${where}: ${p}`.replace(/@\d+px/, ""), `${where} · ${p}`);
  await page.evaluate(AXE); // evaluate non passa dalla CSP della pagina (addScriptTag sì)
  const res = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations
    .map(v => ({ id: v.id, n: v.nodes.length, t: v.nodes[0]?.target?.join(" ") })));
  for (const v of res) add(`axe ${v.id} ${where.split("@")[0]}`, `${where} · axe ${v.id} (${v.n}): ${v.t}`);
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const RUNS = [...THEMES.flatMap(theme => WIDTHS.map(w => ({ theme, w }))), ...EXTRA];
for (const run of RUNS) {
  const { w } = run, theme = run.theme + (run.lang ? "-" + run.lang : "") + (run.contrast ? "-contrasto" : "") + (run.colorScheme ? "-" + run.colorScheme : "");
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 700 ? 780 : 900 }, locale: run.lang === "ar" ? "ar" : "it-IT", reducedMotion: "reduce",
    colorScheme: run.colorScheme || "light", ...(run.contrast ? { contrast: run.contrast } : {}) });
  await ctx.addInitScript(([id, th, lang]) => {
    if (!localStorage.getItem(`${id}:theme`)) localStorage.setItem(`${id}:theme`, th);
    if (lang && !localStorage.getItem(`${id}:lang`)) localStorage.setItem(`${id}:lang`, lang);
  }, [ID, run.theme, run.lang || ""]);
  await routeGitHub(ctx); // GitHub finto: dati inventati, nessuna rete
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); }); // R-SEC-01: niente bloccato dalla CSP
  await page.goto(URL0); await page.waitForTimeout(600);
  const shot = async name => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${theme}-${w}.png` }); };
  const full = w === 390; // i passi del primo avvio si controllano a 390 px in ogni tema
  if (full && await page.locator("dialog#gate[open]").count()) {
    await audit(page, `consenso ${theme}@${w}`); await shot("consenso");
  }
  while (await page.locator("dialog#gate[open]").count()) { await page.check("#gateOk"); await page.check("#gateDisc"); await page.click("#gateGo"); await page.waitForTimeout(300); }
  // Collegamento a passi (R-CONN-05): token → PIN → dati (→ passkey, se il browser la offre).
  await page.waitForSelector("dialog#connect[open]");
  if (full) { await audit(page, `collegamento-token ${theme}@${w}`); await shot("collegamento-token"); }
  await page.fill("#tok", "github_pat_" + "x".repeat(40)); await page.click("#verify"); await page.waitForSelector("#connect .own");
  await page.click("#next");
  if (full) { await audit(page, `collegamento-pin ${theme}@${w}`); await shot("collegamento-pin"); }
  await page.fill("#p1", "12345678"); await page.fill("#p2", "12345678"); await page.click("#next");
  if (full) { await audit(page, `collegamento-dati ${theme}@${w}`); await shot("collegamento-dati"); }
  await page.selectOption("#drepo", "demo/dati-progetti"); await page.click("#next");
  await page.waitForFunction(() => !document.querySelector("dialog#connect[open]") || document.querySelector("#connect #skip"));
  if (await page.locator("#connect #skip").count()) await page.click("#connect #skip");
  await page.waitForTimeout(800);
  if (full) {
    if (await page.locator(".tour").count()) {
      await page.click('.tour [data-t="next"]'); await page.waitForTimeout(300);
      await audit(page, `wizard ${theme}@${w}`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/wizard-${theme}-${w}.png` });
    }
  }
  while (await page.locator(".tour").count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(150); }
  // Le tre schede (R-UI-01): ognuna controllata in ogni tema e larghezza.
  for (const tab of ["today", "projects", "activity"]) {
    await page.click(`#tab-${tab}`); await page.waitForTimeout(150);
    await audit(page, `${tab} ${theme}@${w}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${tab}-${theme}-${w}.png`, fullPage: true });
  }
  await page.click("#tab-today");
  // Decidi (R-DEC): finestra con anteprima.
  await page.click("#tab-today"); await page.click('[data-act="decide"]'); await page.waitForTimeout(200);
  await audit(page, `decidi ${theme}@${w}`); await shot("decidi");
  await page.keyboard.press("Escape"); await page.waitForTimeout(150);
  await page.click("#settingsBtn"); await page.waitForTimeout(200);
  await audit(page, `impostazioni ${theme}@${w}`);
  if (full) await shot("impostazioni");
  // Pagina GitHub (R-SEC-05) e sblocco (R-SEC-04).
  await page.click("#ghRow"); await page.waitForTimeout(200);
  await audit(page, `github ${theme}@${w}`); if (full) await shot("github");
  if (full) {
    await page.click("#lockBtn"); await page.waitForSelector("dialog#unlock[open]");
    await audit(page, `sblocco ${theme}@${w}`); await shot("sblocco");
    await page.fill("#pin", "12345678"); await page.click("#pinGo"); await page.waitForFunction(() => !document.querySelector("dialog#unlock[open]"));
  }
  for (const e of errors) add(`errore ${e}`, `errore JavaScript: ${e}`);
  await ctx.close();
}
await browser.close(); srv.close();
if (issues.size) { for (const v of issues.values()) console.log(v); console.log(`UI: ${issues.size} problemi`); process.exit(1); }
console.log(`UI OK (${WIDTHS.length} larghezze × ${THEMES.length} temi${EXTRA.length ? ` + ${EXTRA.length} stati: automatico scuro e contrasto alto, arabo` : ""})`);
