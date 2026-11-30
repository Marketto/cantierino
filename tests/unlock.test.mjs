import { test } from "node:test";
import assert from "node:assert/strict";
import { delayAfter } from "../js/unlock.js";

test("sblocco: nessuna attesa fino al quinto errore, poi crescente fino a 60 s", () => {
  assert.deepEqual([1, 4, 5, 6, 7, 10, 20].map(delayAfter), [0, 0, 2, 4, 8, 60, 60]);
});
