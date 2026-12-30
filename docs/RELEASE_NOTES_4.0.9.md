# Restriction Manager 4.0.9 — Note di rilascio

> **Versione:** **`4.0.9`** (stabile, `dist/Restriction_Manager.user.js`, promossa dall'Alpha `4.0.19-alpha.1` che include `4.0.18-alpha.1`, `4.0.18-alpha.2` e `4.0.19-alpha.1`, collaudata dal vivo su **WME Standard e Beta** il 30 dicembre 2026).
> **Compatibilità:** aggiornamento automatico da `4.0.8`, `4.0.7`, `4.0.6`, `4.0.5`, `4.0.4`, `4.0.3`, `4.0.2`, `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze (`rmexp:*`), salvataggio sul Foglio Google e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### 1. Modifica guidata precompilata e Hub «Restrizioni già presenti» (1–20 segmenti)
- **Etichetta coerente su più segmenti (`launchButtonLabelKeyForSegments`):** nella barra laterale, nel pannello nativo WME e nell'intestazione del dialogo compare sempre **«Modifica restrizione guidata (X segmenti)»** quando almeno un segmento selezionato contiene restrizioni esistenti o non leggibili.
- **Modifica guidata precompilata diretta:** quando tutti i segmenti selezionati condividono una sola restrizione modificabile e caricabile, il pulsante apre direttamente la procedura `EDIT` con tutte le opzioni già attive, navigazione rapida tra i passaggi, **Elimina questa restrizione** e **+ Aggiungi nuova restrizione**.
- **Hub accessibile «Restrizioni già presenti» (`groupExistingRestrictionsForEdit`):** in presenza di 2+ restrizioni, differenze tra segmenti, duplicati sullo stesso segmento o righe protette (`editable: false`) / non leggibili, si apre un dialogo Hub accessibile con schede raggruppate, badge comune/parziale e azioni mirate (*Modifica guidata*, *Modifica su N segmenti*, *Modifica su #id*, *Elimina e ricrea*, *Elimina* mirata, *+ Aggiungi nuova restrizione*, *Elimina modificabili (X)*).
- **Azioni mirate sicure (`buildMultiSegmentExistingActionPlan`):** la modifica o l'eliminazione di una singola restrizione su più segmenti lascia intatte le restrizioni sorelle e quelle protette (`editable: false`); i duplicati identici sullo stesso segmento in modalità multi-segmento restano bloccati in sicurezza (*fail-closed*).

### 2. Fix grafico pulsanti su due righe nel pannello WME
- **Nessuna sovrapposizione né testo tagliato (`#restriction-manager-sdk-native.rmg-btn`, `#restriction-manager-sdk-root .rmg-btn`, `#restriction-manager-sdk-native-cp .rmg-cp-mini-btn`):** applicato dimensionamento intrinseco difensivo (`height: auto`, `block-size: auto`, `max-height: none`, `line-height: 1.3`, `white-space: normal`, `overflow-wrap: break-word`, `text-wrap: balance`, `flex: 0 0 auto`) così etichette multi-segmento su due righe nel pannello nativo WME non invadono mai la barra *Copia / Svuota…* sottostante.

### 3. Interfaccia rinnovata, `DESIGN.md`, accessibilità e tastiera
- **Specifica `DESIGN.md`:** codificati 109 token colore (`primary`, `light`, `dark`, `black`, `action`), tipografia, raggi, spaziature, regole di movimento e 10 componenti (lintati con `@google/design.md`, `errors: 0`), senza build o dipendenze npm nello userscript.
- **Barra di navigazione unica in `EDIT`:** rimossa la doppia barra di salto passo; la barra `.rmg-progress` funge ora direttamente da navigazione rapida (`data-guided-edit-nav="true"`) con etichette pulite e suggerimento contestuale.
- **Schede compatte semantiche e Step 4 migliorato:** le restrizioni esistenti mostrano una banda laterale colorata (`red` / `green` / `blue` / `warn`) e chip compatti di metadati (`.rmg-meta-row` / `.rmg-meta-chip`) con evidenza su sola lettura e scadute; i selettori veicolo di Step 4 usano card a tutta riga (`.rmg-check-card`) e il percorso Rosso include una pillola di stato live (`role="status"`).
- **Eliminazioni coerenti e navigazione modali:** i pulsanti di conferma per le eliminazioni su singolo segmento usano ora il **rosso pericolo** (`rmg-btn-danger`); tutte le modali usano footer fisso (`.rmg-dialog-footer` con *Avanti* allineato a destra), `scrollbar-gutter: stable` e *Indietro* riporta lo scroll in cima.
- **Sidebar più pulita:** intestazione con badge versione, barra contesto (`.rmg-context-bar`), avvisi unificati (`.rmg-alert`), badge contatore sulle sezioni accordion (`.rmg-count-badge[data-warn]`) e animazione progressiva `::details-content` rispettosa di `prefers-reduced-motion` e del flag WME Studio.
- **Accessibilità e tastiera:** `createGuidedDialog` e `setDialogTitle` collegano `aria-labelledby` e isolamento tastiera su tutte le modali; aggiunti `aria-label` su select, input nome preset e pulsanti con sola icona (`🗑️`, `—`, `✕`); badge `?` cliccabile e attivabile da tastiera (`Enter`/`Spazio`) senza aprire/chiudere il `<summary>`; `aria-expanded`, focus automatico e invio con `Invio` sicuro rispetto a IME (`!ev.isComposing`) nei mini-form *Salva come preset*.

---

## Compatibilità e sicurezza
- Formato di preset (`rtmgr:` `FORMAT = 5`), calendari (`rmcal:`), scadenze (`rmexp:*`) e backup JSON (`rmBackupVersion: 1`) invariato e retrocompatibile.
- Tutti gli invarianti di sicurezza confermati: unico punto di scrittura `Segments.updateSegment` (`executeControlledBatchWrite` → `executeControlledSegmentWrite`), conferma Prima/Dopo obbligatoria, rilettura freschezza pre-scrittura, verifica canonica post-scrittura, rollback automatico (`undo()`) su discrepanza, protezione *fail-closed* su `editable: false`, conflitti, permessi mancanti, `TOLL` su strada a pedaggio globale, duplicati multi-segmento e SAFE20, nessuna modifica a `hasToll` e **salvataggio WME sempre manuale**.
