// Pagina «GitHub» delle impostazioni (R-SEC-05, proposta C2): stato e chiamate rimaste, proprietari con scadenza
// e «Rinnova», repo non raggiungibili e token mancanti, repo dati, Cambia PIN, Blocca ora, Dimentica tutto.
import { t } from "./i18n.js";
import { esc, toast } from "./ui.js";
import { daysLeft, owners as ownersOf } from "./logic/hub.js";
import { newTokenUrl } from "./logic/gh.js";
import { validPin } from "./logic/vault.js";
import * as data from "./data.js";
import { sheet } from "./decide.js";
import { addToken, wireShow } from "./connect.js";
import { armed } from "./unlock.js";
import { localDay } from "./views.js";
import { prfAvailable, register } from "./passkey.js";

const ic = n => `<i class="ic ic-${n}" aria-hidden="true"></i>`;
const time = iso => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Riepilogo per la riga «GitHub ›» delle impostazioni. */
export function summary() {
  const sec = data.secrets();
  if (!sec) return t("gh.locked");
  const n = Object.keys(sec.tokens).length, warn = expiring(sec).length + (data.snap()?.badTokens?.length || 0);
  return t("gh.summary", { n }) + (warn ? " · " + t("gh.attention") : "");
}
const expiring = sec => Object.entries(sec.expires || {}).filter(([, e]) => { const d = daysLeft(e, localDay()); return d != null && d <= 14; }).map(([o]) => o);

