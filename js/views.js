// Le tre schede con i dati (R-UI-01, proposta P4) e il dettaglio di un progetto. Solo HTML da dati: niente stato qui.
import { t } from "./i18n.js";
import { esc } from "./ui.js";
import { signals, pendingCount, daysBetween } from "./logic/hub.js";
import { daily } from "./logic/gh.js";

export const localDay = (d = new Date()) => d.toLocaleDateString("sv"); // AAAA-MM-GG nel fuso del dispositivo
const ic = n => `<i class="ic ic-${n}" aria-hidden="true"></i>`;
const time = iso => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const decisionTitle = (p, text) => `[${p.id}] ${text}`.slice(0, 250);

/** Testo di un segnale (R-PRIO-01): sempre icona + parole + numero, mai solo colore. */
export const signalText = (p, s) => t(`sig.${s.type}`, { name: p.name, days: s.days, n: s.count, text: s.text });
const chip = (text, warn = true) => `<span class="sig${warn ? " w" : ""}">${ic(warn ? "info" : "check")}${esc(text)}</span>`;

function bars(days, label) {
  const max = Math.max(1, ...days.map(d => d.n)), total = days.reduce((a, d) => a + d.n, 0);
  return `<div class="spark" role="img" aria-label="${esc(t(label, { n: total, days: days.length }))}">${days.map(d =>
    `<i data-h="${Math.round((d.n / max) * 100)}" title="${d.day}: ${d.n}"></i>`).join("")}</div>`;
}
const commitDaysOf = (snap, p) => snap.stats[p.repo]?.commitDays || [];

/** Elenco piatto delle decisioni in attesa, con lo stato «inviata». */
export function pendingList(snap) {
  const sent = new Set(snap.sent || []);
  return snap.hub.projects.flatMap(p => p.pending.map((d, i) => ({ p, i, text: d.text, since: d.since, info: d.info, sent: sent.has(decisionTitle(p, d.text)) })));
}
const toDecide = snap => pendingList(snap).filter(d => !d.sent).length;
export const badgeCount = snap => (snap ? toDecide(snap) : 0);

function problems(snap) {
  const out = [];
  for (const o of snap.missingOwners || []) out.push(t("warn.missingOwner", { owner: o }));
  for (const o of snap.badTokens || []) out.push(t("warn.badToken", { owner: o }));
  const un = (snap.unreachable || []).filter(r => !(snap.missingOwners || []).includes(r.split("/")[0]) && !(snap.badTokens || []).includes(r.split("/")[0]));
  if (un.length) out.push(t("warn.unreachable", { n: un.length }));
  return out;
}

function decisionRow(d) {
  const meta = [d.p.name, d.since ? t("dec.since", { days: daysBetween(d.since, localDay()) }) : ""].filter(Boolean).join(" · ");
  return `<li><span><b>${esc(d.text)}</b>${d.info ? `<br><span class="dec-info">${esc(d.info)}</span>` : ""}<br><span class="k">${esc(meta)}</span>${d.sent ? `<br>${chip(t("dec.sent"), false)}` : ""}</span>
    ${d.sent ? "" : `<button type="button" class="btn" data-act="decide" data-p="${esc(d.p.id)}" data-i="${d.i}" aria-label="${esc(t("dec.decideOn", { text: d.text }))}">${esc(t("dec.decide"))}</button>`}</li>`;
}

