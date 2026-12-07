# Restriction Manager 4.0.5 — Note di rilascio

> **Versione:** **`4.0.5`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**: stesso codice delle Alpha `4.0.10-alpha.1`–`4.0.13-alpha.1`, tutte confermate dall'editor il 6–7 dicembre 2026).
> **Compatibilità:** aggiornamento automatico da `4.0.4`, `4.0.3`, `4.0.2`, `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze, salvataggio sul Foglio Google e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### Riscontro chiaro e immediato sul Foglio Google (`Salva ora sul Foglio` e `Sincronizza ora`)
- Cliccando **Salva ora sul Foglio** (nelle sezioni *Preset* o *Calendari avanzati*) oppure **Sincronizza ora** (nella sezione *Scadenze e Foglio Google*), il pulsante si disattiva subito mostrando lo stato **«in corso…»**.
- Al termine compare un riquadro evidenziato (`✓` in verde/azzurro o `⚠️` in rosso) con l'**orario esatto al secondo (`HH:MM:SS`)** dell'operazione.
- **Sincronizza ora** aggiorna in sequenza scadenze, preset e calendari (riducendo conflitti sul Foglio e segnalando eventuali errori parziali); il riquadro di stato delle scadenze si trova subito sotto i pulsanti di azione.

### Foglio Google e codice Apps Script più sicuri
- Le celle delle date di scadenza in `RM_Scadenze` vengono salvate come testo semplice (`@`), evitando che Google Sheets le converta automaticamente in oggetti `Date` o interpreti formule; il codice recupera comunque anche eventuali date già salvate dalle versioni precedenti.
- I nomi di preset e calendari che iniziano con `=`, `+`, `-` o `@` non accumulano più apostrofi doppi durante la sincronizzazione.
- Protezione contro richieste simultanee (`LockService.getScriptLock()`, attesa fino a 15 secondi) se più schede WME sincronizzano nello stesso momento.
- ⚠️ **Nota per chi ha già collegato un Foglio Google:** per applicare questi miglioramenti sul Foglio, apri *Configura Foglio Google → Copia codice Apps Script*, incollalo nell'editor di Apps Script al posto del codice precedente e pubblica una **Nuova versione** del deployment (*Esegui deployment → Gestisci deployment → Modifica → Versione: Nuova versione → Esegui deployment*; l'URL rimane lo stesso).

### Pulsanti verdi più leggibili (WCAG AA) e gestione memoria browser piena
- Tutti i pulsanti di azione verdi utilizzano ora un contrasto conforme **WCAG AA** (≥ 4,5:1) nei temi Chiaro, Scuro e Full Black.
- Se la memoria locale del browser (`localStorage`) è piena, lo script mostra un avviso tradotto chiaro in tutte le 6 lingue invece di interrompersi senza messaggio.

### Pulizia e organizzazione interna
- Modularizzazione interna per singolo passaggio delle procedure guidate (restrizioni e calendari avanzati) con rimozione di codice duplicato e di etichette inutilizzate, senza modifiche visive o funzionali per l'editor.

---

## Compatibilità
- Formato di preset, calendari e backup JSON invariato.
- Scrittura delle restrizioni invariata (controllo conflitti, verifica dopo la scrittura, annullamento automatico in caso di errore); salvataggio WME sempre manuale.
