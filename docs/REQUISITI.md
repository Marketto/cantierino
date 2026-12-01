# Requisiti di Cantierino

Ogni richiesta diventa prima una voce qui (`R-AREA-nn`), poi codice.

Cantierino è un cruscotto personale dei propri progetti GitHub: attività, priorità, avanzamento e decisioni in attesa. L'app è generica: il repo pubblico non contiene nomi di progetti né dati di nessuno. Ognuno la collega al proprio GitHub.

Scelte del proprietario (2026-11-30): mascotte Momiji (panda rosso), musica con pulsante, nessuna statistica d'uso, dati in un repo privato, casella decisioni già in v1, token cifrato con PIN.

## CONN — Collegamento a GitHub
- R-CONN-01 (R20) La PWA chiama direttamente api.github.com (CORS) con un token fine-grained dell'utente. Nessun server.
  - Permessi in lettura: Metadata, Contents, Issues, Pull requests.
  - Permesso in scrittura: Issues, su tutti i repo del token (un token fine-grained ha gli stessi permessi su tutti i repo che include). L'app scrive solo nel repo dati; il passo del token lo dice chiaramente (proposta 2026-11-30, D2).
- R-CONN-02 (R14, R20) Il token resta solo sul dispositivo, cifrato (R-SEC-03). Non finisce mai in URL, log, export o cache del service worker.
- R-CONN-03 Si possono collegare più token, uno per proprietario (utente e organizzazioni): un token fine-grained vale per un solo proprietario.
- R-CONN-05 (proposta A1) Primo avvio a passi: crea il token (link a GitHub con nome, scadenza e permessi già compilati), incollalo e verificalo (proprietario e repo visibili), «aggiungi un altro proprietario», PIN, repo e file dati oppure «solo statistiche» con i repo da seguire, passkey facoltativa.
- R-CONN-04 Quando il token sta per scadere o viene rifiutato (401/403) compare un avviso con il passo guidato per rinnovarlo.

## DATI — Dati dei progetti
- R-DATI-01 (R18) I dati «umani» si leggono da un file JSON in un repo privato dell'utente (predefinito `hub.json`). Campi:
  - `projects[]`: id, name, repo, priority, status, progress, milestone, deadline, pending[] (stringa o `{ text, since, info }`: `info` = contesto in meno di 30 parole, mostrato sotto la decisione), partOf;
  - `coordinator.statusUpdated`.
- R-DATI-02 Un file facoltativo `local-stats.json` nello stesso repo porta i dati che l'API non conosce (modifiche non salvate, ahead/behind), con la propria data.
- R-DATI-03 (R06) L'ultimo dato è in cache cifrata in IndexedDB: offline l'app lo mostra con «aggiornato alle…».
- R-DATI-04 Export/import di impostazioni e istantanea, mai il token, con un avviso che il file contiene dati privati.
- R-DATI-05 Senza repo dati l'app funziona in modalità «solo statistiche» sui repo scelti.

## LIVE — Aggiornamento
- R-LIVE-01 Aggiorna all'apertura, al ritorno in primo piano, ogni 5 minuti mentre è visibile e a richiesta. Una sola query GraphQL per tutti i repo. Il file dati si legge con l'ETag.
- R-LIVE-02 Mostra il consumo del limite di chiamate. Con 403/429 aspetta il reset senza bloccare l'interfaccia.

## DEC — Casella decisioni (scrittura)
- R-DEC-01 Su una decisione in attesa: «Decidi» apre un dialog con la risposta (testo breve, scelte rapide Sì/No/Rimanda) e crea una issue nel repo dati, con etichetta `cantierino:decisione`, titolo `[<progetto>] <decisione>` e corpo con la risposta.
- R-DEC-02 Cambio di priorità di un progetto: issue con etichetta `cantierino:priorita` e corpo `<id>: P<n> → P<m>`.
- R-DEC-03 L'app non modifica mai `hub.json`: chi lo gestisce (per Marco, la sessione di coordinamento) applica la issue e la chiude. Finché è aperta, la decisione appare «inviata, in attesa di applicazione».
- R-DEC-04 Prima di inviare: anteprima di quello che verrà creato e conferma (R09: dialog con titolo ed Esc).

