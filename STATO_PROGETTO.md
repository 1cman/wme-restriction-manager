# STATO_PROGETTO.md — Restriction Manager (WME) 4.0

> **Ultimo aggiornamento:** 30 dicembre 2026
> **Repository:** https://github.com/1cman/wme-restriction-manager
> **Versione Stabile pubblicata su `main`:** **`4.0.9`** (`dist/Restriction_Manager.user.js`, licenza **`GPL-3.0-or-later`**), promossa dall'Alpha **`4.0.19-alpha.1`** (include `4.0.18-alpha.1`, `4.0.18-alpha.2`, `4.0.19-alpha.1` e `DESIGN.md`, confermata dal vivo in **WME Standard e Beta** il 30 dicembre 2026).
> **Canale di sviluppo/test separato:** `alpha/Restriction_Manager_Guided_Alpha.user.js` su `develop/v4-guided-restrictions` (`4.0.19-alpha.1`: confermata live il 30 dicembre 2026, allineata alla stabile `4.0.9` su `main`, suite completa `tests/guided-alpha.cjs`).

Questo documento riassume lo stato attuale del progetto per consentire di riprendere il lavoro in una nuova conversazione esattamente dal punto raggiunto, senza perdere decisioni, collaudi o regole di sicurezza.

---

## 1. Traguardo raggiunto: Restriction Manager 4.0.0 stabile

Lo userscript Tampermonkey **Restriction Manager** per **Waze Map Editor (WME Standard e Beta)** è stato promosso dalla versione `3.2.0` alla **`4.0.0`** stabile (sotto licenza **`GPL-3.0-or-later`**), mantenendo `@name Restriction Manager (SDK)`, `@namespace https://github.com/community-userscripts`, `ID = "restriction-manager-sdk"` e tutte le chiavi `localStorage` (`rtmgr:`, `rmcal:`, `rmexp:*`) per aggiornare automaticamente gli utenti `3.2.0` senza perdita di dati.

