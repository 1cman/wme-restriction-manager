# AGENTS.md — Restriction Manager (WME) 4.0

> Istruzioni per gli agenti che lavorano in questo repository. Stato verificato al **7 dicembre 2026**; leggere sempre i file e il branch correnti, che possono cambiare.
>
> **Stabile promossa:** **`4.0.4`** (6 dicembre 2026) su `main` (`dist/Restriction_Manager.user.js`, licenza **`GPL-3.0-or-later`**): stesso codice della Alpha `4.0.9-alpha.1` (solo identità, `VERSION`, `UPDATE_HIGHLIGHTS_VERSION` e `update_highlights` diversi; ogni testo `update_highlights` max 260 caratteri). Preset salvati applicabili dal primo passaggio della procedura guidata e SAFE20 per segmento. Note: `docs/RELEASE_NOTES_4.0.4.md`. Pubblicata (`v4.0.4`) e confermata live dopo l'aggiornamento il 6 dicembre 2026. Ordine di rilascio: PR verso `main` → merge → workflow «Draft a tested release» → pubblicazione della bozza.
>
> **Stabile precedenti:** `4.0.3` (backup facoltativo preset/calendari su Foglio Google, procedura guidata modernizzata, riepilogo snello, freccette sui riquadri `<details>`), `4.0.2` (calendari avanzati passo passo), `4.0.1` («Solo nei giorni festivi», avviso aggiornamento, fix Tema Scuro, supporto WME Studio), `4.0.0` (Guided Creator completo, multi-segmento, orari separati `A→B`/`B→A`, preset/calendari retrocompatibili con `3.2.0`, targhe negli 8 Paesi Waze abilitati, tracker scadenze + *WME Alert System*, Save manuale WME).
>
> **In sviluppo su `develop/v4-guided-restrictions`:** Alpha **`4.0.13-alpha.1`** (confermata live il 7 dicembre 2026) — riscontro chiaro e immediato con stato «in corso…» e orario al secondo (`HH:MM:SS`) sui pulsanti *Salva ora sul Foglio* e *Sincronizza ora*, oltre a sincronizzazione sequenziale di scadenze/preset/calendari. Precedenti Alpha confermate live il 6 dicembre 2026: **`4.0.12-alpha.1`** (modularizzazione interna per singolo passaggio di `openWizard` e `openCalendarEditor` con deduplicazione del blocco ricorrenze speciali), **`4.0.11-alpha.1`** (gestione uniforme errori `localStorage`, contrasto WCAG AA sui pulsanti verdi, rimozione di 16 label morte con guard automatica, allineamento workflow CI/template e docs interne) e **`4.0.10-alpha.1`** (fix template Apps Script con `setNumberFormat("@")`, recupero `Date` legacy, round-trip pulito senza doppio apostrofo, `LockService.getScriptLock()`, più `scripts/promote-alpha.cjs`). Tutte le Alpha `4.0.10–4.0.13-alpha.1` sono pronte per un eventuale rilascio stabile `4.0.5` su richiesta esplicita.

## Fonti da leggere prima di toccare codice

1. **`STATO_PROGETTO.md`** — riassunto esecutivo in italiano di obiettivo, stato confermato live, file principali e regole/preferenze chiave per riprendere subito in una nuova sessione.
2. **`docs/GUIDED_CREATOR_ROADMAP.md`** — storia *integrale* delle Alpha 4–53, Beta 1–14, RC 1 e rilasci `4.0.0–4.0.4` + Alpha `4.0.x`, screenshot/evidenze native, decisioni, rischi e collaudi. Conservare questo documento: contiene molti più dettagli del presente sommario.
3. **`dist/Restriction_Manager.user.js`** — userscript stabile **`4.0.4`** (`@name Restriction Manager (SDK)`, `@namespace https://github.com/community-userscripts`, `ID = "restriction-manager-sdk"`).
4. **`tests/validate.cjs`**, **`tests/guided-alpha.cjs`** e **`scripts/promote-alpha.cjs`** — suite di test automatici (metadati Tampermonkey, licenza GPL-3.0, 6 lingue, SAFE20, serializzatore SDK, retrocompatibilità backup `3.2.0`, smoke test DOM, mock Apps Script) e tool di verifica/promozione Alpha → Stabile.
5. **`README.md`**, **`CHANGELOG.md`**, **`docs/RELEASE_NOTES_4.0.4.md`**, **`LICENSE`** — documentazione pubblica e licenza `GPL-3.0-or-later`.
6. **`alpha/Restriction_Manager_Guided_Alpha.user.js`** — canale separato di sviluppo/test (`@name Restriction Manager 4.0 RC`, `ID = "rm-guided-alpha"`).

