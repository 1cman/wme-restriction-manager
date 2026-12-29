# Restriction Manager 4.0.7 — Note di rilascio

> **Versione:** **`4.0.7`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**: stesso codice delle Alpha `4.0.16-alpha.1`, `4.0.16-alpha.2` e `4.0.16-alpha.3`, confermate dall'editor il 29 dicembre 2026).
> **Compatibilità:** aggiornamento automatico da `4.0.6`, `4.0.5`, `4.0.4`, `4.0.3`, `4.0.2`, `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze, salvataggio sul Foglio Google e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### Parità completa con le restrizioni native di Waze Map Editor
- **Tutti i 5 tipi di veicolo scrivibili dal WME (`Trasporto pubblico` aggiunto):** `PRIVATE`, `EV`, `MOTORCYCLE`, `PUBLIC_TRANSPORTATION` e `TAXI` sono ora disponibili su **Rosso** (*Transito vietato*), **Verde** (*Transito consentito*) e **Azzurro** (*Esente da pedaggio*), con traduzioni complete in tutte le 7 lingue (`it/en/fr/es/de/pt/pt-BR`). Le categorie legacy solo lettura (`TRUCK`, `HYBRID`, `RV`, ecc.) restano protette e non alterate.
- **Costruttore regole unificato multi-riga `OPPURE` (`OR`) / intra-riga `E` (`AND`) al Passo 4:** sia per **Verde** sia per **Azzurro** (`TOLL`), consente di combinare liberamente più righe alternative `OPPURE` (anche più righe per lo stesso tipo di veicolo) e condizioni simultanee `E` sulla stessa riga:
  - **«Qualsiasi veicolo»** (`vehicleTypes: []`, valido solo nelle regole `FREE` con almeno una condizione attiva);
  - occupanti minimi (`0 / 2+ / 3+ / 4+`), uno o più **pass** (selettore alfabetico ricercabile per riga) e **targa** (negli 8 Paesi supportati).
- **Opzione «Ripeti ogni anno» (`repeatYearly`):** disponibile al Passo 7 quando sono impostate sia la data di inizio che quella di fine, e precaricata nella Modifica guidata (con gestione prudente nel controllo conflitti).

### Preset, sola lettura e compatibilità orari legacy
- **Salvataggio preset da segmenti in sola lettura (`editable: false` / permessi insufficienti):** è ora possibile salvare come preset sia la singola restrizione sia l'intero segmento anche quando non si hanno permessi di modifica sul segmento d'origine. I pulsanti di modifica/eliminazione restano nascosti sulle righe protette e l'applicazione dei preset continua a richiedere i permessi di modifica sul segmento di destinazione.
- **Riconoscimento e normalizzazione automatica di «Qualsiasi veicolo»:** le regole native `FREE` con `vehicleTypes: []` (come le corsie HOV Ontario) mostrano ora **«Qualsiasi veicolo»** invece di *«Non rilevato»* e si salvano/modificano senza *«Struttura da verificare»*.
- **Supporto agli orari legacy a una cifra (`6:00`, `9:00` → `06:00`, `09:00`):** normalizzazione sicura in lettura, audit, salvataggio preset, precaricamento Modifica guidata e verifica post-scrittura; elimina falsi avvisi *«Validità da verificare nel pannello WME»*, falsi blocchi *«Struttura da verificare»* e confronti orari errati sui segmenti WME meno recenti.
- **Altri miglioramenti e correzioni:** controlli `engineCapacities` moto limitati ai soli profili `BLOCKED` (nessun falso blocco su regole Verdi/Azzurre con motociclette), tolleranza per array vuoti nei gruppi fratelli noti di `vehicleRules`, precaricamento `weekdays: null` → tutti i 7 giorni, e controllo conflitti conservativo su `repeatYearly` e `dayAlternation` durante l'applicazione dei preset.

---

## Compatibilità e sicurezza
- Formato di preset (`rtmgr:` `FORMAT = 5`), calendari (`rmcal:`) e backup JSON (`rmBackupVersion: 1`) invariato e retrocompatibile.
- Tutti gli invarianti di sicurezza confermati: unico punto di scrittura `executeControlledSegmentWrite`, controllo conflitti rigido, verifica dopo la scrittura, rollback automatico (`undo()`) su discrepanza, nessuna modifica a `hasToll`, e **salvataggio WME sempre manuale**.
