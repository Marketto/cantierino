import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHub, signals, owners, pendingCount, daysBetween } from "../js/logic/hub.js";

const hub = { coordinator: { statusUpdated: "2026-11-30" }, projects: [
  { id: "b", name: "Beta", repo: "org/beta", priority: "P2", pending: [] },
  { id: "a", name: "Alfa", repo: "me/alfa", priority: "P1", progress: 120, deadline: "2026-12-10", pending: ["Sì o no?", { text: "Vecchia", since: "2026-11-01" }] },
  { id: "x", repo: "non valido" }, { id: "s", name: "Sotto", repo: "me/sotto", priority: "P9", partOf: "a" } ] };

test("hub: normalizza, scarta repo non validi, ordina per priorità", () => {
  const { projects, updated } = parseHub(JSON.stringify(hub));
  assert.equal(updated, "2026-11-30");
  assert.deepEqual(projects.map(p => p.id), ["a", "b", "s"]);
  assert.equal(projects[0].progress, 100);
  assert.equal(projects[2].priority, "P3");
  assert.equal(projects[2].partOf, "a");
  assert.deepEqual(owners(projects), ["me", "org"]);
  assert.equal(pendingCount(projects), 2);
  assert.throws(() => parseHub("{"), /bad-hub/);
  assert.throws(() => parseHub("{}"), /bad-hub/);
});

test("hub: segnali con numeri, mai solo colore", () => {
  const [a] = parseHub(hub).projects;
  const s = signals(a, { lastCommit: "2026-11-20T10:00:00Z", prs: [{ createdAt: "2026-11-01T00:00:00Z" }, { createdAt: "2026-11-29T00:00:00Z" }] }, "2026-11-30");
  assert.deepEqual(s, [
    { type: "stalled", days: 10 }, { type: "deadline", days: 10 },
    { type: "waiting", days: 29, text: "Vecchia" }, { type: "oldPRs", count: 1 }]);
  assert.deepEqual(signals({ ...a, deadline: "2026-11-25", pending: [] }, {}, "2026-11-30"), [{ type: "overdue", days: 5 }]);
  assert.equal(daysBetween("2026-11-30", "2026-12-01"), 1);
});

import { projectsFromRepos, daysLeft } from "../js/logic/hub.js";
test("hub: solo statistiche e giorni alla scadenza", () => {
  assert.deepEqual(projectsFromRepos(["me/zeta", "me/alfa"]).map(p => p.id), ["alfa", "zeta"]);
  assert.equal(daysLeft("2026-12-06T00:00:00Z", "2026-11-30"), 6);
  assert.equal(daysLeft(null, "2026-11-30"), null);
});

test("decisioni: il contesto (info) passa, ripulito; le stringhe semplici hanno info vuota", () => {
  const h = parseHub({ projects: [{ id: "x", name: "X", repo: "me/x", pending: ["Solo titolo", { text: "Con contesto", info: "  Due righe per capire.  " }] }] });
  assert.deepEqual(h.projects[0].pending.map(d => d.info), ["", "Due righe per capire."]);
});
