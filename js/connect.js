// Primo avvio a passi (R-CONN-05, proposta A1): token (uno per proprietario), PIN, repo dati o «solo statistiche»,
// passkey facoltativa. Una cosa per schermata, con Momiji che spiega.
import { t } from "./i18n.js";
import { esc } from "./ui.js";
import { newTokenUrl } from "./logic/gh.js";
import { validPin } from "./logic/vault.js";
import { parseHub } from "./logic/hub.js";
import { verify, dataFile } from "./github.js";
import { prfAvailable, register } from "./passkey.js";
import * as data from "./data.js";
import { sheet } from "./decide.js";

const ic = n => `<i class="ic ic-${n}" aria-hidden="true"></i>`;
const dlg = () => { const d = sheet("connect"); d.classList.add("full"); return d; };

/** Campo token: nascosto, senza correttore né completamento (R-CONN-02). */
const tokenField = id => `<div class="pinrow"><input class="inp" id="${id}" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" aria-describedby="${id}Msg">
  <button type="button" class="btn soft" data-show="${id}" aria-label="${esc(t("conn.showToken"))}" aria-pressed="false">${ic("eye")}</button></div><p class="k" id="${id}Msg" aria-live="polite"></p>`;
export function wireShow(root) {
  root.querySelectorAll("[data-show]").forEach(b => { b.onclick = () => {
    const i = root.querySelector("#" + b.dataset.show), on = i.type === "password";
    i.type = on ? "text" : "password"; b.setAttribute("aria-pressed", String(on));
  }; });
}

/** Verifica un token e lo aggiunge a st (tokens, expires, repos). Restituisce il proprietario o lancia con un messaggio. */
export async function addToken(st, token) {
  token = token.trim();
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) throw new Error(t("conn.badFormat"));
  let v;
  try { v = await verify(token); } catch (e) { throw new Error(t(`err.${e.info?.kind || "other"}`)); }
  if (!v.repos.length) throw new Error(t("conn.noRepos"));
  const owner = v.owners[0];
  st.tokens[owner] = token; st.expires[owner] = v.expires;
  st.repos = [...new Set([...st.repos.filter(r => !r.startsWith(owner + "/")), ...v.repos])].sort();
  return { owner, n: v.repos.filter(r => r.startsWith(owner + "/")).length, expires: v.expires };
}

