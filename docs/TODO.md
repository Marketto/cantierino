# Da fare prima della prima pubblicazione

`pages.yml` non pubblica finché i punti segnati con 🔒 non sono fatti.

- [x] 🔒 Momiji (panda rosso con elmetto) in `js/mascot.js`, icone rigenerate su indaco scuro (R01, R04).
- [x] Requisiti in `docs/REQUISITI.md`; lista d'esempio sostituita dalle 3 schede (vuote finché non c'è il collegamento a GitHub).
- [ ] Export/import di impostazioni e istantanea senza token (R-DATI-04): `js/logic/backup.js` va adattato, l'interfaccia è stata tolta.
- [x] Privacy e condizioni adattate (it, en): solo GitHub, token e dati cifrati sul dispositivo, issue create a tuo nome, passkey, niente statistiche (R14). Da rileggere prima della pubblicazione.
- [x] Testi e testi legali in tutte le 42 lingue (R08). Traduzioni automatiche: una rilettura da madrelingua è benvenuta.
- [x] Wizard: collegamento a passi (A1), sblocco (B2), pagina GitHub (C2), giro delle schede.
- [ ] Content Security Policy con `connect-src https://api.github.com` (R-SEC-01): serve l'hash dello script del tema in `index.html`.
- [ ] Provare dal vivo: lettura della scadenza del token (header forse non esposto via CORS) e passkey PRF su telefono.
- [ ] Statistiche anonime: creare il sito su goatcounter.com e mettere il codice in `js/config.js` (R15).
- [x] `npm run check` verde: lingue, legali, interfaccia in tutti i temi e larghezze (R08–R11).