## Architettura e dipendenze

- **Userscript autonomi Tampermonkey**, senza build o dipendenze npm dichiarate: funzionano su **Waze Map Editor Standard e Beta**, tramite **SDK ufficiale WME**. Mantengono **namespace e ID distinti**, quindi possono essere installati insieme (`restriction-manager-sdk` per la stabile, `rm-guided-alpha` per la Alpha).
- Entrambi usano `@require` di *WME Alert System* (GPL-3.0), `@grant GM_xmlhttpRequest`, `GM_getValue`, `GM_setValue`, `GM_addValueChangeListener`, `unsafeWindow`, e `@connect` verso `nagerholidays.com` (festività Nager.Holidays su richiesta esplicita), `script.google.com` e `script.googleusercontent.com` (sync opzionale Foglio Google personale). Usano `localStorage` per preset (`rtmgr:`), calendari avanzati (`rmcal:`), scadenze (`rmexp:*`) e metadati sync (`rmpreset:sync`, `rmcalsync:meta`), e il **Save nativo WME è sempre manuale**. Alcune condizioni motore moto dipendono da API interne `W.model` (`ActionManager` + `restriction.with()`).
- `alpha/Restriction_Manager_Guided_Alpha.user.js` è la base di sviluppo su `develop/v4-guided-restrictions` (stesse funzionalità della `4.0.4` più le migliorie `4.0.10–4.0.13-alpha.1`). Esporta in Node funzioni pure, `VERSION`, `LANGS`, `labels` e `vehicleLabels` tramite `module.exports` per testare senza eseguire WME.
- `tests/validate.cjs` controlla la stabile; `tests/guided-alpha.cjs` usa Node built-in `assert`/`vm` per la Alpha (incluse verifiche complete su tutte le chiavi delle 6 lingue, test condivisi in `tests/lib/*.cjs` e smoke test DOM); `scripts/promote-alpha.cjs --check` verifica la parità degli header tra Alpha e stabile. Workflow `.github/workflows/checks.yml`: Node **22**, `concurrency` per evitare run duplicati su push/PR. Workflow `draft-release.yml` e script `scripts/*` servono al rilascio stabile su `main`.

**NON MODIFICARE la stabile** (`dist/Restriction_Manager.user.js`) né `main` per modifiche Alpha; usare `scripts/promote-alpha.cjs --write` solo quando l'editor chiede esplicitamente di preparare una nuova release stabile, e non cambiare il formato backup/preset senza richiesta esplicita.

## Regole di sicurezza non negoziabili

