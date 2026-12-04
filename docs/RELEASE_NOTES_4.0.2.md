# Restriction Manager 4.0.2 — Note di rilascio

> **Versione:** **`4.0.2`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**).
> **Compatibilità:** aggiornamento automatico da `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### Calendari avanzati con procedura guidata passo passo
L'Editor calendario avanzato non è più un unico pannello: come la creazione delle restrizioni, ora guida l'editor un passaggio alla volta, con barra di avanzamento cliccabile (*Passo X di 6*) e pulsanti **Indietro / Avanti**.

1. **Tipo** — *Quando deve essere attiva la restrizione?*
   - **Ogni settimana, in giorni e orari fissi** (ZTL, scuole, mercati settimanali);
   - **Solo nei giorni festivi** (chiusure a Natale, Pasqua e nelle altre festività);
   - **In date ricorrenti speciali** (2° lunedì del mese, il 15 di ogni mese, Pasqua).

   Ogni scelta prepara già i valori più sensati per il caso scelto.
2. **Nome e periodo** — nome, date di inizio e fine (fuso orario in *Altre opzioni*).
3. **Giorni e orari** oppure **Date speciali** — fasce settimanali o ricorrenze mensili.
4. **Festività** — Paese/Regione e caricamento delle festività pubbliche; negli altri tipi, una sola casella per escluderle.
5. **Esclusioni** — vacanze scolastiche, chiusure e feste locali annuali (es. Santo Patrono).
6. **Riepilogo** — scheda in linguaggio semplice, anteprima delle fasce generate (limite SAFE20) e **Salva calendario**.

- **Controllo a ogni passaggio:** *Avanti* resta disattivato finché c'è un problema (nome mancante, date invertite, nessuna fascia, festività non caricate o caricate per un altro Paese/periodo) e il motivo è sempre scritto sotto i pulsanti.
- **Modifica e rinnovo:** un calendario esistente si apre sul Riepilogo, con *Salva* disponibile in ogni passaggio; i rinnovi dalle notifiche si aprono direttamente su *Nome e periodo* o sulle ricorrenze mensili.
- La modalità **«Solo nei giorni festivi»** si sceglie ora al primo passaggio, al posto del menu mostrato dopo il caricamento delle festività.

---

## Compatibilità
- Nessuna modifica al formato dei calendari, dei preset o del backup JSON: i dati della `4.0.1` sono letti e salvati in modo identico.
- Nessuna modifica alla scrittura delle restrizioni; salvataggio WME sempre manuale.
