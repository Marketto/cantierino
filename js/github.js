// Chiamate a api.github.com (R-CONN-01). Le richieste sono costruite in js/logic/gh.js; qui solo fetch.
// Il token va solo nell'intestazione Authorization: mai in URL o log (R-CONN-02).
import { API, statsQuery, parseStats, dataFileRequest, verifyRequest, parseVerify, classify, openIssuesRequest, issueCreateUrl, tokenFor } from "./logic/gh.js";

export class GhError extends Error {
  constructor(info, status) { super(info.kind); this.info = info; this.status = status; }
}
const headersOf = r => { const h = {}; r.headers.forEach((v, k) => { h[k] = v; }); return h; };
const fail = r => { throw new GhError(classify(r.status, headersOf(r)), r.status); };

async function call(url, token, { method = "GET", headers = {}, body } = {}) {
  let r;
  try {
    r = await fetch(url, { method, body, cache: "no-store", referrerPolicy: "no-referrer",
      headers: { Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", ...headers } });
  } catch { throw new GhError({ kind: "offline" }, 0); }
  return r;
}

/** Verifica un token: repo visibili, proprietari, scadenza (se il browser la vede). */
export async function verify(token) {
  const r = await call(verifyRequest().url, token);
  if (!r.ok) fail(r);
  return parseVerify(await r.json(), r.headers.get("github-authentication-token-expiration"));
}

/** Statistiche di tutti i repo: una query GraphQL per proprietario (un token ciascuno). */
export async function stats(tokens, repos, since) {
  const byOwner = {};
  for (const repo of repos) (byOwner[repo.split("/")[0]] ||= []).push(repo);
  const out = { stats: {}, rate: null, unreachable: [], missingOwners: [], badTokens: [] };
  for (const [owner, list] of Object.entries(byOwner)) {
    const token = tokenFor(tokens, list[0]);
    if (!token) { out.missingOwners.push(owner); for (const r of list) out.stats[r] = null; continue; }
    const r = await call(`${API}/graphql`, token, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: statsQuery(list, since) }) });
    // Un token scaduto o revocato non ferma gli altri proprietari (R-CONN-04): si segnala e si prosegue.
    if (r.status === 401) { out.badTokens.push(owner); for (const x of list) out.stats[x] = null; continue; }
    if (!r.ok) fail(r);
    const { stats: s, rate } = parseStats(list, await r.json());
    Object.assign(out.stats, s);
    for (const repo of list) if (!s[repo]) out.unreachable.push(repo);
    if (rate && (!out.rate || rate.remaining < out.rate.remaining)) out.rate = rate;
  }
  return out;
}

/** File dati con ETag: { notModified } oppure { text, etag }. */
export async function dataFile(token, repo, path, etag) {
  const { url, headers } = dataFileRequest(repo, path, etag);
  const r = await call(url, token, { headers });
  if (r.status === 304) return { notModified: true };
  if (!r.ok) fail(r);
  return { text: await r.text(), etag: r.headers.get("etag") };
}

/** Titoli delle decisioni inviate e ancora aperte nel repo dati. */
export async function openDecisions(token, repo) {
  const r = await call(openIssuesRequest(repo).url, token);
  if (!r.ok) fail(r);
  return (await r.json()).filter(i => !i.pull_request).map(i => i.title);
}

export async function createIssue(token, repo, payload) {
  const r = await call(issueCreateUrl(repo), token, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!r.ok) fail(r);
  const j = await r.json();
  return { number: j.number, url: j.html_url };
}
