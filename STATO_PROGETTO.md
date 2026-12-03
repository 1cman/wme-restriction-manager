# STATO_PROGETTO.md — Restriction Manager (WME) / Verso la 4.0

> **Ultimo aggiornamento:** 3 dicembre 2026
> **Repository:** https://github.com/1cman/wme-restriction-manager
> **Branch di sviluppo attivo:** `develop/v4-guided-restrictions` *(NON `main`)*
> **Versione attiva su branch sviluppo:** `4.0.0-beta.13` (**Fase 6G** implementata e testata in CI — Step 0 unificato «Dove si applica» + barra di avanzamento, scorciatoie giorni e conservazione orari, gerarchia pulsanti + Tema Scuro automatico WME, eliminazione in blocco multi-segmento, Salva singola restrizione come preset e Aggiorna notifiche ora — in attesa di collaudo live pre-RC; **Fasi 0–4, 5A–5E, 6A/6A-bis, 6C, 6D, 6E e 6F** confermate live; **Fase 6B** confermata in Italia)
> **Versione Stabile in produzione (intoccata):** `3.2.0` su `main` (`dist/Restriction_Manager.user.js`)

Questo documento riassume lo stato attuale del progetto per consentire di riprendere il lavoro in una nuova conversazione esattamente dal punto raggiunto, senza perdere decisioni, collaudi o regole di sicurezza.

---

## 1. L'obiettivo finale del progetto

Evolvere lo userscript Tampermonkey **Restriction Manager** per **Waze Map Editor (WME Standard e Beta)** dalla versione stabile `3.2.0` alla nuova **`4.0.0`**, unendo:

