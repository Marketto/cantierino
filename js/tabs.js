// Schede Oggi / Progetti / Attività (R-UI-01, proposta P4). Si apre sempre su «Oggi».
// Schema ARIA tablist: frecce sinistra/destra, Home/Fine; la scheda attiva è l'unica raggiungibile con Tab.
import { t } from "./i18n.js";

export const TABS = ["today", "projects", "activity"];

/** Indice della scheda dopo un tasto (null se il tasto non serve alle schede). */
export function nextTab(i, key, n = TABS.length) {
  if (key === "ArrowRight") return (i + 1) % n;
  if (key === "ArrowLeft") return (i + n - 1) % n;
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  return null;
}

export function setupTabs({ onChange } = {}) {
  const btn = id => document.getElementById(`tab-${id}`);
  const show = (id, focus = false) => {
    for (const x of TABS) {
      const on = x === id, b = btn(x);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      document.getElementById(`view-${x}`).hidden = !on;
    }
    if (focus) btn(id).focus();
    onChange?.(id);
  };
  TABS.forEach((id, i) => {
    const b = btn(id);
    b.onclick = () => show(id);
    b.onkeydown = e => { const j = nextTab(i, e.key); if (j !== null) { e.preventDefault(); show(TABS[j], true); } };
  });
  show("today");
  return { show };
}

/** Numero di decisioni in attesa sulla scheda «Oggi» (nascosto se zero). */
export function setTodayBadge(n) {
  const b = document.getElementById("todayBadge"), sr = document.getElementById("todayBadgeSr");
  b.hidden = !n; b.textContent = n ? String(n) : "";
  sr.textContent = n ? ", " + t("tabs.pending", { n }) : "";
}
