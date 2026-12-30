# Restriction Manager for Waze Map Editor

**Restriction Manager (SDK) v4.0.9** is an independent Tampermonkey userscript for **Waze Map Editor (WME Standard and Beta)**. It combines a guided step-by-step restriction wizard with preloaded multi-segment editing and an Existing Restrictions Hub, quick session Copy/Paste, directional Quick Delete, reusable local presets, step-by-step advanced calendars with holidays and monthly recurrences, multi-segment support (SAFE20), automatic Dark Mode, expiration tracking, optional Google Sheet backup of presets and calendars, and native WME bell notifications.

**Restriction Manager (SDK) v4.0.9** è uno userscript indipendente per Tampermonkey e **Waze Map Editor (WME Standard e Beta)** che unisce una procedura guidata passo-passo a modifica guidata precompilata e Hub «Restrizioni già presenti» su 1–20 segmenti, Copia/Incolla rapido, eliminazione rapida direzionale, preset locali, calendari avanzati guidati passo passo con festività e ricorrenze mensili, gestione multi-segmento (SAFE20), Tema Scuro automatico, monitoraggio scadenze, backup facoltativo di preset e calendari sul Foglio Google e notifiche nella campanella nativa WME.

**Interface languages / Lingue:** 🇮🇹 Italiano · 🇬🇧 English · 🇫🇷 Français · 🇪🇸 Español · 🇩🇪 Deutsch · 🇵🇹 Português (PT) · 🇧🇷 Português (Brasil)

> [!IMPORTANT]
> **Community project, not an official Waze product. / Progetto della community, non è un prodotto ufficiale Waze.**
> Export a JSON backup before updating, check the Before/After preview before applying, and review pending changes before saving in WME (Save is always manual).
> Esporta un backup JSON prima di aggiornare, controlla l'anteprima Prima/Dopo prima dell'applicazione e verifica le modifiche in sospeso prima di salvare in WME (il salvataggio è sempre manuale).

## ⬇ Install / Installazione

### [Install the latest stable userscript (v4.0.9) / Installa l'ultima versione stabile (v4.0.9)](https://github.com/1cman/wme-restriction-manager/releases/latest/download/Restriction_Manager.user.js)

