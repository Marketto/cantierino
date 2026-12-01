import { test } from "node:test";
import assert from "node:assert/strict";
import { statsQuery, parseStats, daily, dataFileRequest, decisionIssue, priorityIssue, tokenFor, classify, LABELS } from "../js/logic/gh.js";

test("gh: una query per tutti i repo, nomi tra virgolette", () => {
  const qy = statsQuery(["me/alfa", 'x/"evil'], "2026-10-31T00:00:00Z");
  assert.match(qy, /r0: repository\(owner: "me", name: "alfa"\)/);
  assert.match(qy, /name: "\\"evil"/);
  assert.match(qy, /rateLimit/);
});

test("gh: risposta → statistiche, repo inaccessibile = null", () => {
  const json = { data: { r0: { url: "u", isPrivate: true, defaultBranchRef: { target: { committedDate: "2026-11-29T08:00:00Z", history: { totalCount: 2, nodes: [{ committedDate: "2026-11-29T08:00:00Z" }, { committedDate: "2026-11-28T08:00:00Z" }] } } },
    pullRequests: { totalCount: 1, nodes: [{ number: 3, createdAt: "2026-11-01T00:00:00Z" }] }, issues: { totalCount: 4 } }, r1: null, rateLimit: { remaining: 4990 } } };
  const { stats, rate } = parseStats(["me/a", "me/b"], json);
  assert.equal(stats["me/a"].commits30, 2);
  assert.deepEqual(stats["me/a"].commitDays, ["2026-11-29", "2026-11-28"]);
  assert.equal(stats["me/b"], null);
  assert.equal(rate.remaining, 4990);
  const d = daily(stats["me/a"].commitDays, "2026-11-30", 3);
  assert.deepEqual(d, [{ day: "2026-11-28", n: 1 }, { day: "2026-11-29", n: 1 }, { day: "2026-11-30", n: 0 }]);
});

test("gh: file dati con ETag, issue di decisione e priorità, token per proprietario", () => {
  const r = dataFileRequest("me/hub", "config/hub.json", '"abc"');
  assert.equal(r.url, "https://api.github.com/repos/me/hub/contents/config/hub.json");
  assert.equal(r.headers["If-None-Match"], '"abc"');
  const p = { id: "alfa", name: "Alfa", priority: "P2" };
  assert.deepEqual(decisionIssue(p, "MQTT?", "Sì").labels, [LABELS.decision]);
  assert.equal(priorityIssue(p, "P1").body, "alfa: P2 → P1");
  assert.throws(() => priorityIssue(p, "P2"), /bad-priority/);
  assert.equal(tokenFor({ me: "t1" }, "me/x"), "t1");
  assert.equal(tokenFor({ me: "t1" }, "org/x"), null);
});

test("gh: errori → cosa fare", () => {
  assert.equal(classify(401).kind, "token");
  assert.deepEqual(classify(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1796000000" }), { kind: "rate", resetAt: new Date(1796000000000).toISOString() });
  assert.equal(classify(403, { "x-ratelimit-remaining": "10" }).kind, "token");
  assert.equal(classify(404).kind, "missing");
  assert.equal(classify(502).kind, "retry");
});

import { parseVerify, newTokenUrl, openIssuesRequest } from "../js/logic/gh.js";
test("gh: verifica token, link di creazione, issue aperte", () => {
  const v = parseVerify([{ full_name: "org/a" }, { full_name: "me/b" }, { full_name: "org/c" }], "2027-02-28 10:00:00 UTC");
  assert.deepEqual(v.owners, ["org", "me"]);
  assert.equal(v.expires, "2027-02-28T10:00:00.000Z");
  assert.equal(parseVerify([], null).expires, null);
  const u = new URL(newTokenUrl("org"));
  assert.equal(u.searchParams.get("issues"), "write");
  assert.equal(u.searchParams.get("target_name"), "org");
  assert.match(openIssuesRequest("me/hub").url, /labels=cantierino%3Adecisione/);
});

test("decisionIssue: il contesto finisce nel corpo dell'issue solo se c'è", () => {
  const p = { id: "orto", name: "Orto" };
  assert.match(decisionIssue(p, "MQTT?", "Sì", "Più leggero sui sensori.").body, /Contesto: Più leggero sui sensori\./);
  assert.doesNotMatch(decisionIssue(p, "MQTT?", "Sì").body, /Contesto/);
});