Funzionalità incluse nella `4.0.0` stabile (ed estese nelle `4.0.1–4.0.9`):
- **Guided Creator** completo: Step 0 unificato *«Dove si applica»*, barra di avanzamento cliccabile (e barra unica di salto rapido in `EDIT`), **Modifica guidata precompilata e Hub «Restrizioni già presenti» su 1–20 segmenti**, interfaccia rinnovata codificata in `DESIGN.md` (schede semantiche compatte, card veicolo Step 4 con stato live Rosso, pulsanti elimina rossi su singolo segmento, footer fissi, accessibilità e scorciatoie IME-safe), Tema Scuro automatico WME, fumetti flottanti cliccabili, 3 tipologie colorate (Rosso con motori moto cc/kW, Verde e Azzurro `TOLL` con costruttore multi-riga `OR`/`AND`, «Qualsiasi veicolo», occupanti, pass e targhe), tutti i **5 tipi di veicolo scrivibili dal WME** (`PRIVATE`, `EV`, `MOTORCYCLE`, `PUBLIC_TRANSPORTATION`, `TAXI`), 5 tipi di corsia speciali (`HOV`, `HOT`, `EXPRESS`, `BUS`, `FAST`), fasce notturne, `repeatYearly`, campo *Informazioni aggiuntive*, blocco conflitti, **Copia/Incolla rapido di sessione** con ispettore stile WME, barra inline e scorciatoie `Alt+Shift+C`/`V`/`B`, **eliminazione rapida direzionale** (`ALL`/`FWD`/`REV`, 1–20 segmenti), verifica post-scrittura e `undo()` automatico;
- **Multi-segmento SAFE20** (max **20** restrizioni e **20** fasce temporali per operazione) e **orari separati `A→B` / `B→A`** (Issue #3);
- **Preset locali (`rtmgr:`)** (salvabili anche da segmenti/righe in sola lettura `editable: false`) e **Calendari avanzati (`rmcal:`)** con 249 Paesi/Regioni ISO (Nager.Holidays), periodi esclusi, festività locali, ricorrenze mensili/Pasqua, rinnovo assistito, creazione rapida da Step 7 e backup JSON 100% retrocompatibile con la `3.2.0`;
- **Gestione scadenze + Foglio Google personale facoltativo + Notifiche nella campanella nativa WME e snackbar** tramite *WME Alert System* (GPL-3.0) con aggiornamento guidato in 1 clic e raggruppamento per zone;
- **7 lingue complete** (`it`, `en`, `fr`, `es`, `de`, `pt`, `pt-BR`), **WME Standard e Beta**, e **salvataggio WME sempre manuale**.

---

## 2. Storico collaudi live confermati

Tutte le **Fasi 0–4 (`4.0.0-alpha.43–53`)**, **Fasi 5A–5E (`4.0.0-beta.1–5`)**, **Fasi 6A–6G (`4.0.0-beta.6–14`)** (con **Fase 6B** confermata in Italia e collaudo negli 8 Paesi esteri delegato agli editor locali) e la **Release Candidate `4.0.0-rc.1`** sono state **implementate, testate in CI (Node 22) e confermate dal vivo dall'editor su WME Standard e Beta**.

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
| `dist/Restriction_Manager.user.js` | **Versione stabile** (`@name Restriction Manager (SDK)`, `@namespace https://github.com/community-userscripts`, `GPL-3.0-or-later`, distribuita via GitHub Releases; `4.0.9` su `main`). |
| `tests/validate.cjs` | **Suite di validazione della stabile** (metadati Tampermonkey, licenza GPL-3.0, 7 lingue, SAFE20, serializzatore SDK, retrocompatibilità backup `3.2.0`). |
| `alpha/Restriction_Manager_Guided_Alpha.user.js` | **Canale separato dev/test** (`rm-guided-alpha`, attualmente `4.0.19-alpha.1`, confermata live il 30 dicembre 2026 e allineata alla stabile `4.0.9`) su `develop/v4-guided-restrictions`. |
| `DESIGN.md` | **Specifica del design system** (token Light/Dark/Full Black/WME Studio, tipografia, spaziature, raggi, motion e 10 componenti; lintata via `@google/design.md` con `errors: 0`). |
| `tests/guided-alpha.cjs` | **Suite estesa di test unitari + DOM simulato + mock Apps Script**. |
| `scripts/promote-alpha.cjs` | **Script di controllo parità header e promozione riproducibile Alpha → Stabile** (`--check`, dry-run o `--write`). |
| `LICENSE` | **GNU General Public License v3.0 (`GPL-3.0-or-later`)**. |
| `docs/RELEASE_NOTES_4.0.9.md` | **Note ufficiali della release stabile `4.0.9`** (precedenti `4.0.0–4.0.8` nella cartella `docs/`). |
| `STATO_PROGETTO.md` | **Questo documento**. |
| `docs/GUIDED_CREATOR_ROADMAP.md` | **Storia integrale Alpha, Beta, RC e rilasci stabili `4.0.0–4.0.9`**. |

---

## 4. Stato rilascio `v4.0.0`

- Codice promosso in `dist/Restriction_Manager.user.js` (`4.0.0`) e unito su `main` tramite PR #5.
- Bozza GitHub Release `v4.0.0` creata con asset `Restriction_Manager.user.js` e note ufficiali da `docs/RELEASE_NOTES_4.0.0.md`, pronta per la pubblicazione definitiva (che attiva l'auto-aggiornamento Tampermonkey degli utenti `3.2.0`).

### Rilascio `4.0.1` (4 dicembre 2026, dal branch `fix/4.0.1-dark-mode-wme-studio`)
- **Fix Tema Scuro su WME senza script di tema:** rimosso il fallback `prefers-color-scheme: dark` (WME nativo è sempre chiaro); `resolveWmeThemeMode` (`light`/`dark`/`black`) con priorità WME Studio → `wz-theme`/`data-theme`/classi esatte → luminanza dello sfondo renderizzato (`#sidebar`/`body`/`<html>`) → chiaro.
- **Contrasto:** colori inline chiari convertiti in token `--rmg-*` con fallback; accento scuro portato a `#2563eb` (testo bianco 5,2:1 invece di 3,7:1). Test WCAG AA (≥ 4,5:1) su tutte le coppie testo/sfondo, card Rosso/Verde/Azzurro e box informativi in Chiaro/Scuro/Full Black.
- **Integrazione ufficiale WME Studio:** nome e icona sulla barra script (`data-script-name`, `data-icon-url`), rilevamento `html[data-wme-studio*]` con `MutationObserver` leggero (una sola sincronizzazione per frame; pausa = Studio assente), variabili Studio mappate una sola volta con fallback, Full Black, movimento ridotto, modalità fluttuante (notifier sotto `#app-head`).
- **Alpha `4.0.1-alpha.4`** e **stabile candidata `4.0.1`** in `dist/` (stesso codice, identità stabile invariata: `@name`, `@namespace`, `ID`, testo scheda). Promossa su `main` tramite PR e pubblicata come Release `v4.0.1` su richiesta esplicita dell'editor.
- **Tema/Studio collaudati live dall'editor** (`4.0.1-alpha.2`: *"funziona tutto regolarmente"*).
- **Avviso "Restriction Manager aggiornato" (`4.0.1-alpha.3`, collaudato live dall'editor: *"l'avviso funziona"*):** al primo caricamento di WME dopo un aggiornamento, una sola volta per versione, notifica nella campanella WME + snackbar (WME Alert System) o banner nella scheda, con novità in tutte le lingue supportate e link alle note di rilascio. Silenzioso alla prima installazione; aggiornamenti da `4.0.0` riconosciuti dai dati esistenti. Nessuna chiamata di rete (`GM_setValue("rmver:lastSeen")`). Alla prossima versione aggiornare `update_highlights` e `UPDATE_HIGHLIGHTS_VERSION` (i test lo impongono).
- **Calendari avanzati «Solo nei giorni festivi» (`4.0.1-alpha.4`):** dopo *Carica festività* un menu permette di escludere le festività (predefinito) oppure di creare le restrizioni solo nei giorni festivi (`holidayMode: "only"`); festività consecutive unite in una sola fascia, feste locali incluse, periodi personalizzati sempre esclusi, SAFE20 rigoroso. Collaudo live: **confermato** dall'editor; titolo sezione unico *📅 Festività e periodi esclusi*.
- Test condivisi in `tests/lib/theme-checks.cjs`, `tests/lib/update-notice-checks.cjs` e `tests/lib/holiday-mode-checks.cjs`, eseguiti sia da `tests/validate.cjs` (stabile) sia da `tests/guided-alpha.cjs` (Alpha). Accettazione live: **confermata** (tema/Studio su `alpha.2`, avviso aggiornamento su `alpha.3`).


### Alpha `4.0.18-alpha.2` in collaudo (30 dicembre 2026, solo su `develop/v4-guided-restrictions`)
- **`4.0.18-alpha.1` (funzioni confermate live dall'editor il 30 dicembre 2026):** dicitura coerente **«Modifica restrizione guidata (X segmenti)»** in pannello laterale, pannello nativo WME e titolo modale (`launchButtonLabelKeyForSegments`), apertura diretta in **Modifica guidata precompilata** (1 restrizione comune modificabile su 1–20 segmenti) oppure nell'**Hub «Restrizioni già presenti»** (2+ restrizioni, differenze/parziali, duplicati o righe protette `editable: false`) con modifica/ricreazione/eliminazione mirata e `+ Aggiungi nuova restrizione`.
- **`4.0.18-alpha.2` (fix grafico, in attesa di rapida conferma visiva live):** corregge la sovrapposizione verticale del testo dei pulsanti su 2 righe nel pannello nativo WME (e in modo difensivo nella barra rapida `Copia / Svuota…` e nella scheda laterale) tramite `height/block-size: auto`, `max-height: none`, `line-height: 1.3`, `white-space: normal`, `text-wrap: balance` e `flex: 0 0 auto`. **Stabile `4.0.8` su `main` non modificata.**

### Rilascio `4.0.8` (30 dicembre 2026, da `develop/v4-guided-restrictions`, stesso codice della Alpha `4.0.17-alpha.1`)
- Integra **Copia / Incolla rapido di sessione** ed **Eliminazione rapida direzionale**, confermati live dall'editor su WME Standard e Beta il 30 dicembre 2026:
  - **`4.0.17-alpha.1`**: copia intero segmento o singola riga (anche da `editable: false`), 4 modalità controllate su 1–20 segmenti (`REPLACE_FWD`/`REPLACE_REV`/`REPLACE_EXACT`/`APPEND`) con deduplica automatica e blocco auto-sovrapposizione, preservazione motori moto cc/kW, barra inline `#rm-guided-alpha-native-cp`, ispettore tabellare stile WME privacy-safe in 7 lingue, Salva appunti come preset, scorciatoie `Alt+Shift+C`/`V`/`B` ed eliminazione rapida `ALL`/`FWD`/`REV` su 1–20 segmenti.
- Note di rilascio: `docs/RELEASE_NOTES_4.0.8.md`. Generata tramite `node scripts/promote-alpha.cjs 4.0.8 --write`.

### Rilascio `4.0.7` (29 dicembre 2026, da `develop/v4-guided-restrictions`, stesso codice della Alpha `4.0.16-alpha.3`)
- Riunisce le Alpha `4.0.16-alpha.1`, `4.0.16-alpha.2` e `4.0.16-alpha.3`, confermate live dall'editor su WME Standard e Beta il 29 dicembre 2026:
  - **`4.0.16-alpha.1`**: tutti i **5 tipi di veicolo scrivibili dal WME** (`PUBLIC_TRANSPORTATION` aggiunto) su Rosso/Verde/Azzurro `TOLL`, costruttore unificato Step 4 multi-riga `OR`/intra-riga `AND` con **«Qualsiasi veicolo»** (`vehicleTypes: []` in regole `FREE` con ≥ 1 condizione), `repeatYearly` opzionale con data inizio e fine, fix `MOTORCYCLE` solo su `BLOCKED` e gruppi fratelli vuoti, `weekdays: null` → 7 giorni in precaricamento.
  - **`4.0.16-alpha.2`**: salvataggio preset (`Salva come preset` / `Salva dal segmento`) anche da righe/segmenti in sola lettura (`editable: false` / permessi insufficienti), mantenendo bloccata la modifica/eliminazione e richiedendo i permessi sul segmento di destinazione; controllo conflitti conservativo su `repeatYearly` e `dayAlternation` durante l'applicazione dei preset.
  - **`4.0.16-alpha.3`**: normalizzazione sicura degli orari legacy WME a una cifra (`6:00`/`9:00` → `06:00`/`09:00`) tramite `normalizeScheduleTime` in lettura/audit/preset/precaricamento/verifica, risolvendo il blocco `Struttura da verificare` e l'avviso `Validità da verificare nel pannello WME` sul segmento Ontario `Hwy 404 S HOV`.
- Note di rilascio: `docs/RELEASE_NOTES_4.0.7.md`. Generata tramite `node scripts/promote-alpha.cjs 4.0.7 --highlights-file ... --write`.

### Rilascio `4.0.6` (8 dicembre 2026, da `develop/v4-guided-restrictions`, stesso codice della Alpha `4.0.15-alpha.1`)
- Riunisce le Alpha `4.0.14-alpha.1` e `4.0.15-alpha.1`, entrambe confermate live dall'editor su WME Standard e Beta:
  - **`4.0.14-alpha.1`** (confermata live il 7 dicembre 2026, *"Collaudo effettuato funziona tutto come previsto"*): disabilitazione automatica (lasciando visibili e attenuati i pulsanti con `disabled`, `aria-disabled="true"`, tooltip e avviso in entrambi i pannelli) quando mancano i permessi di modifica sui segmenti selezionati, mantenendo attive le azioni in sola lettura e le guardie fail-closed all'apertura delle modali.
  - **`4.0.15-alpha.1`** (confermata live l'8 dicembre 2026): aggiunto il **Portoghese Brasiliano (`pt-BR`)** come 7ª lingua completa dell'interfaccia con rilevamento locale `resolveSupportedLang(localeCode)` distinto da `pt`/`pt-PT` e terminologia brasiliana dedicata (*pedágio*, *faixa*, *placa*, *salvar*, *excluir*, *arquivo*, *Planilha Google*).
- Note di rilascio: `docs/RELEASE_NOTES_4.0.6.md`. Generata tramite `node scripts/promote-alpha.cjs 4.0.6 --highlights-file ... --write`, unita su `main` via PR e pubblicata su GitHub Releases come `v4.0.6`.

### Rilascio `4.0.5` (7 dicembre 2026, da `develop/v4-guided-restrictions`, stesso codice della Alpha `4.0.13-alpha.1`)
- Riunisce le Alpha `4.0.10–4.0.13-alpha.1`, tutte confermate live dall'editor su WME Standard e Beta:
  - **`4.0.13-alpha.1`** (confermata live il 7 dicembre 2026): riscontro chiaro immediato sui pulsanti *Salva ora sul Foglio* e *Sincronizza ora* (stato «in corso…», pulsante disattivato, box evidenziato subito sotto i pulsanti con orario esatto `HH:MM:SS`, sincronizzazione sequenziale scadenze/preset/calendari).
  - **`4.0.12-alpha.1`** (confermata live il 6 dicembre 2026): modularizzazione interna per singolo passaggio di `openCalendarEditor` (`renderCalSpecialRulesSection` + 6 helper) e `openWizard` (6 helper), senza modifiche funzionali o DOM.
  - **`4.0.11-alpha.1`** (confermata live il 6 dicembre 2026): gestione errori `localStorage` (`safeStorageSet` + `storage_quota_exceeded`), contrasto WCAG AA sui pulsanti verdi, rimozione di 16 label morte con guard automatica, riallineamento CI/issue template/docs.
  - **`4.0.10-alpha.1`** (confermata live il 6 dicembre 2026): hardening Apps Script (`setNumberFormat("@")` + `asText_`/`fromText_` su `RM_Scadenze`, recupero `Date` legacy, round-trip senza doppio apostrofo su `Preset`/`Calendari`, `LockService.getScriptLock()`), parità `@exclude` e `scripts/promote-alpha.cjs`.
- Note di rilascio: `docs/RELEASE_NOTES_4.0.5.md`. Generata tramite `node scripts/promote-alpha.cjs 4.0.5 --highlights-file ... --write`. Pubblicata su GitHub Releases come `v4.0.5` e confermata live dall'editor dopo l'aggiornamento in WME il 7 dicembre 2026 (*"funziona tutto"*).

### Rilascio `4.0.4` (6 dicembre 2026, da `develop/v4-guided-restrictions`, stesso codice della Alpha `4.0.9-alpha.1`)
- Riunisce le Alpha 4.0.8–4.0.9, confermate live: preset salvati applicabili dal primo passaggio della procedura guidata e limite SAFE20 per segmento (max 20 restrizioni e 20 fasce per segmento, esistenti comprese, e max 20 segmenti). Note: `docs/RELEASE_NOTES_4.0.4.md`. Pubblicata su GitHub Releases come `v4.0.4` il 6 dicembre 2026; aggiornamento confermato live dall'editor in WME (*"funziona tutto"*). Nota: il workflow «Draft a tested release» va avviato solo dopo il merge in `main` (altrimenti `check-release` fallisce sulla versione). Stessa procedura di generazione della 4.0.3 (solo identità, `VERSION`, `UPDATE_HIGHLIGHTS_VERSION`, `update_highlights`).

### Rilascio `4.0.3` (5 dicembre 2026, da `develop/v4-guided-restrictions`, stesso codice della Alpha `4.0.7-alpha.1`)
- Riunisce le Alpha 4.0.3–4.0.7, tutte confermate live: salvataggio automatico facoltativo di preset e calendari sul Foglio Google (fogli «Preset» e «Calendari»; chi ha già collegato il Foglio deve ripubblicare il codice Apps Script), avvisi di possibile perdita dei dati solo dove servono, procedura guidata modernizzata, riepilogo più snello con freccette sui riquadri apribili. Note: `docs/RELEASE_NOTES_4.0.3.md`. La stabile si genera dalla Alpha cambiando solo identità (ID, nome scheda, scriptName), `VERSION`, `UPDATE_HIGHLIGHTS_VERSION` e testo `update_highlights`.

### Rilascio `4.0.2` (4 dicembre 2026, da `develop/v4-guided-restrictions`, stesso codice della Alpha `4.0.2-alpha.1`)
- **Calendari avanzati con procedura guidata passo passo** (richiesta dell'editor): 6 passaggi con barra di avanzamento cliccabile — *Tipo* (ogni settimana / solo nei giorni festivi / date ricorrenti speciali, con valori predefiniti), *Nome e periodo*, *Giorni e orari* (o *Date speciali*), *Festività*, *Esclusioni*, *Riepilogo* in linguaggio naturale con anteprima SAFE20 e Salva. Controllo a ogni passaggio con motivo visibile; calendari esistenti aperti sul Riepilogo. La modalità «Solo nei giorni festivi» si sceglie al passo 1 (menu radio rimosso). Modello dati, backup, preset e scrittura SDK invariati; stabile `4.0.1` non toccata. Collaudo live: **confermato** dall'editor (4 dicembre 2026, *"funziona tutto"*).

### Alpha `4.0.3-alpha.1` (su `develop/v4-guided-restrictions`, non rilasciata separatamente)
- **Salvataggio automatico facoltativo dei preset sul Foglio Google** delle scadenze, in un foglio separato «Preset» (casella in *Configura Foglio Google*; codice Apps Script aggiornato, stesso URL con nuova versione del deployment). Ultima modifica vince, eliminazioni propagate, prima attivazione: vale la copia del Foglio. Avvisi di possibile perdita dei dati nel browser nelle sezioni Preset e Backup JSON. Formato preset/backup invariato. Collaudo live: **confermato** dall'editor (5 dicembre 2026, *"funziona tutto"*).

### Alpha `4.0.4-alpha.1` (non rilasciata separatamente, confermata live il 5 dicembre 2026)
- **Salvataggio automatico facoltativo anche dei calendari avanzati** in un foglio separato «Calendari» dello stesso Foglio Google (seconda casella in *Configura Foglio Google*, indipendente da quella dei preset; nuova azione Apps Script `calendars_sync`, metadati `rmcalsync:meta`). Stesso comportamento dei preset; stato e avviso di perdita dati nella sezione Calendari avanzati. Corretto il pulsante «Salva ora sul Foglio» che restava disattivato dopo un salvataggio. Formato calendari/backup invariato. Collaudo live: **confermato** dall'editor (5 dicembre 2026, *"funziona tutto"*).

### Alpha `4.0.5-alpha.1` (non rilasciata separatamente, confermata live il 5 dicembre 2026)
- **Controllo generale e interfaccia più moderna** (solo presentazione): scelte di direzione/ambito/corsia a pulsante (il passo 1 sta in una schermata), descrizione di ogni tipo di restrizione, barra di avanzamento, pulsanti Chiudi/Indietro/Avanti sempre visibili e nello stesso ordine in entrambe le procedure, via e città del segmento in alto, niente riquadro vuoto «restrizioni presenti · 0» al passo 1, contorni di focus da tastiera, scorrimento che non trascina la mappa. Logica, scrittura SDK e formati invariati. Collaudo live: **confermato** dall'editor (5 dicembre 2026, *"funziona tutto"*).

### Alpha `4.0.6-alpha.1` (non rilasciata separatamente, confermata live il 5 dicembre 2026)
- **Avvisi solo dove servono:** senza Foglio Google restano tutti; con il Foglio collegato compaiono solo per le sezioni non salvate sul Foglio (il Backup JSON nomina solo preset o calendari non salvati e sparisce se entrambi lo sono). **Riepilogo più snello:** fuso orario indicato una sola volta, riquadro Prima/Dopo chiuso all'apertura. Nome «RM 4.0 RC» mantenuto nella Alpha. Aggiornamento del pannello: resta il controllo ogni 1,2 s (nomi eventi SDK non verificabili da fonti ufficiali; il controllo ricollega anche il pulsante accanto al comando nativo). Collaudo live: **confermato** dall'editor (5 dicembre 2026).

### Ultima Alpha su `develop/v4-guided-restrictions`: `4.0.9-alpha.1`
- **SAFE20 per segmento** (richiesta dell'editor): il limite non somma più restrizioni e fasce di tutti i segmenti, ma vale per ogni segmento (max 20 restrizioni e 20 fasce, comprese quelle già presenti) e per il numero di segmenti (max 20). Un preset di 20 fasce si applica a 20 segmenti. Helper `countSafe20PerSegment`, usato da piani multi-segmento, preset, calendari, controllo e scrittura in blocco e stima nella procedura. SAFE20 resta un limite di progetto, non dell'SDK. Collaudo live: **confermato** dall'editor (6 dicembre 2026, *"funziona tutto"*). Le Alpha 4.0.8–4.0.9 sono pronte per un eventuale rilascio stabile `4.0.4` (solo su richiesta esplicita).

### Alpha `4.0.8-alpha.1`
- **Preset applicabili dal passo 1 della procedura guidata** (richiesta dell'editor): in modalità creazione, su uno o più segmenti, il riquadro «Usa un preset salvato» (solo se esiste almeno un preset) apre l'anteprima di applicazione già esistente (piano, blocco conflitti, SAFE20, inversione sensi unici, calendario collegato, Prima/Dopo, scrittura controllata, Save manuale), con pulsante «← Torna alla procedura guidata». Il preset non viene caricato nella procedura (può contenere più restrizioni). Formati invariati. Collaudo live: **confermato** dall'editor (6 dicembre 2026, *"funziona tutto"*). Pronta per un eventuale rilascio stabile `4.0.4` (solo su richiesta esplicita).

### Alpha `4.0.7-alpha.1` (rilasciata come stabile `4.0.3`)
- **Freccetta ▾ su tutti i riquadri apribili** (richiesta dell'editor: con «Riepilogo Prima/Dopo» chiuso non era chiaro che si potesse aprire, perché WME nasconde la freccetta nativa). La freccetta ruota quando il riquadro è aperto, anche nelle sezioni del pannello. Solo CSS. Collaudo live: **confermato** dall'editor (5 dicembre 2026, *"funziona tutto"*). Le Alpha 4.0.3–4.0.7 sono tutte confermate live e pronte per un eventuale rilascio stabile.

---

## 5. Regole e preferenze importanti da ricordare

### Alpha incluse nella stabile `4.0.9` (pubblicata su `main`)
- **`4.0.18-alpha.1`, `4.0.18-alpha.2` e `4.0.19-alpha.1`** *(tutte confermate live 30 dicembre 2026)* — etichetta coerente *«Modifica restrizione guidata (X segmenti)»*, Modifica guidata precompilata e Hub «Restrizioni già presenti» su 1–20 segmenti, fix overflow/sovrapposizione pulsanti su due righe nel pannello WME, adozione di `DESIGN.md` (`@google/design.md` `errors: 0`) e revisione generale UI/UX, accessibilità e tastiera — sono incluse in `dist/Restriction_Manager.user.js` (`4.0.9`) insieme alle precedenti **`4.0.17-alpha.1`** (`4.0.8`) e **`4.0.16-alpha.1`–`4.0.16-alpha.3`** (`4.0.7`).

### Branch e protezione della stabile
- Lavorare **sempre e solo** su `develop/v4-guided-restrictions`.
- **NON modificare mai** `main` né `dist/Restriction_Manager.user.js` durante lo sviluppo Alpha, e non cambiare il formato backup/preset senza richiesta esplicita. La promozione in `dist/` si prepara tramite `scripts/promote-alpha.cjs --write` solo su richiesta esplicita di rilascio.

### Regole di sicurezza non negoziabili
- **Unico punto di scrittura:** `sdk.DataModel.Segments.updateSegment` può essere chiamato **esclusivamente** da `executeControlledSegmentWrite`, dopo `evaluateControlledWriteGate`, conferma esplicita via checkbox Prima/Dopo, rilettura freschezza, verifica post-scrittura e rollback chirurgico `sdk.Editing.undo()`.
- **Salvataggio WME sempre manuale:** `sdk.Editing.save` è severamente vietato.
- **Zero perdita dati:** mai eliminare né alterare restrizioni `editable: false`, categorie SDK fuori dalle 5 del wizard, campi sconosciuti o formati legacy. Se qualcosa non è interpretabile → **UNKNOWN / blocco** (fail-closed).
- **Conflitti sempre bloccati:** vietato aggiungere restrizioni potenzialmente in conflitto o sovrapposte; occorre prima modificare o eliminare/ricreare quelle esistenti.
- **Privacy/redazione:** non stampare né loggare ID dei pass, valori di targhe o dettagli motore riservati.
- **Nessuna ipotesi su WME:** prima di implementare comportamenti o enum WME non ancora osservati, fare sempre un rapido rilievo live (di sola lettura, senza salvare) su WME.

### Scelte funzionali consolidate (da non regredire)
- **5 categorie veicolo selezionabili** nel wizard (`AddableVehicleType` scrivibili dal WME), nell'ordine: `PRIVATE`, `EV`, `MOTORCYCLE`, `PUBLIC_TRANSPORTATION`, `TAXI`, più «Qualsiasi veicolo» (`vehicleTypes: []`) solo nelle regole `FREE` con ≥ 1 condizione attiva (preservando comunque tutte le categorie native legacy già presenti sui segmenti).
- **3 tipologie colorate:** Rosso (*Transito vietato*: nessuna selezione = tutti vietati `BLOCKED`; con selezione = base `FREE` + `BLOCKED` solo ai selezionati), Verde (*Transito consentito*: Passo 4 unificato multi-riga `OR`/intra-riga `AND`, base `BLOCKED` + `FREE` con pass/occupanti/targhe per riga), Azzurro (*Transito esente da pedaggio*: stesso costruttore multi-riga `OR`/`AND` del Verde, base `TOLL` + `FREE`, senza mutare `hasToll`, bloccata se *Strada a pedaggio* globale è già attiva).
- **7 lingue obbligatorie:** `it`, `en`, `fr`, `es`, `de`, `pt`, `pt-BR`, tutte coperte dai test automatici; `@version` sempre identico a `VERSION`.

### Preferenze di lavoro e formato di consegna
- Rispondere sempre in **italiano**, in modo chiaro e semplice (evitando tecnicismi superflui quando si spiegano i piani).
- **Scrivere sempre le note di rilascio (`docs/RELEASE_NOTES_<version>.md` e GitHub Releases) in inglese.**
- Usare `/plan` per approvare il piano prima di avviare ogni nuova sotto-fase.
- Prima di consegnare ogni iterazione, eseguire sempre i controlli locali e verificare il verde di **GitHub Actions CI**:
  ```sh
  node --check alpha/Restriction_Manager_Guided_Alpha.user.js
  node --check dist/Restriction_Manager.user.js
  node --check scripts/promote-alpha.cjs
  node tests/validate.cjs
  node tests/guided-alpha.cjs
  node scripts/promote-alpha.cjs --check
  ```
- Ogni consegna deve includere i **6 elementi standard**: (1) cosa è stato modificato e perché, (2) test superati locali + CI, (3) cosa rimane da verificare (distinguendo fatti SDK, evidenze live e ipotesi), (4) link GitHub a commit e file, (5) URL raw per aggiornare l'Alpha in Tampermonkey, (6) checklist di collaudo manuale su WME Standard e Beta (senza salvare, poi `Ctrl+Z`).
- **URL raw di aggiornamento Alpha:**
  https://raw.githubusercontent.com/1cman/wme-restriction-manager/develop/v4-guided-restrictions/alpha/Restriction_Manager_Guided_Alpha.user.js

---

### Prompt rapido pronto da incollare nella nuova chat

```text
/plan Riprendiamo lo sviluppo di Restriction Manager (WME) sul branch develop/v4-guided-restrictions.
Prima di proporre modifiche, leggi STATO_PROGETTO.md e AGENTS.md nella root del repository (e verifica il codice corrente di alpha/Restriction_Manager_Guided_Alpha.user.js e dist/Restriction_Manager.user.js).
La stabile su main è 4.0.9 (pubblicata come v4.0.9); l'Alpha corrente su develop/v4-guided-restrictions è 4.0.19-alpha.1 (allineata alla stabile 4.0.9).
Spiegami il piano in italiano chiaro e semplice prima di modificare codice, rispettando tutte le regole di sicurezza in AGENTS.md.
```