[Latest stable release / Ultima release](https://github.com/1cman/wme-restriction-manager/releases/latest) · [📖 User Guide (EN)](docs/USER_GUIDE.md) · [Guida all'uso (IT)](docs/GUIDA_UTENTE.md) · [Release Notes 4.0.9](docs/RELEASE_NOTES_4.0.9.md) · [4.0.8](docs/RELEASE_NOTES_4.0.8.md) · [4.0.7](docs/RELEASE_NOTES_4.0.7.md) · [4.0.6](docs/RELEASE_NOTES_4.0.6.md) · [4.0.5](docs/RELEASE_NOTES_4.0.5.md) · [4.0.4](docs/RELEASE_NOTES_4.0.4.md) · [4.0.3](docs/RELEASE_NOTES_4.0.3.md) · [4.0.2](docs/RELEASE_NOTES_4.0.2.md) · [4.0.1](docs/RELEASE_NOTES_4.0.1.md) · [4.0.0](docs/RELEASE_NOTES_4.0.0.md) · [Changelog / Novità](CHANGELOG.md) · [Report a bug / Segnala un bug](https://github.com/1cman/wme-restriction-manager/issues/new/choose)

1. Install **Tampermonkey** in your browser. / Installa **Tampermonkey** nel browser.
2. Open the installation link above and install the userscript (users already on `3.2.0` or any `4.0.x` update automatically while keeping all saved presets, calendars and JSON backup compatibility). / Apri il link qui sopra e installa lo script (chi usa già la `3.2.0` o una `4.0.x` si aggiorna automaticamente mantenendo preset, calendari e compatibilità dei backup JSON).
3. Open [WME Standard](https://www.waze.com/editor) or [WME Beta](https://beta.waze.com/editor), then open the **Restriction Manager** tab in the left sidebar or click **Create/Edit guided restriction** in the segment panel. / Apri WME Standard o Beta e apri la scheda **Restriction Manager** nella barra laterale oppure clicca **Crea/Modifica restrizione guidata** nel pannello del segmento.

## 🆕 What's new in v4.0.9 / Novità della v4.0.9

**🇮🇹 Italiano**

- **Modifica guidata precompilata e Hub «Restrizioni già presenti» (1–20 segmenti):** etichetta coerente *«Modifica restrizione guidata (X segmenti)»* su barra laterale, pannello WME e dialogo; apertura diretta in `EDIT` precompilato con 1 regola comune modificabile, oppure Hub accessibile con schede raggruppate e modifica/elimina mirata per 2+ regole, differenze tra segmenti o righe `editable: false` (duplicati multi-segmento protetti).
- **Fix pulsanti su due righe nel pannello WME:** i pulsanti multi-segmento si adattano all'altezza del testo senza tagli né sovrapposizioni sulla barra *Copia / Svuota…*.
- **Interfaccia rinnovata, `DESIGN.md`, accessibilità e tastiera:** barra unica di navigazione `EDIT`, schede restrizioni esistenti compatte con banda colorata e chip metadati, card veicolo Step 4 con stato live Rosso, pulsanti conferma eliminazione rossi su singolo segmento, footer fissi su tutte le modali, *Indietro* che torna in cima, intestazione sidebar con badge versione e contatori accordion, transizioni rispettose di `prefers-reduced-motion`, `aria-labelledby` e `aria-label` completi, `?` cliccabile senza chiudere/aprire `<summary>` e invio `Invio` IME-safe nei form *Salva come preset*.

**🇬🇧 English**

- **Preloaded Guided Edit & “Existing restrictions” Hub (1–20 segments):** consistent *“Edit guided restriction (X segments)”* label across sidebar, WME panel, and dialog; opens directly in preloaded `EDIT` mode for 1 common editable rule, or into an accessible Edit Hub with grouped cards and targeted edit/delete for 2+, partial, or `editable: false` rules (multi-segment duplicates fail closed).
- **WME multi-line button overflow fix:** multi-segment buttons grow cleanly to fit two-line labels with no clipping or overlap over the inline *Copy / Clear…* pills.
- **Refreshed UI, `DESIGN.md`, accessibility & keyboard polish:** unified single `EDIT` navigation bar, compact color-coded existing-restriction cards with metadata chips, full-row Step 4 vehicle cards with live Red status pill, red danger confirmation buttons on single-segment Delete, sticky modal footers, `Back` scroll-to-top, clean sidebar header with version badge & accordion counters, reduced-motion-safe transitions, complete `aria-labelledby` / `aria-label` coverage, clickable `?` tooltip badges without toggling `<summary>`, and IME-safe `Enter` submit in inline Save-as-preset forms.

## 🆕 What's new in v4.0.8 / Novità della v4.0.8

**🇮🇹 Italiano**

- **Copia / Incolla rapido di sessione (segmento o singola riga, anche protetti):** copia le restrizioni in memoria (senza creare subito un preset) dalla barra rapida nel pannello WME, dalla scheda laterale, da ogni singola riga o con **`Alt+Shift+C`**, normalizzando orari legacy (`6:00` → `06:00`) e preservando le condizioni motore moto (cc/kW).
- **4 modalità controllate su 1–20 segmenti:** *Sostituisci A→B*, *Sostituisci B→A*, *Sostituisci tutto (Esatto)* e *Aggiungi*, con anteprima Prima/Dopo compatta, deduplica automatica dei cloni simmetrici, blocco auto-sovrapposizione e spunta di conferma obbligatoria.
- **Ispettore tabellare stile WME, Salva come preset e scorciatoie:** nuova sezione **📋 Copia / Incolla rapido** (Chiaro/Scuro/Full Black/WME Studio WCAG AA, 7 lingue, privacy-safe senza ID pass/codici targa/Raw JSON), pulsante **Salva appunti come preset** e scorciatoie protette **`Alt+Shift+C` / `Alt+Shift+V` / `Alt+Shift+B`**.
- **Eliminazione rapida direzionale (1–20 segmenti):** anche su singolo segmento e dalla barra inline (**🗑 Svuota…**), con scelta *Tutte le direzioni* / *Solo A→B* / *Solo B→A* che conserva direzione opposta, motori moto e blocca in sicurezza sulle righe protette (`editable: false`).

**🇬🇧 English**

- **Quick session Copy/Paste (segment or single rule, including read-only):** copy restrictions into session memory (without creating a preset) from the WME inline quick bar, the sidebar, any individual rule row, or **`Alt+Shift+C`**, normalizing legacy times (`6:00` → `06:00`) and preserving motorcycle engine conditions (cc/kW).
- **4 controlled modes on 1–20 segments:** *Replace A→B*, *Replace B→A*, *Replace all (Exact)*, and *Append*, inside a compact Before/After modal with symmetric-clone deduplication, self-overlap blocking, and mandatory confirmation checkbox.
- **WME-style tabular inspector, Save as preset & shortcuts:** new **📋 Quick Copy / Paste** sidebar section (Light/Dark/Full Black/WME Studio WCAG AA, 7 languages, privacy-safe with no pass IDs/plate codes/Raw JSON), **Save clipboard as preset**, and guarded shortcuts **`Alt+Shift+C` / `Alt+Shift+V` / `Alt+Shift+B`**.
- **Directional Quick Delete (1–20 segments):** now available on single segments and via the inline bar (**🗑 Clear…**), with *All directions* / *Only A→B* / *Only B→A* scope selection preserving the opposite direction, motorcycle engines, and protecting `editable: false` rows.

## 🆕 What's new in v4.0.7 / Novità della v4.0.7

**🇮🇹 Italiano**

- **Tutti i 5 tipi di veicolo scrivibili dal WME (`Trasporto pubblico` aggiunto):** `PRIVATE`, `EV`, `MOTORCYCLE`, `PUBLIC_TRANSPORTATION` e `TAXI` disponibili su **Rosso**, **Verde** e **Azzurro** (`TOLL`), tradotti in tutte le 7 lingue.
- **Costruttore regole multi-riga `OPPURE` / `E` unificato al Passo 4 (Verde e Azzurro):** combina più righe `OPPURE` (anche per lo stesso veicolo) e condizioni `E` simultanee (occupanti `0/2+/3+/4+`, pass ricercabili per riga, targa negli 8 Paesi supportati), incluso **«Qualsiasi veicolo»** (`vehicleTypes: []` con almeno una condizione).
- **«Ripeti ogni anno» (`repeatYearly`):** disponibile al Passo 7 e nella Modifica guidata con data inizio e fine, con gestione prudente dei conflitti anche nei preset.
- **Preset da sola lettura e fix orari legacy (`6:00` / `9:00`):** puoi salvare come preset anche restrizioni `editable: false` o su segmenti senza permessi di modifica (l'applicazione richiede comunque i permessi sul segmento di destinazione); normalizzazione automatica degli orari a una cifra (`6:00` → `06:00`) che elimina falsi avvisi *«Validità da verificare nel pannello WME»* e blocchi *«Struttura da verificare»*.

**🇬🇧 English**

- **All 5 writable WME vehicle types (`PUBLIC_TRANSPORTATION` added):** `PRIVATE`, `EV`, `MOTORCYCLE`, `PUBLIC_TRANSPORTATION`, and `TAXI` on **Red**, **Green**, and **Blue** (`TOLL`), localized across all 7 languages.
- **Unified multi-row `OR` / `AND` rule builder at Step 4 (Green & Blue):** combine multiple `OR` rows (including duplicate vehicle types) with intra-row `AND` conditions (occupancy `0/2+/3+/4+`, searchable per-row pass picker, 8-country license plates), including **“Any vehicle”** (`vehicleTypes: []` with ≥ 1 active condition).
- **“Repeat every year” (`repeatYearly`):** supported in Step 7 and Guided Edit preload when both start and end dates are set, with conservative conflict handling including on preset apply.
- **Read-only preset saving & legacy `H:MM` time fix:** save local presets even from `editable: false` restrictions or read-only source segments (applying still requires edit permissions on the target segment); automatic normalization of legacy single-digit hour times (`6:00` → `06:00`) eliminates false WME review notices and *“Shape to verify”* preset errors.

## 🆕 What's new in v4.0.6 / Novità della v4.0.6

**🇮🇹 Italiano**

- **Pulsanti guidati disabilitati automaticamente senza permessi di modifica:** quando mancano i permessi di modifica su uno o più segmenti selezionati (o quando WME disabilita il comando nativo), i pulsanti guidati di creazione, modifica, eliminazione e applicazione restano visibili ma attenuati e disabilitati con tooltip e banner di avviso in entrambi i pannelli, mantenendo attive tutte le funzioni in sola lettura (*Salva come preset*, *Salva dal segmento*, consultazione e gestione locale).
- **Portoghese Brasiliano (`pt-BR`, ora 7 lingue):** aggiunta la traduzione completa dell'interfaccia in Portoghese Brasiliano (`pt-BR`), distinta dal Portoghese europeo (`pt`) e riconosciuta automaticamente dalla lingua di WME.

**🇬🇧 English**

- **Permission-aware disabling of guided buttons:** when you lack editing permissions on one or more selected segments (or when WME disables its native restrictions button), guided create/edit/delete/apply buttons remain visible but dimmed and disabled with an explanatory tooltip and alert banner in both WME and the script panel, while read-only actions (*Save as preset*, *Save from segment*, viewing and local storage tools) stay enabled.
- **Brazilian Portuguese (`pt-BR`, now 7 languages):** added a full Brazilian Portuguese interface localization (`pt-BR`) distinct from European Portuguese (`pt`), automatically selected from WME's locale.

## 🆕 What's new in v4.0.5 / Novità della v4.0.5

**🇮🇹 Italiano**

- **Riscontro chiaro sui pulsanti del Foglio Google:** cliccando *Salva ora sul Foglio* o *Sincronizza ora*, il pulsante si disattiva subito con stato *«in corso…»* e al termine mostra un riquadro evidenziato con l'orario esatto al secondo (`HH:MM:SS`); *Sincronizza ora* aggiorna scadenze, preset e calendari in sequenza ordinata.
- **Foglio Google e codice Apps Script più sicuri:** date di scadenza salvate come testo semplice (`@`) senza conversioni automatiche (con recupero delle date esistenti), nessun doppio apostrofo sui nomi che iniziano con `=`, `+`, `-`, `@` e blocco anti-conflitto (`LockService`) per sincronizzazioni simultanee. ⚠️ Chi ha già collegato un Foglio Google dovrebbe ricopiare il codice Apps Script e pubblicare una nuova versione del deployment (stesso URL).
- **Pulsanti verdi WCAG AA e avviso memoria piena:** contrasto migliorato (≥ 4,5:1) sui pulsanti di azione verdi e messaggio tradotto chiaro se la memoria locale del browser è piena.
- **Pulizia interna:** modularizzazione delle procedure guidate senza modifiche ai formati di preset, calendari o backup.

**🇬🇧 English**

- **Clear live feedback on Google Sheet sync buttons:** clicking *Save to Sheet now* or *Sync now* immediately disables the button with an *in progress…* state and displays a highlighted status box with an exact `HH:MM:SS` timestamp; *Sync now* updates expirations, presets and calendars sequentially.
- **Safer Google Sheet & Apps Script template:** expiration dates stored as plain text (`@`) instead of Sheet `Date` objects (with automatic recovery of existing dates), clean round-trip without duplicate apostrophes for names starting with `=`, `+`, `-`, `@`, and `LockService` protection against concurrent syncs. ⚠️ If your Sheet is already linked, copy the updated Apps Script code again and deploy a new version (same URL).
- **WCAG AA green buttons & full-storage notice:** accessible contrast (≥ 4.5:1) on green action buttons and a clear translated message if browser local storage is full.
- **Internal cleanup:** wizard modularization with zero changes to preset, calendar or backup formats.

## 🆕 What's new in v4.0.4 / Novità della v4.0.4

**🇮🇹 Italiano**

- **Preset salvati dal primo passaggio della procedura guidata:** in *Crea restrizione guidata*, su uno o più segmenti, il riquadro «Usa un preset salvato» apre subito l'anteprima di applicazione (controllo conflitti, Prima/Dopo, Save manuale), con ritorno alla procedura.
- **Limite SAFE20 per segmento:** massimo 20 restrizioni e 20 fasce per ogni segmento (comprese quelle già presenti) e massimo 20 segmenti, non più sulla somma: un preset di 20 fasce si applica a 20 segmenti.

**🇬🇧 English**

- **Saved presets from the first wizard step:** in *Create guided restriction*, on one or more segments, the "Use a saved preset" box opens the apply preview right away (conflict check, Before/After, manual Save), with a way back to the wizard.
- **SAFE20 limit per segment:** at most 20 restrictions and 20 time frames on each segment (existing ones included) and at most 20 segments, no longer summed: a 20-frame preset can be applied to 20 segments.

## 🆕 What's new in v4.0.3 / Novità della v4.0.3

**🇮🇹 Italiano**

- **Salvataggio automatico facoltativo di preset e calendari sul Foglio Google** delle scadenze, nei fogli separati «Preset» e «Calendari» (due caselle in *Configura Foglio Google*). Ripristino automatico sugli altri browser collegati. ⚠️ Chi ha già collegato il Foglio deve ricopiare il codice Apps Script e pubblicare una nuova versione del deployment (stesso URL).
- **Avvisi di possibile perdita dei dati** quando preset e calendari sono solo nel browser.
- **Procedura guidata più moderna e compatta:** scelte a pulsante, descrizione dei tipi di restrizione, barra di avanzamento, pulsanti sempre visibili, via e città del segmento, riepilogo più snello con Prima/Dopo apribile.

**🇬🇧 English**

- **Optional automatic saving of presets and calendars to your expirations Google Sheet**, in separate "Preset" and "Calendari" sheets (two boxes in *Set up Google Sheet*), restored automatically in other linked browsers. ⚠️ If the Sheet is already linked, copy the Apps Script code again and deploy a new version (same URL).
- **Data-loss notices** when presets and calendars are stored only in the browser.
- **More modern, compact wizard:** button-style choices, restriction type descriptions, progress bar, always-visible buttons, segment street and city, leaner summary with an expandable Before/After box.

## 🆕 What's new in v4.0.2 / Novità della v4.0.2

**🇮🇹 Italiano**

- **Calendari avanzati guidati passo passo:** al posto dell'unico pannello, 6 passaggi con barra di avanzamento — *Tipo* (ogni settimana / solo nei giorni festivi / date ricorrenti speciali), *Nome e periodo*, *Giorni e orari*, *Festività*, *Esclusioni*, *Riepilogo* in linguaggio semplice con anteprima delle fasce. Ogni passaggio viene controllato prima di proseguire e il motivo di un errore è sempre visibile.
- La modalità **«Solo nei giorni festivi»** si sceglie ora direttamente al primo passaggio.

**🇬🇧 English**

- **Step-by-step Advanced Calendars:** instead of one large panel, 6 steps with a progress bar — *Type* (every week / holidays only / special recurring dates), *Name and period*, *Days and times*, *Holidays*, *Exclusions*, and a plain-language *Summary* with the frame preview. Every step is checked before moving on, with the reason always shown.
- The **"Holidays only"** mode is now chosen directly at the first step.

## 🆕 What's new in v4.0.1 / Novità della v4.0.1

**🇮🇹 Italiano**

- **Calendari «Solo nei giorni festivi»:** restrizioni attive solo nelle festività (festività consecutive unite, feste locali incluse, SAFE20).
- **Avviso «Restriction Manager aggiornato»** nella campanella nativa WME (una volta per versione) con link alle novità.
- **Tema Scuro corretto** (segue WME, non il sistema operativo) e **supporto ufficiale a WME Studio** (Chiaro/Scuro/Full Black, nome e icona nella barra script).

**🇬🇧 English**

- **"Holidays only" calendars:** after *Load holidays*, choose to exclude holidays or to create restrictions on holidays only (consecutive holidays merged, local holidays included, SAFE20).
- **"Restriction Manager updated" notice** in the native WME bell (once per version) with a link to the release notes.
- **Dark Mode fix** (follows WME, not the operating system) and **official WME Studio support** (Light/Dark/Full Black, name and icon on the script bar).

## 🆕 What's new in v4.0.0 / Novità della v4.0.0

**🇮🇹 Italiano**

- **Procedura guidata (Guided Creator):** creazione guidata passo-passo con schermata iniziale unificata *«Dove si applica»*, barra di avanzamento cliccabile, 3 tipologie colorate (**Rosso** transito vietato con supporto motori moto cc/kW, **Verde** transito consentito con pass/occupanti/targhe, **Azzurro** esenzione pedaggio `TOLL`), tutti i **5 tipi di corsia speciali** (`HOV`, `HOT`, `Express`, `Mezzi pubblici`, `Corsia veloce`), fasce notturne (`22:00–06:00`), campo *Informazioni aggiuntive* e scheda **Riepilogo** chiara in linguaggio naturale.
- **Gestione sicura delle restrizioni esistenti:** avviso immediato, controllo conflitti bloccante, **Modifica guidata** con salto rapido, **Elimina / Elimina e ricrea** e **Eliminazione guidata in blocco** su più segmenti (le restrizioni non modificabili `editable: false` sono sempre protette).
- **Multi-segmento SAFE20 e orari separati `A→B` / `B→A`:** fino a **20** restrizioni e **20** fasce temporali per operazione, con verifica post-scrittura e `undo()` automatico su discrepanza.
- **Preset e Calendari avanzati (100% retrocompatibili con `3.2.0`):** autocompletamento per **249 Paesi ISO e Regioni** (Nager.Holidays), periodi esclusi personalizzati (es. vacanze scolastiche), festività locali annuali, ricorrenze mensili (es. *2° Lunedì del mese*) e Pasqua, rinnovo assistito, **Applica solo calendario** e **Salva come preset** da singola restrizione.
- **Scadenze e Notifiche native WME:** tracciamento automatico delle scadenze (locale + Foglio Google personale facoltativo), notifiche nella campanella nativa WME e snackbar tramite [**WME Alert System**](https://github.com/LuanTavares127/WME-Alert-System) con aggiornamento guidato in 1 clic e raggruppamento per zone.
- **Tema Scuro (Dark Mode) automatico** allineato al tema di WME.

**🇬🇧 English**

- **Guided Creator wizard:** step-by-step creation with a unified *"Where it applies"* screen, clickable progress bar, 3 color-coded intents (**Red** blocked transit with motorcycle engine cc/kW support, **Green** allowed transit with permits/passengers/license plates, **Blue** `TOLL` exemption), all **5 special lane types** (`HOV`, `HOT`, `EXPRESS`, `BUS`, `FAST`), overnight time frames (`22:00–06:00`), optional *Additional information*, and a clean natural-language **Summary** card.
- **Safe management of existing restrictions:** immediate warning banner, fail-closed conflict blocking, **Guided Edit** with quick step jumps, **Delete / Delete & recreate**, and multi-segment **Bulk Delete** (`editable: false` rows are strictly protected).
- **Multi-segment SAFE20 & separate `A→B` / `B→A` schedules:** up to **20** restrictions and **20** time frames per operation, with post-write verification and automatic `undo()` rollback on mismatch.
- **Presets & Advanced Calendars (100% compatible with `3.2.0`):** **249 ISO country & region autocomplete** (Nager.Holidays), custom excluded date ranges (e.g. school breaks), local annual holidays, monthly recurrences (e.g. *2nd Monday of the month*) & Easter rules, assisted renewal, **Apply calendar only**, and single-restriction **Save as preset**.
- **Expiration tracker & native WME notifications:** local expiry tracking + optional personal Google Sheet sync, native WME bell notifications & snackbar via [**WME Alert System**](https://github.com/LuanTavares127/WME-Alert-System) with 1-click zone-grouped guided renewal.
- **Automatic WME Dark Mode** styling.

> **Safety note / Nota di sicurezza:** Automated tests validate script logic, localization and safety guards, not WME server behavior or private internal APIs. Always inspect the Before/After preview and pending edits before saving WME manually. / I test automatici verificano logica, traduzioni e controlli di sicurezza dello script, non i server WME o le API interne. Controlla sempre l'anteprima Prima/Dopo e le modifiche in sospeso prima di salvare manualmente in WME.

## Quick start / Guida rapida

### 🇮🇹 Italiano
1. **Crea o modifica:** seleziona uno o più segmenti in WME e clicca **Crea restrizione guidata** (o **Modifica restrizione guidata** se esistono già restrizioni).
2. **Configura passo-passo:** scegli direzione/corsia, tipologia (Rosso / Verde / Azzurro), categorie veicoli ed eventuali pass/occupanti/motori, poi date e orari (o un calendario avanzato salvato).
3. **Controlla e applica in sospeso:** verifica il **Riepilogo** e il box **Prima/Dopo**, conferma per applicare le modifiche **in sospeso** su WME e infine premi **Salva** in WME dopo aver controllato il risultato.
4. **Preset, Calendari, Backup e Scadenze:** nella scheda laterale **Restriction Manager** trovi i preset locali (`rtmgr:`), i calendari avanzati (`rmcal:`), il backup JSON e il centro notifiche/scadenze.

### 🇬🇧 English
1. **Create or edit:** select one or more WME segments and click **Create guided restriction** (or **Edit guided restriction** when restrictions already exist).
2. **Follow the wizard:** pick direction/lane, intent (Red / Green / Blue), vehicle categories and optional permits/passengers/engines, then dates and times (or a saved advanced calendar).
3. **Review and apply pending:** inspect the **Summary** and **Before/After** preview, confirm to apply **pending** changes in WME, and press **Save** in WME manually after checking the result.
4. **Presets, Calendars, Backup & Expirations:** open the **Restriction Manager** sidebar tab for local presets (`rtmgr:`), advanced calendars (`rmcal:`), JSON backups, and the expiration/notification center.

### 🇫🇷 Français · 🇪🇸 Español · 🇩🇪 Deutsch · 🇵🇹 Português (PT) · 🇧🇷 Português (Brasil)
The full interface, wizard steps, tooltips, calendars, presets and notifications are natively available in **Italian, English, French, Spanish, German, European Portuguese and Brazilian Portuguese**, following your WME language automatically.

## 🐛 Bug reports and suggestions / Segnalazioni e suggerimenti

**[Open a bug report / Segnala un bug](https://github.com/1cman/wme-restriction-manager/issues/new/choose)** · **[Suggest a feature / Proponi una funzione](https://github.com/1cman/wme-restriction-manager/issues/new/choose)** · **[Browse all issues / Tutte le segnalazioni](https://github.com/1cman/wme-restriction-manager/issues)**

Include script version (e.g. `4.0.9`), WME environment (Standard / Beta), browser + Tampermonkey version, steps to reproduce, and expected vs actual result. Never share tokens, passwords, Google Sheet URLs, license plate values or permit IDs.

## Compatibility and limits / Compatibilità e limiti

- **v4.0.9** has been live-tested via Alphas `4.0.18-alpha.1`, `4.0.18-alpha.2`, and `4.0.19-alpha.1` (consistent multi-segment edit label, preloaded Guided Edit & Existing Restrictions Hub, WME multi-line button fix, `DESIGN.md`, refreshed UI/UX, accessibility & keyboard polish) on top of **v4.0.8** (`4.0.17-alpha.1`) and **v4.0.7** (`4.0.16-alpha.1`–`4.0.16-alpha.3`) by editors on **WME Standard and Beta** (license plate rules in the 8 Waze-enabled countries are guarded by country detection and verified in Italy).
- Motorcycle engine conditions rely partly on WME's internal model (`ActionManager` + `restriction.with()`) and may need adaptation if WME changes internal structures.
- Multi-segment updates apply sequentially with automatic rollback (`undo()`) on verification mismatch; always review pending edits before manual Save.
- Expiration notifications and calendar renewal helpers **never save WME automatically**.

## Development and controlled releases / Sviluppo e distribuzione

**Local validation / Verifiche locali:**

```sh
node --check dist/Restriction_Manager.user.js
node tests/validate.cjs
node scripts/check-release.cjs 4.0.9
```

**Maintainer release workflow / Pubblicazione nuove versioni:**

1. Update `@version` and `VERSION`, and document changes in [CHANGELOG.md](CHANGELOG.md).
2. Run validation and test live in WME Standard and Beta.
3. Merge reviewed changes to **main** and confirm [GitHub Actions](https://github.com/1cman/wme-restriction-manager/actions) passes.
4. Run **Actions → Draft a tested release** (without the `v` prefix), verify the draft and the `Restriction_Manager.user.js` asset, then publish.

## License and attribution / Licenza e attribuzioni

- **License / Licenza:** **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** — see [LICENSE](LICENSE). Versions up to `3.2.0` were licensed under MIT. Preserve original contributor attributions when redistributing. Not affiliated with Waze.
- **Native WME notifications:** integrates [**WME Alert System**](https://github.com/LuanTavares127/WME-Alert-System) by `LuanTavares127` (GPL-3.0).
- **Public holidays:** uses [Nager.Date / Nager.Holidays](https://nagerholidays.com/) on explicit editor request.
