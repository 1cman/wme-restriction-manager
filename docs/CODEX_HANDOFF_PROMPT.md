# Prompt per continuare lo sviluppo in una nuova sessione

Copia il testo seguente in una nuova conversazione (preferibilmente con GitHub collegato e il repository selezionato).

---

Sto sviluppando **Restriction Manager** per **Waze Map Editor (WME)**. Voglio che tu riprenda **esattamente dal punto raggiunto** nel repository GitHub:

- Repository: https://github.com/1cman/wme-restriction-manager
- **Branch di lavoro:** `develop/v4-guided-restrictions`; NON `main`.
- **Canale Alpha attivo:** `alpha/Restriction_Manager_Guided_Alpha.user.js`, versione attuale **`4.0.19-alpha.1`** (controlla sempre il file corrente).
- **Stabile pubblicata su `main`:** `dist/Restriction_Manager.user.js` v**`4.0.9`** (generata da `4.0.19-alpha.1`, licenza `GPL-3.0-or-later`). Non modificare `dist/` né pubblicare una Release senza richiesta esplicita; per generarla in modo riproducibile dalla Alpha usare `scripts/promote-alpha.cjs`.
- **Prima di iniziare leggi integralmente `STATO_PROGETTO.md` e `AGENTS.md` nella root** (e `DESIGN.md` per le modifiche UI) e verifica i file coinvolti (`alpha/Restriction_Manager_Guided_Alpha.user.js`, `dist/Restriction_Manager.user.js`, `tests/guided-alpha.cjs`, `tests/validate.cjs`, `scripts/promote-alpha.cjs`). Non inventare API o comportamenti WME.

