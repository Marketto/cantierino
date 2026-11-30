// Sblocco a ogni apertura (R-SEC-04, proposta B2): passkey in primo piano se c'è, sotto il PIN.
// Dopo 5 errori attesa crescente; «Ho dimenticato il PIN» → «Dimentica tutto».
import { t } from "./i18n.js";
import { esc } from "./ui.js";
import * as data from "./data.js";
import { evaluate, prfAvailable } from "./passkey.js";
import { sheet } from "./decide.js";

const ic = n => `<i class="ic ic-${n}" aria-hidden="true"></i>`;
/** Attesa in secondi dopo n errori (0 fino al quinto, poi 2, 4, 8… fino a 60). */
export const delayAfter = n => (n < 5 ? 0 : Math.min(60, 2 ** (n - 4)));

/** Conferma a due tocchi dentro la pagina (confirm() è bloccato in alcune viste). */
export function armed(btn, label, run) {
  let at = 0; const orig = btn.innerHTML;
  btn.onclick = () => {
    if (Date.now() - at > 4000) { at = Date.now(); btn.textContent = label; setTimeout(() => { btn.innerHTML = orig; }, 4000); return; }
    run();
  };
}

export function runUnlock({ mascotSvg = "" } = {}) {
  return new Promise(async resolve => {
    const d = sheet("unlock"), pk = data.hasPasskey() && (await prfAvailable());
    let fails = 0, done = false;
    d.innerHTML = `<form class="sheet center" id="unlockForm">
      <div class="mascot-mini" aria-hidden="true">${mascotSvg}</div><p class="bubble">${esc(t("unlock.hello"))}</p>
      <h2 id="unlockT" tabindex="-1">${esc(t("unlock.title"))}</h2><p class="muted">${esc(t("unlock.text"))}</p>
      ${pk ? `<button type="button" class="btn block" id="pkBtn">${ic("flag")}${esc(t("unlock.passkey"))}</button><p class="k">${esc(t("unlock.or"))}</p>` : ""}
      <label class="lab" for="pin">${esc(t("conn.pin"))}</label>
      <div class="pinrow"><input class="inp" id="pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password" enterkeyhint="done" aria-describedby="pinErr" required>
        <button class="btn soft" id="pinGo">${esc(t("unlock.go"))}</button></div>
      <p class="err" id="pinErr" role="alert"></p>
      <button type="button" class="link" id="forgot">${esc(t("unlock.forgot"))}</button><p class="note">${esc(t("unlock.forgotNote"))}</p></form>`;
    const $ = s => d.querySelector(s);
    const ok = () => { done = true; d.close(); resolve(); };
    $("#unlockForm").onsubmit = async e => {
      e.preventDefault();
      const go = $("#pinGo"); go.disabled = true; $("#pinErr").textContent = "";
      try { await data.unlockPin($("#pin").value); ok(); }
      catch {
        fails++; $("#pin").value = "";
        const wait = delayAfter(fails);
        $("#pinErr").textContent = wait ? t("unlock.wait", { s: wait }) : t("unlock.wrong");
        setTimeout(() => { go.disabled = false; $("#pin").focus(); }, wait * 1000);
      }
    };
    if (pk) $("#pkBtn").onclick = async () => {
      try { await data.unlockPrf(await evaluate(data.passkeyId())); ok(); }
      catch { $("#pinErr").textContent = t("unlock.pkFail"); }
    };
    armed($("#forgot"), t("forget.confirm"), () => { data.forgetAll(); location.reload(); });
    d.addEventListener("cancel", e => e.preventDefault());
    d.addEventListener("close", () => { if (!done) d.showModal(); });
    d.showModal(); (pk ? $("#pkBtn") : $("#pin")).focus();
  });
}
