// R01: Momiji, panda rosso kawaii con l'elmetto da cantiere (proposta 2026-11-30, variante A).
// UNICA fonte della mascotte: la usano la pagina (js/mascot-live.js) e tools/icons.mjs. Funzione pura, niente DOM.
// Gruppi animati: m-body (respiro), m-eyes (ciglia), m-pupils (occhi che seguono).
export const COLORS = {
  body: "#e07a47", cream: "#fff3e3", dark: "#5a2f22", ink: "#4a2a22", cheek: "#ff9fb0", shine: "#ffffff",
  helmet: "#f2c14e", helmetDark: "#b98a1e",
  iconBg: "#323d8a", // R04: indaco scuro, contrasto 3,25:1 col corpo
};

const helmet = c => `<g class="m-acc"><path d="M30 34q30-30 60 0z" fill="${c.helmet}" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="24" y="31" width="72" height="7" rx="3.5" fill="${c.helmet}" stroke="${c.ink}" stroke-width="3"/><path d="M60 12v20" stroke="${c.helmetDark}" stroke-width="3" stroke-linecap="round"/></g>`;

export function mascotSVG({ mood = "happy", size = 140 } = {}) {
  const c = COLORS, wow = mood === "wow";
  const eyes = mood === "sleep"
    ? `<path d="M39 60q7 6 14 0M67 60q7 6 14 0" stroke="${c.ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : `<g class="m-eyes"><ellipse cx="46" cy="59" rx="8" ry="${wow ? 10 : 9}" fill="${c.ink}"/><ellipse cx="74" cy="59" rx="8" ry="${wow ? 10 : 9}" fill="${c.ink}"/>
       <g class="m-pupils" fill="${c.shine}"><circle cx="48.8" cy="55.5" r="3"/><circle cx="76.8" cy="55.5" r="3"/><circle cx="43.6" cy="63" r="1.4"/><circle cx="71.6" cy="63" r="1.4"/></g></g>`;
  const mouth = { happy: "M55 77q2.5 3 5 0q2.5 3 5 0", think: "M56 78h8", wow: "M57 76a3 4 0 1 0 6 0a3 4 0 1 0-6 0", sleep: "M56 78q4 2 8 0" }[mood] || "M55 77q2.5 3 5 0q2.5 3 5 0";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true" focusable="false">
  <ellipse cx="60" cy="112" rx="32" ry="5" fill="${c.ink}" opacity=".12"/>
  <g class="m-body">
    <path d="M78 100q26 2 28-18q1-12-8-16" fill="none" stroke="${c.body}" stroke-width="11" stroke-linecap="round"/>
    <path d="M78 100q26 2 28-18q1-12-8-16" fill="none" stroke="${c.dark}" stroke-width="11" stroke-linecap="round" stroke-dasharray="5 7" opacity=".55"/>
    <ellipse cx="60" cy="100" rx="22" ry="12" fill="${c.dark}" stroke="${c.ink}" stroke-width="3"/>
    <ellipse cx="49" cy="108" rx="6" ry="4" fill="${c.dark}" stroke="${c.ink}" stroke-width="2.5"/><ellipse cx="71" cy="108" rx="6" ry="4" fill="${c.dark}" stroke="${c.ink}" stroke-width="2.5"/>
    <path d="M22 44q-6-26 16-28q10 4 10 16z" fill="${c.body}" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/><path d="M26 38q-2-14 10-16q5 3 6 9z" fill="${c.cream}"/>
    <path d="M98 44q6-26-16-28q-10 4-10 16z" fill="${c.body}" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/><path d="M94 38q2-14-10-16q-5 3-6 9z" fill="${c.cream}"/>
    <path d="M60 22c26 0 42 16 42 40s-17 34-42 34-42-10-42-34 16-40 42-40z" fill="${c.body}" stroke="${c.ink}" stroke-width="3"/>
    <path d="M22 66q4 16 20 20q-6-12-8-24z" fill="${c.cream}"/><path d="M98 66q-4 16-20 20q6-12 8-24z" fill="${c.cream}"/>
    <ellipse cx="60" cy="76" rx="17" ry="12" fill="${c.cream}"/>
    <ellipse cx="45" cy="44" rx="6" ry="3.5" fill="${c.cream}"/><ellipse cx="75" cy="44" rx="6" ry="3.5" fill="${c.cream}"/>
    <path d="M41 68q-4 7-3 13M79 68q4 7 3 13" stroke="${c.dark}" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".6"/>
    <ellipse cx="33" cy="72" rx="7" ry="4.5" fill="${c.cheek}" opacity=".85"/><ellipse cx="87" cy="72" rx="7" ry="4.5" fill="${c.cheek}" opacity=".85"/>
    ${eyes}
    <path d="M56 69q4-3 8 0q-4 4-8 0z" fill="${c.ink}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/>
    <path d="${mouth}" stroke="${c.ink}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${helmet(c)}
  </g>
</svg>`;
}
