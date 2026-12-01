// R-DATI-01: file dati «umano» (hub.json) → progetti normalizzati. R-PRIO-01: segnali per decidere. Logica pura.
const PRI = ["P1", "P2", "P3"];
const DAY = 86400000;
const day = s => { const t = Date.parse(String(s ?? "").slice(0, 10) + "T00:00:00Z"); return Number.isNaN(t) ? null : t; };
export const daysBetween = (from, to) => Math.round((day(to) - day(from)) / DAY);

/** Decisione in attesa: stringa o { text, since, info }. info = contesto breve (meno di 30 parole) per decidere. */
const pend = x => typeof x === "string" ? { text: x, since: null, info: "" }
  : x && typeof x.text === "string" ? { text: x.text, since: x.since ?? null, info: typeof x.info === "string" ? x.info.trim().slice(0, 400) : "" } : null;

/** Valida e normalizza hub.json. Lancia «bad-hub» se non è un file dati usabile. */
export function parseHub(text) {
  let h;
  try { h = typeof text === "string" ? JSON.parse(text) : text; } catch { throw new Error("bad-hub"); }
  if (!h || !Array.isArray(h.projects)) throw new Error("bad-hub");
  const projects = h.projects.filter(p => p && typeof p.id === "string" && typeof p.repo === "string" && /^[\w.-]+\/[\w.-]+$/.test(p.repo)).map(p => ({
    id: p.id, name: typeof p.name === "string" ? p.name : p.id, repo: p.repo,
    priority: PRI.includes(p.priority) ? p.priority : "P3",
    status: typeof p.status === "string" ? p.status : "", progress: Number.isFinite(p.progress) ? Math.max(0, Math.min(100, p.progress)) : null,
    milestone: typeof p.milestone === "string" ? p.milestone : "", deadline: day(p.deadline) ? String(p.deadline).slice(0, 10) : null,
    pending: (Array.isArray(p.pending) ? p.pending : []).map(pend).filter(Boolean), partOf: typeof p.partOf === "string" ? p.partOf : null,
  }));
  return { projects: sortProjects(projects), updated: h.coordinator?.statusUpdated ?? null };
}

export const sortProjects = ps => [...ps].sort((a, b) => PRI.indexOf(a.priority) - PRI.indexOf(b.priority) || a.name.localeCompare(b.name));

/** Proprietari dei repo (uno per token fine-grained, R-CONN-03). */
export const owners = projects => [...new Set(projects.map(p => p.repo.split("/")[0]))].sort();

export const LIMITS = { stalledDays: 7, deadlineDays: 14, pendingDays: 7, prDays: 7 };

/**
 * Segnali di un progetto (R-PRIO-01). stats: { lastCommit, prs: [{ createdAt }] } dal GitHub; today: "AAAA-MM-GG".
 * Ogni segnale ha un tipo (per icona e testo tradotto) e i numeri da mostrare: mai solo colore (R10).
 */
export function signals(p, stats = {}, today, lim = LIMITS) {
  const out = [];
  if (p.priority === "P1" && stats.lastCommit) { const d = daysBetween(stats.lastCommit, today); if (d >= lim.stalledDays) out.push({ type: "stalled", days: d }); }
  if (p.deadline) { const d = daysBetween(today, p.deadline); if (d < 0) out.push({ type: "overdue", days: -d }); else if (d <= lim.deadlineDays) out.push({ type: "deadline", days: d }); }
  for (const x of p.pending) if (x.since) { const d = daysBetween(x.since, today); if (d > lim.pendingDays) out.push({ type: "waiting", days: d, text: x.text }); }
  const old = (stats.prs || []).filter(pr => daysBetween(pr.createdAt, today) > lim.prDays).length;
  if (old) out.push({ type: "oldPRs", count: old });
  return out;
}

/** Totale delle decisioni in attesa (numero sulla scheda «Oggi»). */
export const pendingCount = projects => projects.reduce((n, p) => n + p.pending.length, 0);

/** Modalità «solo statistiche» (R-DATI-05): progetti ricavati dai repo scelti. */
export const projectsFromRepos = repos => sortProjects(repos.map(repo => ({ id: repo.split("/")[1], name: repo.split("/")[1], repo, priority: "P2",
  status: "", progress: null, milestone: "", deadline: null, pending: [], partOf: null })));

/** Giorni alla scadenza di un token (null se non nota). */
export const daysLeft = (iso, today) => (iso ? daysBetween(today, iso.slice(0, 10)) : null);