## PRIO — Segnali per decidere
- R-PRIO-01 (R12) Segnali con icona e testo, mai solo colore (R10):
  - P1 fermo da N giorni;
  - scadenza entro 14 giorni o superata;
  - decisione in attesa da più di N giorni;
  - PR aperte da più di N giorni.

## UI — Schermate
- R-UI-01 (R12) Tre schede in basso, si apre sempre su «Oggi» (proposta 2026-11-30, P4):
  - **Oggi**: decisioni in attesa (il loro numero sulla scheda), scadenze vicine, P1 fermi, PR vecchie (R-PRIO-01); azione: decidi;
  - **Progetti**: card per priorità con avanzamento, attività recente e le decisioni del progetto; tocco = dettaglio con grafico a 30 giorni, PR, issue, cambio di priorità (R-DEC-02), «Apri su GitHub»;
  - **Attività**: filtra per priorità.
  - Impostazioni nell'ingranaggio in alto (collega GitHub, limite di chiamate R-LIVE-02, tema, lingua). Una decisione mostrata in «Oggi» e in «Progetti» è la stessa: stato unico.
- R-UI-02 Palette indaco e senape (proposta 2026-11-30, P5), diversa da quella delle altre app. Tema chiaro, scuro, alto contrasto e per daltonici. Contrasto AA, bersagli ≥ 44 px, animazioni spente con «riduci movimento» (R09–R11).
- R-UI-03 (R01, R02) Momiji, panda rosso con l'elmetto da cantiere (proposta 2026-11-30), commenta con frasi brevi e gentili: aggiornamento riuscito, decisione inviata, tutto in pari.
- R-UI-04 (R16) Musica leggera a tema, spenta finché l'utente non la accende, pulsante sempre visibile.

## SEC — Sicurezza
- R-SEC-01 (R20) Content Security Policy con `connect-src` limitato ad api.github.com. Il service worker non intercetta e non mette in cache le risposte dell'API. `privacy-check` verde.
- R-SEC-02 «Dimentica tutto» cancella token, cache e impostazioni.
- R-SEC-04 (proposta B2) Sblocco: pulsante «Sblocca con impronta o volto» se c'è la passkey, sotto il PIN (tastiera numerica). PIN errato → messaggio; dopo 5 errori attesa crescente. «Ho dimenticato il PIN» → «Dimentica tutto». Il PIN protegge dall'accesso al dispositivo, non da un furto dei dati del browser: l'app consiglia 8+ cifre e token a scadenza breve.
- R-SEC-05 (proposta C2) Impostazioni → riga «GitHub › stato» → pagina con stato e chiamate rimaste, proprietari con scadenza e «Rinnova», repo non raggiungibili, token mancanti, repo dati, Cambia PIN, Blocca ora, Dimentica tutto.
- R-SEC-03 Token, impostazioni e cache sono cifrati con AES-GCM e una chiave dati casuale, custodita due volte: cifrata con la chiave del PIN (PBKDF2) e, dove il browser lo supporta, con quella della passkey (WebAuthn PRF). Cambiare PIN non ricifra i dati. Il PIN si chiede a ogni apertura: le app su marketto.github.io condividono l'origine.

## TOUR — Wizard (R13)
- R-TOUR-01 Passi del primo avvio:
  1. benvenuto di Momiji;
  2. privacy e scarico di responsabilità;
  3. come creare il token, con i permessi elencati;
  4. incolla il token e scegli il PIN;
  5. scegli repo e file dati, oppure «solo statistiche»;
  6. giro delle 3 schede.

## PRI — Privacy
- R-PRI-01 Nessun dato di progetto nel repo dell'app. L'app parla solo con GitHub. Nessuna statistica d'uso (`goatcounter` vuoto).

## I18N
- R-I18N-01 Ogni testo dell'interfaccia è tradotto nelle 42 lingue. I contenuti dei dati (decisioni, stati) restano nella lingua in cui sono scritti.
