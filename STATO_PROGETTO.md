# STATO_PROGETTO.md — Restriction Manager (WME) / Verso la 4.0

> **Ultimo aggiornamento:** 1° dicembre 2026
> **Repository:** https://github.com/1cman/wme-restriction-manager
> **Branch di sviluppo attivo:** `develop/v4-guided-restrictions` *(NON `main`)*
> **Versione attiva su branch sviluppo:** `4.0.0-beta.4` (**Fase 5D** implementata e testata in CI, in attesa di collaudo live; **Fasi 5A–5C** `4.0.0-beta.1–3` confermate live)
> **Versione Stabile in produzione (intoccata):** `3.2.0` su `main` (`dist/Restriction_Manager.user.js`)

Questo documento riassume lo stato attuale del progetto per consentire di riprendere il lavoro in una nuova conversazione esattamente dal punto raggiunto, senza perdere decisioni, collaudi o regole di sicurezza.

---

## 1. L'obiettivo finale del progetto

Evolvere lo userscript Tampermonkey **Restriction Manager** per **Waze Map Editor (WME Standard e Beta)** dalla versione stabile `3.2.0` alla nuova **`4.0.0`**, unendo:

- Il nuovo **Guided Creator** (procedura guidata intuitiva passo-passo, chiara, con 3 tipologie colorate, blocco preventivo dei conflitti, anteprima Prima/Dopo, modifica/eliminazione guidata delle restrizioni esistenti, verifica post-scrittura e annullamento automatico `undo()` in caso di discrepanza);
- Tutte le funzionalità avanzate già presenti nella stabile **`3.2.0`**:
  - Gestione **multi-segmento** con controllo del limite **SAFE12** sull'intera operazione (max 12 restrizioni e max 12 fasce temporali);
  - **Orari separati per direzione `A→B` e `B→A`** (Issue #3);
  - **Preset locali** (`rtmgr:`);
  - **Calendari avanzati** (`rmcal:`) con festività pubbliche/territoriali (Nager.Holidays), esclusioni, ricorrenze mensili e rinnovo assistito;
  - **Import/Export backup JSON** retrocompatibile al 100% con i backup della `3.2.0`;
  - Supporto completo alle **6 lingue** (`it`, `en`, `fr`, `es`, `de`, `pt`), **WME Standard e Beta**, e **salvataggio WME sempre manuale** (mai auto-Save).

Fino a quando la `4.0.0` non sarà completa, collaudata e approvata esplicitamente, la stabile `3.2.0` resta intoccata e la Alpha continua a vivere separata con ID e namespace distinti (installabili insieme in Tampermonkey).

---

## 2. Tutto ciò che abbiamo già realizzato e che funziona

Tutte le **Fasi 0, 1, 2, 3 e 4 (4A, 4A-bis, 4B e 4C)** sono state **implementate, testate in CI (Node 22) e confermate dal vivo dall'editor su WME Standard e Beta** fino a **`4.0.0-alpha.53`**.

### Fasi completate e confermate live
- **Fase 0 (`alpha.43`) — Pulizia e igiene repository:**
  - Rimozione di codice e label inutilizzati, controllo automatico completo di tutte le chiavi nelle 6 lingue (`it/en/fr/es/de/pt`), CI GitHub Actions deduplicata.
- **Fase 1 (`alpha.44`) — Serializzatore puro SDK e round-trip lossless:**
  - Conversione deterministica della bozza del wizard in `SegmentRestrictionData` + `AddableVehicleRule` conformi allo SDK ufficiale WME;
  - Round-trip senza perdita di dati delle restrizioni preesistenti, con blocco fail-closed su campi sconosciuti o restrizioni non modificabili (`editable: false`).
- **Fase 2 (`alpha.45–46`) — Gestione guidata delle restrizioni esistenti:**
  - Avviso immediato (pannello laterale + Step 0) quando sul segmento esistono già restrizioni;
  - Pulsante dinamico **«Modifica restrizione guidata»**;
  - Flussi **Modifica guidata** (precaricamento lossless dei dati esistenti), **Elimina** ed **Elimina e ricrea** per singole restrizioni `editable: true` con anteprima Prima/Dopo, senza mai toccare `editable: false` e mantenendo il fallback al pannello nativo WME.
- **Fase 3 (`alpha.47–48`) — Scrittura controllata in sospeso su singolo segmento:**
  - Unico punto autorizzato per `sdk.DataModel.Segments.updateSegment`: la funzione `executeControlledSegmentWrite`;
  - Gate fail-closed (`evaluateControlledWriteGate`), conferma esplicita tramite checkbox Prima/Dopo, rilettura freschezza pre-scrittura, verifica canonica post-scrittura (`verifyAppliedSegmentRestrictions`), rollback chirurgico via `sdk.Editing.undo()` in caso di discrepanza e **Save WME sempre manuale**;
  - Barra di **salto rapido** nella Modifica guidata per passare direttamente al passaggio desiderato;
  - Controllo conflitti rigido fail-closed (`evaluateConflictGate`): vietato aggiungere restrizioni potenzialmente in conflitto o sovrapposte;
  - Input data/ora/numerici focus-safe e isolamento tastiera nel `<dialog>` modale (il tastierino numerico non sposta la mappa WME).
- **Fase 4A e 4A-bis (`alpha.49–51`) — Pulizia UI e condizioni motore moto:**
  - Rimozione completa dei vecchi riquadri di diagnostica/bozza dalla scheda `RM Guided Alpha`;
  - **Creazione da zero**, **modifica diretta delle soglie cc/kW** e **conservazione sicura** delle restrizioni moto con condizioni motore tramite `W.model.actionManager` + `restriction.with()`, con verifica post-scrittura (`extractNormalizedMotorStamp`) e fallback automatico a conservazione integrale `rawJson` per eventuali enum sconosciuti.
- **Fase 4B (`alpha.52`) — Tutti i 5 tipi di corsia speciali via SDK pubblico:**
  - Creazione, conservazione, Modifica guidata (con tasto rapido **«Tipo corsia»** nella barra blu) e verifica post-scrittura per tutti e 5 i tipi di corsia speciali (`HOV`, `HOT`, `EXPRESS`, `BUS`, `FAST`) su tutti e 4 gli ambiti (`WHOLE_SEGMENT`, `LEFT_LANE`, `MIDDLE_LANE`, `RIGHT_LANE`), con avviso di impatto sul routing su *Intero Segmento* e etichette localizzate nelle schede.
- **Fase 4C (`alpha.53`) — Esenzioni pedaggio azzurre (`TOLL`) e fasce orarie notturne (`22:00–06:00`):**
  - Creazione, conservazione, Modifica guidata ed Eliminazione di restrizioni azzurre **«Transito esente da pedaggio»** (`defaultType: "TOLL"`, `vehicleRules.FREE`) 100% via SDK pubblico, **senza mai mutare `hasToll`** e con blocco fail-closed (`toll_road_all_vehicles_blocked`) quando il segmento è già marcato *Strada a pedaggio* per tutti i veicoli;
  - Creazione, conservazione, Modifica guidata e verifica post-scrittura per **fasce orarie notturne** (`fromTime > toTime`, es. `22:00–06:00`), con avviso *giorno successivo* e controllo conflitti prudente fail-closed.

### Evidenze live verificate in WME (fatti acquisiti — non rinegoziare né re-inventare)
1. **Condizioni motore moto (modello interno WME):** `vehicleType: "MOTORCYCLE"`, `engineType: "GAS" | "ELECTRIC"`, `operator: "ANY" | "LESS_THAN" | "LESS_THAN_OR_EQUAL"` (`capacityThreshold` omesso quando `operator === "ANY"`), `driveProfiles.BLOCKED[].vehicleTypes: [1024]`.
2. **Ambiti e tipi di corsia speciali (SDK pubblico):** `WHOLE_SEGMENT=1`, `LEFT_LANE=2`, `MIDDLE_LANE=3`, `RIGHT_LANE=4`; `HOV=1`, `HOT=2` (*No pedaggio per carpool*), `EXPRESS=3`, `BUS=4` (*Mezzi pubblici*), `FAST=5`. Selezionabili anche su *Intero Segmento* (con avviso di impatto sul routing).
3. **Esenzione pedaggio azzurra (`TOLL`) vs `Strada a pedaggio` globale:** sono **mutualmente esclusive** in WME nativo. Se *Strada a pedaggio* è attiva, WME blocca le regole azzurre *"senza pedaggio"*. Se *Strada a pedaggio* è disattiva, una regola `defaultType: "TOLL"` + `FREE` lascia `fwdToll: false, revToll: false` e registra una singola azione standard `UpdateSegmentsRestrictions` (100% SDK pubblico).
4. **Fasce notturne (`22:00–06:00`):** WME salva una fascia notturna come **1 singola fascia** `{ fromTime: "22:00", toTime: "06:00" }` senza spezzarla a mezzanotte.
5. **Pass PRIVATE ≠ EV:** un pass assegnato a `PRIVATE` non si applica automaticamente a `EV`; ogni categoria nel percorso verde ha condizioni proprie.
6. **Targhe:** non ancora implementate in scrittura (rappresentazioni locali diverse tra documentazione Waze e screenshot WME).

---

## 3. I file principali del repository e a cosa servono

| File | Ruolo |
|---|---|
| `alpha/Restriction_Manager_Guided_Alpha.user.js` | **Codice attivo di sviluppo (`4.0.0-alpha.53`)**: userscript autonomo con ID `rm-guided-alpha`, wizard guidato completo, serializzatore SDK, scrittura controllata in sospeso, motori moto, corsie speciali, `TOLL`, notturni, 6 lingue ed export Node per i test. |
| `tests/guided-alpha.cjs` | **Suite di test della Alpha** (Node built-in `assert` + `vm`): testa tutte le funzioni pure, l'integrità di tutte le chiavi nelle 6 lingue, l'invariante del singolo punto `updateSegment` / zero `Editing.save`, le scritture asincrone + rollback `undo()`, e flussi end-to-end su DOM simulato. |
| `dist/Restriction_Manager.user.js` | **Versione stabile `3.2.0` (NON MODIFICARE)**: userscript in produzione con multi-segmento, preset, calendari avanzati, Nager.Holidays, import/export JSON e diagnostica. Riferimento fondamentale per la Fase 5. |
| `tests/validate.cjs` | **Suite di test della stabile `3.2.0`**: verifica sintassi, metadati SDK, 6 lingue e diagnostica redatta della stabile. |
| `STATO_PROGETTO.md` | **Questo documento**: riassunto ordinato in italiano dello stato del progetto per ripartire in una nuova chat. |
| `AGENTS.md` | **Istruzioni operative per gli agenti**: architettura, regole di sicurezza non negoziabili, scelte funzionali consolidate, workflow e formato di consegna obbligatorio. |
| `docs/GUIDED_CREATOR_ROADMAP.md` | **Storia integrale Alpha 4–53**: tutte le decisioni, gli screenshot/evidenze live raccolti, i rischi, i collaudi e il backlog. |
| `docs/CODEX_HANDOFF_PROMPT.md` | **Prompt pronto da copiare** per aprire una nuova sessione di lavoro sul repository. |
| `docs/RELEASE_NOTES_3.2.0.md` | Note di rilascio della stabile `3.2.0`. |
| `.github/workflows/checks.yml` | **CI GitHub Actions** (Node 22): esegue `node --check` su entrambi gli userscript e lancia sia `tests/validate.cjs` sia `tests/guided-alpha.cjs` su push e PR. |
| `.github/workflows/draft-release.yml` e `scripts/*` | Automazione e controlli per il rilascio della versione stabile (non toccare per iterazioni Alpha/Beta intermedie). |
| `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md` | Documentazione pubblica del repository. |

---

## 4. Il prossimo passo esatto da fare

Siamo pronti per iniziare la **Fase 5 (`4.0.0-beta.1+`)**: progettare e integrare **un modulo alla volta**, in modo incrementale e testato, le funzionalità della stabile **`3.2.0`** nella base `4.0.0-alpha.53`, prima del collaudo finale e del rilascio di **`4.0.0`**.

### Sotto-step consigliati per la Fase 5 (da pianificare con `/plan` all'inizio della nuova chat)
1. **Fase 5A — Multi-segmento + SAFE12 globale:**
   - Estendere `readContext`, preflight, controllo conflitti, anteprima Prima/Dopo, `evaluateControlledWriteGate` ed `executeControlledSegmentWrite` dalla selezione di 1 segmento alla selezione di **più segmenti**, applicando il limite SAFE12 sull'intera operazione e verificando permessi/percorribilità/stato pedaggio/restrizioni su ogni segmento (con rollback coerente su errore).
2. **Fase 5B — Orari separati per direzione `A→B` e `B→A` (Issue #3):**
   - Permettere all'editor di impostare fasce orarie/calendari distinti per `A→B` e `B→A` sullo stesso segmento (o gruppo di segmenti) in un flusso guidato pulito.
3. **Fase 5C — Preset locali (`rtmgr:`):**
   - Salvataggio, caricamento, modifica ed eliminazione di preset locali (retrocompatibili con i preset della `3.2.0`), con salvataggio solo su scelta esplicita dell'editor.
4. **Fase 5D — Calendari avanzati (`rmcal:`):**
   - Integrazione del motore calendari della `3.2.0`: festività pubbliche/territoriali tramite **Nager.Holidays** (`@grant GM_xmlhttpRequest`, `@connect nagerholidays.com`), esclusioni date, ricorrenze mensili e rinnovo assistito.
5. **Fase 5E — Import/Export backup JSON 100% retrocompatibile + rifinitura `4.0.0`:**
   - Import/export compatibile con i backup JSON della `3.2.0`, verifica finale di tutte le 6 lingue e collaudo completo su WME Standard e Beta prima di decidere la promozione a `4.0.0` su `main`.

> **Prima azione nella nuova chat:** chiedere all'agente di leggere `STATO_PROGETTO.md`, `AGENTS.md` e `dist/Restriction_Manager.user.js`, e di preparare con `/plan` il **piano dettagliato della Fase 5** (partendo da **Fase 5A: multi-segmento + SAFE12 globale**).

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
