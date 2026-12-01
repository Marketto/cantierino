// Casella decisioni (R-DEC-01..04): risposta con anteprima e conferma, poi una issue nel repo dati.
// Anche il cambio di priorità dal dettaglio del progetto (R-DEC-02). L'app non modifica mai hub.json.
import { t } from "./i18n.js";
import { esc, toast } from "./ui.js";
import { decisionIssue, priorityIssue, tokenFor } from "./logic/gh.js";
import { createIssue } from "./github.js";
import * as data from "./data.js";
import { projectHtml, sizeBars } from "./views.js";

export function sheet(id) {
  let d = document.getElementById(id);
  if (!d) { d = document.createElement("dialog"); d.id = id; d.setAttribute("aria-labelledby", id + "T"); document.body.append(d); }
  return d;
}
const ic = n => `<i class="ic ic-${n}" aria-hidden="true"></i>`;

async function send(payload, d, onSent) {
  const sec = data.secrets();
  const btn = d.querySelector("[data-send]"); btn.disabled = true;
  try {
    await createIssue(tokenFor(sec.tokens, sec.data.repo), sec.data.repo, payload);
    data.markSent(payload.title); d.close(); onSent?.();
  } catch (e) { toast(t(`err.${e.info?.kind || "other"}`)); btn.disabled = false; }
}

/** «Decidi»: scelte rapide + testo, anteprima di quello che verrà creato, conferma. */
export function decide(project, text, { onSent, info = "" } = {}) {
  const d = sheet("decide");
  const quick = ["yes", "no", "later"];
  d.innerHTML = `<form method="dialog" class="sheet">
    <div class="sheet-head"><h2 id="decideT">${esc(t("dec.title"))}</h2><button class="icon-btn" value="close" aria-label="${esc(t("ui.close"))}">${ic("close")}</button></div>
    <p class="k">${esc(project.name)}</p><p><b>${esc(text)}</b></p>${info ? `<p class="dec-info">${esc(info)}</p>` : ""}
    <fieldset class="field"><legend>${esc(t("dec.answer"))}</legend><div class="seg">${quick.map((q, i) =>
      `<label><input type="radio" name="q" value="${esc(t("dec.q." + q))}"${i === 0 ? " checked" : ""}><span>${esc(t("dec.q." + q))}</span></label>`).join("")}</div></fieldset>
    <label class="field"><span>${esc(t("dec.note"))}</span><textarea id="decNote" class="inp ta" maxlength="2000"></textarea></label>
    <div class="preview" aria-live="polite"><p class="k">${esc(t("dec.preview"))}</p><p id="decPrev"></p></div>
    <div class="btns"><button class="btn soft" value="close">${esc(t("dec.cancel"))}</button><button type="button" class="btn" data-send>${ic("check")}${esc(t("dec.send"))}</button></div></form>`;
  const payload = () => {
    const q = d.querySelector('input[name="q"]:checked').value, note = d.querySelector("#decNote").value.trim();
    return decisionIssue(project, text, note ? `${q}. ${note}` : q, info);
  };
  const prev = () => { const p = payload(); d.querySelector("#decPrev").textContent = t("dec.previewText", { repo: data.secrets().data.repo, title: p.title }); };
  d.querySelector("form").addEventListener("input", prev); prev();
  d.querySelector("[data-send]").onclick = () => send(payload(), d, onSent);
  d.showModal();
}

/** Dettaglio del progetto con il cambio di priorità. */
export function showProject(project, snap, { onSent } = {}) {
  const d = sheet("project");
  d.innerHTML = `<form method="dialog" class="sheet">${projectHtml(project, snap)}</form>`;
  sizeBars(d);
  const sel = d.querySelector("#priSel"), btn = d.querySelector("#priSend");
  btn.setAttribute("data-send", "");
  if (!data.secrets()?.data) { btn.hidden = true; sel.disabled = true; }
  sel.onchange = () => { btn.disabled = sel.value === project.priority; };
  btn.onclick = () => {
    const p = priorityIssue(project, sel.value);
    btn.textContent = t("proj.confirmPriority", { from: project.priority, to: sel.value });
    btn.onclick = () => send(p, d, onSent); // secondo tocco = conferma (R-DEC-04)
  };
  d.showModal();
}
