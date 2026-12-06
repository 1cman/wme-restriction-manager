# Restriction Manager 4.0.4 — Note di rilascio

> **Versione:** **`4.0.4`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**: stesso codice delle Alpha `4.0.8-alpha.1` e `4.0.9-alpha.1`, entrambe confermate dall'editor il 6 dicembre 2026).
> **Compatibilità:** aggiornamento automatico da `4.0.3`, `4.0.2`, `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze, salvataggio sul Foglio Google e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### Preset salvati direttamente dalla procedura guidata
Selezionando uno o più segmenti e cliccando **Crea restrizione guidata**, il primo passaggio («Dove si applica») mostra il riquadro **«Usa un preset salvato»**:
- scegli il preset e clicca **Anteprima e applica**: si apre la stessa anteprima della sezione *Preset* (controllo conflitti, limite SAFE20, inversione automatica sui sensi unici, calendario collegato, Prima/Dopo, conferma e applicazione in sospeso, poi **Salva** manuale in WME);
- **← Torna alla procedura guidata** riporta al primo passaggio se preferisci creare una nuova restrizione;
- il riquadro compare solo in creazione e solo se esiste almeno un preset; in *Modifica restrizione guidata* non c'è.

### Limite SAFE20 per segmento
Il limite SAFE20 non somma più restrizioni e fasce di tutti i segmenti selezionati:
- vale per **ogni segmento**: al massimo **20 restrizioni e 20 fasce**, comprese quelle già presenti sul segmento;
- e per il **numero di segmenti**: al massimo **20**;
- esempio: un preset con 20 fasce si applica a 20 segmenti selezionati (400 fasce in totale);
- nelle anteprime con più segmenti compaiono il **segmento più carico** (confrontato con il massimo 20) e il **totale** dell'operazione, solo informativo;
- con un solo segmento non cambia nulla.

---

## Compatibilità
- Formato di preset, calendari e backup JSON invariato.
- Scrittura delle restrizioni invariata (controllo conflitti, verifica dopo la scrittura, annullamento automatico in caso di errore); salvataggio WME sempre manuale.
