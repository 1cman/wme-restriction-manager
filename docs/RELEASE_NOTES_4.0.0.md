# Restriction Manager 4.0.0 — Note di rilascio

> **Versione:** **`4.0.0`** (stabile, su `main` / `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**).
> **Compatibilità:** aggiorna automaticamente la versione `3.2.0` in Tampermonkey conservando integralmente preset (`rtmgr:`), calendari (`rmcal:`) e backup JSON (`wme-restrictions-calendars.json`).
> **Licenza:** **`GPL-3.0-or-later`** (aggiornata dalla precedente licenza MIT delle versioni `<= 3.2.0` per piena conformità con l'integrazione di *WME Alert System*, distribuito sotto GPL-3.0).

---

## Principali novità rispetto alla 3.2.0

### 1. Nuova procedura guidata passo-passo (Guided Creator)
- **Percorso snellito con barra di avanzamento cliccabile:** schermata iniziale unificata **«Dove si applica»** (Direzione + Intero segmento/Corsia + Tipo corsia con valori predefiniti subito pronti) e indicatore `Passo X di Y`.
- **Tre tipologie colorate e intuitive:**
  - **Rosso — Transito vietato:** nessuna categoria = tutti vietati; categorie selezionate = solo quelle vietate (con supporto completo alle **condizioni motore moto** cc/kW in creazione, modifica e conservazione).
  - **Verde — Transito consentito:** condizioni indipendenti per ciascuna categoria di veicolo (pass/abbonamenti con autocompletamento alfabetico, occupanti minimi e **regole numero di targa** negli 8 Paesi Waze abilitati).
  - **Azzurro — Transito esente da pedaggio (`TOLL`):** esenzioni pedaggio senza alterare l'impostazione globale *Strada a pedaggio* (con blocco automatico se già attiva per tutti i veicoli).
- **Tutti i 5 tipi di corsia speciali** verificati dal vivo in WME (`HOV`, `HOT` *No pedaggio carpool*, `Express`, `Mezzi pubblici`, `Corsia veloce`) + **fasce orarie notturne** (`22:00–06:00`) + campo facoltativo **Informazioni aggiuntive** (`description`).
- **Riepilogo chiaro e leggibile:** scheda colorata con date e giorni in linguaggio naturale (es. *Sempre attiva (senza scadenza) · Tutti i giorni · Tutto il giorno*, *Fino al …*, *Solo il …*) e **Riepilogo Prima/Dopo** dettagliato.
- **Gestione sicura delle restrizioni esistenti:** avviso immediato, blocco preventivo dei conflitti/sovrapposizioni, **Modifica guidata** con salto rapido ai passaggi, **Elimina / Elimina e ricrea** per singola restrizione e **Eliminazione guidata in blocco** su più segmenti (toccando solo le restrizioni modificabili e proteggendo quelle bloccate).

### 2. Tutte le funzioni avanzate della 3.2.0 (retrocompatibili al 100%)
- **Multi-segmento con limite SAFE20:** fino a **20** restrizioni e **20** fasce temporali per operazione, con anteprima aggregata e rollback automatico coerente (`undo()`).
- **Orari separati per direzione `A→B` e `B→A`** (Issue #3).
- **Preset locali (`rtmgr:`):** compatibili al 100% con i preset della `3.2.0`, più pulsante rapido **«Salva come preset»** su ogni singola restrizione esistente.
- **Calendari avanzati (`rmcal:`):**
  - Autocompletamento completo di **249 Paesi ISO** e **Regioni** del Paese scelto per le festività (Nager.Holidays);
  - **Periodi esclusi personalizzati** (es. *Vacanze scolastiche*) e **festività locali annuali** (es. *Santo Patrono*) sempre visibili;
  - **Ricorrenze mensili** (es. *2° Lunedì del mese* per mercati rionali) e date mobili (Pasqua) sempre visibili, con rinnovo assistito e **creazione rapida direttamente dallo Step 7**;
  - Funzione sicura **«Applica solo calendario»** per aggiornare le sole date/orari lasciando intatti i veicoli.
- **Backup JSON (`wme-restrictions-calendars.json`, `rmBackupVersion: 1`):** retrocompatibile al 100% con i backup della `3.2.0`.

### 3. Gestione scadenze, Foglio Google opzionale e Notifiche native WME
- **Tracciamento automatico delle scadenze** (locali + sincronizzazione facoltativa su **Foglio Google personale** via Apps Script).
- **Notifiche nella campanella nativa WME + snackbar nativo** tramite [**WME Alert System**](https://github.com/LuanTavares127/WME-Alert-System) (GPLv3), con fallback automatico alla card interna se la libreria non è disponibile.
- **Aggiornamento guidato in 1 clic e per zone geografiche:** cliccando *Aggiorna* nella notifica WME, la mappa si sposta sul/sui segmenti in scadenza, li seleziona automaticamente e apre subito la schermata di aggiornamento (con prosecuzione automatica zona per zona).

### 4. Interfaccia, Tema Scuro e 6 lingue
- **Supporto automatico al Tema Scuro (Dark Mode) di WME**, gerarchia chiara dei pulsanti e fumetti flottanti di aiuto mai tagliati.
- **6 lingue complete** (`it`, `en`, `fr`, `es`, `de`, `pt`), compatibile con **WME Standard e Beta**.
- **Salvataggio WME sempre manuale** (nessun auto-Save), verifica post-scrittura e annullamento automatico `undo()` su discrepanza.

---

## Licenza e attribuzioni
- **Licenza:** GNU General Public License v3.0 or later ([`LICENSE`](../LICENSE), `GPL-3.0-or-later`). Le versioni fino alla `3.2.0` erano rilasciate sotto licenza MIT.
- **Notifiche native WME:** integra [WME Alert System](https://github.com/LuanTavares127/WME-Alert-System) di `LuanTavares127` (rilasciato sotto licenza GNU GPL-3.0).
- **Festività pubbliche:** utilizza l'API pubblica [Nager.Date / Nager.Holidays](https://nagerholidays.com/) su richiesta esplicita dell'editor.
