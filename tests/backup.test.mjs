import { test } from "node:test";
import assert from "node:assert/strict";
import { makeBackup, readBackup, applySettings } from "../js/logic/backup.js";

const secrets = { tokens: { me: "github_pat_" + "x".repeat(40) }, expires: { me: null }, data: { repo: "me/hub", path: "hub.json" }, repos: [] };
const snap = { at: "2026-12-06T08:00:00Z", hub: { projects: [{ id: "a", repo: "me/a", pending: [] }], updated: null }, stats: {}, sent: [] };

test("backup: esporta e reimporta impostazioni e istantanea, senza token", () => {
  const text = makeBackup("0.3.0", secrets, snap);
  assert.doesNotMatch(text, /github_pat_/);
  const b = readBackup(text);
  assert.deepEqual(b.settings, { data: secrets.data, repos: [], owners: ["me"] });
  assert.deepEqual(b.snap, snap);
});

test("backup: un token nei dati blocca l'esportazione", () => {
  assert.throws(() => makeBackup("0.3.0", secrets, { ...snap, sent: ["ghp_" + "a".repeat(36)] }), /token-leak/);
});

test("backup: rifiuta file non validi o di un'altra app", () => {
  assert.throws(() => readBackup("non è json"), /bad-json/);
  assert.throws(() => readBackup(JSON.stringify({ app: "altra" })), /bad-app/);
  assert.throws(() => readBackup(JSON.stringify({ app: "cantierino", settings: { data: { repo: "no" }, repos: [] } })), /bad-data/);
});

test("backup: l'import tiene i token del dispositivo", () => {
  const out = applySettings(secrets, { data: null, repos: ["me/x"] });
  assert.equal(out.tokens, secrets.tokens);
  assert.deepEqual([out.data, out.repos], [null, ["me/x"]]);
});
