# STATO_PROGETTO.md — Restriction Manager (WME) / Verso la 4.0

> **Ultimo aggiornamento:** 3 dicembre 2026
> **Repository:** https://github.com/1cman/wme-restriction-manager
> **Branch di sviluppo attivo:** `develop/v4-guided-restrictions` *(NON `main`)*
> **Versione attiva su branch sviluppo:** **`4.0.0-rc.1`** (**Release Candidate 1** — Riepilogo Step 6 pulito in linguaggio naturale, licenza aggiornata a **`GPL-3.0-or-later`**, linguetta `RM 4.0 RC`, bozza `docs/RELEASE_NOTES_4.0.0.md` — in attesa dell'ultimo collaudo live prima del rilascio definitivo `4.0.0`; **Fasi 0–4, 5A–5E, 6A/6A-bis, 6C, 6D, 6E, 6F e 6G/6G-bis** tutte confermate live; **Fase 6B** confermata in Italia)
> **Versione Stabile in produzione (intoccata):** `3.2.0` su `main` (`dist/Restriction_Manager.user.js`)

Questo documento riassume lo stato attuale del progetto per consentire di riprendere il lavoro in una nuova conversazione esattamente dal punto raggiunto, senza perdere decisioni, collaudi o regole di sicurezza.

---

## 1. L'obiettivo finale del progetto

Evolvere lo userscript Tampermonkey **Restriction Manager** per **Waze Map Editor (WME Standard e Beta)** dalla versione stabile `3.2.0` alla nuova **`4.0.0`** (sotto licenza **`GPL-3.0-or-later`**), unendo:

- Il nuovo **Guided Creator** (procedura guidata snella con Step 0 unificato *«Dove si applica»*, barra di avanzamento cliccabile, scheda Riepilogo chiara in linguaggio naturale, Tema Scuro automatico WME, fumetti flottanti al passaggio del mouse, 3 tipologie colorate, blocco preventivo dei conflitti, campo facoltativo **Informazioni aggiuntive**, anteprima Prima/Dopo, modifica/eliminazione guidata delle restrizioni esistenti, eliminazione guidata in blocco multi-segmento, verifica post-scrittura e annullamento automatico `undo()` in caso di discrepanza);
- Tutte le funzionalità avanzate della stabile **`3.2.0`** (senza pannello diagnostica, come richiesto dall'editor):
  - Gestione **multi-segmento** con limite **SAFE20** sull'intera operazione (max **20** restrizioni e max **20** fasce temporali);
  - **Orari separati per direzione `A→B` e `B→A`** (Issue #3);
  - **Preset locali** (`rtmgr:`), incluso salvataggio rapido da singola restrizione esistente;
  - **Calendari avanzati** (`rmcal:`) con autocompletamento Paesi/Regioni ISO, festività pubbliche/territoriali (Nager.Holidays), periodi esclusi (vacanze scolastiche) e festività locali sempre visibili, ricorrenze mensili (es. *2° Lunedì del mese*), rinnovo assistito e creazione rapida direttamente allo Step 7;
  - **Import/Export backup JSON** retrocompatibile al 100% con i backup della `3.2.0`;
  - Supporto **targhe** nel percorso verde nei soli 8 Paesi Waze abilitati (Fase 6B), **gestione scadenze + Foglio Google personale facoltativo** (Fase 6C) e **notifiche nella campanella nativa WME + snackbar con aggiornamento guidato in 1 clic e per zone** (Fasi 6D–6E);
  - Supporto completo alle **6 lingue** (`it`, `en`, `fr`, `es`, `de`, `pt`), **WME Standard e Beta**, e **salvataggio WME sempre manuale** (mai auto-Save).

Fino al rilascio finale `4.0.0`, la stabile `3.2.0` resta intoccata e la **`4.0.0-rc.1`** continua a vivere separata con ID e namespace distinti (installabile insieme alla `3.2.0` in Tampermonkey).

---

## 2. Tutto ciò che abbiamo già realizzato e che funziona

Tutte le **Fasi 0–4 (`4.0.0-alpha.43–53`)**, **Fasi 5A–5E (`4.0.0-beta.1–5`)**, **Fasi 6A–6G (`4.0.0-beta.6–14`)** (con **Fase 6B** confermata in Italia e collaudo negli 8 Paesi esteri delegato agli editor locali) sono state **implementate, testate in CI (Node 22) e confermate dal vivo dall'editor su WME Standard e Beta**.

### In collaudo live finale — Release Candidate `4.0.0-rc.1`
- **Nuovo Riepilogo Step 6 pulito e leggibile:**
  - Eliminato `"Nessuna → Nessuna"` ovunque: sostituito con etichette chiare in tutte le 6 lingue (*Sempre attiva (senza scadenza)*, *Dal … (senza scadenza)*, *Fino al …*, *Solo il …*, *Dal … al …*).
  - Giorni compatti (*Tutti i giorni*, *Lun–Ven*, *Weekend*, oppure elenco breve).
  - Eliminato `"· Nessuno"` per le corsie normali (il tipo corsia compare solo per le 5 corsie speciali).
  - Rimossa la frase fuori posto *"Imposta date, giorni della settimana..."* dallo Step 6; scheda riepilogo colorata con righe ordinate (`Dove`, `Regola`, `Periodo`, `Informazioni aggiuntive`) e compatibilità Tema Scuro sul box Prima/Dopo.
- **Licenza aggiornata a `GPL-3.0-or-later`:** aggiornato `LICENSE` sul branch di sviluppo al testo ufficiale GNU GPL v3.0, `@license GPL-3.0-or-later` nello script e attribuzione esplicita a *WME Alert System* (`LuanTavares127/WME-Alert-System`, GPLv3) + bozza `docs/RELEASE_NOTES_4.0.0.md`.
- **Identità RC:** `@name Restriction Manager 4.0 RC`, linguetta `RM 4.0 RC`, log `[Restriction Manager]`.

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
| `alpha/Restriction_Manager_Guided_Alpha.user.js` | **Release Candidate (`4.0.0-rc.1`)**: userscript completo pronto al collaudo finale pre-rilascio (`GPL-3.0-or-later`, linguetta `RM 4.0 RC`, co-installabile con la `3.2.0`). |
| `tests/guided-alpha.cjs` | **Suite di test della 4.0** (Node built-in `assert` + `vm`). |
| `LICENSE` | **GNU General Public License v3.0 (`GPL-3.0-or-later`)** sul branch `develop/v4-guided-restrictions`. |
| `docs/RELEASE_NOTES_4.0.0.md` | **Bozza note di rilascio `4.0.0`** (novità, retrocompatibilità `3.2.0`, cambio licenza e attribuzioni). |
| `dist/Restriction_Manager.user.js` | **Versione stabile `3.2.0` (NON MODIFICARE fino al rilascio finale `4.0.0`)**. |
| `tests/validate.cjs` | **Suite di test della stabile `3.2.0`**. |
| `STATO_PROGETTO.md` | **Questo documento**. |
| `docs/GUIDED_CREATOR_ROADMAP.md` | **Storia integrale Alpha 4–53, Beta 1–14 e RC 1**. |

---

## 4. Il prossimo passo esatto (`4.0.0-rc.1` → Rilascio finale `4.0.0`)

1. **Collaudo rapido live di `4.0.0-rc.1`** (verifica del nuovo Riepilogo Step 6 in Tema Chiaro e Scuro).
2. **Promozione finale a `4.0.0` su `dist/Restriction_Manager.user.js` + `main` + GitHub Release `v4.0.0`** (solo dopo conferma esplicita dell'editor, mantenendo `@namespace` e chiavi `rtmgr:`/`rmcal:`/`rmexp:` per aggiornare senza perdita di dati tutti gli utenti della `3.2.0`).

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
