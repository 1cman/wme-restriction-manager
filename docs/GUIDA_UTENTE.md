# Guida all'uso — Restriction Manager per Waze Map Editor

> Versione di riferimento: **4.0.9** (stabile). Funziona su **WME Standard** e **WME Beta**, in 7 lingue (italiano, inglese, francese, spagnolo, tedesco, portoghese europeo, portoghese brasiliano).
> Progetto della community, non è un prodotto ufficiale Waze. · 🇬🇧 [English version](USER_GUIDE.md)

Restriction Manager aiuta gli editor a creare, modificare, copiare/incollare ed eliminare le **restrizioni di segmento e di corsia** con una procedura guidata passo passo, a riutilizzarle con **preset** e **calendari avanzati**, e a tenere sotto controllo le **scadenze**.

**Regola d'oro:** lo script non salva mai nulla su Waze da solo. Ogni modifica viene applicata **in sospeso** in WME: la controlli, la annulli con **Ctrl+Z** oppure la salvi tu con il pulsante **Salva** di WME.

---

## Indice

1. [Installazione e aggiornamenti](#1-installazione-e-aggiornamenti)
2. [Dove si trova lo script in WME](#2-dove-si-trova-lo-script-in-wme)
3. [Creare una restrizione guidata](#3-creare-una-restrizione-guidata)
4. [Restrizioni già presenti: modifica, elimina, elimina e ricrea](#4-restrizioni-già-presenti-modifica-elimina-elimina-e-ricrea)
5. [Più segmenti insieme (fino a 20)](#5-più-segmenti-insieme-fino-a-20)
6. [Preset locali](#6-preset-locali) (e [Copia / Incolla rapido](#51-copia--incolla-rapido-ed-eliminazione-rapida))
7. [Calendari avanzati](#7-calendari-avanzati)
8. [Backup JSON](#8-backup-json)
9. [Scadenze, notifiche e Foglio Google](#9-scadenze-notifiche-e-foglio-google)
10. [Tema chiaro/scuro e WME Studio](#10-tema-chiaroscuro-e-wme-studio)
11. [Limiti di sicurezza e messaggi di blocco](#11-limiti-di-sicurezza-e-messaggi-di-blocco)
12. [Domande frequenti e soluzione dei problemi](#12-domande-frequenti-e-soluzione-dei-problemi)

---

## 1. Installazione e aggiornamenti

1. Installa l'estensione **Tampermonkey** nel browser.
2. Apri il link di installazione: <https://github.com/1cman/wme-restriction-manager/releases/latest/download/Restriction_Manager.user.js> e conferma **Installa**.
3. Apri [WME Standard](https://www.waze.com/editor) o [WME Beta](https://beta.waze.com/editor).

**Aggiornamenti.** Tampermonkey aggiorna lo script automaticamente (oppure: icona Tampermonkey → *Controlla aggiornamenti*). Preset, calendari, scadenze e backup vengono conservati. Al primo avvio di WME dopo un aggiornamento compare **una sola volta** l'avviso *«Restriction Manager aggiornato alla versione …»* nella campanella delle notifiche di WME (o in un riquadro nella scheda dello script), con il pulsante **Novità** che apre le note di rilascio.

**Permessi di rete.** Lo script si collega a internet solo quando lo chiedi tu:
- `nagerholidays.com` — per scaricare le festività pubbliche (pulsante *Carica festività*);
- `script.google.com` — solo se colleghi un tuo Foglio Google per le scadenze.

La prima volta Tampermonkey chiede di autorizzare il dominio: scegli *Consenti sempre* (o *Consenti dominio*).

> Consiglio: prima di un aggiornamento importante esporta un **Backup JSON** (capitolo 8).

---

## 2. Dove si trova lo script in WME

Ci sono due punti di accesso:

- **Scheda «Restriction Manager»** nella barra laterale sinistra di WME. Contiene:
  - lo stato della selezione (*«Seleziona uno o più segmenti sulla mappa (massimo 20).»*); con un segmento selezionato compare anche una riga con via, città e Paese (es. *«📍 Via Roma, Milano · Paese: Italia»*);
  - il pulsante **Crea restrizione guidata** (o **Modifica restrizione guidata** se il segmento ha già restrizioni);
  - l'elenco delle restrizioni già presenti, con i pulsanti di modifica;
  - le sezioni richiudibili **Preset locali**, **Calendari avanzati**, **Backup JSON**, **Scadenze e Foglio Google**: la freccetta **▾** accanto al titolo indica che si possono aprire e chiudere con un clic (ruota quando la sezione è aperta).
- **Pannello del segmento** di WME: accanto al comando nativo *Aggiungi/Modifica restrizioni* compare il pulsante **Crea restrizione guidata** / **Modifica restrizione guidata**.

Il pulsante **?** accanto ai titoli mostra un breve aiuto. Il pulsante nativo di WME resta sempre utilizzabile.

**Paese del segmento.** Lo script ricava il Paese dall'indirizzo del segmento (non dalla lingua dell'editor): serve per l'elenco dei pass e per le regole sulle targhe.

---

## 3. Creare una restrizione guidata

Seleziona **un segmento** (o più segmenti, vedi capitolo 5) e clicca **Crea restrizione guidata**. Si apre la procedura:

- in alto ci sono la riga con via, città e Paese del segmento e la barra di avanzamento **«Passo X di Y»**; i passaggi già visitati sono cliccabili per tornare indietro direttamente;
- in basso i pulsanti **Chiudi / Indietro / Avanti** restano sempre visibili, anche quando il contenuto è lungo e scorre.

I passaggi sono 5 o 6 a seconda del tipo di restrizione:

| Tipo | Passaggi |
|---|---|
| 🔴 Transito vietato (senza moto) | Dove → Tipo → Veicoli → Date e orari → Riepilogo |
| 🔴 Transito vietato con motociclette | Dove → Tipo → Veicoli → **Condizioni** (motore) → Date e orari → Riepilogo |
| 🟢 Transito consentito | Dove → Tipo → **Regole** (veicoli e condizioni `OPPURE`/`E`) → Date e orari → Riepilogo |
| 🔵 Esente da pedaggio | Dove → Tipo → **Regole** (veicoli e condizioni `OPPURE`/`E`) → Date e orari → Riepilogo |

### 3.1 Dove si applica

Una sola schermata con tre domande: ogni risposta è un pulsante da cliccare (quello scelto si evidenzia) ed è già precompilata con il valore più comune. Se il segmento ha già restrizioni, qui compare anche il riquadro **«Restrizioni già presenti sul segmento»**; se non ne ha, il riquadro non viene mostrato.

Se hai salvato almeno un preset (capitolo 6), in cima compare il riquadro **«Usa un preset salvato»** (dalla versione 4.0.4): scegli il preset e clicca **Anteprima e applica** per applicarlo subito, oppure prosegui con le domande qui sotto per creare una nuova restrizione. Dall'anteprima, **← Torna alla procedura guidata** riporta a questo passaggio.

- **In quale direzione?** — *Da A verso B*, *Da B verso A* o *Entrambe le direzioni*. Su un senso unico è proposta solo la direzione esistente.
- **A cosa si applica?** — *Intero Segmento*, *Corsia sinistra*, *Corsia centrale* o *Corsia destra* (rispetto al senso di marcia). Con *Intero Segmento* compare l'avviso che la restrizione può avere un grande impatto sul routing.
- **Tipologia di corsia richiesta** — *Nessuno* (normale) oppure una corsia speciale: **HOV**, **No pedaggio per carpool** (HOT), **Express**, **Mezzi pubblici**, **Fast**.

### 3.2 Tipo di restrizione

Tre schede colorate, ognuna con una breve descrizione che spiega cosa fa:

- 🔴 **Transito vietato (con eventuali eccezioni)** — vieta il passaggio.
- 🟢 **Transito consentito (solo ai veicoli autorizzati)** — tutto è vietato tranne i veicoli/regole che scegli.
- 🔵 **Transito esente da pedaggio** — il tratto è a pedaggio, tranne per i veicoli/regole che scegli (con le stesse condizioni del percorso verde).

### 3.3 Veicoli (e regole)

Le categorie selezionabili sono tutte e **cinque** quelle scrivibili dal WME: **Auto private**, **Veicoli elettrici**, **Motociclette**, **Trasporto pubblico**, **Taxi**. Le categorie legacy in sola lettura già presenti in WME (es. camion, camper, ibride) non vengono alterate e non sono selezionabili per nuove restrizioni.

Il significato cambia con il tipo:

- 🔴 **Vietato:**
  - **nessuna selezione = transito vietato a TUTTI i veicoli**;
  - con uno o più veicoli selezionati, il divieto vale **solo per quelli**: gli altri restano autorizzati.
- 🟢 **Consentito** (*Chi può transitare (regole)*): definisci **una o più regole** per i veicoli autorizzati (specifici oppure **Qualsiasi veicolo** con condizioni); tutti gli altri restano vietati.
- 🔵 **Esente da pedaggio** (*Chi è esente dal pedaggio (regole)*): definisci **una o più regole** per i veicoli esenti (specifici oppure **Qualsiasi veicolo** con condizioni); gli altri pagano il pedaggio.

### 3.4 Regole e condizioni

**🟢 Transito consentito e 🔵 Transito esente da pedaggio — regole multi-riga (`OPPURE` / `E`).**
Dalla versione `4.0.7`, veicoli e condizioni sono riuniti in un'unica schermata (Passo 4) che riproduce fedelmente le regole native del WME:

- **Più regole alternative (`OPPURE`):** clicca **➕ Aggiungi un’altra regola (OPPURE)** per aggiungere quante righe vuoi (anche più righe per lo stesso tipo di veicolo, per esempio una riga per *solo 2+ occupanti* e una seconda riga separata per *solo pass*). Per togliere una riga clicca **Rimuovi regola**.
- **A chi si applica ogni riga:**
  - **Tipi di veicolo specifici** — spunta uno o più tra i 5 tipi disponibili;
  - **Qualsiasi veicolo (con condizioni)** — si applica a tutti i veicoli che soddisfano le condizioni della riga (non richiede di selezionare un singolo tipo, ma **richiede almeno una condizione attiva**).
- **Condizioni della riga (`E` — tutte richieste insieme):**
  - **Occupanti minimi:** scegli *Nessun minimo*, *Almeno 2 occupanti*, *Almeno 3 occupanti* o *Almeno 4 occupanti*.
  - **Pass:** cerca il pass digitandone il nome (elenco alfabetico del Paese del segmento) e selezionane uno o più; il pass scelto per le *Auto private* **non** vale automaticamente per i *Veicoli elettrici*.
  - **Regola sul numero di targa:** disponibile solo nei Paesi abilitati da Waze (Brasile, Colombia, Costa Rica, Ecuador, Filippine, Indonesia, Messico, Perù) con *cifra finale pari*, *dispari* o *termina con* una cifra.
- Se scegli sia pass sia occupanti (e/o targa) sulla **stessa riga**, servono **tutti insieme** (`E`).
- Se non imposti condizioni su una riga con veicoli specifici, quei veicoli sono autorizzati/esenti direttamente.

> Esempio tipico HOV: **Riga 1:** *Qualsiasi veicolo* + *Almeno 2 occupanti* **OPPURE** **Riga 2:** *Qualsiasi veicolo* + *pass* **OPPURE** **Riga 3:** *Motociclette* **OPPURE** **Riga 4:** *Taxi* **OPPURE** **Riga 5:** *Trasporto pubblico*. Oppure una sola riga con *Auto private* + *Almeno 2 occupanti* + *pass*.

**🔴 Transito vietato con Motociclette — condizioni motore (facoltative).** Resta un passaggio dedicato. Spunta *Limita il divieto in base al motore* per vietare solo alcune moto:

- **Carburante** — cilindrata in **cc**: *Tutti*, *Inferiore a (<)* o *Minore o uguale a (≤)* una soglia;
- **Completamente elettrico** — potenza in **kW**, con le stesse opzioni.

Senza condizioni motore, tutte le motociclette sono vietate.

### 3.5 Date e orari

- **Data di inizio** e **Data di fine** (entrambe facoltative):
  - senza date la restrizione è *Sempre attiva (senza scadenza)*;
  - con una data di fine potrai ricevere un avviso prima della scadenza (capitolo 9).
- **Ripeti ogni anno** — dalla versione `4.0.7`, disponibile quando sono impostate **sia** la data di inizio **sia** la data di fine (se svuoti una delle due date, l'opzione si disattiva e si azzera automaticamente). Viene considerata in modo prudente dal controllo conflitti.
- **Giorni della settimana** — con le scorciatoie *Tutti*, *Lun–Ven*, *Weekend*.
- **Fasce orarie:**
  - *Dalle* / *Alle*, oppure *Tutto il giorno*;
  - con **Aggiungi fascia oraria** puoi inserire più fasce (es. mattina e pomeriggio);
  - sono ammesse le **fasce notturne** (es. 22:00–06:00): la fascia inizia nei giorni scelti e termina il giorno successivo;
  - eventuali orari legacy di WME a una cifra (es. `6:00` o `9:00`) vengono letti e normalizzati automaticamente in `06:00` / `09:00`.
- **Imposta orari diversi per A→B e B→A** — se la restrizione vale in entrambe le direzioni, puoi dare a ciascun senso i propri orari. Il pulsante *Copia orari A→B in B→A* parte dagli stessi valori.
- **Oppure usa un calendario salvato** — scegli un calendario avanzato (capitolo 7): le fasce vengono prese da lì. Il pulsante **➕ Crea calendario avanzato** lo crea al volo senza uscire dalla procedura.
- **Informazioni aggiuntive (facoltativo)** — nota descrittiva, come il campo omonimo di WME; non cambia il routing.

Limite **SAFE20**: al massimo **20 fasce** e **20 restrizioni** per segmento, comprese quelle già presenti (ogni fascia diventa una restrizione in WME). Se lo superi, il pulsante *Avanti* resta disattivato e un messaggio spiega cosa ridurre.

### 3.6 Riepilogo e applicazione

Il riepilogo mostra una scheda colorata in linguaggio semplice (*Dove*, *Regola*, *Periodo*, giorni e orari) e il **Riepilogo Prima/Dopo**, chiuso all'apertura (clicca sul titolo o sulla freccetta ▾ per aprirlo). Il fuso orario usato per date e orari è indicato una sola volta, nel riquadro **«Verifica prima di applicare»**.

- **Prima** — le restrizioni attuali del segmento;
- **Dopo** — cosa resterà, con la nuova restrizione evidenziata;
- **Restrizioni mantenute** — le altre restrizioni restano intatte.

Per applicare:

1. Controlla l'anteprima.
2. Spunta **«Ho controllato l'anteprima Prima/Dopo e voglio applicare questa modifica in sospeso su WME.»**
3. Clicca **Applica in sospeso su WME**.

Lo script applica la modifica e la **ricontrolla subito**:

- se tutto corrisponde, compare *«Modifica applicata in sospeso su WME e verificata»*;
- se qualcosa non corrisponde, **annulla automaticamente** la modifica.

4. Guarda il segmento in WME e clicca **Salva** (oppure **Ctrl+Z** per annullare).

---

## 4. Restrizioni già presenti: modifica, elimina, elimina e ricrea

Se il segmento ha già restrizioni, lo script ti avvisa subito: *«Attenzione: restrizioni già presenti sul segmento»*.

Sotto l'avviso l'elenco mostra ogni restrizione in una **scheda compatta con banda colorata** (Rosso, Verde o Azzurro) e chip di metadati (direzione, corsia, regola, stato protetto/scaduto, date, giorni e veicoli; le regole native `FREE` con condizioni valide per tutti i veicoli compaiono come **Qualsiasi veicolo**). Ogni restrizione modificabile ha questi pulsanti:

- **Modifica guidata:**
  - apre la procedura con i valori già caricati (compresi *Ripeti ogni anno*, regole multi-riga `OPPURE`/`E` e orari legacy normalizzati a `HH:MM`);
  - la **barra unica in alto** (*Dove, Tipo, Regole* — oppure *Veicoli / Condizioni* per il Rosso — *Date e orari, Riepilogo e applica*) ti porta direttamente alla parte da cambiare e il pulsante *Indietro* riporta lo scorrimento in cima.
- **Elimina** — anteprima Prima/Dopo con pulsante di conferma **rosso** che rimuove **solo** quella restrizione, poi conferma e *Applica eliminazione in sospeso su WME*.
- **Elimina e ricrea** — rimuove la restrizione e ti guida subito a crearne una nuova al suo posto, in un'unica operazione.
- **💾 Salva come preset** — salva quella singola restrizione come preset riutilizzabile (dalla `4.0.7` è disponibile **anche** sulle restrizioni protette in sola lettura; premi **Invio** nel campo nome per salvare rapidamente).
- **Modifica nel pannello WME** — apre il pannello nativo di WME.

**Cosa non viene mai toccato:**

- le restrizioni **protette da WME** (non modificabili): sono segnate come tali e conservate intatte (resta attivo soltanto **💾 Salva come preset** per copiarle in sola lettura su altri segmenti dove hai i permessi);
- le restrizioni con dati che lo script non sa interpretare: vengono conservate come sono e vanno modificate dal pannello nativo.

**Conflitti.** Non è consentito aggiungere una nuova restrizione che si sovrappone o è in possibile conflitto con una esistente (stessa direzione, corsia e orari, o dati non verificabili). In quel caso la creazione è bloccata. Le soluzioni sono due:

- modifica o elimina prima la restrizione esistente;
- scegli una direzione, una corsia o orari separati.

---

## 5. Più segmenti insieme (fino a 20)

Seleziona fino a **20 segmenti**:

- se **nessun** segmento ha restrizioni, il pulsante mostra **Crea restrizione guidata (N segmenti)**;
- se **almeno un** segmento ha già restrizioni (o dati non leggibili), dalla `4.0.9` il pulsante mostra sempre **Modifica restrizione guidata (N segmenti)** nella barra laterale, nel pannello nativo WME e nell'intestazione del dialogo.

- La procedura è la stessa del singolo segmento. Sono proposte solo le direzioni comuni a tutti i segmenti, e l'elenco pass è disponibile solo se i segmenti sono nello stesso Paese.
- Il controllo conflitti vale per **ogni** segmento: basta un solo segmento in conflitto per bloccare l'aggiunta.
- Il limite SAFE20 vale **per ogni segmento** (massimo 20 restrizioni e 20 fasce, comprese quelle già presenti), non sulla somma: per esempio 20 fasce su 20 segmenti vanno bene. La stima *Stima SAFE20 per segmento (segmento più carico)* si aggiorna mentre compili e mostra anche il totale.
- **Applica in sospeso su WME (tutti i segmenti)** applica e verifica segmento per segmento. Se uno fallisce, **tutte** le modifiche del gruppo vengono annullate automaticamente.
- Per annullare a mano dopo il successo serve un Ctrl+Z per segmento.

**Modifica guidata multi-segmento e Hub «Restrizioni già presenti» (dalla `4.0.9`):**

- Se tutti i segmenti selezionati condividono **una sola** restrizione modificabile e caricabile, si apre subito la procedura **Modifica guidata** con tutte le opzioni già attive (più i pulsanti rapidi *Elimina questa restrizione* e *+ Aggiungi nuova restrizione*).
- Se ci sono **2 o più restrizioni**, differenze tra segmenti, duplicati sullo stesso segmento o righe protette (`editable: false`), si apre l'**Hub «Restrizioni già presenti»** con schede raggruppate (badge comune/parziale), *Modifica su N segmenti* / *Modifica su #id*, *Elimina e ricrea*, *Elimina* mirata (che lascia intatte le altre restrizioni e le righe protette), *+ Aggiungi nuova restrizione* ed *Elimina modificabili (X)*. I duplicati identici sullo stesso segmento in modalità multi-segmento restano bloccati per sicurezza.

**Eliminazione in blocco.** Con più segmenti selezionati, il pulsante **🗑 Elimina restrizioni modificabili** rimuove le restrizioni modificabili su tutti i segmenti. Mostra prima un riepilogo con le restrizioni da rimuovere e quelle protette che restano; l'eliminazione avviene in sospeso.

### 5.1 Copia / Incolla rapido ed eliminazione rapida

Dalla versione `4.0.8`, puoi copiare le restrizioni in memoria di sessione (senza dover prima creare un preset) e applicarle o eliminarle velocemente su 1–20 segmenti:

- **Copia:** clicca **📋 Copia** nella barra compatta sotto *Crea/Modifica restrizione guidata*, nella sezione laterale **📋 Copia / Incolla rapido**, sulla singola riga di una restrizione esistente, oppure premi **`Alt+Shift+C`**. La copia funziona anche da **segmenti in sola lettura e restrizioni protette (`editable: false`)**, normalizza automaticamente eventuali orari legacy (`6:00` → `06:00`) e conserva le condizioni motore delle moto (cc/kW).
- **4 modalità di incolla controllate (con anteprima Prima/Dopo):** *Sostituisci A→B*, *Sostituisci B→A*, *Sostituisci tutto (Esatto)* e *Aggiungi (Unisci)*. Puoi cambiare modalità direttamente dentro il dialogo di anteprima, controllare il limite SAFE20 e confermare con la casella obbligatoria. I cloni simmetrici `A→B` + `B→A` vengono deduplicati automaticamente; regole sovrapposte miste, conflitti `BOTH`, sovrapposizioni in *Aggiungi*, direzioni non disponibili sui sensi unici, regole `TOLL` su strade a pedaggio globale e righe di destinazione `editable: false` restano bloccate per sicurezza.
- **Ispettore tabellare stile WME e Salva come preset:** la sezione **📋 Copia / Incolla rapido** mostra le regole copiate in una tabella scorrevole (`VIETATO`, `CONSENTITO`, `NO PEDAGGIO`) coerente con i temi Chiaro/Scuro/Nero assoluto/WME Studio in tutte le 7 lingue. Per privacy non mostra mai ID pass, codici targa, JSON motore grezzi o log in console. Clicca **Salva appunti come preset** per conservare gli appunti in modo permanente tra i preset locali.
- **Scorciatoie da tastiera:** **`Alt+Shift+C`** (Copia), **`Alt+Shift+V`** (anteprima *Sostituisci A→B*), **`Alt+Shift+B`** (anteprima *Sostituisci B→A*). Le scorciatoie vengono ignorate mentre scrivi in un campo di testo o quando un dialogo è aperto.
- **Eliminazione rapida direzionale:** clicca **🗑 Svuota…** nella barra compatta o **🗑 Elimina restrizioni modificabili** nel pannello laterale (disponibile sia su **1 segmento** sia su 2–20 segmenti). Quando sono presenti direzioni miste, nell'anteprima puoi scegliere *Tutte le direzioni*, *Solo A→B* o *Solo B→A*; le restrizioni protette e la direzione opposta restano intatte.

---

## 6. Preset locali

Un preset è una configurazione di restrizioni salvata nel browser, da riapplicare **identica (1:1)** con un clic su 1–20 segmenti (incluse regole multi-riga `OPPURE`/`E`, *Qualsiasi veicolo*, tutti i 5 tipi di veicolo, esenzioni pedaggio con condizioni e *Ripeti ogni anno*).

**Creare un preset:**
- **Salva dal segmento** — seleziona un solo segmento che ha restrizioni, scrivi un nome e salva: vengono salvate tutte le sue restrizioni (dalla `4.0.7` funziona anche su **segmenti in sola lettura** e normalizza automaticamente eventuali orari legacy come `6:00` → `06:00`);
- **💾 Salva come preset** — dall'elenco delle restrizioni esistenti, salva una singola restrizione (disponibile anche su righe protette `editable: false`);
- **Salva questa configurazione come preset locale** — nel riepilogo della procedura guidata, scrivi un nome e clicca *Salva preset*.

**Usare un preset:**
1. Seleziona uno o più segmenti su cui hai i permessi di modifica.
2. Scegli il preset dall'elenco e clicca **Anteprima e applica** (lo stesso elenco compare anche al primo passaggio di *Crea restrizione guidata*, capitolo 3.1).
3. Controlla l'anteprima, conferma e applica in sospeso, poi **Salva** in WME.

Sui sensi unici la direzione viene **invertita automaticamente** (A→B ↔ B→A) quando serve, con un avviso. Se il preset è in conflitto con restrizioni già presenti (anche in modo prudente per preset con **Ripeti ogni anno** o giorni alternati sulla stessa direzione e corsia), l'applicazione è bloccata. I preset salvati da segmenti in sola lettura richiedono comunque i permessi di modifica sul segmento di destinazione quando vengono applicati.

**Gestione:** *Rinomina* ed *Elimina*. A un preset si può **collegare un calendario avanzato** (capitolo 7): applicando il preset, le date e gli orari vengono presi dal calendario.

⚠️ I preset sono salvati **solo nel browser in uso**: se cancelli i dati di navigazione, cambi browser o PC, possono andare persi. Finché non sono salvati sul Foglio Google la sezione lo ricorda con un avviso. Per proteggerli:
- esporta regolarmente il **Backup JSON** (capitolo 8);
- oppure, dalla versione 4.0.3, attiva il **salvataggio automatico dei preset sul Foglio Google** (capitolo 9.4). Quando è attivo, la sezione mostra *«Salvataggio automatico dei preset sul Foglio Google attivo»* con l'ora dell'ultimo salvataggio e il pulsante **Salva ora sul Foglio**.

---

## 7. Calendari avanzati

Un calendario avanzato descrive *quando* una restrizione è attiva, anche in casi complessi:
- festività nazionali o regionali;
- vacanze scolastiche;
- feste patronali;
- mercati del 2° lunedì del mese;
- Pasqua.

Lo script lo trasforma automaticamente nelle fasce orarie di WME, al massimo 20.

### 7.1 Creare un calendario: la procedura in 6 passaggi

Nella sezione **Calendari avanzati** clicca **Nuovo calendario**. Puoi farlo anche dallo step *Date e orari* della procedura, con **➕ Crea calendario avanzato**.

La barra **«Passo X di 6»** mostra a che punto sei. *Avanti* resta disattivato finché il passaggio non è completo, e sotto i pulsanti è scritto cosa manca.

**Passo 1 — Tipo: «Quando deve essere attiva la restrizione?»**

| Scelta | Esempi | Cosa prepara |
|---|---|---|
| **Ogni settimana, in giorni e orari fissi** | ZTL lun–ven 8–18, scuole, mercati settimanali | Fasce settimanali |
| **Solo nei giorni festivi** | Chiusura al traffico a Natale, Pasqua e nelle festività | Festività attive, tutti i giorni tutto il giorno |
| **In date ricorrenti speciali** | Mercato il 2° lunedì del mese, il giorno 15, Pasqua | Una ricorrenza di esempio da adattare |

**Passo 2 — Nome e periodo**
- **Nome del calendario:** usa un nome riconoscibile, es. *ZTL Centro*, *Mercato rionale*.
- **Limita a un intervallo di date preciso:**
  - data di inizio e di fine; con una data di fine riceverai un avviso prima della scadenza;
  - per *Solo nei giorni festivi* le date sono obbligatorie.
- **Ripeti ogni anno** — solo per il tipo settimanale.
- **Fuso orario (avanzato)** — di norma non serve cambiarlo (es. `Europe/Rome`).

**Passo 3 — Giorni e orari** (tipo settimanale e festivo)
- Ogni fascia ha i suoi giorni (*Tutti*, *Lun–Ven*, *Weekend* o singoli giorni) e l'orario *Dalle/Alle* oppure *Tutto il giorno*.
- Con **Aggiungi fascia oraria** inserisci più fasce, ad esempio mattina e pomeriggio.
- Nel tipo *Solo nei giorni festivi* questo passaggio viene **dopo** le festività. Il pulsante **Tutti i giorni · Tutto il giorno** imposta la scelta più comune.
- Le fasce valgono solo per le festività che cadono nei giorni scelti: ad esempio *Lun–Ven* = solo festivi infrasettimanali.

**Passo 3 — Ricorrenze** (tipo «date ricorrenti speciali»)

Aggiungi una o più ricorrenze con **+ Ricorrenza**:

| Ricorrenza | Esempio |
|---|---|
| *Mensile: N-esimo giorno della settimana* | 2° lunedì del mese, ultima domenica |
| *Mensile: giorno del mese (1–31)* | il 15 di ogni mese |
| *Annuale: N-esimo giorno della settimana* | 1ª domenica di maggio |
| *Pasqua (± giorni)* | Pasqua = 0, Pasquetta = +1 |

- Per le ricorrenze mensili indica il **mese iniziale** (AAAA-MM) e il **numero di mesi** (1–20).
- Per quelle annuali e per Pasqua indica gli **anni**.

**Passo 4 — Festività**
- Scegli il **Paese** (codice ISO, es. `IT`). L'elenco propone 249 Paesi con autocompletamento.
- Facoltativamente scegli la **Regione** (es. `IT-25`) e la località.
- Clicca **Carica festività**: le festività del periodo vengono scaricate da Nager.Holidays e salvate nel calendario, quindi non serve riscaricarle.
- **Tipo settimanale o speciale:** spunta **Escludi le festività pubbliche** se nei giorni festivi la restrizione **non** deve essere attiva.
- **Tipo «Solo nei giorni festivi»:** le festività caricate sono gli **unici** giorni attivi. Le festività consecutive, come Pasqua + Pasquetta o 25–26 dicembre, diventano una sola fascia.
- Se cambi Paese, Regione o periodo dopo il caricamento, lo script ti chiede di ricaricare le festività.

**Passo 5 — Esclusioni** (facoltativo)
- **Periodi esclusi personalizzati** (*+ Esclusione*): ad esempio vacanze scolastiche o ferie, con un motivo. In questi periodi la restrizione **non** è attiva, qualunque sia il tipo.
- **Festività locali annuali** (*+ Festa locale*), ad esempio il Santo Patrono:
  - nei tipi settimanale e speciale sono escluse come le altre festività;
  - nel tipo *Solo nei giorni festivi* si **aggiungono** ai giorni attivi.
- **Date speciali aggiuntive (avanzato)**: puoi aggiungere ricorrenze anche a un calendario settimanale.

**Passo 6 — Riepilogo**
- Una scheda riassume:
  - **Tipo**;
  - **Periodo**;
  - **Giorni e orari** (o *Ricorrenze*);
  - **Festività** (*Non usate*, *Escluse (IT, n giorni)* oppure *Solo nei giorni festivi (IT, n giorni)*);
  - **Esclusioni**.
- Sotto c'è l'**Anteprima fasce generate (SAFE20)**, con l'elenco delle fasce che verranno create in WME.
- Clicca **Salva calendario**. Il calendario è salvato nel browser.

### 7.2 Usare un calendario

- **Nella procedura guidata:** allo step *Date e orari* scegli il calendario in **Oppure usa un calendario salvato**.
- **Applica solo calendario:**
  - seleziona uno o più segmenti, scegli il calendario e clicca il pulsante;
  - vengono aggiornate **solo date e orari** delle restrizioni modificabili già presenti, lasciando intatti veicoli e condizioni;
  - prima di applicare compare un'anteprima.
- **Collega al preset / Scollega dal preset:** il preset selezionato userà le date e gli orari del calendario.

### 7.3 Modificare, rinnovare, eliminare

- **Modifica:**
  - apre il calendario direttamente sul **Riepilogo**;
  - con la barra dei passaggi vai alla parte da cambiare;
  - **Salva calendario** è disponibile in ogni passaggio.
- **Rinnova:**
  - per i calendari con ricorrenze mensili, prepara la finestra dei mesi successivi;
  - lo stesso fa **🔄 Prepara rinnovo mensile** nello step *Date e orari*.
- **Elimina:** gli eventuali preset collegati vengono scollegati.
- **Avvisi di scadenza:** i calendari scaduti o in scadenza compaiono nella sezione con l'etichetta *Scaduto* / *In scadenza* e nelle notifiche (capitolo 9).

⚠️ Anche i calendari sono salvati **solo nel browser in uso**: se cancelli i dati di navigazione, cambi browser o PC, possono andare persi. Finché non sono salvati sul Foglio Google la sezione lo ricorda con un avviso. Per proteggerli:
- esporta regolarmente il **Backup JSON** (capitolo 8);
- oppure, dalla versione 4.0.3, attiva il **salvataggio automatico dei calendari sul Foglio Google** (capitolo 9.4). Quando è attivo, la sezione mostra *«Salvataggio automatico dei calendari sul Foglio Google attivo»* con l'ora dell'ultimo salvataggio e il pulsante **Salva ora sul Foglio**.

---

## 8. Backup JSON

⚠️ Preset e calendari sono salvati **solo nel browser**: senza un backup possono andare persi se cancelli i dati di navigazione o cambi browser o PC. La sezione lo ricorda con un avviso, che indica solo ciò che non è salvato sul Foglio Google e sparisce quando preset e calendari sono entrambi salvati lì. In alternativa o in aggiunta puoi attivare il salvataggio automatico sul Foglio Google (capitolo 9.4).

Nella sezione **Backup JSON**:

- **⬇️ Esporta JSON** — scarica il file `wme-restrictions-calendars.json` con **tutti** i preset e i calendari.
- **⬆️ Importa JSON:**
  - ricarica un backup;
  - gli elementi con lo stesso nome o ID vengono sovrascritti, gli altri restano intatti;
  - se il file contiene dati non validi l'importazione viene annullata **senza modifiche**.

Il backup è compatibile con quelli della versione 3.2.0.

⚠️ Un calendario *Solo nei giorni festivi* importato in una versione precedente alla 4.0.1 verrebbe letto come *escludi festività*.

Usalo per:
- conservare una copia di sicurezza prima di un aggiornamento;
- spostare preset e calendari su un altro browser o PC;
- condividerli con altri editor.

---

## 9. Scadenze, notifiche e Foglio Google

La sezione **Scadenze e Foglio Google** tiene traccia delle restrizioni con una **data di fine**.

### 9.1 Registro delle scadenze

- Le restrizioni create con la procedura guidata e una data di fine vengono registrate da sole. Restano *In attesa di Salva in WME* finché non clicchi **Salva** in WME.
- **Traccia dal segmento** aggiunge al registro le restrizioni con data di fine già presenti sul segmento selezionato.
- Per ogni voce ci sono i pulsanti **Vai al segmento**, **Aggiornata** (segna come rinnovata) e **Rimuovi**.
- Il pulsante **🔄 Aggiorna notifiche ora** ricalcola gli avvisi.

### 9.2 Notifiche in WME

Gli avvisi arrivano di default **30 giorni** prima della scadenza; il valore si cambia da 1 a 180 giorni.

- Compaiono nella **campanella delle notifiche di WME**, con un messaggio a comparsa, tramite *WME Alert System*.
- Se la campanella non è disponibile compare una scheda interna.
- Le scadenze vicine vengono raggruppate per **zona**.
- Cliccando **Aggiorna** nella notifica:
  1. la mappa si sposta sui segmenti;
  2. i segmenti vengono selezionati;
  3. si apre subito la schermata per rinnovarli: date e orari, oppure il calendario.
- Finita una zona, un pulsante porta alla **zona successiva**.

### 9.3 Foglio Google (facoltativo)

Le scadenze funzionano già nel browser. Il Foglio Google serve solo come backup e per sincronizzarle tra più PC.

1. Clicca **Configura Foglio Google**.
2. Apri un nuovo Foglio Google → *Estensioni → Apps Script*.
3. Clicca **Copia codice Apps Script** e incollalo nell'editor di Apps Script. Il codice include già la tua chiave personale di sicurezza.
4. *Esegui deployment → Nuovo deployment → App web*, con accesso *Chiunque*, e copia l'URL che termina con `/exec`.
5. Incolla l'URL nello script e clicca **Verifica e salva**.

Da quel momento **Sincronizza ora** invia le scadenze confermate e scarica quelle inserite da altri browser (sincronizzando in sequenza anche preset e calendari se abilitati). Mentre l'operazione è attiva, il pulsante mostra **«in corso…»** e al termine compare un riquadro evidenziato subito sotto i pulsanti con l'esito e l'orario esatto al secondo (`HH:MM:SS`). Con **Scollega Foglio Google** torni al solo archivio locale.

> Non condividere mai l'URL del tuo Foglio, la chiave di sicurezza, i numeri di targa o gli identificativi dei pass quando chiedi aiuto o segnali un problema.

### 9.4 Salvataggio automatico di preset e calendari sul Foglio Google (facoltativo, dalla versione 4.0.3)

Lo stesso Foglio Google delle scadenze può conservare anche i **preset**, in un foglio separato chiamato **«Preset»**, e i **calendari avanzati**, in un foglio separato chiamato **«Calendari»**. Le due opzioni sono indipendenti.

1. Apri **Configura Foglio Google** e spunta una o entrambe le caselle:
   - **Salva automaticamente anche i preset nel foglio «Preset» di questo Foglio Google**;
   - **Salva automaticamente anche i calendari avanzati nel foglio «Calendari» di questo Foglio Google**.
2. **Se avevi già collegato il Foglio con una versione precedente** (con la `4.0.4` o precedenti, oppure con una versione Alpha precedente alla `4.0.10-alpha.1`), aggiorna il codice Apps Script (dalla `4.0.5` protegge le date delle scadenze come testo, evita apostrofi doppi su `Preset`/`Calendari` e blocca le scritture simultanee):
   - clicca **Copia codice Apps Script** e incollalo nell'editor di Apps Script al posto del codice precedente;
   - *Esegui deployment → Gestisci deployment → Modifica (matita) → Versione: Nuova versione → Esegui deployment*;
   - l'URL resta lo stesso: non serve cambiarlo nello script.
3. Clicca **Verifica e salva**.

Come funziona (uguale per preset e calendari):
- ogni preset o calendario creato, modificato, rinominato o eliminato viene salvato sul Foglio pochi secondi dopo;
- all'apertura di WME lo script scarica dal Foglio gli elementi creati o modificati su altri browser collegati allo stesso Foglio;
- se lo stesso elemento è stato cambiato in due browser, vince la modifica più recente;
- alla **prima attivazione** su un browser, se sul Foglio esiste già un preset con lo stesso nome (o un calendario con lo stesso identificativo), vale la copia del Foglio;
- **Sincronizza ora** (sezione Scadenze) e **Salva ora sul Foglio** (sezioni Preset e Calendari avanzati) forzano un salvataggio immediato con stato **«in corso…»** e conferma finale evidenziata con orario al secondo (`HH:MM:SS`);
- un preset o calendario troppo grande per una cella del Foglio resta solo nel browser e viene segnalato.

Se il codice Apps Script è di una versione precedente, compare un messaggio che chiede di aggiornarlo: le scadenze continuano a funzionare.

> I fogli «Preset» e «Calendari» contengono i dati completi, compresi eventuali pass e regole sulle targhe: non condividerli. Il Backup JSON resta utile come copia di sicurezza da conservare a parte.

---

## 10. Tema chiaro/scuro e WME Studio

- Lo script segue il **tema di WME**, non quello del sistema operativo:
  - con WME chiaro è chiaro;
  - con uno script di tema scuro (es. *WME Dark Mode*) o con un tema scuro di WME diventa scuro;
  - il cambio avviene subito, senza ricaricare la pagina.
- **WME Studio** è supportato ufficialmente:
  - nome e icona nella barra degli script;
  - temi Chiaro, Scuro e Full Black;
  - colori e angoli di Studio;
  - movimento ridotto e modalità fluttuante.

---

## 11. Limiti di sicurezza e messaggi di blocco

Lo script preferisce **bloccare** piuttosto che rischiare di rovinare dati esistenti. I blocchi più comuni:

| Messaggio | Cosa fare |
|---|---|
| *Creazione aggiuntiva bloccata: possibile conflitto / sovrapposizione* | Modifica o elimina prima la restrizione esistente, oppure scegli direzione, corsia o orari separati. |
| *Impossibile leggere le restrizioni esistenti da WME* | Controlla nel pannello nativo; ricarica WME se serve. |
| *Limite SAFE20 superato* | Riduci fasce orarie o ricorrenze (max 20 restrizioni e 20 fasce per segmento, comprese quelle già presenti) oppure i segmenti selezionati (max 20). |
| *Permessi insufficienti sul segmento* | Il tuo livello non consente di modificare quel segmento. |
| *Tipo di strada non percorribile* | Le restrizioni veicolari non si applicano a quel tipo di strada. |
| *Questa strada è già impostata «a pedaggio» per tutti i veicoli* | Le esenzioni 🔵 non si possono aggiungere finché è attiva l'opzione globale *Strada a pedaggio* nel pannello WME. |
| *Le regole sul numero di targa non sono abilitate nel Paese di questo segmento* | Le targhe funzionano solo negli 8 Paesi abilitati da Waze. |
| *Con «Qualsiasi veicolo» devi impostare almeno una condizione (occupanti, pass o targa).* | Sulla riga *Qualsiasi veicolo* scegli almeno una condizione (occupanti 2+/3+/4+, pass o targa), oppure passa a *Tipi di veicolo specifici*. |
| *La selezione è cambiata. Chiudi e riapri la procedura.* | Hai cambiato segmento o le restrizioni sono cambiate: riapri la procedura. |
| *Discrepanza o errore dopo l'applicazione: la modifica è stata annullata automaticamente* | Nessun danno: la modifica è stata ritirata. Riprova o usa il pannello nativo. |

**Garanzie:**
- nessun salvataggio automatico su Waze;
- nessuna modifica all'opzione globale *Strada a pedaggio*;
- le restrizioni protette e quelle non interpretabili non vengono mai alterate.

---

## 12. Domande frequenti e soluzione dei problemi

**Ho applicato la restrizione ma su Waze non c'è.**
È in sospeso: clicca **Salva** in WME.

**Voglio annullare quello che ho appena applicato.**
Premi **Ctrl+Z** in WME prima di salvare: una volta per segmento.

**Il pulsante *Avanti* è grigio.**
Sotto i pulsanti è scritto cosa manca. Ad esempio: nessun veicolo scelto nel verde o nell'azzurro, *Qualsiasi veicolo* senza alcuna condizione attiva, date invertite, fascia senza giorni, festività non caricate.

**Posso mettere occupanti minimi e pass come due regole separate (oppure insieme)?**
Sì, in entrambi i modi:
- **Insieme (servono entrambi, `E`):** seleziona sia *occupanti* sia *pass* sulla **stessa riga**.
- **Separati (basta uno dei due, `OPPURE`):** clicca **➕ Aggiungi un’altra regola (OPPURE)** e metti *occupanti* nella Riga 1 e *pass* nella Riga 2 (anche con lo stesso tipo di veicolo o con *Qualsiasi veicolo*).

**Posso salvare un preset da un segmento in sola lettura e applicarlo altrove?**
Sì: dalla `4.0.7` sia **Salva dal segmento** sia **💾 Salva come preset** sulla singola riga restano disponibili anche su segmenti senza permessi o restrizioni protette (`editable: false`), e copiano esattamente tutte le regole. Quando poi lo applichi, ti serviranno comunque i permessi di modifica sul segmento di destinazione.

**Cosa succede con le vecchie restrizioni WME che mostrano orari come `6:00` o `9:00`?**
Dalla `4.0.7` lo script legge e normalizza automaticamente gli orari a una cifra in `06:00` / `09:00`, così puoi salvarle come preset, modificarle e verificarle senza falsi avvisi *«Validità da verificare nel pannello WME»* o blocchi *«Struttura da verificare»*.

**I pulsanti guidati (Crea/Modifica/Elimina/Applica) sono disabilitati e attenuati.**
Significa che non hai i permessi di modifica su uno o più segmenti selezionati (lo script mostra anche un avviso sopra i pulsanti). Puoi comunque consultare le restrizioni presenti ed esportare/salvare un preset dal segmento (*Salva come preset* / *Salva dal segmento*).

***Carica festività* non funziona.**
Autorizza `nagerholidays.com` in Tampermonkey e controlla la connessione.

**Non vedo il pass che cerco.**
L'elenco dei pass viene letto in tempo reale da WME per il Paese del segmento selezionato (non c'è alcuna lista fissa nello script): eventuali nuovi pass aggiunti in WME compaiono automaticamente appena WME carica i dati aggiornati del Paese. Se un pass non compare, verifica nel pannello nativo di WME.

**Compare l'avviso «Memoria locale del browser piena».**
Lo spazio `localStorage` del browser per WME è esaurito: esporta subito un **Backup JSON**, elimina preset, calendari o vecchie scadenze non più necessari, oppure libera spazio nelle impostazioni del sito nel browser.

**Posso cambiare le soglie cc/kW di una moto esistente?**
Sì: apri la restrizione con **Modifica guidata**, vai allo step *Condizioni*, spunta *Limita il divieto in base al motore* e inserisci le nuove soglie. Se lasci la casella vuota, le condizioni motore esistenti vengono **conservate** così come sono.

**Ho cambiato PC o browser e non vedo preset e calendari.**
Sono salvati nel browser: esporta il **Backup JSON** dal vecchio browser e importalo nel nuovo.

**Come segnalo un problema?**
Apri una segnalazione su <https://github.com/1cman/wme-restriction-manager/issues/new/choose>. Indica:
- la versione dello script;
- WME Standard o Beta;
- browser e Tampermonkey;
- i passaggi per riprodurre il problema;
- cosa ti aspettavi.

Non includere targhe, identificativi dei pass, URL del Foglio Google o chiavi.
