import { test } from "node:test";
import assert from "node:assert/strict";
import { nextTab, TABS } from "../js/tabs.js";

test("schede: tre, si gira con le frecce e si salta con Home/Fine", () => {
  assert.deepEqual(TABS, ["today", "projects", "activity"]);
  assert.equal(nextTab(0, "ArrowRight"), 1);
  assert.equal(nextTab(2, "ArrowRight"), 0);
  assert.equal(nextTab(0, "ArrowLeft"), 2);
  assert.equal(nextTab(1, "Home"), 0);
  assert.equal(nextTab(0, "End"), 2);
  assert.equal(nextTab(0, "a"), null);
});
