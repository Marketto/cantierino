// Avvio dell'app: lingue, tema, mascotte, consenso, wizard, strumenti. La logica vive in js/logic/.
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
import { load, save } from "./store.js";
import { makeBackup, readBackup } from "./logic/backup.js";
import { setupTabs, setTodayBadge } from "./tabs.js";

const $ = s => document.querySelector(s);
let state = load();
let mascot = { say: (ev) => toast(t(`mascot.ev.${ev}`)) }; // senza mascotte i messaggi diventano avvisi

function render() {
  $("#ver").textContent = t("ui.version", { v: APP_VERSION });
  setTodayBadge(0); // decisioni in attesa: arrivano col collegamento a GitHub (R-CONN, R-DEC)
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
  $("#settingsBtn").onclick = () => dlg.showModal();
  $("#tourAgain").onclick = () => { dlg.close(); tour(STEPS); };
  // R18: esporta/importa da file
  $("#exportBtn").onclick = () => {
    const url = URL.createObjectURL(new Blob([makeBackup(CONFIG.id, APP_VERSION, state)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `${CONFIG.id}-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    usage.track("export");
  };
  $("#importBtn").onclick = () => $("#importFile").click();
  $("#importFile").onchange = async e => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    try {
      const before = state;
      state = readBackup(await f.text(), CONFIG.id); save(state); render(); dlg.close(); mascot.say("imported", "wow"); usage.track("import");
      toast(t("backup.done"), { label: t("backup.undo"), run: () => { state = before; save(state); render(); } }); // si può annullare
    }
    catch { toast(t("backup.bad")); }
  };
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
  render();

  const ok = await gate({ mascotSvg: CONFIG.mascot ? mascotSVG({ size: 72 }) : "", askStats: usage.available() && usage.consent() === null });
  if (ok && usage.available()) usage.setConsent(ok.stats);
  usage.track("open");
  tour(pick(seen(), APP_VERSION));
  mascot.say("hello");
  setupUpdates();
}
start();
