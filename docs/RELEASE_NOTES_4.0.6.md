# Restriction Manager 4.0.6 — Note di rilascio

> **Versione:** **`4.0.6`** (stabile, `dist/Restriction_Manager.user.js`, collaudata dal vivo su **WME Standard e Beta**: stesso codice delle Alpha `4.0.14-alpha.1` e `4.0.15-alpha.1`, confermate dall'editor il 7–8 dicembre 2026).
> **Compatibilità:** aggiornamento automatico da `4.0.5`, `4.0.4`, `4.0.3`, `4.0.2`, `4.0.1`, `4.0.0` e `3.2.0` in Tampermonkey; preset (`rtmgr:`), calendari (`rmcal:`), scadenze, salvataggio sul Foglio Google e backup JSON (`rmBackupVersion: 1`) conservati integralmente.
> **Licenza:** `GPL-3.0-or-later`.

---

## Novità

### Pulsanti guidati disabilitati automaticamente senza permessi di modifica
- Quando l'editor non possiede i permessi di modifica su uno o più segmenti selezionati (o quando WME disabilita il proprio pulsante nativo delle restrizioni), tutti i pulsanti guidati di creazione, modifica, eliminazione e applicazione restano **visibili** ma vengono attenuati e disabilitati con un avviso chiaro sia nel **pannello del segmento WME** sia nella **scheda dello script**:
  - **Pannello segmento WME:** il pulsante *Crea / Modifica restrizione guidata* (anche in modalità multi-segmento) resta ancorato al suo posto anche accanto a `<wz-button disabled>`, disabilitato con `aria-disabled="true"` e tooltip esplicativo.
  - **Scheda laterale dello script:** banner di avviso (`Permessi insufficienti…` / elenco dei soli ID senza permessi nel multi-segmento) e disabilitazione di lancio guidato, *Modifica guidata*, *Elimina e ricrea*, *Elimina*, *Elimina restrizioni modificabili*, *Anteprima e applica* (preset locali) e *Applica solo calendario* (calendari avanzati).
  - **Azioni in sola lettura sempre attive:** consultazione delle restrizioni esistenti, *Salva come preset*, *Salva dal segmento* e gestione locale di preset, calendari, backup JSON e scadenze restano utilizzabili anche su segmenti bloccati.
- **Controllo fail-closed all'apertura:** prima di aprire qualsiasi procedura o anteprima di applicazione/eliminazione, lo script ricontrolla sempre i permessi aggiornati sui segmenti selezionati.

### Supporto completo al Portoghese Brasiliano (`pt-BR`) — ora 7 lingue
- Aggiunto il **Portoghese Brasiliano (`pt-BR`)** come **7ª lingua completa** dell'interfaccia insieme a italiano (`it`), inglese (`en`), francese (`fr`), spagnolo (`es`), tedesco (`de`) e portoghese europeo (`pt`).
- Riconoscimento automatico dalla lingua impostata in WME (`pt-BR` / `pt_BR` → Portoghese Brasiliano; `pt-PT` / `pt` → Portoghese europeo), con terminologia dedicata di WME Brasile (tra cui *pedágio*, *faixa*, *placa*, *salvar*, *excluir*, *arquivo* e *Planilha Google*).

---

## Compatibilità
- Formato di preset, calendari e backup JSON invariato.
- Scrittura delle restrizioni invariata (controllo conflitti, verifica dopo la scrittura, annullamento automatico in caso di errore); salvataggio WME sempre manuale.