export function renderToday(el, snap) {
  if (!snap) { el.innerHTML = `<section class="card"><h2>${esc(t("today.title"))}</h2><p class="muted">${esc(t("today.empty"))}</p></section>`; return; }
  const list = pendingList(snap), open = list.filter(d => !d.sent), today = localDay();
  const sigs = snap.hub.projects.flatMap(p => signals(p, snap.stats[p.repo] || {}, today).filter(s => s.type !== "waiting").map(s => signalText(p, s)));
  const week = snap.hub.projects.map(p => commitDaysOf(snap, p).filter(d => daysBetween(d, today) < 7).length);
  const prs = snap.hub.projects.reduce((a, p) => a + (snap.stats[p.repo]?.openPRs || 0), 0);
  const warn = problems(snap);
  el.innerHTML = `
    ${warn.length ? `<section class="card warncard"><h2>${ic("info")} ${esc(t("warn.title"))}</h2><div class="sigs">${warn.map(w => chip(w)).join("")}</div>
      <div class="btns start"><button type="button" class="btn soft" data-act="github">${esc(t("gh.open"))}</button></div></section>` : ""}
    <section><h2 class="sec">${esc(t("today.decide"))} ${open.length ? `<i class="badge" aria-hidden="true">${open.length}</i>` : ""}</h2>
      ${list.length ? `<ul class="mini-list">${[...open, ...list.filter(d => d.sent)].map(decisionRow).join("")}</ul>` : `<p class="muted">${esc(t("today.noDecisions"))}</p>`}</section>
    <section><h2 class="sec">${esc(t("today.watch"))}</h2>
      ${sigs.length ? `<div class="sigs">${sigs.map(s => chip(s)).join("")}</div>` : `<p class="muted">${esc(t("today.allGood"))}</p>`}</section>
    <section><h2 class="sec">${esc(t("today.week"))}</h2><div class="stats">
      <div><b>${week.reduce((a, n) => a + n, 0)}</b><span class="k">${esc(t("today.commits"))}</span></div>
      <div><b>${prs}</b><span class="k">${esc(t("today.prs"))}</span></div>
      <div><b>${week.filter(n => n).length}</b><span class="k">${esc(t("today.active"))}</span></div></div></section>
    <p class="k">${esc(t("today.updated", { time: time(snap.at) }))}${snap.hub.updated ? " · " + esc(t("today.hubUpdated", { day: snap.hub.updated })) : ""}</p>`;
}

export function renderProjects(el, snap) {
  if (!snap) { el.innerHTML = `<section class="card"><h2>${esc(t("projects.title"))}</h2><p class="muted">${esc(t("projects.empty"))}</p></section>`; return; }
  const today = localDay(), sent = new Set(snap.sent || []);
  el.innerHTML = snap.hub.projects.map(p => {
    const st = snap.stats[p.repo], sig = signals(p, st || {}, today).filter(s => s.type !== "waiting");
    const pend = p.pending.filter(d => !sent.has(decisionTitle(p, d.text)));
    return `<article class="card proj"><div class="ph"><h2>${esc(p.name)}</h2><span class="pri">${esc(p.priority)}</span></div>
      ${p.status ? `<p class="k">${esc(p.status)}</p>` : ""}
      ${p.progress != null ? `<div class="prog" aria-hidden="true"><i data-w="${p.progress}"></i></div><p class="k">${esc(t("proj.progress", { n: p.progress }))}${p.milestone ? " · " + esc(p.milestone) : ""}</p>` : ""}
      ${sig.length ? `<div class="sigs">${sig.map(s => chip(signalText(p, s))).join("")}</div>` : ""}
      ${st ? bars(daily(st.commitDays, today, 14), "proj.chart14") : `<p class="k">${ic("info")} ${esc(t("proj.noAccess"))}</p>`}
      ${pend.map(d => `<div class="inline-dec"><p><b>${esc(d.text)}</b></p>${d.info ? `<p class="dec-info">${esc(d.info)}</p>` : ""}<div class="btns"><button type="button" class="btn" data-act="decide" data-p="${esc(p.id)}" data-i="${p.pending.indexOf(d)}" aria-label="${esc(t("dec.decideOn", { text: d.text }))}">${esc(t("dec.decide"))}</button></div></div>`).join("")}
      <div class="btns"><button type="button" class="btn soft" data-act="project" data-p="${esc(p.id)}" aria-label="${esc(t("proj.detailsOf", { name: p.name }))}">${esc(t("proj.details"))}</button></div></article>`;
  }).join("") || `<p class="muted">${esc(t("projects.none"))}</p>`;
}

