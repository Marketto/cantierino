// Sessione e dati: cassaforte cifrata (R-SEC-03), aggiornamento (R-LIVE-01), cache cifrata (R-DATI-03).
// La chiave dati e i token stanno solo in memoria finché l'app è sbloccata.
import * as V from "./logic/vault.js";
import { parseHub, projectsFromRepos } from "./logic/hub.js";
import { tokenFor } from "./logic/gh.js";
import * as gh from "./github.js";
import { APP_VERSION } from "./version.js";
import { makeBackup, readBackup, applySettings } from "./logic/backup.js";

const VKEY = "cantierino:vault", CKEY = "cantierino:cache", PREFIX = "cantierino:";
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/**
 * secrets = { tokens: { owner: token }, expires: { owner: iso|null }, data: { repo, path } | null, repos: [] (solo statistiche) }
 * snap = { at, etag, hub: { projects, updated }, stats, rate, unreachable, missingOwners, sent: [titoli] }
 */
let S = { record: get(VKEY), dataKey: null, secrets: null, snap: null };
const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn(S.snap));

export const hasVault = () => !!S.record;
export const unlocked = () => !!S.dataKey;
export const secrets = () => S.secrets;
export const snap = () => S.snap;
export const hasPasskey = () => !!S.record?.prf;
export const passkeyId = () => S.record?.prf?.id ?? null;

async function afterUnlock({ dataKey, secrets }) {
  S.dataKey = dataKey; S.secrets = secrets;
  const c = get(CKEY);
  if (c) { try { S.snap = await V.openWith(c, dataKey); emit(); } catch { S.snap = null; } }
}
export async function create(secrets, pin) {
  const { record, dataKey } = await V.createVault(secrets, pin);
  S.record = record; put(VKEY, record);
  await afterUnlock({ dataKey, secrets });
}
export const unlockPin = async pin => afterUnlock(await V.unlockWithPin(S.record, pin));
export const unlockPrf = async key => afterUnlock(await V.unlockWithPrf(S.record, key));
export async function setSecrets(secrets) {
  S.record = await V.updateSecrets(S.record, S.dataKey, secrets); S.secrets = secrets; put(VKEY, S.record);
}
export async function setPin(pin) { S.record = await V.changePin(S.record, S.dataKey, pin); put(VKEY, S.record); }
export async function setPasskey(id, key) { S.record = await V.addPrf(S.record, S.dataKey, id, key); put(VKEY, S.record); }
export function removePasskey() { S.record = { ...S.record, prf: null }; put(VKEY, S.record); }
export function lock() { S = { record: S.record, dataKey: null, secrets: null, snap: null }; emit(); }

/** R-SEC-02: «Dimentica tutto» — token, cache e impostazioni di Cantierino. */
export function forgetAll() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); } catch {}
  S = { record: null, dataKey: null, secrets: null, snap: null };
}

let busy = null;
/** Aggiorna tutto. Errori: GhError (token, rate, offline…), oppure «bad-hub». Una sola richiesta alla volta. */
export function refresh() { return (busy ||= doRefresh().finally(() => { busy = null; })); }
async function doRefresh() {
  const sec = S.secrets, old = S.snap;
  // Copia letta da un'altra versione dell'app: si rilegge tutto il file (la vecchia versione può aver scartato campi nuovi).
  const same = old?.v === APP_VERSION;
  let hub = same ? old.hub : null, etag = same ? old.etag : null, sent = old?.sent ?? [];
  if (sec.data) {
    const token = tokenFor(sec.tokens, sec.data.repo);
    if (!token) throw new gh.GhError({ kind: "token" }, 0);
    const f = await gh.dataFile(token, sec.data.repo, sec.data.path, hub ? etag : null);
    if (!f.notModified) { hub = parseHub(f.text); etag = f.etag; }
    sent = await gh.openDecisions(token, sec.data.repo).catch(() => sent);
  } else hub = { projects: projectsFromRepos(sec.repos || []), updated: null };
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  // Se le statistiche falliscono (limite, GitHub lento) stato e decisioni nuove si mostrano lo stesso, con le statistiche di prima.
  let st, err = null;
  try { st = await gh.stats(sec.tokens, hub.projects.map(p => p.repo), since); }
  catch (e) { err = e; const { stats = {}, rate = null, unreachable = [], missingOwners = [], badTokens = [] } = old ?? {}; st = { stats, rate, unreachable, missingOwners, badTokens }; }
  S.snap = { v: APP_VERSION, at: err ? (old?.at ?? new Date().toISOString()) : new Date().toISOString(), etag, hub, sent, ...st };
  put(CKEY, await V.sealWith(S.snap, S.dataKey));
  emit();
  if (err) throw err;
  return S.snap;
}

/** Segna una decisione come inviata subito, senza aspettare il prossimo aggiornamento. */
export function markSent(title) { if (S.snap) { S.snap = { ...S.snap, sent: [...S.snap.sent, title] }; emit(); } }

/** R-DATI-04: copia di impostazioni e istantanea, mai i token. */
export const exportBackup = () => makeBackup(APP_VERSION, S.secrets, S.snap);
/** Importa una copia: tiene i token di questo dispositivo, mostra subito l'istantanea, poi si aggiorna. */
export async function importBackup(text) {
  const b = readBackup(text);
  await setSecrets(applySettings(S.secrets, b.settings));
  if (b.snap) { S.snap = { ...b.snap, v: null, etag: null }; put(CKEY, await V.sealWith(S.snap, S.dataKey)); emit(); }
  return b;
}