export function showGitHub({ onChanged, onLock }) {
  const d = sheet("ghPage"), sec = data.secrets(), snap = data.snap();
  const needed = snap ? ownersOf(snap.hub.projects) : [];
  const missing = needed.filter(o => !sec.tokens[o]);
  const bad = snap?.badTokens || [];
  const unreachable = (snap?.unreachable || []).filter(r => sec.tokens[r.split("/")[0]] && !bad.includes(r.split("/")[0]));
  const row = o => {
    const left = daysLeft(sec.expires?.[o], localDay()), warn = bad.includes(o) || (left != null && left <= 14);
    const info = bad.includes(o) ? t("gh.rejected") : left == null ? t("gh.valid") : left < 0 ? t("gh.expired") : t("gh.expires", { days: left });
    return `<div class="own${warn ? " warnrow" : ""}"><span><b>${esc(o)}</b>${warn ? `<span class="sig w">${ic("info")}${esc(info)}</span>` : `<span class="k">${esc(info)}</span>`}</span>
      <button type="button" class="btn${warn ? "" : " soft"}" data-renew="${esc(o)}" aria-label="${esc(t("gh.renewOf", { owner: o }))}">${esc(t("gh.renew"))}</button></div>`;
  };
  d.innerHTML = `<form method="dialog" class="sheet">
    <div class="sheet-head"><h2 id="ghPageT">${esc(t("gh.title"))}</h2><button class="icon-btn" value="close" aria-label="${esc(t("ui.close"))}">${ic("close")}</button></div>
    <section class="card"><p class="ml0"><b>${ic("check")} ${esc(t("gh.connected"))}</b>${snap ? " · " + esc(t("today.updated", { time: time(snap.at) })) : ""}</p>
      ${snap?.rate ? `<p class="k">${esc(t("gh.rate", { r: snap.rate.remaining, l: snap.rate.limit }))}</p><div class="meter" aria-hidden="true"><i data-w="${Math.round((snap.rate.remaining / snap.rate.limit) * 100)}"></i></div>` : ""}</section>
    <fieldset class="field"><legend>${esc(t("gh.owners"))}</legend>${Object.keys(sec.tokens).map(row).join("")}
      ${missing.map(o => `<div class="own warnrow"><span><b>${ic("info")} ${esc(t("warn.missingOwner", { owner: o }))}</b></span><button type="button" class="btn" data-renew="${esc(o)}">${esc(t("gh.add"))}</button></div>`).join("")}
      ${unreachable.length ? `<div class="own warnrow"><span><b>${ic("info")} ${esc(t("warn.unreachable", { n: unreachable.length }))}</b><span class="k">${esc(unreachable.join(", "))}</span></span></div>` : ""}
      <div id="renewBox" hidden><label class="lab" for="rtok" id="renewLab"></label><div class="btns start"><a class="btn soft" id="renewLink" target="_blank" rel="noopener">${ic("share")}${esc(t("conn.openGh"))}</a></div>
        <div class="pinrow"><input class="inp" id="rtok" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" aria-describedby="rtokMsg"><button type="button" class="btn" id="rgo">${esc(t("conn.verify"))}</button></div><p class="k" id="rtokMsg" aria-live="polite"></p></div>
      <button type="button" class="btn soft js" data-renew="">${ic("plus")}${esc(t("gh.addOwner"))}</button></fieldset>
    <p class="k">${sec.data ? esc(t("gh.data", { repo: sec.data.repo, path: sec.data.path })) : esc(t("gh.statsOnly", { n: sec.repos.length }))}</p>
    <fieldset class="field"><legend>${esc(t("gh.security"))}</legend>
      <div id="pinBox" hidden><label class="lab" for="np1">${esc(t("gh.newPin"))}</label><input class="inp" id="np1" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password">
        <label class="lab" for="np2">${esc(t("conn.pin2"))}</label><input class="inp" id="np2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password"><p class="err" id="npErr" role="alert"></p>
        <div class="btns start"><button type="button" class="btn" id="npGo">${esc(t("gh.savePin"))}</button></div></div>
      <div class="btns start"><button type="button" class="btn soft" id="pinBtn">${esc(t("gh.changePin"))}</button>
        <button type="button" class="btn soft" id="pkBtn" hidden>${ic("flag")}${esc(t(data.hasPasskey() ? "gh.pkOff" : "gh.pkOn"))}</button>
        <button type="button" class="btn soft" id="lockBtn">${esc(t("gh.lock"))}</button></div></fieldset>
    <fieldset class="field"><legend>${esc(t("backup.title"))}</legend><p class="note">${esc(t("backup.note"))}</p>
      <div class="btns start"><button type="button" class="btn soft" id="bkExport">${ic("install")}${esc(t("backup.export"))}</button>
        <button type="button" class="btn soft" id="bkImport">${ic("folder")}${esc(t("backup.import"))}</button></div>
      <input type="file" id="bkFile" accept="application/json,.json" hidden></fieldset>
    <button type="button" class="btn danger js" id="forget">${ic("trash")}${esc(t("forget.button"))}</button><p class="note">${esc(t("forget.note"))}</p></form>`;
  const $ = s => d.querySelector(s);
  d.querySelectorAll("[data-w]").forEach(e => { e.style.width = e.dataset.w + "%"; });
  wireShow(d);
  d.querySelectorAll("[data-renew]").forEach(b => { b.onclick = () => {
    const o = b.dataset.renew; $("#renewBox").hidden = false;
    $("#renewLab").textContent = o ? t("gh.pasteFor", { owner: o }) : t("conn.paste");
    $("#renewLink").href = newTokenUrl(o || undefined); $("#rtok").focus();
  }; });
  $("#rgo").onclick = async () => {
    const msg = $("#rtokMsg"); msg.textContent = t("conn.checking");
    const st = { tokens: { ...sec.tokens }, expires: { ...(sec.expires || {}) }, repos: [] };
    try {
      const r = await addToken(st, $("#rtok").value);
      await data.setSecrets({ ...sec, tokens: st.tokens, expires: st.expires });
      toast(t("conn.added", { owner: r.owner, n: r.n })); d.close(); onChanged?.();
    } catch (e) { msg.textContent = e.message; }
  };
  $("#pinBtn").onclick = () => { $("#pinBox").hidden = false; $("#np1").focus(); };
  $("#npGo").onclick = async () => {
    const a = $("#np1").value, b = $("#np2").value;
    if (!validPin(a)) return void ($("#npErr").textContent = t("conn.pinBad"));
    if (a !== b) return void ($("#npErr").textContent = t("conn.pinDiff"));
    await data.setPin(a); $("#pinBox").hidden = true; toast(t("gh.pinSaved"));
  };
  prfAvailable().then(ok => { $("#pkBtn").hidden = !ok && !data.hasPasskey(); });
  $("#pkBtn").onclick = async () => {
    if (data.hasPasskey()) { data.removePasskey(); toast(t("gh.pkRemoved")); d.close(); return; }
    try { const k = await register(t("app.name")); await data.setPasskey(k.id, k.key); toast(t("gh.pkAdded")); d.close(); }
    catch { toast(t("conn.pkFail")); }
  };
  $("#bkExport").onclick = () => {
    const url = URL.createObjectURL(new Blob([data.exportBackup()], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `cantierino-${localDay()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("#bkImport").onclick = () => $("#bkFile").click();
  $("#bkFile").onchange = async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try { await data.importBackup(await f.text()); toast(t("backup.done")); d.close(); onChanged?.(); }
    catch { toast(t("backup.bad")); }
  };
  $("#lockBtn").onclick = () => { d.close(); onLock?.(); };
  armed($("#forget"), t("forget.confirm"), () => { data.forgetAll(); location.reload(); });
  d.showModal();
}
