# Da fare prima della prima pubblicazione

`pages.yml` non pubblica finché i punti segnati con 🔒 non sono fatti.

- [ ] 🔒 Ridisegnare la mascotte Momiji (panda rosso) in `js/mascot.js` (skill `mascotte-e-icone`), poi `npm run icons` (R01, R04).
- [x] Requisiti in `docs/REQUISITI.md`; lista d'esempio sostituita dalle 3 schede (vuote finché non c'è il collegamento a GitHub).
- [ ] Export/import di impostazioni e istantanea senza token (R-DATI-04): `js/logic/backup.js` va adattato, l'interfaccia è stata tolta.
- [ ] 🔒 Adattare privacy e condizioni a quello che fa l'app: `locales/legal/*.json`, togliere le parti tra [parentesi] (R14).
- [ ] 🔒 Portare testi e testi legali a tutte le 42 lingue (skill `traduzioni`, R08).
- [x] Wizard: collegamento a passi (A1), sblocco (B2), pagina GitHub (C2), giro delle schede.
- [ ] Content Security Policy con `connect-src https://api.github.com` (R-SEC-01): serve l'hash dello script del tema in `index.html`.
- [ ] Provare dal vivo: lettura della scadenza del token (header forse non esposto via CORS) e passkey PRF su telefono.
- [ ] Statistiche anonime: creare il sito su goatcounter.com e mettere il codice in `js/config.js` (R15).
- [ ] `npm run check` verde: lingue, legali, interfaccia in tutti i temi e larghezze (R08–R11).