- Il nuovo **Guided Creator** (procedura guidata snella con Step 0 unificato *«Dove si applica»*, barra di avanzamento cliccabile, Tema Scuro automatico WME, fumetti flottanti al passaggio del mouse, 3 tipologie colorate, blocco preventivo dei conflitti, campo facoltativo **Informazioni aggiuntive**, anteprima Prima/Dopo, modifica/eliminazione guidata delle restrizioni esistenti, eliminazione guidata in blocco multi-segmento, verifica post-scrittura e annullamento automatico `undo()` in caso di discrepanza);
- Tutte le funzionalità avanzate della stabile **`3.2.0`** (senza pannello diagnostica, come richiesto dall'editor):
  - Gestione **multi-segmento** con limite **SAFE20** sull'intera operazione (max **20** restrizioni e max **20** fasce temporali);
  - **Orari separati per direzione `A→B` e `B→A`** (Issue #3);
  - **Preset locali** (`rtmgr:`), incluso salvataggio rapido da singola restrizione esistente;
  - **Calendari avanzati** (`rmcal:`) con autocompletamento Paesi/Regioni ISO, festività pubbliche/territoriali (Nager.Holidays), periodi esclusi (vacanze scolastiche) e festività locali sempre visibili, ricorrenze mensili (es. *2° Lunedì del mese*), rinnovo assistito e creazione rapida direttamente allo Step 7;
  - **Import/Export backup JSON** retrocompatibile al 100% con i backup della `3.2.0`;
  - Supporto **targhe** nel percorso verde nei soli 8 Paesi Waze abilitati (Fase 6B), **gestione scadenze + Foglio Google personale facoltativo** (Fase 6C) e **notifiche nella campanella nativa WME + snackbar con aggiornamento guidato in 1 clic e per zone** (Fasi 6D–6E);
  - Supporto completo alle **6 lingue** (`it`, `en`, `fr`, `es`, `de`, `pt`), **WME Standard e Beta**, e **salvataggio WME sempre manuale** (mai auto-Save).

Fino a quando la `4.0.0` non sarà completa, collaudata e approvata esplicitamente, la stabile `3.2.0` resta intoccata e la Beta continua a vivere separata con ID e namespace distinti (installabili insieme in Tampermonkey).

---

## 2. Tutto ciò che abbiamo già realizzato e che funziona

Tutte le **Fasi 0–4 (`4.0.0-alpha.43–53`)**, **Fasi 5A–5E (`4.0.0-beta.1–5`)**, **Fase 6A / 6A-bis (`4.0.0-beta.6–7`)**, **Fase 6C (`4.0.0-beta.9`, incluso Foglio Google personale)**, **Fasi 6D–6E (`4.0.0-beta.10–11`, campanella nativa WME + snackbar + aggiornamento per zone)** e **Fase 6F (`4.0.0-beta.12`, parità completa Calendari Avanzati con la 3.2.0)** sono state **implementate, testate in CI (Node 22) e confermate dal vivo dall'editor su WME Standard e Beta**. La **Fase 6B (`4.0.0-beta.8`)** è stata confermata in Italia (collaudo negli 8 Paesi esteri delegato agli editor locali). La **Fase 6G (`4.0.0-beta.13`)** è implementata e pronta per il collaudo live prima della `4.0.0-rc.1`.

### Fasi completate e confermate live
- **Fasi 0–4 (`alpha.43–53`)**: pulizia repo e 6 lingue, serializzatore puro SDK + round-trip lossless, Modifica/Elimina/Ricrea guidata per `editable: true`, scrittura controllata singolo segmento (`executeControlledSegmentWrite` + `undo()`), motori moto (creazione/modifica/conservazione), tutti i 5 tipi di corsia speciali (`HOV`/`HOT`/`EXPRESS`/`BUS`/`FAST`), esenzioni pedaggio azzurre (`TOLL` senza mutare `hasToll`), fasce notturne (`22:00–06:00`).
- **Fase 5A (`4.0.0-beta.1`) — Multi-segmento + budget globale:** selezione multi-segmento con preflight per-segmento, anteprima aggregata e rollback coerente.
- **Fase 5B (`4.0.0-beta.2`) — Orari separati `A→B` / `B→A` (Issue #3):** fasce e calendari distinti per direzione su segmenti bidirezionali.
- **Fase 5C (`4.0.0-beta.3`) — Preset locali (`rtmgr:`):** salvataggio, applicazione multi-segmento con anteprima Prima/Dopo ed eliminazione, formato `FORMAT = 5` retrocompatibile con `3.2.0`.
- **Fase 5D (`4.0.0-beta.4`) — Calendari avanzati (`rmcal:`):** Nager.Holidays, festività locali, esclusioni, ricorrenze mensili/Pasqua, rinnovo assistito, collegamento a preset, selettore calendario allo Step 7 e funzione sicura **«Applica solo calendario»**.
- **Fase 5E (`4.0.0-beta.5`) — Backup JSON 100% compatibile `3.2.0`:** export `wme-restrictions-calendars.json` (`rmBackupVersion: 1`) e import con validazione atomica all-or-nothing (supporto anche al formato legacy piatto).
- **Fase 6A / 6A-bis (`4.0.0-beta.6–7`) — Pulizia UI, fumetti flottanti, «Informazioni aggiuntive» e SAFE20:** rimosso ogni gergo tecnico/SDK, pannelli laterali richiudibili, fumetti flottanti `position: fixed` mai tagliati, card restrizioni esistenti 100% tradotte, campo descrittivo `description` in creazione e Modifica guidata, limite operativo innalzato a **SAFE20 (max 20)**, linguetta `RM 4.0 Beta`.
- **Fase 6B (`4.0.0-beta.8`) — Regole sul numero di targa (`licensePlateRule`) SOLO negli 8 Paesi Waze abilitati (`BR`, `CO`, `CR`, `EC`, `PH`, `ID`, `MX`, `PE`):** confermata in Italia, collaudo nei Paesi esteri delegato a editor locali con permessi.
- **Fase 6C (`4.0.0-beta.9`) — Gestione scadenze + backup facoltativo su Foglio Google personale (Apps Script):** confermata live (inclusa creazione e sincronizzazione con Foglio Google personale).
- **Fasi 6D–6E (`4.0.0-beta.10–11`) — Notifiche nella campanella nativa WME + snackbar nativo (`WME Alert System`, GreasyFork `#602363`, GPLv3) con fallback automatico e aggiornamento guidato per zone:** confermate live.
- **Fase 6F (`4.0.0-beta.12`) — Parità completa dei Calendari Avanzati con la `3.2.0`:** autocompletamento Paesi/Regioni ISO, periodi esclusi e ricorrenze mensili sempre visibili, creazione rapida da Step 7 — confermata live.

### In collaudo live — Fase 6G (`4.0.0-beta.13`, rifiniture pre-RC)
- **Step 0 unificato «Dove si applica» + barra di avanzamento cliccabile:** Direzione + Intero segmento/Corsia + Tipo corsia in un'unica schermata con default già pronti (`Intero segmento` + `Corsia normale`), risparmiando 2 schermate per ogni restrizione; barra `Passo X di Y` in alto.
- **Scorciatoie giorni e conservazione orari:** pulsanti rapidi **«Tutti»**, **«Lun–Ven»**, **«Weekend»** sia allo Step 7 sia nell'Editor Calendari; date, giorni, fasce orarie e calendario vengono conservati se si torna indietro e si cambia tipologia (`Rosso` ↔ `Verde` ↔ `Azzurro`).
- **Gerarchia pulsanti, Tema Scuro automatico (Dark Mode) e pulizia codice:** pulsanti primario blu / secondario neutro / conferma verde / distruttivo rosso; supporto automatico al Tema Scuro di WME (`--rmg-*` su pannello, dialog e notifiche); rimosse **79 chiavi di traduzione morte** delle prime Alpha.
- **Azioni rapide:** eliminazione guidata in blocco su più segmenti (`openMultiDeletePreview`, solo `editable: true` con blocco fail-closed in presenza di protette `editable: false`), pulsante rapido **«💾 Salva come preset»** su ogni singola restrizione modificabile e pulsante **«🔄 Aggiorna notifiche ora»** nelle Scadenze.

### Evidenze live verificate in WME (fatti acquisiti — non rinegoziare né re-inventare)
1. **Condizioni motore moto (modello interno WME):** `vehicleType: "MOTORCYCLE"`, `engineType: "GAS" | "ELECTRIC"`, `operator: "ANY" | "LESS_THAN" | "LESS_THAN_OR_EQUAL"` (`capacityThreshold` omesso quando `operator === "ANY"`), `driveProfiles.BLOCKED[].vehicleTypes: [1024]`.
2. **Ambiti e tipi di corsia speciali (SDK pubblico):** `WHOLE_SEGMENT=1`, `LEFT_LANE=2`, `MIDDLE_LANE=3`, `RIGHT_LANE=4`; `HOV=1`, `HOT=2` (*No pedaggio per carpool*), `EXPRESS=3`, `BUS=4` (*Mezzi pubblici*), `FAST=5`. Selezionabili anche su *Intero Segmento* (con avviso di impatto sul routing).
3. **Esenzione pedaggio azzurra (`TOLL`) vs `Strada a pedaggio` globale:** sono **mutualmente esclusive** in WME nativo.
4. **Fasce notturne (`22:00–06:00`):** WME salva una fascia notturna come **1 singola fascia** `{ fromTime: "22:00", toTime: "06:00" }`.
5. **Pass PRIVATE ≠ EV:** un pass assegnato a `PRIVATE` non si applica automaticamente a `EV`; ogni categoria nel percorso verde ha condizioni proprie.
6. **Informazioni aggiuntive (`description`):** campo descrittivo nativo SDK (`SegmentRestrictionData.description`).

---

## 3. I file principali del repository e a cosa servono

| File | Ruolo |
|---|---|
| `alpha/Restriction_Manager_Guided_Alpha.user.js` | **Codice attivo di sviluppo (`4.0.0-beta.13`)**: userscript autonomo con ID `rm-guided-alpha`, wizard guidato snellito (Step 0 unificato + barra avanzamento), Tema Scuro automatico WME, multi-segmento SAFE20 + eliminazione in blocco, orari separati A→B/B→A, preset + salvataggio singola restrizione, calendari avanzati con parità completa `3.2.0`, backup JSON, `description`, targhe (8 Paesi), tracker scadenze + Foglio Google opzionale + campanella nativa WME (`WME Alert System`) con fallback automatico e aggiornamento guidato per zone, fumetti flottanti, 6 lingue ed export Node per i test. |
| `tests/guided-alpha.cjs` | **Suite di test della Beta** (Node built-in `assert` + `vm`): testa tutte le funzioni pure, l'integrità delle 6 lingue, invarianti di sicurezza, scritture + rollback `undo()`, e flussi end-to-end su DOM simulato. |
| `dist/Restriction_Manager.user.js` | **Versione stabile `3.2.0` (NON MODIFICARE)**: userscript in produzione, intoccato. |
| `tests/validate.cjs` | **Suite di test della stabile `3.2.0`**. |
| `STATO_PROGETTO.md` | **Questo documento**: riassunto ordinato in italiano dello stato del progetto. |
| `AGENTS.md` | **Istruzioni operative per gli agenti**. |
| `docs/GUIDED_CREATOR_ROADMAP.md` | **Storia integrale Alpha 4–53 e Beta 1–13**. |
| `.github/workflows/checks.yml` | **CI GitHub Actions** (Node 22). |

---

## 4. I prossimi passi esatti (Fase 6G → RC `4.0.0`)

1. **Collaudo live Fase 6G (`4.0.0-beta.13`)** su WME Standard e Beta (Step 0 unificato + barra avanzamento, pulsanti Tutti/Lun–Ven/Weekend + conservazione orari al cambio tipo, Tema Chiaro e Tema Scuro WME, eliminazione guidata in blocco multi-segmento, Salva singola restrizione come preset, Aggiorna notifiche ora).
2. **Release Candidate `4.0.0-rc.1` e promozione su `main`** (solo dopo collaudo live confermato della Fase 6G e approvazione esplicita dell'editor, sostituendo la `3.2.0` e conservando preset/calendari esistenti).

---

## 5. Regole e preferenze importanti da ricordare

### Branch e protezione della stabile
- Lavorare **sempre e solo** su `develop/v4-guided-restrictions`.
- **NON modificare mai** `main` né `dist/Restriction_Manager.user.js` (`3.2.0`), e non cambiare il formato backup/preset senza richiesta esplicita.

### Regole di sicurezza non negoziabili
- **Unico punto di scrittura:** `sdk.DataModel.Segments.updateSegment` può essere chiamato **esclusivamente** da `executeControlledSegmentWrite`, dopo `evaluateControlledWriteGate`, conferma esplicita via checkbox Prima/Dopo, rilettura freschezza, verifica post-scrittura e rollback chirurgico `sdk.Editing.undo()`.
- **Salvataggio WME sempre manuale:** `sdk.Editing.save` è severamente vietato.
- **Zero perdita dati:** mai eliminare né alterare restrizioni `editable: false`, categorie SDK fuori dalle 4 del wizard, campi sconosciuti o formati legacy. Se qualcosa non è interpretabile → **UNKNOWN / blocco** (fail-closed).
- **Conflitti sempre bloccati:** vietato aggiungere restrizioni potenzialmente in conflitto o sovrapposte; occorre prima modificare o eliminare/ricreare quelle esistenti.
- **Privacy/redazione:** non stampare né loggare ID dei pass, valori di targhe o dettagli motore riservati.
- **Nessuna ipotesi su WME:** prima di implementare comportamenti o enum WME non ancora osservati, fare sempre un rapido rilievo live (di sola lettura, senza salvare) su WME.

### Scelte funzionali consolidate (da non regredire)
- **4 sole categorie veicolo selezionabili** nel wizard, nell'ordine: `PRIVATE`, `EV`, `MOTORCYCLE`, `TAXI` (preservando comunque tutte le altre categorie native già presenti sui segmenti).
- **3 tipologie colorate:** Rosso (*Transito vietato*: nessuna selezione = tutti vietati `BLOCKED`; con selezione = base `FREE` + `BLOCKED` solo ai selezionati), Verde (*Transito consentito*: base `BLOCKED` + `FREE` con pass/occupanti indipendenti per veicolo), Azzurro (*Transito esente da pedaggio*: base `TOLL` + `FREE`, senza mutare `hasToll`, bloccata se *Strada a pedaggio* globale è già attiva).
- **6 lingue obbligatorie:** `it`, `en`, `fr`, `es`, `de`, `pt`, tutte coperte dai test automatici; `@version` sempre identico a `VERSION`.

### Preferenze di lavoro e formato di consegna
- Rispondere sempre in **italiano**, in modo chiaro e semplice (evitando tecnicismi superflui quando si spiegano i piani).
- Usare `/plan` per approvare il piano prima di avviare ogni nuova sotto-fase.
- Prima di consegnare ogni iterazione, eseguire sempre i 4 controlli locali e verificare il verde di **GitHub Actions CI**:
  ```sh
  node --check alpha/Restriction_Manager_Guided_Alpha.user.js
  node --check dist/Restriction_Manager.user.js
  node tests/validate.cjs
  node tests/guided-alpha.cjs
  ```
- Ogni consegna deve includere i **6 elementi standard**: (1) cosa è stato modificato e perché, (2) test superati locali + CI, (3) cosa rimane da verificare (distinguendo fatti SDK, evidenze live e ipotesi), (4) link GitHub a commit e file, (5) URL raw per aggiornare l'Alpha in Tampermonkey, (6) checklist di collaudo manuale su WME Standard e Beta (senza salvare, poi `Ctrl+Z`).
- **URL raw di aggiornamento Alpha:**
  https://raw.githubusercontent.com/1cman/wme-restriction-manager/develop/v4-guided-restrictions/alpha/Restriction_Manager_Guided_Alpha.user.js

---

### Prompt rapido pronto da incollare nella nuova chat

```text
/plan Riprendiamo lo sviluppo di Restriction Manager (WME) sul branch develop/v4-guided-restrictions.
Prima di proporre modifiche, leggi STATO_PROGETTO.md e AGENTS.md nella root del repository (e verifica il codice corrente di alpha/Restriction_Manager_Guided_Alpha.user.js e dist/Restriction_Manager.user.js).
La Fase 4 (4.0.0-alpha.53) è completata e confermata live in WME Standard e Beta.
Preparami il piano della Fase 5 (partendo da Fase 5A: supporto multi-segmento con limite SAFE12 globale), spiegato in italiano chiaro e semplice, rispettando tutte le regole di sicurezza in AGENTS.md.
```