let filter = "all";
export function renderActivity(el, snap) {
  if (!snap) { el.innerHTML = `<section class="card"><h2>${esc(t("activity.title"))}</h2><p class="muted">${esc(t("activity.empty"))}</p></section>`; return; }
  const today = localDay(), ps = snap.hub.projects.filter(p => filter === "all" || p.priority === filter);
  const all = ps.flatMap(p => commitDaysOf(snap, p));
  const rows = ps.map(p => ({ p, n: snap.stats[p.repo]?.commits30 ?? 0 })).sort((a, b) => b.n - a.n);
  const prs = ps.flatMap(p => (snap.stats[p.repo]?.prs || []).map(pr => ({ p, pr }))).sort((a, b) => a.pr.createdAt.localeCompare(b.pr.createdAt));
  const f = (id, label) => `<button type="button" class="btn${filter === id ? "" : " soft"}" data-act="filter" data-f="${id}" aria-pressed="${filter === id}">${filter === id ? ic("check") : ""}${esc(label)}</button>`;
  el.innerHTML = `<div class="chips" role="group" aria-label="${esc(t("activity.filter"))}">${f("all", t("activity.all"))}${f("P1", "P1")}${f("P2", "P2")}${f("P3", "P3")}</div>
    <section class="card"><h2>${esc(t("activity.commits30"))}</h2>${bars(daily(all, today, 30), "activity.chart30")}</section>
    <section class="card"><h2>${esc(t("activity.byProject"))}</h2><ul class="mini-list">${rows.map(r => `<li><span>${esc(r.p.name)} <span class="pri">${esc(r.p.priority)}</span></span><b>${esc(t("activity.nCommits", { n: r.n }))}</b></li>`).join("")}</ul></section>
    <section class="card"><h2>${esc(t("activity.openPRs"))}</h2>${prs.length ? `<ul class="mini-list">${prs.map(({ p, pr }) =>
      `<li><span><a href="${esc(pr.url)}" target="_blank" rel="noopener">#${pr.number} ${esc(pr.title)}</a><br><span class="k">${esc(p.name)} · ${esc(t("activity.age", { days: daysBetween(pr.createdAt, today) }))}</span></span></li>`).join("")}</ul>` : `<p class="muted">${esc(t("activity.noPRs"))}</p>`}</section>`;
}
export const setFilter = f => { filter = f; };

/** Altezze e larghezze dei grafici via CSSOM: niente attributi style in linea (CSP, R-SEC-01). */
export function sizeBars(root) {
  root.querySelectorAll("[data-h]").forEach(e => { e.style.height = e.dataset.h + "%"; });
  root.querySelectorAll("[data-w]").forEach(e => { e.style.width = e.dataset.w + "%"; });
}

export function renderAll(snap) {
  renderToday(document.getElementById("todayBody"), snap);
  renderProjects(document.getElementById("view-projects"), snap);
  renderActivity(document.getElementById("view-activity"), snap);
  sizeBars(document.getElementById("main"));
}

/** Dettaglio di un progetto (R-UI-01): grafico a 30 giorni, PR, issue, priorità, «Apri su GitHub». */
export function projectHtml(p, snap) {
  const st = snap.stats[p.repo], today = localDay();
  return `<div class="sheet-head"><h2 id="projectT">${esc(p.name)}</h2><button class="icon-btn" value="close" aria-label="${esc(t("ui.close"))}">${ic("close")}</button></div>
    <p class="k">${esc(p.repo)}${p.deadline ? " · " + esc(t("proj.deadline", { day: p.deadline })) : ""}</p>
    ${p.status ? `<p>${esc(p.status)}</p>` : ""}
    ${st ? `${bars(daily(st.commitDays, today, 30), "activity.chart30")}<p class="k">${esc(t("proj.counts", { c: st.commits30, pr: st.openPRs, is: st.openIssues }))}</p>
      ${st.prs.length ? `<ul class="mini-list">${st.prs.map(pr => `<li><a href="${esc(pr.url)}" target="_blank" rel="noopener">#${pr.number} ${esc(pr.title)}</a></li>`).join("")}</ul>` : ""}` : `<p class="k">${esc(t("proj.noAccess"))}</p>`}
    <label class="field"><span>${esc(t("proj.priority"))}</span><select id="priSel">${["P1", "P2", "P3"].map(x => `<option${x === p.priority ? " selected" : ""}>${x}</option>`).join("")}</select></label>
    <div class="btns"><a class="btn soft" href="https://github.com/${esc(p.repo)}" target="_blank" rel="noopener">${ic("share")}${esc(t("proj.openGh"))}</a>
      <button type="button" class="btn" id="priSend" disabled>${esc(t("proj.sendPriority"))}</button></div>`;
}
export { pendingCount };
