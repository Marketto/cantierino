// R-SEC-03: segreti (token GitHub) e cache cifrati con AES-GCM, chiave derivata dal PIN con PBKDF2-SHA256.
// Funzioni pure su WebCrypto (browser e Node ≥ 20). Il PIN non viene mai salvato.
const ITER = 310000; // raccomandazione OWASP per PBKDF2-SHA256
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/** PIN valido: da 6 a 12 cifre. */
export const validPin = pin => /^\d{6,12}$/.test(String(pin ?? ""));

export async function deriveKey(pin, salt, iter = ITER) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/** Cifra un valore JSON con il PIN. Restituisce una busta serializzabile { v, iter, salt, iv, data }. */
export async function seal(value, pin, { iter = ITER } = {}) {
  if (!validPin(pin)) throw new Error("bad-pin");
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt, iter);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(value))));
  return { v: 1, iter, salt: b64(salt), iv: b64(iv), data: b64(data) };
}

/** Apre una busta. PIN sbagliato o busta alterata → errore «wrong-pin» (AES-GCM verifica l'integrità). */
export async function open(box, pin) {
  if (!box || box.v !== 1) throw new Error("bad-box");
  const key = await deriveKey(String(pin), unb64(box.salt), box.iter);
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.data)))); }
  catch { throw new Error("wrong-pin"); }
}

// Chiave dati casuale (R-SEC-03): cifra token, impostazioni e cache. È custodita cifrata col PIN e, se c'è, con la passkey.
const aes = raw => crypto.subtle.importKey("raw", unb64(raw), "AES-GCM", false, ["encrypt", "decrypt"]);
export const newDataKey = () => b64(crypto.getRandomValues(new Uint8Array(32)));

export async function sealWith(value, keyB64) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(keyB64), enc.encode(JSON.stringify(value))));
  return { v: 1, iv: b64(iv), data: b64(data) };
}
export async function openWith(box, keyB64) {
  if (!box || box.v !== 1) throw new Error("bad-box");
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, await aes(keyB64), unb64(box.data)))); }
  catch { throw new Error("wrong-key"); }
}

/** Nuova cassaforte: { record (da salvare), dataKey (solo in memoria) }. */
export async function createVault(secrets, pin, opts) {
  const dataKey = newDataKey();
  return { record: { v: 2, pin: await seal(dataKey, pin, opts), prf: null, secrets: await sealWith(secrets, dataKey) }, dataKey };
}
export async function unlockWithPin(record, pin) {
  const dataKey = await open(record.pin, pin);
  return { dataKey, secrets: await openWith(record.secrets, dataKey) };
}
export async function unlockWithPrf(record, prfKey) {
  if (!record.prf) throw new Error("no-prf");
  const dataKey = await openWith(record.prf.box, prfKey);
  return { dataKey, secrets: await openWith(record.secrets, dataKey) };
}
export const changePin = async (record, dataKey, pin, opts) => ({ ...record, pin: await seal(dataKey, pin, opts) });
export const addPrf = async (record, dataKey, id, prfKey) => ({ ...record, prf: { id, box: await sealWith(dataKey, prfKey) } });
export const updateSecrets = async (record, dataKey, secrets) => ({ ...record, secrets: await sealWith(secrets, dataKey) });
