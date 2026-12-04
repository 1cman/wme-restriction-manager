# Restriction Manager 4.0.1 — Note di rilascio

> **Versione:** **`4.0.1`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**).
> **Compatibilità:** aggiornamento automatico da `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### 1. Calendari avanzati: restrizioni «Solo nei giorni festivi»
- Dopo **Carica festività** (Nager.Holidays) un menu **Come usare le festività** permette di scegliere:
  - **Escludi i giorni festivi** — comportamento di sempre, scelta predefinita;
  - **Solo nei giorni festivi** — la restrizione è attiva soltanto nelle festività.
- Le fasce orarie valgono per le festività che cadono nei giorni della settimana scelti (es. lun–ven = solo festivi infrasettimanali); pulsante rapido **Tutti i giorni · Tutto il giorno**.
- Festività consecutive (Pasqua + Pasquetta, 25–26 dicembre) diventano una sola fascia; le feste locali annuali (es. Santo Patrono) contano come festività; i periodi esclusi personalizzati restano esclusi.
- Esempio Italia 2027, tutti i giorni tutto il giorno: **10 fasce**. Limite SAFE20 sempre rigoroso (mai troncato).
- Sezione dell'editor rinominata **📅 Festività e periodi esclusi**.

### 2. Avviso «Restriction Manager aggiornato»
- Al primo caricamento di WME dopo un aggiornamento, **una sola volta per versione**: notifica nella **campanella nativa WME** + snackbar (tramite *WME Alert System*), oppure banner nella scheda dello script, con le novità in 6 lingue e il pulsante **Novità** verso queste note.
- Nessun avviso alla prima installazione; nessuna chiamata di rete (viene ricordata solo l'ultima versione vista).

### 3. Tema Scuro corretto e supporto ufficiale a WME Studio
- **Corretto:** con il sistema operativo in modalità scura e WME chiaro, la scheda mostrava titoli bianchi su sfondo bianco. Ora il tema segue **solo WME** (attributi di *WME Dark Mode* / temi, oppure la luminosità reale dello sfondo della pagina), mai il sistema operativo.
- Leggibilità garantita (contrasto WCAG AA) in Chiaro, Scuro e Full Black, anche nell'Editor calendario avanzato e nelle card Rosso/Verde/Azzurro.
- **WME Studio:** nome e icona nella barra degli script, temi Chiaro/Scuro/Full Black, colori e angoli di Studio, movimento ridotto, modalità fluttuante; il tema cambia subito, senza ricaricare WME.

---

## Compatibilità
- Il calendario salva la nuova scelta nel campo facoltativo `holidayMode` (assente = *escludi*). ⚠️ Un calendario **«Solo nei giorni festivi»** esportato dalla `4.0.1` e importato nella `3.2.0` o `4.0.0` verrebbe letto come *escludi festività* (le versioni precedenti ignorano il nuovo campo).
- Salvataggio WME sempre manuale; nessuna modifica alla scrittura delle restrizioni.
