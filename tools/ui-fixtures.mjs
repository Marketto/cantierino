// Risposte finte di api.github.com per il controllo dell'interfaccia (ui-audit): dati inventati, nessuna rete.
const DAY = 86400000;
const iso = d => new Date(Date.now() - d * DAY).toISOString();
const day = d => iso(d).slice(0, 10);

export const REPOS = ["demo/orto-smart", "demo/gioco-pixel", "demo/diario-viaggio", "demo/ricette", "demo/dati-progetti"];
export const HUB = {
  coordinator: { statusUpdated: day(1) },
  projects: [
    { id: "gioco", name: "Gioco pixel", repo: "demo/gioco-pixel", priority: "P1", progress: 80, milestone: "demo pubblica", deadline: day(-10), status: "livelli 1–3 pronti", pending: ["Pubblicare la demo a dicembre?"] },
    { id: "orto", name: "Orto smart", repo: "demo/orto-smart", priority: "P1", progress: 35, status: "sensori in prova", pending: [{ text: "Sensori: MQTT o HTTP?", since: day(12), info: "MQTT consuma meno batteria ma serve un broker; HTTP è più semplice e già pronto sul server." }] },
    { id: "diario", name: "Diario di viaggio con un nome abbastanza lungo da andare a capo", repo: "demo/diario-viaggio", priority: "P2", progress: 45, pending: ["Rinnovare il dominio?"] },
    { id: "ricette", name: "Ricette", repo: "demo/ricette", priority: "P3", progress: null, pending: [] },
  ],
};
const commits = (n, start) => Array.from({ length: n }, (_, i) => ({ committedDate: iso(start + (i % 25)) }));
const STATS = {
  "demo/gioco-pixel": { c: commits(28, 0), prs: [{ number: 12, title: "Livello 4: boss finale", url: "https://github.com/demo/gioco-pixel/pull/12", createdAt: iso(9) }] },
  "demo/orto-smart": { c: commits(6, 9), prs: [] },
  "demo/diario-viaggio": { c: commits(3, 2), prs: [{ number: 3, title: "Mappa offline", url: "https://github.com/demo/diario-viaggio/pull/3", createdAt: iso(2) }] },
  "demo/ricette": { c: [], prs: [] },
};

/** Collega le risposte finte a un contesto Playwright. */
export async function routeGitHub(ctx) {
  await ctx.route("https://api.github.com/**", async route => {
    const req = route.request(), url = new URL(req.url()), json = (body, extra = {}) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", ...extra }, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST" } });
    if (url.pathname === "/user/repos") return json(REPOS.map(full_name => ({ full_name })));
    if (url.pathname.includes("/contents/")) return route.fulfill({ status: 200, contentType: "text/plain", headers: { "access-control-allow-origin": "*", etag: '"x1"' }, body: JSON.stringify(HUB) });
    if (url.pathname.endsWith("/issues") && req.method() === "GET") return json([]);
    if (url.pathname.endsWith("/issues")) return json({ number: 99, html_url: "https://github.com/demo/dati-progetti/issues/99" });
    if (url.pathname === "/graphql") {
      const q = JSON.parse(req.postData()).query, data = { rateLimit: { limit: 5000, remaining: 4990, resetAt: iso(-0.04), cost: 1 } };
      for (const m of q.matchAll(/(r\d+): repository\(owner: "([^"]+)", name: "([^"]+)"\)/g)) {
        const s = STATS[`${m[2]}/${m[3]}`];
        data[m[1]] = s ? { nameWithOwner: `${m[2]}/${m[3]}`, url: `https://github.com/${m[2]}/${m[3]}`, isPrivate: true,
          defaultBranchRef: { target: { committedDate: s.c[0]?.committedDate ?? iso(40), history: { totalCount: s.c.length, nodes: s.c } } },
          pullRequests: { totalCount: s.prs.length, nodes: s.prs }, issues: { totalCount: 2 } } : null;
      }
      return json({ data });
    }
    return route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
  });
}
