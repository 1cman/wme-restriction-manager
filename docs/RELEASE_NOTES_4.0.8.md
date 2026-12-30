# Restriction Manager 4.0.8 — Note di rilascio

> **Versione:** **`4.0.8`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**: stesso codice dell'Alpha `4.0.17-alpha.1`, confermata dall'editor il 30 dicembre 2026).
> **Compatibilità:** aggiornamento automatico da `4.0.7`, `4.0.6`, `4.0.5`, `4.0.4`, `4.0.3`, `4.0.2`, `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze, salvataggio sul Foglio Google e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### Copia / Incolla rapido di sessione (ispirato a `WME Segment Restrictions Copy/Paste`)
- **Copia intero segmento o singola restrizione:** copia le restrizioni in memoria per la sessione corrente (senza dover creare subito un preset) dalla barra rapida nel pannello WME, dalla scheda laterale, dal pulsante **📋 Copia** su ogni singola riga o con **`Alt+Shift+C`**. Funziona **anche da segmenti o righe protette (`editable: false`)**, normalizza automaticamente gli orari legacy (`6:00` / `9:00` → `06:00` / `09:00`) e cattura fedelmente le condizioni motore moto (cc/kW).
- **4 modalità di incolla controllato su 1–20 segmenti:** *Sostituisci A→B* (`REPLACE_FWD`), *Sostituisci B→A* (`REPLACE_REV`), *Sostituisci tutto (Esatto)* (`REPLACE_EXACT`) e *Aggiungi (Unisci)* (`APPEND`). Finestra Prima/Dopo compatta con cambio modalità al volo, budget **SAFE20** per segmento e **spunta di conferma obbligatoria**.
- **Reindirizzamento direzionale sicuro:** indirizza le regole (e `rawJson.direction` per le condizioni moto) su `A→B` o `B→A`, **deduplica automaticamente** i cloni identici `A→B` + `B→A` e blocca le regole distinte provenienti da direzioni miste che si sovrapporrebbero sulla stessa direzione/corsia (`cp_retarget_self_overlap`).
- **Barra rapida inline e scorciatoie da tastiera protette:** sotto *Crea/Modifica restrizione guidata* compaiono **📋 Copia**, **📋 Sostituisci A→B**, **📋 Sostituisci B→A** (con stati disabilitati e tooltip coerenti per permessi e sensi unici) e **🗑 Svuota…**. Scorciatoie **`Alt+Shift+C`** (Copia), **`Alt+Shift+V`** (anteprima *Sostituisci A→B*) e **`Alt+Shift+B`** (anteprima *Sostituisci B→A*), ignorate automaticamente nei campi di testo e con dialoghi aperti.
- **Ispettore tabellare stile WME e Salva come preset:** nuova sezione espandibile **📋 Copia / Incolla rapido** nella barra laterale (con tabella semantica scorrevole, badge `VIETATO` / `CONSENTITO` / `NO PEDAGGIO`, supporto Tema Chiaro/Scuro/Full Black/WME Studio WCAG AA in tutte le **7 lingue** `it/en/fr/es/de/pt/pt-BR`). **Privacy garantita:** nessun log di payload, nessun *Raw JSON*, nessun ID pass, codice targa grezzo o JSON motore. Il pulsante **💾 Salva appunti come preset** rende permanenti gli appunti nei preset locali (`rtmgr:`).

### Eliminazione rapida direzionale (1–20 segmenti)
- **Anche su singolo segmento e per direzione:** il pulsante **🗑 Elimina restrizioni modificabili** (e **🗑 Svuota…** nella barra inline) ora funziona sia su 1 segmento sia su 2–20 segmenti, con selettore *Tutte le direzioni* / *Solo A→B* / *Solo B→A* quando coesistono direzioni diverse. Conserva la direzione opposta ed eventuali motori moto e blocca in sicurezza in presenza di righe protette (`editable: false`).

---

## Compatibilità e sicurezza
- Formato di preset (`rtmgr:` `FORMAT = 5`), calendari (`rmcal:`) e backup JSON (`rmBackupVersion: 1`) invariato e retrocompatibile.
- Tutti gli invarianti di sicurezza confermati: unico punto di scrittura `executeControlledSegmentWrite` / `executeControlledBatchWrite`, blocco *fail-closed* su `editable: false`, conflitti su `APPEND` o `BOTH`, sensi unici non compatibili, `TOLL` su strada a pedaggio globale, permessi mancanti e sforamenti SAFE20, verifica canonica post-scrittura, rollback automatico (`undo()`) su discrepanza, nessuna modifica a `hasToll` e **salvataggio WME sempre manuale**.
