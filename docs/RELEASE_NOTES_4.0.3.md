# Restriction Manager 4.0.3 — Note di rilascio

> **Versione:** **`4.0.3`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**: stesso codice delle Alpha `4.0.3-alpha.1` – `4.0.7-alpha.1`, tutte confermate dall'editor).
> **Compatibilità:** aggiornamento automatico da `4.0.2`, `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### Salvataggio automatico di preset e calendari sul Foglio Google (facoltativo)
Il Foglio Google personale già usato per le scadenze può conservare anche **preset** e **calendari avanzati**, in due fogli separati: **«Preset»** e **«Calendari»**.

- In **Scadenze e Foglio Google → Configura Foglio Google** ci sono due caselle indipendenti: una per i preset, una per i calendari.
- Ogni preset o calendario creato, modificato, rinominato o eliminato viene salvato sul Foglio pochi secondi dopo; all'apertura di WME lo script scarica ciò che è stato cambiato su altri browser collegati allo stesso Foglio.
- Vince la modifica più recente; alla prima attivazione su un browser vale la copia del Foglio; le eliminazioni si propagano; le righe non valide vengono ignorate; un elemento troppo grande per una cella resta solo nel browser e viene segnalato.
- Pulsante **Salva ora sul Foglio** nelle sezioni Preset e Calendari avanzati.

> ⚠️ **Chi ha già collegato il Foglio Google** deve aggiornare il codice Apps Script: *Configura Foglio Google → Copia codice Apps Script*, incollarlo al posto del precedente, poi *Esegui deployment → Gestisci deployment → Modifica → Versione: Nuova versione → Esegui deployment*. L'URL resta lo stesso. Senza aggiornamento compare un messaggio che lo chiede; le scadenze continuano a funzionare.
>
> I fogli «Preset» e «Calendari» contengono i dati completi (compresi pass e regole sulle targhe): non condividerli.

### Avvisi di possibile perdita dei dati
Preset e calendari vivono nel browser: senza backup possono andare persi cancellando i dati di navigazione o cambiando browser o PC.
- Senza Foglio Google, le sezioni Preset, Calendari avanzati e Backup JSON lo ricordano con un avviso.
- Con il Foglio collegato, l'avviso resta solo per ciò che non è salvato sul Foglio e sparisce quando preset e calendari lo sono entrambi.

### Procedura guidata più moderna e compatta
- Direzione, ambito e tipo di corsia sono **pulsanti a scelta** su poche righe: il primo passaggio sta in una schermata.
- Ogni tipo di restrizione (vietato / consentito / esente da pedaggio) ha una **breve descrizione**.
- **Barra di avanzamento** «Passo X di Y» con le tappe su una riga.
- **Chiudi / Indietro / Avanti sempre visibili** in basso, nello stesso ordine nella procedura delle restrizioni e in quella dei calendari.
- **Via e città** del segmento sotto il titolo (procedura e pannello laterale).
- Niente riquadro vuoto «Restrizioni già presenti · 0» al primo passaggio.
- Contorni di focus da tastiera, risposta al passaggio del mouse, ombra morbida; lo scorrimento dentro le finestre non trascina più la mappa.

### Riepilogo più snello
- Fuso orario indicato **una sola volta**.
- Il riquadro **Riepilogo Prima/Dopo** parte chiuso (la scheda colorata del riepilogo resta visibile).
- Tutti i riquadri apribili mostrano una **freccetta ▾** che ruota quando sono aperti.

### Correzione
- Dopo un salvataggio sul Foglio, il pulsante *Salva ora sul Foglio* poteva restare disattivato fino al successivo aggiornamento del pannello.

---

## Compatibilità
- Formato di preset, calendari e backup JSON invariato; i metadati di sincronizzazione stanno in chiavi separate (`rmpreset:sync`, `rmcalsync:meta`) e non entrano nei backup.
- Il salvataggio sul Foglio è disattivato finché non viene attivato; rete solo verso il proprio Web App `script.google.com`, con la chiave personale già in uso.
- Nessuna modifica alla scrittura delle restrizioni; salvataggio WME sempre manuale.
