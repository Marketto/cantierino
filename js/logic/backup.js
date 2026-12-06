// R-DATI-04 (R18): esporta e importa impostazioni e ultima istantanea. Mai i token. Logica pura.
const APP = "cantierino";
const TOKEN_RE = /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/;

/** secrets = { tokens, expires, data, repos }; snap = ultima istantanea (o null). */
export function makeBackup(version, secrets, snap, now = new Date()) {
  const settings = { data: secrets?.data ?? null, repos: secrets?.repos ?? [], owners: Object.keys(secrets?.tokens ?? {}).sort() };
  const text = JSON.stringify({ app: APP, version, at: now.toISOString(), settings, snap: snap ?? null }, null, 2);
  if (TOKEN_RE.test(text)) throw new Error("token-leak"); // difesa in più: un token non deve mai finire nel file
  return text;
}

const okData = d => d === null || (d && typeof d.repo === "string" && /^[\w.-]+\/[\w.-]+$/.test(d.repo) && typeof d.path === "string" && d.path.length > 0);
const okSnap = s => s === null || (s && typeof s === "object" && s.hub && Array.isArray(s.hub.projects) && typeof s.stats === "object");

/** Legge una copia: { settings: { data, repos, owners }, snap }. Lancia bad-json / bad-app / bad-data. */
export function readBackup(text) {
  let b;
  try { b = JSON.parse(text); } catch { throw new Error("bad-json"); }
  if (!b || b.app !== APP) throw new Error("bad-app");
  const s = b.settings;
  if (!s || !okData(s.data) || !Array.isArray(s.repos) || !s.repos.every(r => typeof r === "string") || !okSnap(b.snap ?? null)) throw new Error("bad-data");
  return { settings: { data: s.data, repos: s.repos, owners: Array.isArray(s.owners) ? s.owners.filter(o => typeof o === "string") : [] }, snap: b.snap ?? null };
}

/** Applica le impostazioni importate tenendo i token di questo dispositivo. */
export const applySettings = (secrets, settings) => ({ ...secrets, data: settings.data, repos: settings.repos });