- **Scrittura controllata**: `Segments.updateSegment` è invocabile **esclusivamente** da `executeControlledSegmentWrite` (anche per il multi-segmento via `executeControlledBatchWrite`), solo dopo superamento di `evaluateControlledWriteGate` / `evaluateControlledBatchWriteGate`, conferma esplicita via checkbox Prima/Dopo, rilettura freschezza pre-scrittura (inclusi `isTollSegment` e `fwdToll`/`revToll`), verifica canonica post-scrittura (`verifyAppliedSegmentRestrictions` incluso controllo `laneType`, `TOLL` e fasce notturne + verifica `extractNormalizedMotorStamp` per righe con condizioni motore) e rollback chirurgico `sdk.Editing.undo()` su discrepanza. **Nessun auto-Save (`Editing.save` vietato)** e nessuna mutazione di `hasToll`. Restano rigorosamente **bloccati**: `laneType` sconosciuti fuori dai 5 verificati, aggiunta di regole `TOLL` su strade già marcate *Strada a pedaggio* per tutti i veicoli (`toll_road_all_vehicles_blocked`), `minPassengers > 4`, permessi/percorribilità non confermati, `editable: false`, conflitti/sovrapposizioni non provatamente `NONE`/`SEPARATE`.
- **Non eliminare né alterare** restrizioni già presenti, comprese restrizioni non modificabili (`editable: false`), con categorie SDK non selezionabili nel wizard, formati legacy, condizioni motore con enum non riconosciuti (fallback automatico a conservazione integrale `rawJson`) o campi sconosciuti. Se non interpretabile → **UNKNOWN / blocco**, non "nessun conflitto".
- **Gestione obbligatoria delle restrizioni esistenti (regola di prodotto confermata dall'editor):**
  - Se sui segmenti selezionati esistono già restrizioni, l'editor deve essere **avvisato immediatamente** (pannello laterale e Step 0 in modalità creazione) con accesso diretto alla modifica o eliminazione e pulsante dinamico **«Modifica restrizione guidata»**.
  - **È vietato aggiungere restrizioni potenzialmente in conflitto o sovrapposte** (blocco rigido fail-closed su `POTENTIAL_CONFLICT`, `OVERLAP_REVIEW`, `UNKNOWN`); occorre prima modificare o eliminare e ricreare le restrizioni esistenti.
  - La modifica/eliminazione guidata opera solo su singole restrizioni con `editable: true` e anteprima Prima/Dopo, senza mai toccare `editable: false` e mantenendo sempre il fallback al pannello nativo WME; l'eliminazione in blocco multi-segmento rimuove solo le `editable: true`.
- Non trattare `SegmentRestriction` (lettura) come `SegmentRestrictionData` (scrittura). Verificare API e modelli **ufficiali aggiornati** e la UI nativa prima di estendere la scrittura a nuove funzionalità.
- Non inventare enum SDK, semantica delle condizioni `AND/OR`, precedenze, compatibilità per Paese, date, codici moto o targa. Distinguere sempre **fonte SDK**, **screenshot/collaudo utente**, **test simulato** e **ipotesi di progetto**.
- Non mostrare/loggare identificativi dei pass, valori delle targhe o dettagli motore riservati; nelle diagnostiche mostrare soltanto presenza, conteggio, nomi di campo e categorie quando necessario.
- Conservare le **sei lingue** `it/en/fr/es/de/pt` e l'esperienza WME Standard/Beta. Tenere `@version` uguale a `VERSION` e aggiornare `UPDATE_HIGHLIGHTS_VERSION` + `update_highlights` a ogni rilascio. Non scambiare test Node verdi con collaudo live.

## Scelte funzionali consolidate (non regredire)

- **Selezione e accesso:** fino a **20 segmenti** tramite `sdk.Editing.getSelection` e `sdk.DataModel.Segments.getById`; Paese derivato dall'**indirizzo del segmento**, non dalla lingua editor. Scheda laterale pulita e pulsante **Crea restrizione guidata** / **Modifica restrizione guidata** accanto al comando nativo **Aggiungi/Modifica restrizioni**; il pulsante nativo di modifica rimane utilizzabile anche dalla scheda dello script (`findNativeAnchor(allowHidden)` con guida `edit_native_switch_tab` se il pannello segmento è smontato).
- **Preflight SDK in sola lettura:** `readContext` interroga `Segments.hasPermissions({segmentId})`, `Segments.isRoadTypeDrivable({roadType})` (con `segment.isDrivable`), `Segments.isTollSegment({segmentId})` e (in sola lettura quando disponibile) `fwdToll`/`revToll` da `W.model.segments`; `inspectSegmentEligibility`, `inspectSegmentTollState` e `checkTollRoadCompatibility` classificano in modo conservativo permessi, percorribilità e stato pedaggio.
- **Avviso immediato e blocco conflitti:** `inspectExistingRestrictionNotice` / `inspectMultiExistingRestrictionNotice` mostrano banner di avviso (`role="alert"`) nella scheda laterale e allo Step 0; `evaluateConflictGate` / `evaluateMultiConflictGate` bloccano in modo rigido ogni aggiunta non provatamente `NONE` o `SEPARATE`. Gli input data/ora/numeric aggiornano feedback e pulsante Avanti in-place senza perdere focus, e `<dialog>` isola `keydown`/`keyup`/`keypress` per impedire al tastierino numerico di spostare la mappa WME.
- **Quattro sole categorie selezionabili per nuove restrizioni**, nell'ordine: `PRIVATE` (Auto private), `EV` (Veicoli elettrici), `MOTORCYCLE` (Motociclette), `TAXI` (Taxi). Scelta dell'editor, **non** prova che altri tipi SDK non funzionino nel client. Leggere e preservare comunque tutte le categorie native esistenti.
- **Tre tipologie con sfondi rosso / verde / azzurro:**
  - **Rosso «Transito vietato»**: **nessun tipo selezionato = tutti vietati**, regola `BLOCKED` generale; **tipi selezionati = solo quei tipi vietati**, base `FREE` e regole `BLOCKED` per i selezionati. **Non** trattare i selezionati come esentati. Nessun pass/occupanti/targa nel percorso rosso. Solo con `MOTORCYCLE`, passaggio facoltativo per condizioni motore; poi date/orari.
  - **Verde «Transito consentito»**: selezionare **almeno un tipo**; base `BLOCKED` con regole `FREE` per gli autorizzati. Ogni categoria ha **condizioni proprie**: pass, occupanti e/o targa; le categorie scelte senza condizioni sono autorizzate direttamente. Scelta pass alfabetica con ricerca/autocompletamento. **Pass PRIVATE non si applica automaticamente a EV** (collaudo positivo). Poi date/orari.
  - **Azzurro «Transito esente da pedaggio» (`TOLL`, confermata live):** tipi esentati, base `TOLL` con regole `FREE`; salta pass/occupanti/targa, va direttamente a date/orari. Regole `TOLL` **non** attivano `hasToll` e sono **mutualmente esclusive** con *Strada a pedaggio per tutti i veicoli* (`toll_road_all_vehicles_blocked`).
- **Motori moto (confermati live):** `vehicleType: "MOTORCYCLE"`, `engineType: "GAS" | "ELECTRIC"`, `operator: "ANY" | "LESS_THAN" | "LESS_THAN_OR_EQUAL"` (`capacityThreshold` omesso quando `operator === "ANY"`), `driveProfiles.BLOCKED[].vehicleTypes` numerico (`[1024]` per moto). Creazione da zero, modifica diretta delle soglie cc/kW e conservazione sicura confermate live.
- **Targhe:** abilitate solo negli 8 Paesi Waze supportati (`BR`, `CO`, `CR`, `EC`, `ID`, `MX`, `PE`, `PH`, rilevati dall'indirizzo del segmento); guida Waze descrive ultime due cifre in aree/città di 7 Paesi mentre WME usa ultima cifra / pari / dispari.
- **Corsie (confermate live):** 4 ambiti (`WHOLE_SEGMENT=1`, `LEFT_LANE=2`, `MIDDLE_LANE=3`, `RIGHT_LANE=4`) e 5 tipi speciali (`HOV=1`, `HOT=2`, `EXPRESS=3`, `BUS=4`, `FAST=5`), selezionabili anche su `WHOLE_SEGMENT` (con avviso di impatto sul routing).
- **Calendari, fasce notturne e SAFE20 (confermati live):** fasce notturne (`22:00–06:00`) salvate come **1 singola fascia**; **SAFE20 per segmento** (`countSafe20PerSegment`: max 20 restrizioni e 20 fasce per segmento, esistenti comprese, e max 20 segmenti); preset applicabili dal passo 1 della procedura guidata (`renderWizardPresetBox`); calendari avanzati passo passo con festività («escludi» o «solo nei giorni festivi»), ricorrenze mensili e backup JSON retrocompatibile con `3.2.0` (`rmBackupVersion: 1`).
- **Diagnostica e alias SDK:** `minPassengers` e `numPassengers` gestiti entrambi in lettura; alias deprecati SDK (`disposition`, `driveProfiles`, `daysOfMonth`, `numPassengers`, `licensePlateNumber`) riconosciuti nello snapshot di freschezza senza perdere rigore nell'audit di preservazione.

## Stato e manutenzione corrente

- Le Fasi 0–6 e la promozione `4.0.0` (più le release `4.0.1–4.0.4`) sono **completate e confermate live** in WME Standard e Beta.
- Su `develop/v4-guided-restrictions` prosegue la manutenzione incrementale (`4.0.10–4.0.13-alpha.1` tutte confermate live, pronte per eventuale promozione stabile su richiesta esplicita).

## Workflow e definizione di completamento

Lavorare su `develop/v4-guided-restrictions`; leggere sempre i file correnti, modificare la minima superficie necessaria e aggiornare `CHANGELOG.md` e `docs/GUIDED_CREATOR_ROADMAP.md` con prove, limiti e collaudo richiesto. Eseguire:

```sh
node --check alpha/Restriction_Manager_Guided_Alpha.user.js
node --check dist/Restriction_Manager.user.js
node --check scripts/promote-alpha.cjs
node tests/validate.cjs
node tests/guided-alpha.cjs
node scripts/promote-alpha.cjs --check
```

Verificare i risultati GitHub Actions dopo il push; test automatici ≠ collaudo live. Mantenere `@version` allineato a `VERSION`. **Non toccare `main` né la stabile per modifiche Alpha.** Per ogni consegna rispondere in **italiano**, con: (1) cosa è stato modificato e perché, (2) test superati (locali + CI), (3) cosa rimane da verificare (distinguendo fatti SDK, evidenze live e ipotesi), (4) link GitHub ai file e commit, (5) URL di aggiornamento Alpha, (6) collaudo preciso in WME Standard e Beta:

https://raw.githubusercontent.com/1cman/wme-restriction-manager/develop/v4-guided-restrictions/alpha/Restriction_Manager_Guided_Alpha.user.js

**Definizione di completamento della singola iterazione:** codice su branch sviluppo, sintassi e suite verdi, CI verde, roadmap aggiornata, invarianti mantenuti, indicazioni test manuale chiare. Accettazione live soltanto quando confermata dall'editor.
