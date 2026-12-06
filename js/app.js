// Avvio dell'app: lingue, tema, mascotte, consenso, collegamento o sblocco, dati, wizard. La logica vive in js/logic/.
import { APP_VERSION } from "./version.js";
import { CONFIG } from "./config.js";
import { t, setLang, chooseLang, preferred, LINGUE, lang } from "./i18n.js";
import { getTheme, setTheme } from "./theme.js";
import { mascotSVG } from "./mascot.js";
import { mountMascot } from "./mascot-live.js";
import { toast } from "./ui.js";
import { share } from "./share.js";
import { setupInstall } from "./install.js";
import { setupUpdates } from "./update.js";
import { STEPS, pick, seen, markSeen, runTour } from "./tour.js";
import { gate, showLegal } from "./legal.js";
import * as usage from "./usage.js";
import { setMusic, wanted, playing } from "./music.js";
import { setupTabs, setTodayBadge } from "./tabs.js";
import * as data from "./data.js";
import { renderAll, badgeCount, setFilter } from "./views.js";
import { decide, showProject } from "./decide.js";
import { runConnect } from "./connect.js";
import { runUnlock } from "./unlock.js";
import { showGitHub, summary } from "./ghpage.js";

const $ = s => document.querySelector(s);
const REFRESH_MS = 5 * 60 * 1000; // R-LIVE-01
let mascot = { say: (ev) => toast(t(`mascot.ev.${ev}`)) }; // senza mascotte i messaggi diventano avvisi

function render(snap = data.snap()) {
  $("#ver").textContent = t("ui.version", { v: APP_VERSION });
  renderAll(snap);
  setTodayBadge(badgeCount(snap));
  if (snap) { const b = document.createElement("button"); b.type = "button"; b.className = "link"; b.dataset.act = "refresh"; b.textContent = t("today.refresh"); $("#todayBody").append(b); }
}

/** Aggiorna dai server; gli errori diventano avvisi chiari (R-CONN-04, R-LIVE-02), i dati vecchi restano. */
async function update({ quiet = false } = {}) {
  if (!data.unlocked() || !navigator.onLine) return;
  try {
    const before = data.snap() ? badgeCount(data.snap()) : null, snap = await data.refresh();
    const n = badgeCount(snap);
    if (!quiet) mascot.say(n ? "synced" : "allclear");
    else if (before != null && n > before) mascot.say("newDecision", "wow");
  } catch (e) {
    const k = e.message === "bad-hub" ? "badHub" : e.info?.kind || "other";
    toast(t(`err.${k}`), k === "token" ? { label: t("gh.open"), run: openGitHub } : undefined);
  }
}

function openGitHub() { $("#settings").close(); showGitHub({ onChanged: () => update(), onLock: lockNow }); }
async function lockNow() { data.lock(); render(null); await runUnlock({ mascotSvg: CONFIG.mascot ? mascotSVG({ size: 72 }) : "" }); render(); update({ quiet: true }); }

/** Azioni nelle schede (event delegation): decidi, dettaglio, filtro, aggiorna, GitHub. */
function setupActions() {
  $("#main").addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const snap = data.snap(), p = snap?.hub.projects.find(x => x.id === b.dataset.p);
    const sent = () => { render(); mascot.say("sent", "wow"); usage.track("decision"); };
    if (b.dataset.act === "decide" && p) {
      if (!data.secrets()?.data) return toast(t("dec.needData"));
      { const x = p.pending[+b.dataset.i]; decide(p, x.text, { onSent: sent, info: x.info }); }
    }
    if (b.dataset.act === "project" && p) showProject(p, snap, { onSent: sent });
    if (b.dataset.act === "filter") { setFilter(b.dataset.f); render(); document.querySelector(`[data-f="${b.dataset.f}"]`)?.focus(); }
    if (b.dataset.act === "refresh") update();
    if (b.dataset.act === "github") openGitHub();
  });
}

function setupSettings() {
  const dlg = $("#settings"), sel = $("#lang");
  for (const [code, v] of Object.entries(LINGUE)) sel.add(new Option(v.name, code));
  sel.value = lang();
  sel.onchange = async () => { await chooseLang(sel.value); render(); mascot.say("hello"); };
  const current = getTheme();
  dlg.querySelectorAll('input[name="theme"]').forEach(r => { r.checked = r.value === current; r.onchange = () => setTheme(r.value); });
  $("#statsRow").hidden = !usage.available();
  $("#stats").checked = usage.consent() === true;
  $("#stats").onchange = e => usage.setConsent(e.target.checked);
  $("#settingsBtn").onclick = () => { $("#ghSummary").textContent = summary(); $("#ghRow").hidden = !data.hasVault(); dlg.showModal(); };
  $("#ghRow").onclick = openGitHub;
  $("#tourAgain").onclick = () => { dlg.close(); tour(STEPS); };
}

const tour = steps => runTour(steps, { mascotSvg: CONFIG.mascot ? mascotSVG({ size: 64 }) : "", onEnd: () => markSeen(APP_VERSION) });

async function start() {
  await setLang(preferred());
  setTheme(getTheme());
  if (CONFIG.mascot) {
    $("#logo").innerHTML = mascotSVG({ size: 44 });
    mascot = mountMascot($("#mascot"), $("#bubble"));
    $("#logo").onclick = () => mascot.say("cheer");
  } else {
    $(".hero").hidden = true;
    $("#logo").innerHTML = '<img src="icons/icon.svg" alt="" width="44" height="44">';
  }

  setupSettings();
  $("#share").onclick = async () => { if ((await share()) === "shared") usage.track("share"); };
  $("#help").onclick = () => tour(STEPS);
  $("#legalBtn").onclick = showLegal;
  setupInstall($("#install"), () => mascot.say("installed", "wow"));
  if (CONFIG.music) {
    const btn = $("#music");
    const paint = () => { btn.setAttribute("aria-pressed", String(playing())); btn.firstElementChild.className = `ic ic-${playing() ? "music" : "music-off"}`; };
    btn.hidden = false; btn.onclick = () => { setMusic(!playing()); paint(); }; paint();
    // I browser chiedono un tocco prima dell'audio: riaccende la musica al primo tocco, tranne sul suo pulsante.
    if (wanted()) addEventListener("pointerdown", e => { if (!btn.contains(e.target) && !playing()) { setMusic(true); paint(); } }, { once: true });
  }

  setupTabs();
  setupActions();
  render(null);

  const ok = await gate({ mascotSvg: CONFIG.mascot ? mascotSVG({ size: 72 }) : "", askStats: usage.available() && usage.consent() === null });
  if (ok && usage.available()) usage.setConsent(ok.stats);
  usage.track("open");
  // R-TOUR-01: dopo privacy, collegamento a passi (primo avvio) oppure sblocco; poi il giro delle schede.
  const ms = CONFIG.mascot ? mascotSVG({ size: 72 }) : "";
  if (!data.hasVault()) { await runConnect(); mascot.say("connected", "wow"); }
  else { await runUnlock({ mascotSvg: ms }); mascot.say("hello"); }
  render();
  data.onChange(() => render());
  tour(pick(seen(), APP_VERSION));
  update({ quiet: true });
  setInterval(() => { if (document.visibilityState === "visible") update({ quiet: true }); }, REFRESH_MS);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") update({ quiet: true }); });
  addEventListener("online", () => update({ quiet: true })); // di nuovo in rete: dati freschi subito
}
setupUpdates(); // subito: una versione nuova già scaricata si attiva prima dello sblocco
start();
