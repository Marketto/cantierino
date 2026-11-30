// R-CONN-01, R-LIVE-01/02, R-DEC-01/02: richieste a api.github.com costruite come dati puri (niente fetch qui).
export const API = "https://api.github.com";
export const LABELS = { decision: "cantierino:decisione", priority: "cantierino:priorita" };

const split = repo => { const [owner, name] = repo.split("/"); return { owner, name }; };
const q = s => JSON.stringify(String(s)); // stringa GraphQL sicura

/** Una sola query GraphQL per tutti i repo (alias r0, r1, …): ultimo commit, commit dei 30 giorni, PR e issue aperte, limite. */
export function statsQuery(repos, since) {
  const parts = repos.map((r, i) => { const { owner, name } = split(r);
    return `r${i}: repository(owner: ${q(owner)}, name: ${q(name)}) { nameWithOwner url isPrivate
      defaultBranchRef { target { ... on Commit { committedDate history(first: 100, since: ${q(since)}) { totalCount nodes { committedDate } } } } }
      pullRequests(states: OPEN, first: 20, orderBy: { field: CREATED_AT, direction: ASC }) { totalCount nodes { number title url createdAt } }
      issues(states: OPEN) { totalCount } }`; });
  return `query { ${parts.join("\n")}\n rateLimit { limit remaining resetAt cost } }`;
}

/** Risposta GraphQL → { stats: { "owner/name": {...} }, rate }. Un repo non accessibile resta null (permessi del token). */
export function parseStats(repos, json) {
  const d = json?.data || {}, stats = {};
  repos.forEach((r, i) => {
    const x = d[`r${i}`]; if (!x) { stats[r] = null; return; }
    const c = x.defaultBranchRef?.target;
    stats[r] = { url: x.url, private: !!x.isPrivate, lastCommit: c?.committedDate ?? null,
      commits30: c?.history?.totalCount ?? 0, commitDays: (c?.history?.nodes || []).map(n => n.committedDate.slice(0, 10)),
      prs: x.pullRequests?.nodes || [], openPRs: x.pullRequests?.totalCount ?? 0, openIssues: x.issues?.totalCount ?? 0 };
  });
  return { stats, rate: d.rateLimit || null };
}

/** Commit per giorno negli ultimi n giorni (per il grafico a 30 giorni). */
export function daily(commitDays, today, n = 30) {
  const end = Date.parse(today + "T00:00:00Z"), counts = new Map();
  for (const d of commitDays) counts.set(d, (counts.get(d) || 0) + 1);
  return Array.from({ length: n }, (_, i) => { const d = new Date(end - (n - 1 - i) * 86400000).toISOString().slice(0, 10); return { day: d, n: counts.get(d) || 0 }; });
}

/** Lettura del file dati con ETag (R-LIVE-01): 304 = invariato, nessun consumo del limite. */
export function dataFileRequest(repo, path, etag) {
  const { owner, name } = split(repo);
  const headers = { Accept: "application/vnd.github.raw+json" };
  if (etag) headers["If-None-Match"] = etag;
  return { url: `${API}/repos/${owner}/${name}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, headers };
}

/** R-DEC-01: issue di decisione nel repo dati. */
export function decisionIssue(project, question, answer) {
  return { title: `[${project.id}] ${question}`.slice(0, 250), body: `Progetto: ${project.name}\nDecisione: ${question}\n\nRisposta: ${answer}`, labels: [LABELS.decision] };
}

/** R-DEC-02: issue di cambio priorità. */
export function priorityIssue(project, to) {
  if (!/^P[1-3]$/.test(to) || to === project.priority) throw new Error("bad-priority");
  return { title: `[${project.id}] Priorità ${project.priority} → ${to}`, body: `${project.id}: ${project.priority} → ${to}`, labels: [LABELS.priority] };
}

/** Il token giusto per un repo: uno per proprietario (R-CONN-03). tokens: { owner: "github_pat_…" }. */
export const tokenFor = (tokens, repo) => tokens[split(repo).owner] ?? null;

/** Errore HTTP → cosa fare (R-CONN-04, R-LIVE-02). */
export function classify(status, headers = {}) {
  if (status === 401) return { kind: "token" };
  if (status === 403 || status === 429) {
    const reset = Number(headers["x-ratelimit-reset"]);
    if (headers["x-ratelimit-remaining"] === "0" || status === 429) return { kind: "rate", resetAt: reset ? new Date(reset * 1000).toISOString() : null };
    return { kind: "token" };
  }
  if (status === 404) return { kind: "missing" };
  return status >= 500 ? { kind: "retry" } : { kind: "other" };
}
