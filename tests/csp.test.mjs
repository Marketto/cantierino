// R-SEC-01: la Content Security Policy limita le connessioni a GitHub e l'hash copre lo script del tema.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? "";

test("CSP: connessioni solo all'app e ad api.github.com", () => {
  assert.match(csp, /connect-src 'self' https:\/\/api\.github\.com;/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
});

test("CSP: l'hash corrisponde allo script del tema (se lo cambi, aggiorna l'hash)", () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 1);
  const h = createHash("sha256").update(scripts[0]).digest("base64");
  assert.ok(csp.includes(`'sha256-${h}'`), `hash atteso: sha256-${h}`);
});
