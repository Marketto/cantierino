// R06: aggiornamenti automatici. Controlla all'apertura, al rientro nell'app e ogni ora.
// La nuova versione si attiva da sola quando apri l'app o ci rientri (se non hai una finestra aperta),
// oppure subito con «Aggiorna». Sul telefono un'app installata non si chiude quasi mai davvero:
// aspettare la «prossima apertura» del browser lasciava la versione vecchia per giorni.
import { t } from "./i18n.js";
import { toast } from "./ui.js";
export async function setupUpdates() {
  if (!("serviceWorker" in navigator)) return;
  const had = !!navigator.serviceWorker.controller; // al primo avvio clients.claim() non deve ricaricare
  let reg;
  try { reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }); } catch { return; }
  let asked = false;
  const apply = w => { asked = true; w.postMessage("skipWaiting"); };
  const busy = () => !!document.querySelector("dialog[open]");
  // Si applica da sola solo se l'utente non sta facendo niente (nessuna finestra aperta).
  const auto = () => { if (reg.waiting && navigator.serviceWorker.controller && !busy() && document.visibilityState === "visible") { apply(reg.waiting); return true; } return false; };
  const check = () => reg.update().then(auto).catch(() => {});
  addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { auto() || check(); } });
  setInterval(check, 60 * 60 * 1000);
  const offer = w => { if (!auto()) toast(t("update.ready"), { label: t("update.now"), run: () => apply(w) }); };
  // All'apertura una versione già scaricata si attiva subito (prima che tu inserisca il PIN).
  if (reg.waiting && navigator.serviceWorker.controller) apply(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); });
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if ((had || asked) && !reloading) { reloading = true; location.reload(); } });
  check();
}
