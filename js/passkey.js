// R-SEC-03/04: sblocco con passkey tramite l'estensione WebAuthn PRF. La passkey dà una chiave di 32 byte
// che custodisce la chiave dati; nessun server: la sfida è casuale e non serve verificarla.
const SALT = new TextEncoder().encode("cantierino-prf-v1"); // specifico dell'app: l'origine è condivisa con altre app
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/** true se il dispositivo può avere una passkey con PRF (stima: la conferma arriva alla registrazione). */
export async function prfAvailable() {
  try {
    if (!window.PublicKeyCredential) return false;
    const caps = await PublicKeyCredential.getClientCapabilities?.();
    if (caps && "extension:prf" in caps) return !!caps["extension:prf"];
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch { return false; }
}

/** Chiave PRF di una passkey esistente. */
export async function evaluate(id) {
  const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), userVerification: "required",
    allowCredentials: [{ type: "public-key", id: unb64(id) }], extensions: { prf: { eval: { first: SALT } } } } });
  const out = a?.getClientExtensionResults?.().prf?.results?.first;
  if (!out) throw new Error("no-prf");
  return b64(out);
}

/** Crea una passkey per Cantierino: { id, key }. Errore «no-prf» se il dispositivo non supporta PRF. */
export async function register(label) {
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: "Cantierino" }, challenge: rnd(32),
    user: { id: rnd(16), name: label || "Cantierino", displayName: label || "Cantierino" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
    extensions: { prf: { eval: { first: SALT } } } } });
  const prf = cred?.getClientExtensionResults?.().prf;
  if (!prf?.enabled && !prf?.results?.first) throw new Error("no-prf");
  const id = b64(cred.rawId);
  return { id, key: prf.results?.first ? b64(prf.results.first) : await evaluate(id) };
}
