# Prompt per continuare lo sviluppo in una nuova sessione

Copia il testo seguente in una nuova conversazione (preferibilmente con GitHub collegato e il repository selezionato).

---

Sto sviluppando **Restriction Manager** per **Waze Map Editor (WME)**. Voglio che tu riprenda **esattamente dal punto raggiunto** nel repository GitHub:

- Repository: https://github.com/1cman/wme-restriction-manager
- **Branch di lavoro:** `develop/v4-guided-restrictions`; NON `main`.
- **Prototipo attivo:** `alpha/Restriction_Manager_Guided_Alpha.user.js`, versione attuale **`4.0.0-alpha.53`** (controlla se nel frattempo è cambiata).
- **Stabile da preservare:** `dist/Restriction_Manager.user.js` v`3.2.0`. Non modificarla né pubblicare una Release finché la `4.0.0` non sarà completa e approvata.
- **Prima di iniziare leggi integralmente `STATO_PROGETTO.md` e `AGENTS.md` nella root** e poi `docs/GUIDED_CREATOR_ROADMAP.md`, il codice Alpha (`alpha/Restriction_Manager_Guided_Alpha.user.js`), la stabile (`dist/Restriction_Manager.user.js`) e i test (`tests/guided-alpha.cjs`, `tests/validate.cjs`). Non ricominciare il progetto da zero e non inventare API o comportamenti WME.

**Stato già completato e verificato live in WME Standard e Beta (Fasi 0–4 complete fino a `4.0.0-alpha.53`, 1° dicembre 2026):**
- Procedura guidata con 3 tipologie colorate (Rosso/Verde/Azzurro), 4 categorie selezionabili (`PRIVATE`, `EV`, `MOTORCYCLE`, `TAXI`), pass alfabetici con ricerca, occupanti per veicolo, 6 lingue (`it/en/fr/es/de/pt`), input focus-safe e isolamento tastiera modale;
- Avviso immediato su restrizioni esistenti, pulsante dinamico **Modifica restrizione guidata**, controllo conflitti rigido fail-closed, **Modifica guidata** (con barra di salto rapido incluso **Tipo corsia**), **Elimina** ed **Elimina e ricrea** per `editable: true` senza mai toccare `editable: false`;
- Scrittura controllata in sospeso su singolo segmento tramite unico punto autorizzato `executeControlledSegmentWrite` (conferma esplicita Prima/Dopo, rilettura freschezza, verifica post-scrittura, rollback chirurgico `sdk.Editing.undo()`, **Save WME sempre manuale**);
- **Fase 4A/4A-bis (`alpha.49–51`):** pulizia completa UI + creazione da zero, modifica diretta delle soglie cc/kW e conservazione sicura delle condizioni motore moto via `W.model`/`ActionManager`;
- **Fase 4B (`alpha.52`):** tutti i 5 tipi di corsia speciali verificati live (`HOV=1`, `HOT=2`, `EXPRESS=3`, `BUS=4`, `FAST=5`) su tutti e 4 gli ambiti (`WHOLE_SEGMENT`, `LEFT_LANE`, `MIDDLE_LANE`, `RIGHT_LANE`) via SDK pubblico;
- **Fase 4C (`alpha.53`):** esenzioni pedaggio azzurre `TOLL` via SDK pubblico (senza mutare `hasToll` e con blocco fail-closed su *Strada a pedaggio* globale già attiva) + fasce orarie notturne `22:00–06:00` (formato 1-frame verificato live).

**Prossimo passo del piano approvato (Fase 5 — `4.0.0-beta.1+`):**
Preparare con `/plan` e integrare in modo incrementale nella base `4.0.0-alpha.53` le funzioni della stabile `3.2.0`:
1. **Fase 5A:** selezione **multi-segmento** con limite **SAFE12** sull'intera operazione e preflight/scrittura/rollback coerente su tutti i segmenti;
2. **Fase 5B:** orari separati per direzione `A→B` / `B→A` (Issue #3);
3. **Fase 5C:** preset locali (`rtmgr:`);
4. **Fase 5D:** calendari avanzati (`rmcal:`) con festività Nager.Holidays, esclusioni, ricorrenze mensili e rinnovo assistito;
5. **Fase 5E:** import/export backup JSON 100% retrocompatibile con la `3.2.0` e collaudo finale prima del rilascio `4.0.0`.

**Vincoli inderogabili:** non modificare `dist/` né `main`, mantenere `executeControlledSegmentWrite` come unico punto di `Segments.updateSegment`, mai usare `Editing.save` (Save WME sempre manuale), non alterare né eliminare restrizioni `editable: false` o campi sconosciuti, mantenere il blocco conflitti fail-closed, non loggare/mostrare ID pass/targhe/dettagli motore riservati, preservare le 6 lingue (`it/en/fr/es/de/pt`), i 4 veicoli, i 3 colori/intenti e il limite SAFE12.

**Procedura di lavoro:**
1. Mostra brevemente cosa hai letto nel repository, la versione/commit e i punti ancora da verificare (distinguendo sempre fatti SDK ufficiali, evidenze live WME e ipotesi).
2. Usa `/plan` per proporre il piano in **italiano semplice e chiaro** prima di modificare codice.
3. Esegui `node --check alpha/Restriction_Manager_Guided_Alpha.user.js`, `node --check dist/Restriction_Manager.user.js`, `node tests/validate.cjs` e `node tests/guided-alpha.cjs`, e verifica il verde di GitHub Actions dopo il push.
4. Rispondi sempre in **italiano** includendo: (1) cosa è stato modificato e perché, (2) test superati (locali + CI), (3) cosa rimane da verificare, (4) link GitHub a file e commit, (5) URL raw per aggiornare l'Alpha, (6) collaudo manuale preciso in WME Standard e Beta.

---

Ulteriori riferimenti: [STATO_PROGETTO.md](../STATO_PROGETTO.md) · [AGENTS.md](../AGENTS.md) · [Roadmap completa](GUIDED_CREATOR_ROADMAP.md) · [README](../README.md).
