# Prompt per continuare lo sviluppo in una nuova sessione

Copia il testo seguente in una nuova conversazione (preferibilmente con GitHub collegato e il repository selezionato).

---

Sto sviluppando **Restriction Manager** per **Waze Map Editor (WME)**. Voglio che tu riprenda **esattamente dal punto raggiunto** nel repository GitHub:

- Repository: https://github.com/1cman/wme-restriction-manager
- **Branch di lavoro:** `develop/v4-guided-restrictions`; NON `main`.
- **Canale Alpha attivo:** `alpha/Restriction_Manager_Guided_Alpha.user.js`, versione attuale **`4.0.15-alpha.1`** (controlla sempre il file corrente).
- **Stabile pubblicata su `main`:** `dist/Restriction_Manager.user.js` v**`4.0.5`**; **stabile `4.0.6` preparata su `develop/v4-guided-restrictions`** da `4.0.15-alpha.1` (licenza `GPL-3.0-or-later`), pronta per PR verso `main` e workflow *Draft a tested release*. Non modificare `dist/` né pubblicare una Release senza richiesta esplicita; per generarla in modo riproducibile dalla Alpha usare `scripts/promote-alpha.cjs`.
- **Prima di iniziare leggi integralmente `STATO_PROGETTO.md` e `AGENTS.md` nella root** e verifica i file coinvolti (`alpha/Restriction_Manager_Guided_Alpha.user.js`, `dist/Restriction_Manager.user.js`, `tests/guided-alpha.cjs`, `tests/validate.cjs`, `scripts/promote-alpha.cjs`). Non inventare API o comportamenti WME.

**Stato già completato e verificato live in WME Standard e Beta (stabile `4.0.5` + Alpha `4.0.14-alpha.1`):**
- Guided Creator completo (3 tipologie Rosso/Verde/Azzurro `TOLL`, 4 veicoli `PRIVATE`/`EV`/`MOTORCYCLE`/`TAXI`, pass alfabetici, occupanti, targhe negli 8 Paesi Waze abilitati, motori moto cc/kW, 5 tipi di corsia speciali, fasce notturne, campo *Informazioni aggiuntive*, **7 lingue** `it/en/fr/es/de/pt/pt-BR` incluse in `4.0.15-alpha.1` / `4.0.6`);
- Gestione sicura delle restrizioni esistenti (avviso immediato, blocco conflitti fail-closed, Modifica guidata, Elimina / Elimina e ricrea, Eliminazione in blocco multi-segmento per `editable: true` proteggendo sempre `editable: false`, disabilitazione guidata automatica quando mancano i permessi di modifica in `4.0.14-alpha.1` confermata live il 7 dicembre 2026);
- Multi-segmento **SAFE20 per segmento** (max 20 restrizioni e 20 fasce per segmento, esistenti comprese, e max 20 segmenti), orari separati `A→B` / `B→A`, scrittura controllata tramite unico punto `executeControlledSegmentWrite` + rollback `undo()`, **Save WME sempre manuale**;
- Preset locali (`rtmgr:`, applicabili anche dal passo 1 del wizard), calendari avanzati passo passo (`rmcal:`) con Nager.Holidays + «Solo nei giorni festivi» + ricorrenze mensili, backup JSON retrocompatibile con `3.2.0`;
- Tracker scadenze (`rmexp:*`) + sincronizzazione opzionale Foglio Google (scadenze, preset e calendari con Apps Script hardened in `4.0.10-alpha.1`), notifiche native via *WME Alert System*, Tema Scuro WME / supporto WME Studio;
- In `4.0.11-alpha.1` (confermata live): gestione errori `localStorage` (`safeStorageSet` + `storage_quota_exceeded`), contrasto WCAG AA sui pulsanti verdi, pulizia 16 label morte con guard automatica, riallineamento CI/issue template/docs.
- In `4.0.12-alpha.1` (confermata live): modularizzazione interna di `openCalendarEditor` (`renderCalSpecialRulesSection` + 6 helper di passaggio) e `openWizard` (6 helper di passaggio), senza cambi di comportamento.
- In `4.0.13-alpha.1` (confermata live il 7 dicembre 2026 e inclusa nella stabile `4.0.5`): riscontro immediato sui pulsanti *Salva ora sul Foglio* e *Sincronizza ora* (stato «in corso…», box evidenziato con orario `HH:MM:SS`, sync sequenziale di scadenze/preset/calendari).
- In `4.0.14-alpha.1` (confermata live il 7 dicembre 2026): pulsanti guidati visibili ma disabilitati con tooltip e avviso in entrambi i pannelli quando mancano i permessi di modifica sui segmenti selezionati.
- In `4.0.15-alpha.1` / candidata `4.0.6`: aggiunto il Portoghese Brasiliano (`pt-BR`) come 7ª lingua completa con `resolveSupportedLang(localeCode)`.

**Sviluppi futuri:**
- Eventuali miglioramenti o fix vanno sviluppati prima su `develop/v4-guided-restrictions` in `alpha/Restriction_Manager_Guided_Alpha.user.js`, collaudati live su WME Standard e Beta, e promossi in `dist/` tramite `scripts/promote-alpha.cjs` solo su richiesta esplicita dell'editor.

**Vincoli inderogabili:** non modificare `dist/` né `main` per modifiche Alpha, mantenere `executeControlledSegmentWrite` come unico punto di `Segments.updateSegment`, mai usare `Editing.save` (Save WME sempre manuale), non alterare né eliminare restrizioni `editable: false` o campi sconosciuti, mantenere il blocco conflitti fail-closed, non loggare/mostrare ID pass/targhe/dettagli motore riservati, preservare le 7 lingue (`it/en/fr/es/de/pt/pt-BR`), i 4 veicoli, i 3 colori/intenti e il limite SAFE20 per segmento.

**Procedura di lavoro:**
1. Mostra brevemente cosa hai letto nel repository, la versione/commit e i punti ancora da verificare (distinguendo sempre fatti SDK ufficiali, evidenze live WME e ipotesi).
2. Usa `/plan` per proporre il piano in **italiano semplice e chiaro** prima di modificare codice.
3. Esegui `node --check alpha/Restriction_Manager_Guided_Alpha.user.js`, `node --check dist/Restriction_Manager.user.js`, `node --check scripts/promote-alpha.cjs`, `node tests/validate.cjs`, `node tests/guided-alpha.cjs` e `node scripts/promote-alpha.cjs --check`, e verifica il verde di GitHub Actions dopo il push.
4. Rispondi sempre in **italiano** includendo: (1) cosa è stato modificato e perché, (2) test superati (locali + CI), (3) cosa rimane da verificare, (4) link GitHub a file e commit, (5) URL raw per aggiornare l'Alpha, (6) collaudo manuale preciso in WME Standard e Beta.

---

Ulteriori riferimenti: [STATO_PROGETTO.md](../STATO_PROGETTO.md) · [AGENTS.md](../AGENTS.md) · [Roadmap completa](GUIDED_CREATOR_ROADMAP.md) · [README](../README.md).