export function runConnect() {
  return new Promise(async resolve => {
    const d = dlg(), canPasskey = await prfAvailable();
    const st = { tokens: {}, expires: {}, repos: [] };
    let pin = "", step = 0, done = false;
    const steps = ["token", "pin", "data", ...(canPasskey ? ["passkey"] : [])];
    const head = (title, bubble) => `<p class="k center">${esc(t("conn.step", { i: step + 1, n: steps.length }))}</p>
      <div class="steps" aria-hidden="true">${steps.map((_, k) => `<i class="${k === step ? "on" : ""}"></i>`).join("")}</div>
      <div class="hi"><span class="mascot-mini" aria-hidden="true"></span><p class="bubble">${esc(bubble)}</p></div><h2 id="connectT" tabindex="-1">${esc(title)}</h2>`;
    const owners = () => Object.keys(st.tokens).map(o => `<div class="own"><span><b>${esc(o)}</b><span class="k">${esc(t("conn.ownerOk", { n: st.repos.filter(r => r.startsWith(o + "/")).length }))}</span></span>${ic("check")}</div>`).join("");

    const views = {
      token: () => `${head(t("conn.tokenTitle"), t("conn.tokenBubble"))}
        <section class="card"><p class="muted">${esc(t("conn.tokenIntro"))}</p><ul class="perm"><li>${esc(t("conn.permRead"))}</li><li>${esc(t("conn.permIssues"))}</li></ul>
          <p class="note">${esc(t("conn.tokenRepos"))}</p><div class="btns start"><a class="btn" href="${esc(newTokenUrl())}" target="_blank" rel="noopener">${ic("share")}${esc(t("conn.openGh"))}</a></div></section>
        <section class="card"><label class="lab" for="tok">${esc(t("conn.paste"))}</label>${tokenField("tok")}
          <div class="btns start"><button type="button" class="btn soft" id="verify">${esc(t("conn.verify"))}</button></div>
          ${owners()}${Object.keys(st.tokens).length ? `<p class="note">${esc(t("conn.another"))}</p>` : ""}</section>
        <div class="btns"><button type="button" class="btn" id="next"${Object.keys(st.tokens).length ? "" : " disabled"}>${esc(t("tour.next"))}</button></div>`,
      pin: () => `${head(t("conn.pinTitle"), t("conn.pinBubble"))}
        <section class="card"><label class="lab" for="p1">${esc(t("conn.pin"))}</label><input class="inp" id="p1" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" aria-describedby="pinNote pinErr">
          <label class="lab" for="p2">${esc(t("conn.pin2"))}</label><input class="inp" id="p2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password">
          <p class="note" id="pinNote">${esc(t("conn.pinNote"))}</p><p class="err" id="pinErr" role="alert"></p></section>
        <div class="btns"><button type="button" class="btn soft" id="back">${esc(t("tour.prev"))}</button><button type="button" class="btn" id="next">${esc(t("tour.next"))}</button></div>`,
      data: () => {
        const pref = st.repos.find(r => /\/project-hub$/.test(r)) || st.repos[0];
        return `${head(t("conn.dataTitle"), t("conn.dataBubble"))}
        <section class="card"><fieldset class="field"><legend class="sr">${esc(t("conn.dataTitle"))}</legend>
          <label class="check"><input type="radio" name="mode" value="file" checked><span>${esc(t("conn.modeFile"))}</span></label>
          <label class="check"><input type="radio" name="mode" value="stats"><span>${esc(t("conn.modeStats"))}</span></label></fieldset>
          <div id="fileBox"><label class="lab" for="drepo">${esc(t("conn.dataRepo"))}</label><select id="drepo" class="inp">${st.repos.map(r => `<option${r === pref ? " selected" : ""}>${esc(r)}</option>`).join("")}</select>
            <label class="lab" for="dpath">${esc(t("conn.dataPath"))}</label><input class="inp" id="dpath" value="config/hub.json" spellcheck="false" autocapitalize="off"></div>
          <div id="statsBox" hidden><p class="k">${esc(t("conn.pickRepos"))}</p><div class="repolist">${st.repos.map((r, i) => `<label class="check"><input type="checkbox" name="r" value="${esc(r)}"${i < 8 ? " checked" : ""}><span>${esc(r)}</span></label>`).join("")}</div></div>
          <p class="err" id="dataErr" role="alert"></p></section>
        <div class="btns"><button type="button" class="btn soft" id="back">${esc(t("tour.prev"))}</button><button type="button" class="btn" id="next">${esc(t(canPasskey ? "tour.next" : "conn.connect"))}</button></div>`;
      },
      passkey: () => `${head(t("conn.pkTitle"), t("conn.pkBubble"))}
        <section class="card"><p>${esc(t("conn.pkText"))}</p><p class="err" id="pkErr" role="alert"></p></section>
        <div class="btns"><button type="button" class="btn soft" id="skip">${esc(t("conn.later"))}</button><button type="button" class="btn" id="next">${ic("flag")}${esc(t("conn.pkOn"))}</button></div>`,
    };

    const show = () => {
      d.innerHTML = `<div class="sheet">${views[steps[step]]()}</div>`;
      const m = document.querySelector("#logo svg"); if (m) d.querySelector(".mascot-mini").innerHTML = m.outerHTML;
      wireShow(d); d.querySelector("#connectT").focus();
      const $ = s => d.querySelector(s);
      if ($("#back")) $("#back").onclick = () => { step--; show(); };
      ({
        token() {
          $("#verify").onclick = async () => {
            const msg = $("#tokMsg"); msg.textContent = t("conn.checking"); $("#verify").disabled = true;
            try { const r = await addToken(st, $("#tok").value); show(); d.querySelector("#tokMsg").textContent = t("conn.added", { owner: r.owner, n: r.n }); }
            catch (e) { msg.textContent = e.message; msg.classList.add("err"); $("#verify").disabled = false; }
          };
          $("#next").onclick = () => { step++; show(); };
        },
        pin() {
          $("#next").onclick = () => {
            const a = $("#p1").value, b = $("#p2").value;
            if (!validPin(a)) return void ($("#pinErr").textContent = t("conn.pinBad"));
            if (a !== b) return void ($("#pinErr").textContent = t("conn.pinDiff"));
            pin = a; step++; show();
          };
        },
        data() {
          const mode = () => d.querySelector('input[name="mode"]:checked').value;
          d.querySelectorAll('input[name="mode"]').forEach(r => { r.onchange = () => { $("#fileBox").hidden = mode() !== "file"; $("#statsBox").hidden = mode() !== "stats"; }; });
          $("#next").onclick = async () => {
            const err = $("#dataErr"); err.textContent = ""; $("#next").disabled = true;
            let sec;
            if (mode() === "file") {
              const repo = $("#drepo").value, path = $("#dpath").value.trim().replace(/^\/+/, "");
              try { const f = await dataFile(st.tokens[repo.split("/")[0]], repo, path); parseHub(f.text); }
              catch (e) { err.textContent = e.message === "bad-hub" ? t("conn.badHub") : t(`err.${e.info?.kind || "other"}`); $("#next").disabled = false; return; }
              sec = { tokens: st.tokens, expires: st.expires, data: { repo, path }, repos: [] };
            } else {
              const repos = [...d.querySelectorAll('input[name="r"]:checked')].map(i => i.value);
              if (!repos.length) { err.textContent = t("conn.pickOne"); $("#next").disabled = false; return; }
              sec = { tokens: st.tokens, expires: st.expires, data: null, repos };
            }
            await data.create(sec, pin); pin = "";
            if (canPasskey) { step++; show(); } else finish();
          };
        },
        passkey() {
          $("#skip").onclick = finish;
          $("#next").onclick = async () => {
            try { const k = await register(t("app.name")); await data.setPasskey(k.id, k.key); finish(); }
            catch { $("#pkErr").textContent = t("conn.pkFail"); }
          };
        },
      })[steps[step]]();
    };
    const finish = () => { done = true; d.close(); resolve(); };
    d.addEventListener("cancel", e => e.preventDefault());
    d.addEventListener("close", () => { if (!done) d.showModal(); });
    show(); d.showModal();
  });
}
