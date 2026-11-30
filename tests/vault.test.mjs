import { test } from "node:test";
import assert from "node:assert/strict";
import { seal, open, validPin } from "../js/logic/vault.js";

test("vault: cifra e riapre col PIN giusto, rifiuta quello sbagliato e le buste alterate", async () => {
  const box = await seal({ Marketto: "github_pat_x" }, "123456", { iter: 1000 });
  assert.ok(!JSON.stringify(box).includes("github_pat"), "il token non è in chiaro");
  assert.deepEqual(await open(box, "123456"), { Marketto: "github_pat_x" });
  await assert.rejects(open(box, "654321"), /wrong-pin/);
  const bad = { ...box, data: box.data.slice(0, -4) + "AAAA" };
  await assert.rejects(open(bad, "123456"), /wrong-pin/);
  const again = await seal("x", "123456", { iter: 1000 });
  assert.notEqual(again.salt, box.salt, "sale nuovo a ogni cifratura");
});

test("vault: PIN da 6 a 12 cifre", async () => {
  assert.ok(validPin("123456") && validPin("123456789012"));
  assert.ok(!validPin("12345") && !validPin("12345a") && !validPin(""));
  await assert.rejects(seal("x", "12"), /bad-pin/);
});

import { createVault, unlockWithPin, unlockWithPrf, changePin, addPrf, updateSecrets, newDataKey } from "../js/logic/vault.js";
test("cassaforte: chiave dati custodita da PIN e passkey, cambio PIN senza ricifrare", async () => {
  const o = { iter: 1000 };
  const { record, dataKey } = await createVault({ tokens: { me: "t" } }, "123456", o);
  assert.deepEqual((await unlockWithPin(record, "123456")).secrets, { tokens: { me: "t" } });
  const prf = newDataKey();
  const r2 = await addPrf(record, dataKey, "cred1", prf);
  assert.equal((await unlockWithPrf(r2, prf)).dataKey, dataKey);
  await assert.rejects(unlockWithPrf(r2, newDataKey()), /wrong-key/);
  const r3 = await changePin(r2, dataKey, "87654321", o);
  assert.equal(r3.secrets, r2.secrets, "dati non ricifrati");
  await assert.rejects(unlockWithPin(r3, "123456"), /wrong-pin/);
  const r4 = await updateSecrets(r3, dataKey, { tokens: {} });
  assert.deepEqual((await unlockWithPin(r4, "87654321")).secrets, { tokens: {} });
});