**Stato già completato e verificato live in WME Standard e Beta (stabile `4.0.9` + Alpha `4.0.19-alpha.1`):**
- Guided Creator completo (3 tipologie Rosso/Verde/Azzurro `TOLL`, tutti i 5 veicoli scrivibili WME `PRIVATE`/`EV`/`MOTORCYCLE`/`PUBLIC_TRANSPORTATION`/`TAXI`, Step 4 unificato multi-riga `OR`/`AND` con «Qualsiasi veicolo», pass alfabetici, occupanti `0/2+/3+/4+`, targhe negli 8 Paesi Waze abilitati, motori moto cc/kW solo su `BLOCKED`, 5 tipi di corsia speciali, fasce notturne, `repeatYearly`, campo *Informazioni aggiuntive*, **7 lingue** `it/en/fr/es/de/pt/pt-BR`);
- Gestione sicura delle restrizioni esistenti (avviso immediato, blocco conflitti fail-closed, Modifica guidata precompilata e Hub «Restrizioni già presenti» su 1–20 segmenti, Elimina / Elimina e ricrea, Eliminazione rapida direzionale `ALL`/`FWD`/`REV` su 1–20 segmenti per `editable: true` proteggendo sempre `editable: false`, disabilitazione guidata automatica quando mancano i permessi di modifica in `4.0.14-alpha.1` confermata live il 7 dicembre 2026);
- Copia / Incolla rapido di sessione (segmento intero o singola riga, anche da segmenti protetti `editable: false`, 4 modalità `REPLACE_FWD`/`REPLACE_REV`/`REPLACE_EXACT`/`APPEND`, deduplica cloni simmetrici, blocco auto-sovrapposizione, ispettore tabellare stile WME privacy-safe in 7 lingue, barra rapida inline, scorciatoie `Alt+Shift+C`/`V`/`B` e salvataggio come preset);
- Multi-segmento **SAFE20 per segmento** (max 20 restrizioni e 20 fasce per segmento, esistenti comprese, e max 20 segmenti), orari separati `A→B` / `B→A`, scrittura controllata tramite unico punto `executeControlledSegmentWrite` + rollback `undo()`, **Save WME sempre manuale**;
- Preset locali (`rtmgr:`, applicabili anche dal passo 1 del wizard e salvabili anche da righe/segmenti `editable: false` in sola lettura), calendari avanzati passo passo (`rmcal:`) con Nager.Holidays + «Solo nei giorni festivi» + ricorrenze mensili, backup JSON retrocompatibile con `3.2.0`;
- Tracker scadenze (`rmexp:*`) + sincronizzazione opzionale Foglio Google (scadenze, preset e calendari con Apps Script hardened in `4.0.10-alpha.1`), notifiche native via *WME Alert System*, Tema Scuro WME / supporto WME Studio;
- In `4.0.11-alpha.1` (confermata live): gestione errori `localStorage` (`safeStorageSet` + `storage_quota_exceeded`), contrasto WCAG AA sui pulsanti verdi, pulizia 16 label morte con guard automatica, riallineamento CI/issue template/docs.
- In `4.0.12-alpha.1` (confermata live): modularizzazione interna di `openCalendarEditor` (`renderCalSpecialRulesSection` + 6 helper di passaggio) e `openWizard` (6 helper di passaggio), senza cambi di comportamento.
- In `4.0.13-alpha.1` (confermata live il 7 dicembre 2026 e inclusa nella stabile `4.0.5`): riscontro immediato sui pulsanti *Salva ora sul Foglio* e *Sincronizza ora* (stato «in corso…», box evidenziato con orario `HH:MM:SS`, sync sequenziale di scadenze/preset/calendari).
- In `4.0.14-alpha.1` (confermata live il 7 dicembre 2026): pulsanti guidati visibili ma disabilitati con tooltip e avviso in entrambi i pannelli quando mancano i permessi di modifica sui segmenti selezionati.
- In `4.0.15-alpha.1` (confermata live l'8 dicembre 2026 e inclusa nella stabile `4.0.6`): aggiunto il Portoghese Brasiliano (`pt-BR`) come 7ª lingua completa con `resolveSupportedLang(localeCode)`.
- In `4.0.16-alpha.1..alpha.3` (confermate live il 29 dicembre 2026 e incluse nella stabile `4.0.7`): tutti i 5 tipi di veicolo WME (`PUBLIC_TRANSPORTATION`), costruttore multi-riga `OR`/`AND` con «Qualsiasi veicolo» per Verde e Azzurro `TOLL`, `repeatYearly`, salvataggio preset da segmenti in sola lettura (`editable: false`), conflitti conservativi su `repeatYearly`/`dayAlternation`, e normalizzazione degli orari legacy a una cifra (`6:00`/`9:00` → `06:00`/`09:00`).
- In `4.0.17-alpha.1` (confermata live il 30 dicembre 2026 e inclusa nella stabile `4.0.8`): Copia/Incolla rapido di sessione (segmento o singola riga, anche protetti), 4 modalità controllate (`REPLACE_FWD`/`REPLACE_REV`/`REPLACE_EXACT`/`APPEND`), ispettore tabellare stile WME privacy-safe in 7 lingue, barra rapida inline, scorciatoie `Alt+Shift+C`/`V`/`B`, salvataggio appunti come preset ed Eliminazione rapida direzionale (`ALL`/`FWD`/`REV`) su 1–20 segmenti.
- In `4.0.18-alpha.1`, `4.0.18-alpha.2` e `4.0.19-alpha.1` (confermate live il 30 dicembre 2026 e incluse nella stabile `4.0.9`): etichetta coerente *«Modifica restrizione guidata (X segmenti)»*, Modifica guidata precompilata e Hub «Restrizioni già presenti» su 1–20 segmenti, fix overflow/sovrapposizione pulsanti su due righe nel pannello WME, adozione di `DESIGN.md` (`@google/design.md` `errors: 0`) e revisione generale UI/UX, accessibilità e tastiera.

**Sviluppi futuri:**
- Eventuali miglioramenti o fix vanno sviluppati prima su `develop/v4-guided-restrictions` in `alpha/Restriction_Manager_Guided_Alpha.user.js`, collaudati live su WME Standard e Beta, e promossi in `dist/` tramite `scripts/promote-alpha.cjs` solo su richiesta esplicita dell'editor.

**Vincoli inderogabili:** non modificare `dist/` né `main` per modifiche Alpha, mantenere `executeControlledSegmentWrite` come unico punto di `Segments.updateSegment`, mai usare `Editing.save` (Save WME sempre manuale), non alterare né eliminare restrizioni `editable: false` o campi sconosciuti, mantenere il blocco conflitti fail-closed, non loggare/mostrare ID pass/targhe/dettagli motore riservati, preservare le 7 lingue (`it/en/fr/es/de/pt/pt-BR`), i 5 veicoli, i 3 colori/intenti e il limite SAFE20 per segmento.

**Procedura di lavoro:**
1. Mostra brevemente cosa hai letto nel repository, la versione/commit e i punti ancora da verificare (distinguendo sempre fatti SDK ufficiali, evidenze live WME e ipotesi).
2. Usa `/plan` per proporre il piano in **italiano semplice e chiaro** prima di modificare codice.
3. Esegui `node --check alpha/Restriction_Manager_Guided_Alpha.user.js`, `node --check dist/Restriction_Manager.user.js`, `node --check scripts/promote-alpha.cjs`, `node tests/validate.cjs`, `node tests/guided-alpha.cjs` e `node scripts/promote-alpha.cjs --check`, e verifica il verde di GitHub Actions dopo il push.
4. Rispondi sempre in **italiano** includendo: (1) cosa è stato modificato e perché, (2) test superati (locali + CI), (3) cosa rimane da verificare, (4) link GitHub a file e commit, (5) URL raw per aggiornare l'Alpha, (6) collaudo manuale preciso in WME Standard e Beta.
5. Scrivi sempre le **note di rilascio (`docs/RELEASE_NOTES_<version>.md` e GitHub Releases) in inglese**.

---

Ulteriori riferimenti: [STATO_PROGETTO.md](../STATO_PROGETTO.md) · [AGENTS.md](../AGENTS.md) · [Roadmap completa](GUIDED_CREATOR_ROADMAP.md) · [README](../README.md).
