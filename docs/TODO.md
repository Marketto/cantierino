# Da fare prima della prima pubblicazione

`pages.yml` non pubblica finché i punti segnati con 🔒 non sono fatti.

- [ ] 🔒 Ridisegnare la mascotte Momiji (panda rosso) in `js/mascot.js` (skill `mascotte-e-icone`), poi `npm run icons` (R01, R04).
- [x] Requisiti in `docs/REQUISITI.md`; lista d'esempio sostituita dalle 3 schede (vuote finché non c'è il collegamento a GitHub).
- [ ] Ridefinire backup/import (`js/logic/backup.js`, `items.js`) su impostazioni e istantanea (R-DATI-04): oggi esportano ancora la lista d'esempio.
- [ ] 🔒 Adattare privacy e condizioni a quello che fa l'app: `locales/legal/*.json`, togliere le parti tra [parentesi] (R14).
- [ ] 🔒 Portare testi e testi legali a tutte le 42 lingue (skill `traduzioni`, R08).
- [ ] Wizard: passo «schede» fatto; mancano i passi di collegamento (token, PIN, repo dati) di R-TOUR-01.
- [ ] Statistiche anonime: creare il sito su goatcounter.com e mettere il codice in `js/config.js` (R15).
- [ ] `npm run check` verde: lingue, legali, interfaccia in tutti i temi e larghezze (R08–R11).
