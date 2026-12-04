// ==UserScript==
// @name         Restriction Manager 4.0 RC
// @namespace    https://github.com/1cman/wme-restriction-manager/alpha
// @version      4.0.3-alpha.1
// @description  Guided segment and lane restrictions for Waze Map Editor (4.0.3-alpha.1: optional automatic preset backup on the personal Google Sheet, step-by-step Advanced Calendar wizard, "holidays only" calendars, one-time "updated" notice in the WME bell, official WME Studio integration, Light/Dark/Full Black theme fix, unified "Where it applies" wizard + progress bar, clean human-readable summary, multi-segment SAFE20 + bulk delete, separate A->B/B->A schedules, local presets & single-restriction save, advanced calendars with ISO country/region autocomplete & monthly recurrences, JSON backup compatible with 3.2.0, license plates in the 8 Waze-enabled countries, expiration tracker + optional Google Sheets sync, native WME bell notifications & snackbar via WME Alert System, manual Save). Separate from stable until promoted.
// @icon         data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%2064%2064%27%20width%3D%2764%27%20height%3D%2764%27%3E%3Crect%20width%3D%2764%27%20height%3D%2764%27%20rx%3D%2714%27%20fill%3D%27%231e293b%27/%3E%3Ccircle%20cx%3D%2732%27%20cy%3D%2732%27%20r%3D%2720%27%20fill%3D%27%23ffffff%27%20stroke%3D%27%23dc2626%27%20stroke-width%3D%276%27/%3E%3Crect%20x%3D%2720%27%20y%3D%2728%27%20width%3D%2724%27%20height%3D%278%27%20rx%3D%274%27%20fill%3D%27%23dc2626%27/%3E%3Ccircle%20cx%3D%2750%27%20cy%3D%2750%27%20r%3D%278%27%20fill%3D%27%2316a34a%27%20stroke%3D%27%231e293b%27%20stroke-width%3D%272%27/%3E%3C/svg%3E
// @match        https://www.waze.com/editor*
// @match        https://www.waze.com/*/editor*
// @match        https://beta.waze.com/editor*
// @match        https://beta.waze.com/*/editor*
// @exclude      https://www.waze.com/editor/sdk/*
// @exclude      https://beta.waze.com/editor/sdk/*
// @exclude      https://www.waze.com/*/editor/sdk/*
// @exclude      https://beta.waze.com/*/editor/sdk/*
// @require      https://update.greasyfork.org/scripts/602363/1986340/WME%20Alert%20System.js
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        unsafeWindow
// @connect      nagerholidays.com
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @run-at       document-idle
// @license      GPL-3.0-or-later
// ==/UserScript==
// Licensed under GNU General Public License v3.0 or later (GPL-3.0-or-later).
// Integrates WME Alert System (https://github.com/LuanTavares127/WME-Alert-System, GPL-3.0).

(function () {
    "use strict";
    const VERSION = "4.0.3-alpha.1";
    const ID = "rm-guided-alpha";
    const STUDIO_ICON_URL = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%2064%2064%27%20width%3D%2764%27%20height%3D%2764%27%3E%3Crect%20width%3D%2764%27%20height%3D%2764%27%20rx%3D%2714%27%20fill%3D%27%231e293b%27/%3E%3Ccircle%20cx%3D%2732%27%20cy%3D%2732%27%20r%3D%2720%27%20fill%3D%27%23ffffff%27%20stroke%3D%27%23dc2626%27%20stroke-width%3D%276%27/%3E%3Crect%20x%3D%2720%27%20y%3D%2728%27%20width%3D%2724%27%20height%3D%278%27%20rx%3D%274%27%20fill%3D%27%23dc2626%27/%3E%3Ccircle%20cx%3D%2750%27%20cy%3D%2750%27%20r%3D%278%27%20fill%3D%27%2316a34a%27%20stroke%3D%27%231e293b%27%20stroke-width%3D%272%27/%3E%3C/svg%3E";
    const PRESET_STORAGE_PREFIX = "rtmgr:";
    const PRESET_FORMAT_VERSION = 5;
    const PRESET_DIR = Object.freeze({ A_TO_B:"A_TO_B", B_TO_A:"B_TO_A", TWO_WAY:"TWO_WAY", UNKNOWN:"UNKNOWN" });
    const CAL_STORAGE_PREFIX = "rmcal:";
    const BACKUP_VERSION = 1;
    const BACKUP_FILENAME = "wme-restrictions-calendars.json";
    const HOLIDAY_API = "https://nagerholidays.com/api/v4/Holidays";
    const MAX_SPECIAL_YEARS = 5;
    const MAX_EXCLUSION_DAYS = 1830;
    const MAX_CUSTOM_EXCLUSIONS = 25;
    const MAX_LOCAL_ANNUAL_HOLIDAYS = 25;
    const MAX_SPECIAL_OCCURRENCES = 20;
    const MAX_MONTHLY_MONTHS = 20;
    const EXPIRY_WARNING_DAYS = 30;
    const EXPIRY_STORAGE_KEY = "rmexp:entries";
    const EXPIRY_CONFIG_KEY = "rmexp:config";
    const PRESET_SYNC_META_KEY = "rmpreset:sync";
    const PRESET_SHEET_CELL_LIMIT = 45000;
    const EXPIRY_STATUSES = Object.freeze(["PENDING_SAVE", "ACTIVE", "DONE"]);
    const EXPIRY_SHEET_COLUMNS = Object.freeze([
        "entryId","segmentId","permalink","streetCity","country",
        "summary","calendarName","expirationDate","status","updatedAt","note"
    ]);
    const WAS_MAX_NOTIFICATIONS = 15;
    const WAS_UPDATE_ACTION = "rm-expiry-update";
    // 4.0.1: one-time "Restriction Manager updated" notice (bell + snackbar via WME Alert System, sidebar fallback).
    const WAS_RELEASE_ACTION = "rm-release-notes";
    const RELEASE_NOTICE_ID_PREFIX = "rm-release-";
    // Must equal the X.Y.Z of VERSION: the update_highlights text describes this release (enforced by tests).
    const UPDATE_HIGHLIGHTS_VERSION = "4.0.3";
    const LAST_SEEN_VERSION_KEY = "rmver:lastSeen";
    const REPO_URL = "https://github.com/1cman/wme-restriction-manager";
    // Design vocabulary only: these are NOT SDK enum values or country permissions.
    const SCOPES = ["left", "center", "right", "segment"];
    const LANES = ["lane_none", "express", "fast", "hov", "public_transport", "carpool_toll_free"];
    // Published SDK scope names (live-verified: WHOLE_SEGMENT=1, LEFT_LANE=2, MIDDLE_LANE=3, RIGHT_LANE=4).
    const LANE_SCOPE_CANDIDATES = Object.freeze({
        segment:"WHOLE_SEGMENT",left:"LEFT_LANE",
        center:"MIDDLE_LANE",right:"RIGHT_LANE"
    });
    // Live-verified 1-to-1 mapping between Step 2 UI labels and public SDK RestrictionSegmentLaneType
    // (confirmed live in WME: HOV=1, HOT=2, EXPRESS=3, BUS=4, FAST=5).
    const LANE_TYPE_TO_SDK = Object.freeze({
        lane_none:null,express:"EXPRESS",fast:"FAST",
        hov:"HOV",public_transport:"BUS",carpool_toll_free:"HOT"
    });
    const LANE_TYPE_FROM_SDK = Object.freeze({
        EXPRESS:"express",FAST:"fast",HOV:"hov",
        BUS:"public_transport",HOT:"carpool_toll_free"
    });
    const SDK_LANE_TYPES = Object.freeze(["HOV","HOT","EXPRESS","BUS","FAST"]);
    // Array indexes mirror the internal codes observed in the WME v2.382-8
    // Standard and Beta SDK readers. Used only to compare existing rows.
    const INTERNAL_LANE_SCOPES = Object.freeze(["NONE","WHOLE_SEGMENT","LEFT_LANE","MIDDLE_LANE","RIGHT_LANE"]);
    const INTERNAL_LANE_TYPES = Object.freeze([null,"HOV","HOT","EXPRESS","BUS","FAST"]);
    // Editor-requested wizard shortlist (NOT the complete SDK catalogue).
    // These four categories are the ONLY selectable types in new restriction drafts.
    // This does not imply other SDK types never exist in WME or client routing.
    // Local WME eligibility remains unverified until live validation.
    // Wizard intents are deliberately separate from SDK defaultType enums.
    // "ALLOWED" is an editor intent, NOT an SDK RESTRICTION_TYPE.
    const RESTRICTION_TYPES = ["BLOCKED", "ALLOWED", "TOLL"];
    const WEEKDAYS = ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"];
    const MAX_DRAFT_TIME_FRAMES = 20; // Phase 6A SAFE20 operational guardrail.
    // Wizard UI identifiers mapped to live-verified WME internal engineCapacities enums
    // observed directly in WME (GAS/ELECTRIC; ANY/LESS_THAN/LESS_THAN_OR_EQUAL; vehicleType MOTORCYCLE).
    const MOTOR_ENGINE_TYPES = ["FUEL","ELECTRIC"];
    const MOTOR_COMPARATORS = ["ALL","LT","LTE"];
    const WME_MOTOR_ENGINE_TO_INTERNAL = Object.freeze({FUEL:"GAS",ELECTRIC:"ELECTRIC"});
    const WME_MOTOR_ENGINE_FROM_INTERNAL = Object.freeze({GAS:"FUEL",ELECTRIC:"ELECTRIC"});
    const WME_MOTOR_OP_TO_INTERNAL = Object.freeze({ALL:"ANY",LT:"LESS_THAN",LTE:"LESS_THAN_OR_EQUAL"});
    const WME_MOTOR_OP_FROM_INTERNAL = Object.freeze({ANY:"ALL",LESS_THAN:"LT",LESS_THAN_OR_EQUAL:"LTE"});
    // BLOCKED without selected types = all blocked. With selected types, default
    // changes to FREE, with explicit BLOCKED rules for the targeted types.
    const DEFAULT_TYPES = Object.freeze({BLOCKED:"BLOCKED",ALLOWED:"BLOCKED",TOLL:"TOLL"});
    const VEHICLE_TYPES = Object.freeze(["PRIVATE", "EV", "MOTORCYCLE", "TAXI"]);
    // The published write contract includes types beyond the wizard shortlist.
    const SDK_ADDABLE_VEHICLE_TYPES = ["PRIVATE","EV","MOTORCYCLE","TAXI","PUBLIC_TRANSPORTATION"];
    const SDK_MIN_PASSENGERS = [0,2,3,4];
    const LICENSE_PLATE_RULES = Object.freeze([
        "ENDS_WITH_EVEN","ENDS_WITH_ODD",
        "ENDS_WITH_0","ENDS_WITH_1","ENDS_WITH_2","ENDS_WITH_3","ENDS_WITH_4",
        "ENDS_WITH_5","ENDS_WITH_6","ENDS_WITH_7","ENDS_WITH_8","ENDS_WITH_9"
    ]);
    // 8 countries where Waze supports license-plate-based restrictions:
    // Brazil, Colombia, Costa Rica, Ecuador, Philippines, Indonesia, Mexico, Peru.
    const LICENSE_PLATE_COUNTRIES = Object.freeze(["BR","CO","CR","EC","PH","ID","MX","PE"]);
    const LICENSE_PLATE_COUNTRY_NAMES = Object.freeze([
        "brazil","brasil","colombia","costa rica","ecuador",
        "philippines","filippine","filipinas","philippinen",
        "indonesia","indonesie","indonesien",
        "mexico","messico","mexique","mexiko","peru","perou"
    ]);
    const SDK_TIME_FRAME_FIELDS = ["startDate","endDate","fromTime","toTime","weekdays","timeZone",
        "repeatYearly","dayAlternation"];
    const SDK_RESTRICTION_FIELDS = ["defaultType","description","direction","laneScope","laneType",
        "timeFrames","vehicleRules","disposition","driveProfiles","editable","isExpired"];
    const SDK_VEHICLE_RULE_FIELDS = ["licensePlateRule","licensePlateNumber","minPassengers",
        "numPassengers","subscriptions","vehicleTypes"];
    const PRESERVATION_PATH_FIELDS = new Set([...SDK_RESTRICTION_FIELDS,...SDK_VEHICLE_RULE_FIELDS,
        ...SDK_TIME_FRAME_FIELDS,"restrictions","daysOfMonth","FREE","BLOCKED","TOLL"]);
    const OVERRIDE_TYPES = Object.freeze({BLOCKED:"FREE",ALLOWED:"FREE",TOLL:"FREE"});
    // Visual cues inspired by WME restriction categories (not exact sampled native colors).
    // Only the restriction-kind step uses these colors; selection semantics stay unchanged.
    const RESTRICTION_COLORS = Object.freeze({
        BLOCKED: {background:"#FDE8E7", active:"#F8CBC7", border:"#D93933"},
        ALLOWED: {background:"#E5F4E8", active:"#C6E9CE", border:"#258B4C"},
        TOLL:    {background:"#E5F2FF", active:"#C9E2FC", border:"#1E7ACD"}
    });
    const LANGS = ["it", "en", "fr", "es", "de", "pt"];
    const labels = {
        launch:["Crea restrizione guidata","Create guided restriction","Créer une restriction guidée","Crear restricción guiada","Beschränkung geführt erstellen","Criar restrição guiada"],
        launch_existing:["Modifica restrizione guidata","Edit guided restriction","Modifier une restriction guidée","Editar restricción guiada","Beschränkung geführt bearbeiten","Editar restrição guiada"],
        select:["Seleziona uno o più segmenti sulla mappa (massimo 20).","Select one or more segments on the map (max 20).","Sélectionnez un ou plusieurs segments sur la carte (max 20).","Selecciona uno o más segmentos en el mapa (máx. 20).","Wähle ein oder mehrere Segmente auf der Karte (max. 20).","Seleciona um ou mais segmentos no mapa (máx. 20)."],
        country:["Paese","Country","Pays","País","Land","País"],
        unknown:["Non rilevato","Not detected","Non détecté","No detectado","Nicht erkannt","Não detetado"],
        observed:["Restrizioni presenti","Existing restrictions","Restrictions existantes","Restricciones existentes","Vorhandene Beschränkungen","Restrições existentes"],
        inspection_title:["Verifica tecnica (lettura SDK)","Technical inspection (SDK read-only)","Inspection technique (lecture SDK)","Inspección técnica (lectura SDK)","Technische Prüfung (SDK-Lesemodus)","Inspeção técnica (leitura SDK)"],
        inspection_none:["Nessun valore disponibile","No values available","Aucune valeur disponible","Sin valores disponibles","Keine Werte verfügbar","Sem valores disponíveis"],
        inspection_changed:["Le restrizioni del segmento sono cambiate durante la procedura. Chiudi e riapri per aggiornare.","Segment restrictions changed during the wizard. Close and reopen to refresh.","Les restrictions du segment ont changé ; fermez et rouvrez pour actualiser.","Las restricciones del segmento cambiaron; cierra y vuelve a abrir para actualizar.","Die Beschränkungen des Segments haben sich geändert; bitte schließen und neu öffnen.","As restrições do segmento mudaram; feche e volte a abrir para atualizar."],
        inspection_uncomparable:["I dati del segmento sono cambiati e non sono più confrontabili. Chiudi e riapri la procedura.","The segment’s data can no longer be compared. Close and reopen the wizard.","Les données du segment ne peuvent plus être comparées. Fermez et rouvrez l’assistant.","Los datos del segmento ya no se pueden comparar. Cierra y vuelve a abrir el asistente.","Die Daten des Segments sind nicht mehr vergleichbar. Assistent schließen und erneut öffnen.","Os dados do segmento já não podem ser comparados. Feche e volte a abrir o assistente."],
        conversion_title:["Verifica configurazione","Configuration check","Vérification de configuration","Revisión de configuración","Konfigurationsprüfung","Verificação de configuração"],
        conversion_overrides:["Regole per i veicoli","Vehicle rules","Règles de véhicules","Reglas de vehículos","Fahrzeugregeln","Regras de veículos"],
        conversion_blocked:["Salvataggio non disponibile: configurazione ancora da verificare.","Saving unavailable: configuration needs verification.","Enregistrement indisponible : configuration à vérifier.","Guardado no disponible: configuración pendiente.","Speichern nicht verfügbar: Konfiguration ungeprüft.","Gravação indisponível: configuração por verificar."],
        conversion_sdk_contract:["Formato di scrittura completo delle restrizioni e regole veicolo non ancora verificato.","Complete write format for restrictions and vehicle rules unverified.","Format d'écriture des règles à vérifier.","Formato de escritura de reglas sin verificar.","Schreibformat für Regeln ungeprüft.","Formato para gravação de regras não verificado."],
        conversion_schedule:["Conversione calendari/fuso orario del segmento non verificata.","Calendar serialization and segment time zone unverified.","Calendrier et fuseau horaire du segment à vérifier.","Calendario y zona horaria del segmento sin verificar.","Kalender und Segmentzeitzone ungeprüft.","Calendário e fuso horário do segmento por verificar."],
        conversion_lane:["Tipo di corsia e autorizzazioni locali da verificare per la scrittura.","Lane type and local write eligibility need validation.","Type de voie et droits locaux à vérifier.","Tipo de carril y permisos locales sin verificar.","Spurtyp und lokale Berechtigungen ungeprüft.","Tipo de via e permissões locais por verificar."],
        conversion_safe12:["Controllo SAFE20 completo sull'operazione non ancora eseguito.","Full SAFE20 operation budget has not run.","Contrôle complet SAFE20 non exécuté.","Control completo SAFE20 no ejecutado.","Vollständige SAFE20-Prüfung noch nicht durchgeführt.","Verificação completa SAFE20 não executada."],
        conversion_preserve:["Conservazione delle restrizioni esistenti da verificare senza modifiche o perdite.","Existing restriction preservation has not been verified.","Préservation des restrictions existantes à vérifier.","Conservación de restricciones existentes sin verificar.","Erhalt bestehender Beschränkungen ungeprüft.","Preservação das restrições existentes por verificar."],
        conversion_conditions:["Combinazione delle condizioni pass/occupanti da verificare.","Permit/occupancy condition combination needs verification.","Conditions permis/occupants à vérifier.","Combinación permiso/ocupantes sin verificar.","Kombination von Berechtigungen/Insassen ungeprüft.","Combinação de autorizações/ocupantes por verificar."],
        conversion_engine:["Condizioni motore non verificabili automaticamente.","Engine conditions could not be verified automatically.","Conditions moteur non vérifiables automatiquement.","Condiciones de motor no verificables automáticamente.","Motorbedingungen nicht automatisch prüfbar.","Condições de motor não verificáveis automaticamente."],
        conversion_toll_atomic:["Impostazione pedaggio per entrambi i sensi ed esenzione da applicare con controllo unitario.","Both-direction toll flag and exemption need coordinated verification.","Péage bidirectionnel et exemption à vérifier ensemble.","Peaje bidireccional y exención necesitan revisión conjunta.","Maut in beiden Richtungen und Befreiung gemeinsam prüfen.","Portagem nos dois sentidos e isenção exigem verificação conjunta."],
        conversion_unknown:["Verifica dei dati esistenti del segmento incompleta.","Existing segment data review is incomplete.","Vérification des données existantes du segment incomplète.","Revisión de los datos existentes del segmento incompleta.","Prüfung vorhandener Segmentdaten unvollständig.","Verificação dos dados existentes do segmento incompleta."],
        conversion_overbudget:["Limite SAFE20 superato (max 20): rivedere il calendario o i segmenti.","SAFE20 limit exceeded (max 20); revise the schedule or segments.","Limite SAFE20 dépassée (max 20) : révisez le calendrier.","Límite SAFE20 superado (máx. 20): revisa el calendario.","SAFE20-Limit überschritten (max. 20): Zeitplan prüfen.","Limite SAFE20 excedido (máx. 20): revê o calendário."],
        conversion_country:["Disponibilità e permessi locali del Paese/segmento da verificare.","Country/segment rule eligibility and permissions unverified.","Éligibilité du pays/segment à vérifier.","Elegibilidad del país/segmento sin verificar.","Zulässigkeit für Land/Segment ungeprüft.","Elegibilidade do país/segmento por verificar."],
        conversion_no_permission:["Permessi insufficienti sul segmento: WME non segnala permessi di modifica.","Insufficient segment permissions: WME reports no editing permissions.","Autorisations insuffisantes sur le segment : aucun droit de modification dans WME.","Permisos insuficientes en el segmento: WME indica que no hay permisos de edición.","Unzureichende Segmentberechtigungen: WME meldet keine Bearbeitungsrechte.","Permissões insuficientes no segmento: o WME indica ausência de permissões de edição."],
        conversion_non_drivable:["Tipo di strada non percorribile in WME: le restrizioni veicolari non si applicano.","Road type is non-drivable in WME: vehicle restrictions do not apply.","Type de route non carrossable dans WME : restrictions véhicules non applicables.","Tipo de vía no transitable en WME: las restricciones de vehículos no aplican.","Straßentyp in WME nicht befahrbar: Fahrzeugbeschränkungen nicht anwendbar.","Tipo de via não transitável no WME: restrições de veículos não se aplicam."],
        conversion_toll_state_unknown:["Stato base del pedaggio non determinabile: controlla «Strada a pedaggio» nel pannello WME.","Baseline road toll flag cannot be determined: check “Toll road” in the WME panel.","État de base du péage indéterminable : vérifiez « Route à péage » dans WME.","Estado base del peaje indeterminable: revisa «Vía de peaje» en el panel WME.","Basis-Mautstatus nicht bestimmbar: prüfe „Mautstraße“ im WME-Panel.","Estado base da portagem indeterminável: verifica «Estrada com portagem» no painel WME."],
        inspection_permissions:["Permessi sul segmento","Segment permissions","Autorisations sur le segment","Permisos del segmento","Segmentberechtigungen","Permissões do segmento"],
        eligibility_no_permission:["Nessun permesso di modifica sul segmento","No editing permission on this segment","Aucune autorisation de modification sur ce segment","Sin permisos de edición en este segmento","Keine Bearbeitungsberechtigung für dieses Segment","Sem permissão de edição neste segmento"],
        eligibility_some_permission:["Permessi generali presenti (permessi specifici per restrizioni/pedaggio da verificare)","General permissions present (specific restriction/toll permissions still unverified)","Autorisations générales présentes (droits spécifiques restrictions/péage à vérifier)","Permisos generales presentes (permisos específicos de restricciones/peaje sin verificar)","Allgemeine Berechtigungen vorhanden (spezifische Rechte für Beschränkungen/Maut ungeprüft)","Permissões gerais presentes (permissões específicas de restrições/portagem por verificar)"],
        inspection_drivable:["Tipo di strada percorribile","Drivable road type","Type de route carrossable","Tipo de vía transitable","Befahrbarer Straßentyp","Tipo de via transitável"],
        eligibility_non_drivable:["No (tipo di strada non percorribile)","No (non-drivable road type)","Non (type de route non carrossable)","No (tipo de vía no transitable)","Nein (nicht befahrbarer Straßentyp)","Não (tipo de via não transitável)"],
        inspection_toll_state:["Stato pedaggio del segmento","Segment toll state","État péage du segment","Estado de peaje del segmento","Segment-Mautstatus","Estado de portagem do segmento"],
        toll_state_not_toll:["Nessun pedaggio attivo sul segmento","No toll active on segment","Aucun péage actif sur le segment","Sin peaje activo en el segmento","Keine Maut auf dem Segment aktiv","Sem portagem ativa no segmento"],
        toll_state_road_only:["Strada impostata «a pedaggio» per tutti i veicoli","Road set as “toll road” for all vehicles","Route définie « à péage » pour tous les véhicules","Vía configurada «de peaje» para todos los vehículos","Straße als „Mautstraße“ für alle Fahrzeuge eingestellt","Estrada definida como «com portagem» para todos os veículos"],
        toll_state_ambiguous_restriction:["Pedaggio attivo con regole di esenzione già presenti: controlla l'opzione «Strada a pedaggio» in WME","Toll active with existing exemption rules: check the “Toll road” option in WME","Péage actif avec exemptions existantes : vérifiez « Route à péage » dans WME","Peaje activo con exenciones existentes: revisa «Vía de peaje» en WME","Maut mit vorhandenen Befreiungen aktiv: prüfe „Mautstraße“ in WME","Portagem ativa com isenções existentes: verifica «Estrada com portagem» no WME"],
        toll_state_ambiguous_unknown:["Pedaggio rilevato, ma elenco restrizioni incompleto: controlla nel pannello WME","Toll detected, but existing restriction list is incomplete: check the WME panel","Péage détecté, mais liste des restrictions incomplète : vérifiez dans WME","Peaje detectado, pero lista de restricciones incompleta: revisa en WME","Maut erkannt, aber Beschränkungsliste unvollständig: im WME-Panel prüfen","Portagem detetada, mas lista de restrições incompleta: verifica no painel WME"],
        existing_alert_title:["Attenzione: restrizioni già presenti sul segmento","Warning: existing restrictions on this segment","Attention : restrictions déjà présentes sur ce segment","Atención: ya existen restricciones en este segmento","Achtung: vorhandene Beschränkungen auf diesem Segment","Atenção: já existem restrições neste segmento"],
        existing_alert_body:["Puoi modificare o eliminare le restrizioni esistenti qui sotto con la procedura guidata. Non è consentito aggiungere nuove restrizioni in conflitto o sovrapposte.","You can edit or delete existing restrictions below using the guided actions. Adding conflicting or overlapping restrictions is blocked.","Vous pouvez modifier ou supprimer les restrictions existantes ci-dessous avec les actions guidées. L’ajout de restrictions en conflit ou en chevauchement est bloqué.","Puedes editar o eliminar las restricciones existentes abajo con las acciones guiadas. No se permite añadir restricciones en conflicto o solapadas.","Du kannst bestehende Beschränkungen unten direkt geführt bearbeiten oder löschen. Widersprüchliche oder überlappende Zusätze werden blockiert.","Podes editar ou eliminar as restrições existentes abaixo com as ações guiadas. Adicionar restrições em conflito ou sobrepostas é bloqueado."],
        existing_alert_unknown:["Impossibile leggere le restrizioni esistenti da WME: controlla nel pannello nativo prima di procedere. Non sarà consentito aggiungere nuove restrizioni senza poter escludere conflitti.","Existing restrictions could not be read from WME: inspect the native WME panel first. Adding new restrictions is blocked unless conflicts can be ruled out.","Impossible de lire les restrictions existantes depuis WME : vérifiez dans le panneau natif. L’ajout est bloqué tant que les conflits ne peuvent pas être exclus.","No se pudieron leer las restricciones existentes desde WME: revisa el panel nativo primero. No se permite añadir nuevas restricciones sin descartar conflictos.","Vorhandene Beschränkungen konnten nicht aus WME gelesen werden: prüfe zuerst das WME-Panel. Neue Regeln bleiben blockiert, solange Konflikte nicht ausgeschlossen sind.","Não foi possível ler as restrições existentes do WME: verifica primeiro no painel nativo. Novas restrições ficam bloqueadas enquanto não for possível excluir conflitos."],
        edit_or_delete_native:["Modifica o elimina nel pannello WME","Edit or delete in native WME panel","Modifier ou supprimer dans WME","Editar o eliminar en el panel WME","Im WME-Panel bearbeiten oder löschen","Editar ou eliminar no painel WME"],
        edit_native_switch_tab:["Per modificare o eliminare le restrizioni esistenti, apri la scheda del segmento in WME e clicca «Modifica restrizioni» (oppure avvia la procedura dal pannello del segmento).","To edit or delete existing restrictions, open the segment tab in WME and click “Edit restrictions” (or launch the wizard from the segment panel).","Pour modifier ou supprimer les restrictions existantes, ouvrez l’onglet du segment dans WME et cliquez sur « Modifier les restrictions » (ou lancez l’assistant depuis le panneau du segment).","Para editar o eliminar las restricciones existentes, abre la pestaña del segmento en WME y haz clic en «Editar restricciones» (o inicia el asistente desde el panel del segmento).","Um bestehende Beschränkungen zu bearbeiten oder zu löschen, öffne den Segment-Tab in WME und klicke auf „Beschränkungen bearbeiten“ (oder starte den Assistenten im Segment-Panel).","Para editar ou eliminar as restrições existentes, abra o separador do segmento no WME e clique em «Editar restrições» (ou inicie o assistente a partir do painel do segmento)."],
        conflict_gate_potential:["Creazione aggiuntiva bloccata: possibile conflitto con una restrizione già presente. Modifica o elimina prima le restrizioni esistenti nel pannello WME, oppure scegli direzione, corsia o orari separati.","Additional restriction blocked: potential conflict with an existing restriction. Edit or delete existing rules in the WME panel first, or choose a separate direction, lane or schedule.","Ajout bloqué : conflit potentiel avec une restriction existante. Modifiez ou supprimez d’abord la règle dans WME, ou choisissez un sens, une voie ou un horaire distinct.","Creación adicional bloqueada: posible conflicto con una restricción existente. Edita o elimina primero las existentes en WME, o elige dirección, carril u horario separados.","Zusätzliche Beschränkung blockiert: möglicher Konflikt mit einer vorhandenen Regel. Bearbeite oder lösche diese zuerst im WME-Panel oder wähle eine getrennte Richtung, Spur oder Zeit.","Criação adicional bloqueada: possível conflito com uma restrição existente. Edite ou elimine primeiro as existentes no painel WME, ou escolha sentido, via ou horário separados."],
        conflict_gate_overlap:["Creazione aggiuntiva bloccata: sovrapposizione con una restrizione già presente. È preferibile modificare o eliminare prima la restrizione esistente nel pannello WME.","Additional restriction blocked: overlaps an existing restriction. Edit or delete the existing restriction in the WME panel first.","Ajout bloqué : chevauchement avec une restriction existante. Modifiez ou supprimez d’abord la restriction existante dans WME.","Creación adicional bloqueada: se solapa con una restricción existente. Es mejor editar o eliminar primero la restricción existente en WME.","Zusätzliche Beschränkung blockiert: Überlappung mit einer vorhandenen Beschränkung. Bearbeite oder lösche zuerst die bestehende Regel im WME-Panel.","Criação adicional bloqueada: sobreposição com uma restrição existente. É preferível editar ou eliminar primeiro a restrição existente no painel WME."],
        conflict_gate_unknown:["Creazione aggiuntiva bloccata: impossibile escludere conflitti con le restrizioni esistenti (dati, orari notturni o ricorrenze non verificabili). Modifica o verifica prima le restrizioni esistenti nel pannello WME.","Additional restriction blocked: conflicts with existing restrictions cannot be ruled out (unverifiable data, overnight spillover or recurrences). Review or edit existing rules in the WME panel first.","Ajout bloqué : impossible d’exclure un conflit avec les restrictions existantes (données, plages nocturnes ou récurrences non vérifiables). Vérifiez ou modifiez d’abord dans WME.","Creación adicional bloqueada: no se pueden descartar conflictos con las restricciones existentes (datos, horarios nocturnos o recurrencias sin verificar). Revisa o edita primero en WME.","Zusätzliche Beschränkung blockiert: Konflikte mit bestehenden Regeln können nicht ausgeschlossen werden (ungeprüfte Daten, Nachtzeiten oder Wiederholungen). Prüfe oder bearbeite zuerst im WME-Panel.","Criação adicional bloqueada: não é possível excluir conflitos com as restrições existentes (dados, horários noturnos ou recorrências não verificáveis). Verifique ou edite primeiro no painel WME."],
        conversion_conflict_blocked:["Creazione aggiuntiva bloccata per potenziale conflitto, sovrapposizione o separazione non dimostrabile rispetto alle restrizioni esistenti.","Additional restriction blocked due to potential conflict, overlap or unproven separation from existing restrictions.","Ajout bloqué en raison d’un conflit potentiel, d’un chevauchement ou d’une séparation non prouvée.","Creación adicional bloqueada por posible conflicto, solapamiento o separación no demostrable respecto a las restricciones existentes.","Zusätzliche Beschränkung wegen möglichem Konflikt, Überlappung oder nicht nachweisbarer Trennung blockiert.","Criação adicional bloqueada por possível conflito, sobreposição ou separação não demonstrável face às restrições existentes."],
        preservation_none:["Nessuna restrizione esistente da conservare","No existing restrictions to preserve","Aucune restriction existante à conserver","No hay restricciones que conservar","Keine bestehenden Beschränkungen zu erhalten","Sem restrições existentes para preservar"],
        preservation_roundtrip:["Le altre restrizioni presenti verranno conservate intatte.","Other existing restrictions will be kept intact.","Les autres restrictions existantes seront conservées intactes.","Las demás restricciones existentes se conservarán intactas.","Andere bestehende Beschränkungen bleiben unverändert erhalten.","As outras restrições existentes serão mantidas intactas."],
        preservation_unknown:["Dati insufficienti: non è possibile confermare la conservazione delle restrizioni esistenti.","Incomplete data: preservation of existing restrictions cannot be confirmed.","Données incomplètes : conservation non confirmée.","Datos incompletos: conservación no confirmada.","Unvollständige Daten: Erhaltung ungeprüft.","Dados incompletos: preservação não confirmada."],
        preservation_warning:["Le restrizioni esistenti vengono verificate prima di ogni modifica.","Existing restrictions are checked before any change.","Les restrictions existantes sont vérifiées avant toute modification.","Las restricciones existentes se verifican antes de cualquier cambio.","Bestehende Beschränkungen werden vor jeder Änderung geprüft.","As restrições existentes são verificadas antes de qualquer alteração."],
        preservation_field_outside:["Campi fuori dal modello pubblico","Fields outside the public model","Champs hors du modèle public","Campos fuera del modelo público","Felder außerhalb des öffentlichen Modells","Campos fora do modelo público"],
        preservation_field_shape:["Struttura da verificare","Shape to verify","Structure à vérifier","Estructura por verificar","Struktur prüfen","Estrutura a verificar"],
        preservation_field_alias:["Dato precedente assente dal campo attuale o discordante","Legacy data missing from or different in the current field","Donnée héritée absente du champ actuel ou différente","Dato anterior ausente o distinto en el campo actual","Altdaten fehlen im aktuellen Feld oder weichen ab","Dado antigo ausente ou diferente no campo atual"],
        preservation_alias_unknown:["Confronto tra i campi precedenti e attuali non verificabile","Legacy and current fields could not be compared","Comparaison des champs anciens et actuels impossible","No se pudieron comparar los campos antiguos y actuales","Alte und aktuelle Felder konnten nicht verglichen werden","Não foi possível comparar os campos antigos e atuais"],
        preservation_field_permission:["Modificabilità da verificare","Editability to verify","Modifiabilité à vérifier","Editabilidad por verificar","Bearbeitbarkeit prüfen","Editabilidade a verificar"],
        preservation_snapshot_undefined:["Valore non definito in WME","Undefined WME value","Valeur WME indéfinie","Valor WME indefinido","Nicht definierter WME-Wert","Valor WME indefinido"],
        preservation_snapshot_accessor:["Proprietà con accesso dinamico","Accessor property","Propriété avec accesseur","Propiedad con un método de acceso","Zugriffseigenschaft","Propriedade com método de acesso"],
        preservation_snapshot_alias:["Campo precedente con accesso dinamico","Legacy dynamic field","Champ obsolète avec accesseur","Campo obsoleto con método de acceso","Veraltetes Feld mit Zugriffsmethode","Campo obsoleto com método de acesso"],
        preservation_snapshot_cycle:["Riferimento circolare","Circular reference","Référence circulaire","Referencia circular","Zirkulärer Verweis","Referência circular"],
        preservation_snapshot_object:["Oggetto con prototipo non confrontabile","Object with an unsupported prototype","Objet avec un prototype non pris en charge","Objeto con prototipo no compatible","Objekt mit nicht unterstütztem Prototyp","Objeto com protótipo incompatível"],
        preservation_snapshot_array:["Elenco non confrontabile per elementi mancanti o proprietà aggiuntive","Array with missing items or additional properties","Liste avec éléments manquants ou propriétés supplémentaires","Lista con elementos ausentes o propiedades adicionales","Liste mit fehlenden Elementen oder zusätzlichen Eigenschaften","Lista com elementos em falta ou propriedades adicionais"],
        preservation_snapshot_unsupported:["Struttura non confrontabile","Unsupported data structure","Structure de données non comparable","Estructura de datos no comparable","Nicht vergleichbare Datenstruktur","Estrutura de dados não comparável"],
        conversion_preservation_gate:["Verifica di conservazione delle restrizioni esistenti non superata.","Existing restriction preservation has not passed verification.","Vérification de conservation non réussie.","Validación de conservación pendiente.","Erhaltung bestehender Beschränkungen ungeprüft.","Verificação de preservação ainda não concluída."],
        existing_list:["Restrizioni già presenti sul segmento","Existing segment restrictions","Restrictions déjà présentes sur le segment","Restricciones existentes en el segmento","Vorhandene Segmentbeschränkungen","Restrições já presentes no segmento"],
        existing_none:["Nessuna restrizione presente","No existing restrictions","Aucune restriction présente","No hay restricciones","Keine bestehenden Beschränkungen","Nenhuma restrição existente"],
        existing_unknown:["Impossibile leggere l'elenco: controllo del conflitto non disponibile.","Unable to read the list: conflict check unavailable.","Liste indisponible : analyse impossible.","No se puede leer la lista; comprobación no disponible.","Liste nicht verfügbar; Konfliktprüfung unmöglich.","Lista indisponível: verificação de conflitos impossível."],
        existing_rule:["Restrizione","Restriction","Restriction","Restricción","Beschränkung","Restrição"],
        existing_kind:["Regola generale","Default rule","Règle générale","Regla general","Grundregel","Regra geral"],
        existing_direction:["Direzione","Direction","Direction","Dirección","Richtung","Direção"],
        existing_scope:["Ambito corsia","Lane scope","Portée de voie","Ámbito de carril","Fahrstreifenbereich","Âmbito de via"],
        existing_lane:["Tipo di corsia","Lane type","Type de voie","Tipo de carril","Fahrstreifentyp","Tipo de via"],
        existing_times:["Validità temporale","Time validity","Validité temporelle","Validez temporal","Zeitliche Gültigkeit","Validade temporal"],
        existing_weekdays:["Giorni","Weekdays","Jours","Días","Wochentage","Dias"],
        existing_all_dates:["Tutte le date","All dates","Toutes les dates","Todas las fechas","Alle Daten","Todas as datas"],
        existing_every_day:["Tutti i giorni","Every day","Tous les jours","Todos los días","Jeden Tag","Todos os dias"],
        rule_default_blocked:["Transito vietato","Traffic prohibited","Circulation interdite","Tráfico prohibido","Durchfahrt verboten","Trânsito proibido"],
        rule_default_free:["Transito consentito","Traffic permitted","Circulation autorisée","Tráfico permitido","Durchfahrt erlaubt","Trânsito permitido"],
        rule_default_toll:["Soggetto a pedaggio","Toll required","Soumis au péage","Sujeto a peaje","Mautpflichtig","Sujeito a portagem"],
        rule_group_free:["Consentiti","Allowed","Autorisés","Permitidos","Erlaubt","Permitidos"],
        rule_group_blocked:["Vietati","Prohibited","Interdits","Prohibidos","Verboten","Proibidos"],
        rule_group_toll:["A pedaggio","Toll","Péage","Peaje","Maut","Portagem"],
        cond_status_unconditional:["senza condizioni","unconditional","sans condition","sin condiciones","ohne Bedingungen","sem condições"],
        cond_status_conditional:["con condizioni","conditional","avec conditions","con condiciones","mit Bedingungen","com condições"],
        cond_status_unknown:["da verificare","to verify","à vérifier","por verificar","zu prüfen","a verificar"],
        existing_repeat_yearly:["Ripetizione annuale","Repeats yearly","Répétition annuelle","Repetición anual","Jährliche Wiederholung","Repetição anual"],
        existing_day_alternation:["Alternanza dei giorni","Day alternation","Alternance des jours","Alternancia de días","Wechsel der Tage","Alternância de dias"],
        existing_calendar_review:["Validità da verificare nel pannello WME","Check time validity in the WME panel","Vérifier la validité dans le panneau WME","Comprueba la validez en el panel de WME","Gültigkeit im WME-Panel prüfen","Verificar a validade no painel do WME"],
        existing_rules:["Regole veicolo","Vehicle rules","Règles de véhicule","Reglas de vehículo","Fahrzeugregeln","Regras de veículo"],
        existing_editability:["Modificabile","Editable","Modifiable","Editable","Bearbeitbar","Editável"],
        existing_expired:["Scaduta","Expired","Expirée","Caducada","Abgelaufen","Expirada"],
        existing_description:["Informazioni aggiuntive","Additional info","Informations complémentaires","Información adicional","Zusätzliche Informationen","Informações adicionais"],
        existing_yes:["Sì","Yes","Oui","Sí","Ja","Sim"],
        existing_no:["No","No","Non","No","Nein","Não"],
        edit_native:["Modifica nel pannello WME","Edit in native WME panel","Modifier dans WME","Editar en el panel WME","Im WME-Panel bearbeiten","Editar no painel WME"],
        edit_native_hint:["Apre il pannello originale di WME.","Opens the original WME editor.","Ouvre l'éditeur natif WME.","Abre el editor nativo WME.","Öffnet den nativen WME-Editor.","Abre o editor nativo WME."],
        conflict_title:["Controllo conflitti","Conflict check","Contrôle des conflits","Comprobación de conflictos","Konfliktprüfung","Verificação de conflitos"],
        conflict_potential:["Possibile conflitto","Potential conflict","Conflit possible","Posible conflicto","Möglicher Konflikt","Possível conflito"],
        conflict_overlap:["Sovrapposizione da valutare","Overlap requires review","Chevauchement à examiner","Solapamiento por revisar","Überlappung prüfen","Sobreposição a avaliar"],
        conflict_unknown:["Da verificare","Needs verification","À vérifier","Por verificar","Zu überprüfen","Por verificar"],
        conflict_separate:["Nessuna sovrapposizione rilevata","No overlap detected","Aucun chevauchement détecté","Sin solapamiento detectado","Keine Überschneidung erkannt","Sem sobreposição detetada"],
        conflict_absent:["Nessuna restrizione esistente da confrontare","No existing restrictions to compare","Aucune restriction à comparer","No hay restricciones que comparar","Keine bestehenden Beschränkungen zum Vergleich","Sem restrições para comparar"],
        conflict_uncertain:["Controlla sempre le restrizioni esistenti prima di procedere. Se sono presenti condizioni avanzate o ricorrenze particolari, verifica nel pannello nativo WME.","Always review existing restrictions before proceeding. If advanced conditions or special recurrences are present, check the native WME panel.","Vérifiez toujours les restrictions existantes avant de continuer. En cas de conditions avancées ou récurrences, vérifiez dans WME.","Revisa siempre las restricciones existentes antes de continuar. Si hay condiciones avanzadas o recurrencias, compruébalo en WME.","Prüfe bestehende Beschränkungen immer vor dem Fortfahren. Bei erweiterten Bedingungen oder Wiederholungen im WME-Panel prüfen.","Verifica sempre as restrições existentes antes de avançar. Se existirem condições avançadas ou recorrências, confirma no painel WME."],
        conflict_reason_direction:["Direzioni separate","Separate directions","Directions distinctes","Direcciones separadas","Getrennte Richtungen","Direções separadas"],
        conflict_reason_lane:["Corsie separate","Separate lanes","Voies distinctes","Carriles separados","Getrennte Fahrstreifen","Vias separadas"],
        conflict_reason_time:["Periodi non sovrapposti","Non-overlapping periods","Périodes distinctes","Periodos no superpuestos","Zeitlich getrennt","Períodos sem sobreposição"],
        conflict_reason_common:["Direzione, corsia o orario potenzialmente coincidenti","Direction, lane or time may coincide","Direction, voie ou horaire peuvent coïncider","Dirección, carril u horario pueden coincidir","Richtung, Spur oder Zeit können übereinstimmen","Direção, via ou horário podem coincidir"],
        conflict_reason_unknown:["Dati o condizioni non verificabili automaticamente: controlla nel pannello WME","Conditions could not be verified automatically: check the WME panel","Conditions non vérifiables automatiquement : vérifiez dans WME","Condiciones no verificables automáticamente: revisa en WME","Bedingungen nicht automatisch prüfbar: im WME-Panel prüfen","Condições não verificáveis automaticamente: verifica no painel WME"],
        conflict_reason_vehicle:["Possibili effetti diversi per uno o più tipi di veicolo","Potentially different effects for one or more vehicle classes","Effets potentiellement différents selon le véhicule","Posibles efectos diferentes por tipo de vehículo","Möglicherweise unterschiedliche Wirkungen je Fahrzeugart","Possíveis efeitos diferentes por tipo de veículo"],
        vehicle_conflict_title:["Dettaglio per tipo di veicolo","Details by vehicle type","Détail par type de véhicule","Detalle por tipo de vehículo","Details nach Fahrzeugtyp","Detalhe por tipo de veículo"],
        vehicle_existing_effect:["Regola presente","Existing effect","Effet existant","Efecto existente","Bestehende Wirkung","Efeito existente"],
        vehicle_proposed_effect:["Nuova regola","Proposed effect","Nouvel effet","Nuevo efecto","Neue Regelwirkung","Nova regra"],
        vehicle_same:["Stesso effetto","Same effect","Même effet","Mismo efecto","Gleiche Wirkung","Mesmo efeito"],
        vehicle_different:["Possibile incompatibilità","Potential incompatibility","Incompatibilité possible","Posible incompatibilidad","Mögliche Unvereinbarkeit","Possível incompatibilidade"],
        vehicle_conditional:["Condizioni ulteriori da verificare","Additional conditions need verification","Conditions supplémentaires à vérifier","Condiciones adicionales por verificar","Zusätzliche Bedingungen prüfen","Condições adicionais a verificar"],
        vehicle_unknown:["Regola veicolo non interpretabile","Vehicle rule not interpretable","Règle véhicule non interprétable","Regla de vehículo no interpretable","Fahrzeugregel nicht interpretierbar","Regra de veículo não interpretável"],
        vehicle_compare_caution:["Il confronto riguarda le quattro categorie del wizard. Per combinazioni avanzate o altre categorie di veicoli verifica nel pannello nativo WME.","Comparison covers the four wizard categories. For advanced combinations or other vehicle categories, check the native WME panel.","La comparaison porte sur les quatre catégories de l’assistant. Pour d’autres catégories ou règles avancées, vérifiez dans WME.","La comparación cubre las cuatro categorías del asistente. Para otras categorías o reglas avanzadas, revisa en WME.","Der Vergleich umfasst die vier Assistenten-Kategorien. Für weitere Kategorien oder erweiterte Regeln im WME-Panel prüfen.","A comparação abrange as quatro categorias do assistente. Para outras categorias ou regras avançadas, verifica no painel WME."],
        vehicle_compare_unmodeled:["Sono presenti altre categorie di veicoli oltre alle quattro del wizard: verifica nel pannello WME.","Other vehicle categories beyond the four wizard ones are present: check the WME panel.","D’autres catégories de véhicules sont présentes : vérifiez dans WME.","Existen otras categorías de vehículos: revisa en WME.","Andere Fahrzeugarten sind vorhanden: im WME-Panel prüfen.","Existem outras categorias de veículos: verifica no painel WME."],
        native_conditions_title:["Condizioni aggiuntive rilevate","Additional conditions detected","Conditions supplémentaires détectées","Condiciones adicionales detectadas","Zusätzliche Bedingungen erkannt","Condições adicionais detetadas"],
        native_passes:["Numero di pass rilevati","Observed permit count","Nombre de permis observés","Número de permisos detectados","Anzahl erkannter Berechtigungen","Quantidade de autorizações detetadas"],
        native_occupants:["Occupanti minimi riportati","Reported minimum occupants","Occupants minimaux déclarés","Ocupantes mínimos indicados","Gemeldete Mindestinsassen","Ocupantes mínimos indicados"],
        native_plate:["Condizione targa presente (valore nascosto)","License-plate condition present (value hidden)","Condition plaque présente (valeur masquée)","Condición matrícula presente (valor oculto)","Kennzeichenbedingung vorhanden (Wert verborgen)","Condição de matrícula presente (valor ocultado)"],
        native_engine:["Condizione motore presente (non interpretata)","Engine condition present (not interpreted)","Condition moteur présente (non interprétée)","Condición de motor presente (sin interpretar)","Motorbedingung vorhanden (nicht interpretiert)","Condição de motor presente (não interpretada)"],
        native_other_fields:["Campi non riconosciuti (solo nomi)","Unrecognized fields (names only)","Champs inconnus (noms uniquement)","Campos desconocidos (solo nombres)","Unbekannte Felder (nur Namen)","Campos desconhecidos (apenas nomes)"],
        native_engine_review:["Condizioni motore da verificare nel pannello nativo WME.","Check engine conditions in the native WME panel.","Vérifier les conditions de motorisation dans le panneau WME natif.","Comprueba las condiciones de motor en el panel nativo de WME.","Motorbedingungen im WME-eigenen Dialog prüfen.","Verificar as condições de motor no painel nativo do WME."],
        native_engine_check:["Conta le condizioni motore nel modello interno","Count engine conditions in the internal model","Compter les conditions moteur dans le modèle interne","Contar las condiciones de motor en el modelo interno","Motorbedingungen im internen Modell zählen","Contar as condições de motor no modelo interno"],
        native_engine_row_count:["Condizioni motore","Engine conditions","Conditions moteur","Condiciones de motor","Motorbedingungen","Condições de motor"],
        native_engine_pair_model:["Elenco interno non disponibile","Internal list unavailable","Liste interne indisponible","Lista interna no disponible","Interne Liste nicht verfügbar","Lista interna indisponível"],
        native_engine_pair_count:["Numero di restrizioni diverso tra SDK e modello interno","SDK and internal restriction counts differ","Nombre de restrictions différent entre le SDK et le modèle interne","El número de restricciones difiere entre el SDK y el modelo interno","Unterschiedliche Anzahlen von Beschränkungen in SDK und internem Modell","Número de restrições diferente entre o SDK e o modelo interno"],
        native_engine_pair_json:["JSON interno non leggibile","Internal JSON unreadable","JSON interne illisible","JSON interno ilegible","Internes JSON nicht lesbar","JSON interno ilegível"],
        native_engine_pair_direction_missing:["Campo direction mancante","Missing direction field","Champ direction manquant","Falta el campo direction","Feld direction fehlt","Campo direction em falta"],
        native_engine_pair_direction:["Direzione non confrontabile","Direction could not be compared","Direction non comparable","Dirección no comparable","Richtung nicht vergleichbar","Direção não comparável"],
        native_engine_pair_fields:["Campi diversi tra SDK e modello interno","Fields differ between SDK and internal model","Champs différents entre le SDK et le modèle interne","Hay campos distintos entre el SDK y el modelo interno","Felder unterscheiden sich zwischen SDK und internem Modell","Campos diferentes entre o SDK e o modelo interno"],
        native_engine_pair_ambiguous:["Più restrizioni compatibili con gli stessi dati","Multiple restrictions match the same data","Plusieurs restrictions correspondent aux mêmes données","Varias restricciones coinciden con los mismos datos","Mehrere Beschränkungen passen zu denselben Daten","Várias restrições correspondem aos mesmos dados"],
        native_engine_pair_unreadable:["Campi di associazione non leggibili","Association fields unreadable","Champs d’association illisibles","Campos de asociación ilegibles","Zuordnungsfelder nicht lesbar","Campos de associação ilegíveis"],
        next:["Avanti","Next","Suivant","Siguiente","Weiter","Seguinte"],
        back:["Indietro","Back","Retour","Atrás","Zurück","Voltar"],
        close:["Chiudi","Close","Fermer","Cerrar","Schließen","Fechar"],
        direction:["In quale direzione?","Which direction?","Dans quel sens ?","¿En qué sentido?","Welche Richtung?","Em que sentido?"],
        FWD:["Da A verso B","A to B","De A vers B","De A a B","A nach B","De A para B"],
        REV:["Da B verso A","B to A","De B vers A","De B a A","B nach A","De B para A"],
        BOTH:["Entrambe le direzioni","Both directions","Les deux sens","Ambos sentidos","Beide Richtungen","Ambos os sentidos"],
        scope:["A cosa si applica?","What does it apply to?","À quoi s'applique-t-elle ?","¿A qué se aplica?","Worauf gilt sie?","A que se aplica?"],
        choose_scope:["Seleziona una corsia o l’intero segmento per applicare la restrizione.","Select a lane or the entire segment before continuing.","Sélectionnez une voie ou le segment entier avant de continuer.","Selecciona un carril o el segmento completo antes de continuar.","Wähle einen Fahrstreifen oder das gesamte Segment, bevor du fortfährst.","Seleciona uma via ou o segmento inteiro antes de continuar."],
        segment:["Intero Segmento","Entire segment","Segment entier","Segmento completo","Gesamtes Segment","Segmento inteiro"],
        left:["Corsia sinistra","Left lane","Voie gauche","Carril izquierdo","Linker Fahrstreifen","Via esquerda"],
        center:["Corsia centrale","Center lane","Voie centrale","Carril central","Mittlerer Fahrstreifen","Via central"],
        right:["Corsia destra","Right lane","Voie droite","Carril derecho","Rechter Fahrstreifen","Via direita"],
        lane:["Tipologia di corsia richiesta","Requested lane type","Type de voie souhaité","Tipo de carril solicitado","Gewünschter Fahrstreifentyp","Tipo de via pretendido"],
        lane_none:["Nessuno","None","Aucun","Ninguno","Keine","Nenhum"],
        express:["Express","Express","Express","Express","Express","Express"],
        fast:["Fast","Fast","Fast","Fast","Fast","Fast"],
        hov:["HOV","HOV","HOV","HOV","HOV","HOV"],
        public_transport:["Mezzi pubblici","Public transport","Transports publics","Transporte público","Öffentlicher Verkehr","Transportes públicos"],
        carpool_toll_free:["No pedaggio per carpool","Toll-free carpool","Péage gratuit pour covoiturage","Sin peaje para vehículos compartidos","Mautfrei für Fahrgemeinschaften","Sem portagem para boleias"],
        restriction_kind:["Che tipo di restrizione vuoi creare?","Which restriction would you like to create?","Quel type de restriction souhaitez-vous créer ?","¿Qué tipo de restricción quieres crear?","Welche Beschränkung möchtest du erstellen?","Que tipo de restrição queres criar?"],
        BLOCKED:["Transito vietato (con eventuali eccezioni)","No entry (with optional exceptions)","Accès interdit (avec exceptions éventuelles)","Acceso prohibido (con excepciones opcionales)","Durchfahrt verboten (mit möglichen Ausnahmen)","Passagem proibida (com exceções opcionais)"],
        ALLOWED:["Transito consentito (solo ai veicoli autorizzati)","Access allowed (authorized traffic only)","Accès autorisé (véhicules autorisés uniquement)","Acceso permitido (solo vehículos autorizados)","Zufahrt erlaubt (nur berechtigte Fahrzeuge)","Acesso permitido (apenas veículos autorizados)"],
        TOLL:["Transito esente da pedaggio","Toll-free passage exemption","Exemption de péage","Tránsito exento de peaje","Mautbefreite Durchfahrt","Trânsito isento de portagem"],
        blocked_vehicle_step:["A quali veicoli vuoi vietare il transito?","Which vehicles should be prohibited?","Quels véhicules doivent être interdits ?","¿Qué vehículos quieres prohibir?","Welche Fahrzeugarten sollen gesperrt werden?","Que veículos pretende proibir?"],
        vehicles_optional:["Nessuna selezione = transito vietato a TUTTI. Seleziona uno o più tipi di veicolo per vietare il transito SOLO a quelli scelti; gli altri restano autorizzati.","No selection = ALL vehicles prohibited. Select vehicle types to prohibit ONLY those types; others remain allowed.","Aucun choix : TOUS les véhicules interdits. Sinon seuls les types choisis sont interdits.","Sin selección: TODOS prohibidos. Con selección, solo se prohíben los tipos elegidos.","Ohne Auswahl: ALLE Fahrzeuge gesperrt. Mit Auswahl nur die gewählten Arten.","Sem seleção: TODOS proibidos. Com seleção apenas os tipos escolhidos."],
        vehicles_allowed:["Seleziona almeno un tipo di veicolo autorizzato. Tutte le altre categorie rimangono vietate; pass e occupanti si impostano nel passaggio successivo.","Select at least one allowed vehicle type. All other traffic stays blocked; permits and occupancy are configured next.","Choisissez au moins un type de véhicule autorisé. Les autres restent interdits ; permis et occupants à l'étape suivante.","Selecciona al menos un tipo de vehículo autorizado. Los demás siguen prohibidos; permisos y ocupantes se configuran después.","Wähle mindestens eine zugelassene Fahrzeugart. Alle anderen bleiben gesperrt; Berechtigungen und Insassen folgen.","Selecione pelo menos um tipo de veículo autorizado. Os restantes ficam bloqueados; autorizações e ocupantes seguem-se."],
        allowed_step:["Quali veicoli vuoi autorizzare?","Which vehicles should be allowed?","Quels véhicules souhaitez-vous autoriser ?","¿Qué vehículos quieres autorizar?","Welche Fahrzeuge sollen zugelassen werden?","Que veículos pretende autorizar?"],
        allowed_required:["Seleziona almeno un tipo di veicolo autorizzato per proseguire.","Select at least one allowed vehicle type to continue.","Sélectionnez au moins un type de véhicule autorisé pour continuer.","Selecciona al menos un tipo de vehículo autorizado para continuar.","Wähle mindestens eine zugelassene Fahrzeugart, um fortzufahren.","Selecione pelo menos um tipo de veículo autorizado para continuar."],
        allowed_default:["Transito vietato per impostazione predefinita","Access blocked by default","Accès interdit par défaut","Acceso prohibido por defecto","Zufahrt standardmäßig gesperrt","Passagem proibida por predefinição"],
        toll_default:["Transito a pedaggio per impostazione predefinita","Toll by default","Péage par défaut","Peaje por defecto","Standardmäßig mautpflichtig","Portagem por predefinição"],
        blocked_preview:["Veicoli ai quali è vietato il transito","Vehicles prohibited from passing","Véhicules interdits de circulation","Vehículos con circulación prohibida","Gesperrte Fahrzeugarten","Veículos proibidos de circular"],
        blocked_everyone:["Transito vietato a tutti i veicoli","All vehicles prohibited","Circulation interdite à tous les véhicules","Tránsito prohibido a todos los vehículos","Durchfahrt für alle Fahrzeuge verboten","Passagem proibida para todos os veículos"],
        blocked_selected_base:["Transito consentito agli altri veicoli per impostazione predefinita","Other vehicle types allowed by default","Les autres véhicules sont autorisés par défaut","Otros vehículos permitidos por defecto","Andere Fahrzeugarten standardmäßig erlaubt","Outros veículos permitidos por predefinição"],
        blocked_only_selected:["Transito vietato esclusivamente ai tipi di veicolo selezionati; gli altri restano autorizzati.","Only selected vehicle types are blocked; others remain allowed.","Seuls les types sélectionnés sont interdits ; les autres sont autorisés.","Solo se prohíben los tipos seleccionados; el resto está permitido.","Nur gewählte Fahrzeugarten gesperrt; andere erlaubt.","Apenas os tipos selecionados proibidos; os restantes permitidos."],
        motor_ban_all:["Tutte le motociclette selezionate sono vietate, senza distinzioni di motore.","All selected motorcycles are prohibited regardless of engine.","Toutes les motos sélectionnées sont interdites, sans condition moteur.","Todas las motos seleccionadas están prohibidas, sin condición de motor.","Alle gewählten Motorräder sind unabhängig vom Motor gesperrt.","Todas as motas selecionadas são proibidas independentemente do motor."],
        motor_ban_conditional:["Solo le motociclette che soddisfano le condizioni motore indicate saranno vietate.","Only motorcycles matching engine conditions are prohibited.","Seules les motos correspondant aux conditions moteur sont interdites.","Solo motos con las condiciones de motor indicadas están prohibidas.","Nur Motorräder mit den Motorbedingungen sind gesperrt.","Só as motas com as condições do motor são proibidas."],
        toll_preview:["Veicoli esentati dal pedaggio","Vehicles exempt from toll","Véhicules exonérés de péage","Vehículos exentos de peaje","Von der Maut ausgenommene Fahrzeuge","Veículos isentos de portagem"],
        toll_vehicle_step:["Quali veicoli vuoi esentare dal pedaggio?","Which vehicles should be exempt from tolls?","Quels véhicules exempter du péage ?","¿Qué vehículos quieres eximir del peaje?","Welche Fahrzeuge sollen von der Maut befreit werden?","Que veículos pretende isentar da portagem?"],
        toll_schedule:["Date e fasce orarie dell'esenzione dal pedaggio","Toll exemption dates and times","Dates et horaires d'exemption de péage","Fechas y horarios de exención del peaje","Daten und Uhrzeiten der Mautbefreiung","Datas e horários da isenção de portagem"],
        green_schedule:["Date e fasce orarie del transito consentito","Dates and times of permitted traffic","Dates et horaires de circulation autorisée","Fechas y horarios del tráfico permitido","Zeiten der erlaubten Durchfahrt","Datas e horários da circulação autorizada"],
        green_schedule_intro:["Imposta date, giorni e fasce orarie per i veicoli autorizzati e le loro condizioni (pass, occupanti).","Set dates, weekdays and time ranges for authorized vehicles and their conditions (permits, occupancy).","Définissez les dates, jours et horaires pour les véhicules autorisés et leurs conditions (permis, occupants).","Indica fechas, días y horarios para los vehículos autorizados y sus condiciones (permisos, ocupantes).","Lege Daten, Wochentage und Zeiten für zugelassene Fahrzeuge und deren Bedingungen (Ausweis, Insassen) fest.","Define datas, dias e horários para os veículos autorizados e respetivas condições (autorizações, ocupantes)."],
        before_after_title:["Riepilogo Prima/Dopo","Before/After summary","Résumé Avant/Après","Resumen Antes/Después","Vorher/Nachher-Übersicht","Resumo Antes/Depois"],
        before_after_before:["Prima","Before","Avant","Antes","Vorher","Antes"],
        before_after_after:["Dopo","After","Après","Después","Nachher","Depois"],
        before_after_retained:["Restrizioni mantenute","Kept restrictions","Restrictions conservées","Restricciones conservadas","Erhaltene Beschränkungen","Restrições mantidas"],
        before_after_unknown:["Elenco delle restrizioni da conservare non disponibile.","List of restrictions to retain unavailable.","Liste des restrictions à conserver indisponible.","Lista de restricciones que se conservarían no disponible.","Liste der zu erhaltenden Beschränkungen nicht verfügbar.","Lista de restrições a conservar indisponível."],
        before_after_addition:["Aggiunta prevista","Proposed addition","Ajout prévu","Adición prevista","Geplanter Zusatz","Adição prevista"],
        plan_title:["Verifica prima di applicare","Pre-apply check","Vérification avant application","Comprobación antes de aplicar","Prüfung vor dem Anwenden","Verificação antes de aplicar"],
        plan_complete:["Tutto pronto per l’applicazione in sospeso su WME.","Everything is ready to apply as a pending edit in WME.","Tout est prêt pour l’application en attente dans WME.","Todo listo para aplicar como cambio pendiente en WME.","Alles bereit zum Anwenden als ausstehende WME-Änderung.","Tudo pronto para aplicar como alteração pendente no WME."],
        plan_blocked:["Impossibile applicare: controlla i motivi indicati sotto.","Cannot apply: check the reasons listed below.","Impossible d’appliquer : vérifiez les motifs ci-dessous.","No se puede aplicar: revisa los motivos abajo.","Anwenden nicht möglich: prüfe die Gründe unten.","Não é possível aplicar: verifica os motivos abaixo."],
        plan_row_ready:["Conservata intatta","Kept intact","Conservée intacte","Conservada intacta","Unverändert erhalten","Mantida intacta"],
        plan_row_blocked:["Non convertibile automaticamente","Not automatically convertible","Non convertible automatiquement","No convertible automáticamente","Nicht automatisch konvertierbar","Não convertível automaticamente"],
        plan_add_ready:["Nuova restrizione pronta","New restriction ready","Nouvelle restriction prête","Nueva restricción lista","Neue Beschränkung bereit","Nova restrição pronta"],
        plan_add_blocked:["Nuova restrizione non pronta","New restriction not ready","Nouvelle restriction pas prête","Nueva restricción no lista","Neue Beschränkung nicht bereit","Nova restrição não pronta"],
        serializer_special_lane:["Tipo di corsia speciale non ancora abilitato","Special lane type not yet supported","Type de voie spécial non encore pris en charge","Tipo de carril especial aún no compatible","Besonderer Fahrstreifentyp noch nicht unterstützt","Tipo de via especial ainda não suportado"],
        serializer_engine_gap:["Condizioni motore moto presenti non gestibili automaticamente","Motorcycle engine conditions cannot be preserved automatically","Conditions moteur moto impossibles à préserver automatiquement","Condiciones de motor de moto no preservables automáticamente","Motorrad-Motorbedingungen nicht automatisch erhaltbar","Condições de motor de moto não preserváveis automaticamente"],
        serializer_occupancy_out_of_range:["Il numero minimo di occupanti consentito da WME è compreso tra 2 e 4","Minimum occupancy supported by WME is between 2 and 4","Le nombre minimal d’occupants accepté par WME est entre 2 et 4","El mínimo de ocupantes permitido por WME es entre 2 y 4","Die in WME zulässige Mindestinsassenzahl liegt zwischen 2 und 4","O mínimo de ocupantes suportado pelo WME é entre 2 e 4"],
        serializer_timezone_invalid:["Fuso orario non valido","Invalid time zone","Fuseau horaire non valide","Zona horaria no válida","Ungültige Zeitzone","Fuso horário inválido"],
        serializer_timezone_unset:["Fuso orario predefinito di WME","Default WME time zone","Fuseau horaire par défaut de WME","Zona horaria predeterminada de WME","Standard-Zeitzone von WME","Fuso horário predefinido do WME"],
        edit_guided_btn:["Modifica guidata","Guided edit","Modification guidée","Edición guiada","Geführte Bearbeitung","Edição guiada"],
        delete_recreate_btn:["Elimina e ricrea","Delete and recreate","Supprimer et recréer","Eliminar y recrear","Löschen und neu erstellen","Eliminar e recriar"],
        delete_preview_btn:["Elimina","Delete","Supprimer","Eliminar","Löschen","Eliminar"],
        edit_guided_unavailable:["Modifica guidata non disponibile","Guided edit unavailable","Modification guidée indisponible","Edición guiada no disponible","Geführte Bearbeitung nicht verfügbar","Edição guiada indisponível"],
        edit_locked_note:["Protetta da WME (non modificabile): non verrà toccata.","Protected by WME (non-editable): will not be touched.","Protégée par WME (non modifiable) : ne sera pas modifiée.","Protegida por WME (no editable): no se modificará.","Von WME geschützt (nicht bearbeitbar): wird nicht verändert.","Protegida pelo WME (não editável): não será alterada."],
        mode_edit_banner:["Modalità: Modifica guidata di","Mode: Guided edit of","Mode : Modification guidée de","Modo: Edición guiada de","Modus: Geführte Bearbeitung von","Modo: Edição guiada de"],
        mode_recreate_banner:["Modalità: Elimina e ricrea","Mode: Delete and recreate","Mode : Supprimer et recréer","Modo: Eliminar y recrear","Modus: Löschen und neu erstellen","Modo: Eliminar e recriar"],
        mode_readonly_note:["Nulla viene applicato finché non confermi al riepilogo finale. Il salvataggio su WME resta sempre manuale.","Nothing is applied until you confirm at the final summary. WME Save always remains manual.","Rien n’est appliqué tant que vous ne confirmez pas au résumé final. L’enregistrement WME reste manuel.","Nada se aplica hasta que confirmes en el resumen final. El guardado en WME sigue siendo manual.","Nichts wird angewendet, bevor du in der Zusammenfassung bestätigst. WME-Speichern bleibt manuell.","Nada é aplicado até confirmares no resumo final. A gravação no WME continua manual."],
        delete_preview_title:["Elimina restrizione (Prima/Dopo)","Delete restriction (Before/After)","Supprimer la restriction (Avant/Après)","Eliminar restricción (Antes/Después)","Beschränkung löschen (Vorher/Nachher)","Eliminar restrição (Antes/Depois)"],
        delete_preview_removing:["Restrizione da rimuovere","Restriction to remove","Restriction à supprimer","Restricción a eliminar","Zu entfernende Beschränkung","Restrição a remover"],
        delete_preview_remaining:["Restrizioni che restano sul segmento","Restrictions remaining on segment","Restrictions restant sur le segment","Restricciones que permanecen en el segmento","Auf dem Segment verbleibende Beschränkungen","Restrições que permanecem no segmento"],
        delete_preview_none_left:["Nessuna restrizione rimarrà sul segmento.","No restrictions will remain on the segment.","Aucune restriction ne restera sur le segment.","No quedará ninguna restricción en el segmento.","Auf dem Segment verbleiben keine Beschränkungen.","Não ficará nenhuma restrição no segmento."],
        delete_plan_complete:["Eliminazione pronta (le altre restrizioni restano integre).","Deletion ready (other restrictions remain intact).","Suppression prête (les autres restrictions restent intactes).","Eliminación lista (las demás restricciones quedan intactas).","Löschung bereit (andere Beschränkungen bleiben erhalten).","Eliminação pronta (as outras restrições mantêm-se intactas)."],
        edit_preload_direction:["Direzione della restrizione non disponibile su questo segmento","Restriction direction unavailable on this segment","Direction de la restriction indisponible sur ce segment","Dirección de la restricción no disponible en este segmento","Richtung der Beschränkung auf diesem Segment nicht verfügbar","Direção da restrição indisponível neste segmento"],
        edit_preload_vehicle_rules:["Regole veicoli fuori dalle categorie o combinazioni gestite dal wizard","Vehicle rules outside the categories or combinations supported by the wizard","Règles de véhicules hors des catégories ou combinaisons gérées par l'assistant","Reglas de vehículos fuera de las categorías o combinaciones compatibles con el asistente","Fahrzeugregeln liegen außerhalb der vom Assistenten unterstützten Kategorien oder Kombinationen","Regras de veículos fora das categorias ou combinações suportadas pelo assistente"],
        edit_preload_unknown_permit:["Pass associato non presente nell'elenco del Paese","Associated permit not found in the country list","Permis associé introuvable dans la liste du pays","Permiso asociado no encontrado en la lista del país","Zugehörige Berechtigung nicht in der Länderliste gefunden","Autorização associada não encontrada na lista do país"],
        edit_preload_schedule:["Calendario avanzato (ricorrenza annuale, giorni alterni o fasce eterogenee) non modificabile nel wizard","Advanced schedule (annual repeat, alternating days or mixed frames) not editable in the wizard","Calendrier avancé (répétition annuelle, jours alternés ou plages hétérogènes) non modifiable dans l'assistant","Calendario avanzado (repetición anual, días alternos o franjas mixtas) no editable en el asistente","Erweiterter Zeitplan (jährliche Wiederholung, wechselnde Tage oder gemischte Zeitfenster) im Assistenten nicht bearbeitbar","Calendário avançado (repetição anual, dias alternados ou horários mistos) não editável no assistente"],
        edit_target_not_editable:["La restrizione selezionata non è modificabile (protetta da WME)","Selected restriction is not editable (protected by WME)","La restriction sélectionnée n'est pas modifiable (protégée par WME)","La restricción seleccionada no es editable (protegida por WME)","Die ausgewählte Beschränkung ist nicht bearbeitbar (von WME geschützt)","A restrição selecionada não é editável (protegida pelo WME)"],
        write_box_title:["Applica su WME (in sospeso)","Apply in WME (pending)","Appliquer dans WME (en attente)","Aplicar en WME (pendiente)","In WME anwenden (ausstehend)","Aplicar no WME (pendente)"],
        write_ready_intro:["Tutti i controlli sono verdi. La modifica verrà applicata solo in sospeso: potrai controllarla, annullarla (Ctrl+Z) o salvarla con il tasto Salva di WME.","All checks passed. The edit will be applied as a pending change only: you can review it, undo it (Ctrl+Z), or save manually in WME.","Tous les contrôles sont validés. La modification sera appliquée en attente : vérifiez-la, annulez (Ctrl+Z) ou enregistrez manuellement dans WME.","Todos los controles han pasado. El cambio se aplicará como pendiente: revísalo, deshazlo (Ctrl+Z) o guárdalo manualmente en WME.","Alle Prüfungen bestanden. Die Änderung wird nur ausstehend angewendet: prüfe sie, mache sie rückgängig (Strg+Z) oder speichere manuell in WME.","Todos os controlos passaram. A alteração será aplicada como pendente: revê-a, anula-a (Ctrl+Z) ou guarda manualmente no WME."],
        write_confirm_label:["Ho controllato l'anteprima Prima/Dopo e voglio applicare questa modifica in sospeso su WME.","I reviewed the Before/After preview and want to apply this pending edit in WME.","J'ai vérifié l'aperçu Avant/Après et je souhaite appliquer cette modification en attente dans WME.","He revisado la vista previa Antes/Después y quiero aplicar este cambio pendiente en WME.","Ich habe die Vorher/Nachher-Vorschau geprüft und möchte diese ausstehende Änderung in WME anwenden.","Revisei a pré-visualização Antes/Depois e quero aplicar esta alteração pendente no WME."],
        write_apply_btn:["Applica in sospeso su WME","Apply pending edit in WME","Appliquer en attente dans WME","Aplicar cambio pendiente en WME","Ausstehende Änderung in WME anwenden","Aplicar alteração pendente no WME"],
        write_apply_delete_btn:["Applica eliminazione in sospeso su WME","Apply pending deletion in WME","Appliquer la suppression en attente dans WME","Aplicar eliminación pendiente en WME","Ausstehende Löschung in WME anwenden","Aplicar eliminação pendente no WME"],
        write_applying:["Applicazione e controllo in corso…","Applying and verifying…","Application et vérification en cours…","Aplicando y verificando…","Wird angewendet und geprüft…","A aplicar e verificar…"],
        write_blocked_intro:["Applicazione non disponibile per questa configurazione:","Apply is unavailable for this configuration:","Application indisponible pour cette configuration :","La aplicación no está disponible para esta configuración:","Anwendung für diese Konfiguration nicht verfügbar:","Aplicação indisponível para esta configuração:"],
        write_permission_unverified:["Permessi di modifica sul segmento non confermati.","Segment editing permissions not confirmed.","Autorisations de modification du segment non confirmées.","Permisos de edición del segmento no confirmados.","Segment-Bearbeitungsrechte nicht bestätigt.","Permissões de edição do segmento não confirmadas."],
        write_drivable_unverified:["Tipo di strada non percorribile o non confermato.","Road type not drivable or unconfirmed.","Type de route non carrossable ou non confirmé.","Tipo de vía no transitable o sin confirmar.","Straßentyp nicht befahrbar oder unbestätigt.","Tipo de via não transitável ou por confirmar."],
        write_sdk_unavailable:["Aggiornamento segmento WME non disponibile.","WME segment update function is unavailable.","Fonction de mise à jour du segment WME indisponible.","Función de actualización del segmento WME no disponible.","WME-Segment-Aktualisierung nicht verfügbar.","Função de atualização de segmento WME indisponível."],
        write_success_title:["Modifica applicata in sospeso su WME e verificata","Pending edit applied in WME and verified","Modification en attente appliquée dans WME et vérifiée","Cambio pendiente aplicado en WME y verificado","Ausstehende Änderung in WME angewendet und geprüft","Alteração pendente aplicada no WME e verificada"],
        write_success_body:["La restrizione corrisponde all’anteprima. NON è ancora salvata su Waze: controllala in WME e clicca Salva manualmente (oppure Ctrl+Z per annullare).","The restriction matches the preview. Nothing was saved to Waze servers yet: inspect it in WME and click Save manually (or press Ctrl+Z to undo).","La restriction correspond à l’aperçu. Rien n’a encore été enregistré sur Waze : vérifiez dans WME puis cliquez sur Enregistrer (ou Ctrl+Z pour annuler).","La restricción coincide con la vista previa. Aún no se ha guardado en Waze: revísala en WME y pulsa Guardar manualmente (o Ctrl+Z para deshacer).","Die Beschränkung stimmt mit der Vorschau überein. Noch nichts auf Waze gespeichert: prüfe sie in WME und klicke auf Speichern (oder Strg+Z).","A restrição corresponde à pré-visualização. Ainda não foi guardada no Waze: verifica no WME e clica em Guardar manualmente (ou Ctrl+Z para anular)."],
        write_rolled_back:["Discrepanza o errore dopo l'applicazione: la modifica è stata annullata automaticamente in WME.","Mismatch or error after apply: the edit was automatically undone in WME.","Différence ou erreur après application : la modification a été annulée automatiquement dans WME.","Discrepancia o error tras aplicar: el cambio se deshizo automáticamente en WME.","Abweichung oder Fehler nach dem Anwenden: die Änderung wurde in WME automatisch rückgängig gemacht.","Discrepância ou erro após aplicação: a alteração foi anulada automaticamente no WME."],
        write_manual_undo:["Discrepanza o errore dopo l'applicazione e annullamento automatico non confermato: controlla subito il segmento e premi Annulla (Ctrl+Z) in WME prima di salvare.","Mismatch or error after apply and automatic undo could not be confirmed: inspect the segment immediately and press Undo (Ctrl+Z) in WME before saving.","Différence ou erreur après application et annulation automatique non confirmée : vérifiez immédiatement le segment et faites Annuler (Ctrl+Z) dans WME avant d'enregistrer.","Discrepancia o error tras aplicar y no se pudo confirmar la reversión automática: revisa de inmediato el segmento y pulsa Deshacer (Ctrl+Z) en WME antes de guardar.","Abweichung oder Fehler nach dem Anwenden; automatisches Rückgängigmachen nicht bestätigt: prüfe das Segment sofort und drücke Strg+Z in WME vor dem Speichern.","Discrepância ou erro após aplicação e anulação automática não confirmada: verifica de imediato o segmento e prime Anular (Ctrl+Z) no WME antes de guardar."],
        write_aborted:["Operazione interrotta prima di modificare il segmento","Operation stopped before editing the segment","Opération interrompue avant de modifier le segment","Operación detenida antes de modificar el segmento","Vorgang vor dem Bearbeiten des Segments abgebrochen","Operação interrompida antes de modificar o segmento"],
        edit_nav_hint:["Scegli cosa modificare direttamente o procedi con Avanti:","Jump directly to what you want to edit, or continue with Next:","Accédez directement à ce que vous voulez modifier ou cliquez sur Suivant :","Ve directamente a lo que quieras editar o continúa con Siguiente:","Springe direkt zu dem, was du ändern möchtest, oder klicke auf Weiter:","Salta diretamente para o que queres editar ou continua com Seguinte:"],
        edit_nav_direction:["Direzione","Direction","Direction","Dirección","Richtung","Direção"],
        edit_nav_scope:["Corsia","Lane scope","Voie","Carril","Fahrstreifen","Via"],
        edit_nav_lane_type:["Tipo corsia","Lane type","Type de voie","Tipo de carril","Spurtyp","Tipo de via"],
        edit_nav_kind:["Tipo","Type","Type","Tipo","Typ","Tipo"],
        edit_nav_vehicles:["Veicoli","Vehicles","Véhicules","Vehículos","Fahrzeuge","Veículos"],
        edit_nav_conditions:["Condizioni","Conditions","Conditions","Condiciones","Bedingungen","Condições"],
        edit_nav_schedule:["Date e orari","Dates & times","Dates et horaires","Fechas y horarios","Daten & Zeiten","Datas e horários"],
        edit_nav_summary:["Riepilogo e applica","Summary & apply","Résumé et appliquer","Resumen y aplicar","Übersicht & anwenden","Resumo e aplicar"],
        scope_whole_segment_warn:["Restrizione su tutto il segmento: può avere un grande impatto sul routing.","Restriction on the entire segment: this can have a major impact on routing.","Restriction sur tout le segment : cela peut avoir un fort impact sur le routage.","Restricción en todo el segmento: puede tener un gran impacto en el enrutamiento.","Beschränkung auf das gesamte Segment: kann großen Einfluss auf das Routing haben.","Restrição em todo o segmento: pode ter um grande impacto no encaminhamento."],
        lane_hot_toll_note:["«No pedaggio per carpool» (HOT) si usa in genere su strade a pedaggio: il tipo corsia HOT viene applicato alla restrizione; se il segmento deve risultare strada a pedaggio per tutti i veicoli, verifica l'opzione «Strada a pedaggio» nel pannello WME.","“Toll-free carpool” (HOT) is typically used on toll roads: the HOT lane type is applied to the restriction; if the segment should also be a toll road for all vehicles, check the “Toll road” option in the WME panel.","« Péage gratuit pour covoiturage » (HOT) s'utilise généralement sur route à péage : le type de voie HOT est appliqué à la restriction ; pour marquer la route à péage pour tous, vérifiez « Route à péage » dans WME.","«Sin peaje para vehículos compartidos» (HOT) suele usarse en vías de peaje: el tipo HOT se aplica a la restricción; si la vía debe ser de peaje para todos, revisa «Vía de peaje» en el panel WME.","„Mautfrei für Fahrgemeinschaften“ (HOT) wird meist auf Mautstraßen genutzt: der Spurtyp HOT wird angewendet; falls die Straße für alle Fahrzeuge mautpflichtig sein soll, prüfe „Mautstraße“ im WME-Panel.","«Sem portagem para boleias» (HOT) é usado normalmente em estradas com portagem: o tipo HOT é aplicado à restrição; se a estrada for com portagem para todos, verifica «Estrada com portagem» no painel WME."],
        toll_rule_native_note:["Questa restrizione rende il segmento a pedaggio per tutti i veicoli non esentati (solo nella direzione, corsia e fascia oraria scelte), senza attivare l'opzione globale «Strada a pedaggio».","This restriction makes the segment a toll road for all non-exempt vehicles (only in the chosen direction, lane and schedule), without enabling the global “Toll road” option.","Cette restriction rend le segment à péage pour tous les véhicules non exemptés (uniquement dans le sens, la voie et l'horaire choisis), sans activer l'option globale « Route à péage ».","Esta restricción hace que el segmento sea de peaje para los vehículos no exentos (solo en el sentido, carril y horario elegidos), sin activar la opción global «Vía de peaje».","Diese Beschränkung macht das Segment für alle nicht befreiten Fahrzeuge mautpflichtig (nur in gewählter Richtung, Spur und Zeit), ohne die globale Option „Mautstraße“ zu aktivieren.","Esta restrição torna o segmento com portagem para os veículos não isentos (apenas no sentido, via e horário escolhidos), sem ativar a opção global «Estrada com portagem»."],
        toll_road_all_vehicles_blocked:["Questa strada è già impostata «a pedaggio» per tutti i veicoli: le regole «senza pedaggio» non possono essere aggiunte finché non disattivi «Strada a pedaggio» nel pannello WME.","This road is already set to “toll” for all vehicles: “toll-free” rules cannot be added until you turn off “Toll road” in the WME panel.","Cette route est déjà définie « à péage » pour tous les véhicules : les règles « sans péage » ne peuvent pas être ajoutées tant que « Route à péage » reste activé dans WME.","Esta vía ya está configurada «de peaje» para todos los vehículos: no se pueden añadir reglas «sin peaje» hasta desactivar «Vía de peaje» en el panel WME.","Diese Straße ist bereits für alle Fahrzeuge als „Mautstraße“ eingestellt: „Mautfrei“-Regeln können erst hinzugefügt werden, wenn „Mautstraße“ im WME-Panel deaktiviert wird.","Esta estrada já está definida como «com portagem» para todos os veículos: não é possível adicionar regras «sem portagem» até desativar «Estrada com portagem» no painel WME."],
        motor_preserve_ready:["Conservabile con condizioni motore moto (verifica interna WME attiva)","Preservable with motorcycle engine conditions (internal WME verification active)","Conservable avec conditions moteur moto (vérification interne WME active)","Conservable con condiciones de motor de moto (verificación interna WME activa)","Mit Motorrad-Motorbedingungen erhaltbar (interne WME-Prüfung aktiv)","Conservável com condições de motor de moto (verificação interna WME ativa)"],
        motor_preserve_notice:["Questa operazione applica o conserva le condizioni motore moto tramite modello interno WME, con verifica automatica dopo l'applicazione e annullamento di sicurezza in caso di discrepanza.","This operation applies or preserves motorcycle engine conditions via the internal WME model, with automatic post-apply verification and safety undo on any mismatch.","Cette opération applique ou conserve les conditions moteur moto via le modèle interne WME, avec vérification automatique et annulation de sécurité en cas d'écart.","Esta operación aplica o conserva las condiciones de motor de moto mediante el modelo interno WME, con verificación automática y deshacer de seguridad ante cualquier discrepancia.","Dieser Vorgang wendet Motorrad-Motorbedingungen über das interne WME-Modell an bzw. erhält sie, inklusive automatischer Prüfung und Rückgängigmachen bei Abweichung.","Esta operação aplica ou preserva as condições de motor de moto através do modelo interno WME, com verificação automática e anulação de segurança em caso de discrepância."],
        motor_internal_unavailable:["Modello interno WME non disponibile: impossibile conservare in sicurezza le condizioni motore moto.","Internal WME model unavailable: cannot safely preserve motorcycle engine conditions.","Modèle interne WME indisponible : impossible de conserver sûrement les conditions moteur moto.","Modelo interno WME no disponible: no se pueden conservar con seguridad las condiciones de motor de moto.","Internes WME-Modell nicht verfügbar: Motorrad-Motorbedingungen können nicht sicher erhalten werden.","Modelo interno WME indisponível: impossível preservar com segurança as condições de motor de moto."],
        motor_preserved_auto:["conservate automaticamente","preserved automatically","conservées automatiquement","conservadas automáticamente","automatisch erhalten","preservadas automaticamente"],
        motor_edit_preserve_note:["Questa restrizione contiene già condizioni motore moto: modificando direzione, corsia, date o orari verranno conservate automaticamente. Per cambiare le soglie cc/kW usa il pannello nativo WME.","This restriction already includes motorcycle engine conditions: editing direction, lane, dates or times will preserve them automatically. To change the cc/kW limits themselves, use the native WME panel.","Cette restriction contient déjà des conditions moteur moto : modifier le sens, la voie, les dates ou les horaires les conservera automatiquement. Pour changer les seuils cm³/kW, utilisez le panneau natif WME.","Esta restricción ya incluye condiciones de motor de moto: al cambiar dirección, carril, fechas u horarios se conservarán automáticamente. Para modificar los límites cc/kW usa el panel nativo de WME.","Diese Beschränkung enthält bereits Motorrad-Motorbedingungen: beim Ändern von Richtung, Spur, Daten oder Zeiten bleiben sie automatisch erhalten. Zum Ändern der cm³/kW-Grenzen das native WME-Panel nutzen.","Esta restrição já inclui condições de motor de moto: alterar sentido, via, datas ou horários preserva-as automaticamente. Para mudar os limites cc/kW usa o painel nativo do WME."],
        calendar_draft_zone:["Fuso orario","Time zone","Fuseau horaire","Zona horaria","Zeitzone","Fuso horário"],
        calendar_zone_unset:["Predefinito di WME","WME default","Par défaut WME","Predeterminada de WME","WME-Standard","Predefinido do WME"],
        budget_total:["Totale previsto restrizioni / fasce","Projected total restrictions / frames","Total prévu restrictions / plages","Total previsto restricciones / intervalos","Geplante Gesamtzahl Beschränkungen / Zeitfenster","Total previsto restrições / intervalos"],
        budget_unknown:["Stima non disponibile: dati delle restrizioni esistenti assenti o incompleti.","Estimate unavailable: existing restriction data missing or incomplete.","Estimation indisponible : données des restrictions incomplètes.","Estimación no disponible: faltan datos.","Schätzung nicht verfügbar: Bestandsdaten fehlen.","Estimativa indisponível: dados existentes incompletos."],
        toll_schedule_intro:["Le fasce orarie si applicano all'esenzione dei veicoli scelti. Gli altri restano soggetti al pedaggio.","Time ranges apply to the selected exempt vehicles. All other vehicles remain subject to toll.","Les plages horaires s’appliquent aux véhicules exemptés. Les autres restent soumis au péage.","Las franjas horarias se aplican a los vehículos exentos. Los demás siguen sujetos al peaje.","Die Zeitfenster gelten für die befreiten Fahrzeuge. Alle anderen bleiben mautpflichtig.","Os horários aplicam-se aos veículos isentos. Os restantes continuam sujeitos a portagem."],
        toll_nonexempt:["Gli altri veicoli restano soggetti al pedaggio.","All other vehicles remain subject to toll.","Les autres véhicules restent soumis au péage.","Los demás vehículos pagan peaje.","Andere Fahrzeuge bleiben mautpflichtig.","Os outros veículos continuam sujeitos a portagem."],
        others_blocked:["Ogni altro traffico rimane vietato.","All other traffic remains prohibited.","Toute autre circulation reste interdite.","El resto del tráfico sigue prohibido.","Alle anderen Fahrzeuge bleiben gesperrt.","Todo o restante tráfego continua proibido."],
        vehicles_toll:["Seleziona almeno un tipo di veicolo esente dal pedaggio.","Select at least one vehicle type to exempt from the toll.","Choisissez au moins un type de véhicule exempté du péage.","Selecciona al menos un tipo de vehículo exento del peaje.","Wähle mindestens eine von der Maut befreite Fahrzeugart.","Seleciona pelo menos um tipo de veículo isento da portagem."],
        select_vehicle:["Seleziona almeno un veicolo per questo tipo di restrizione.","Select at least one vehicle for this restriction type.","Sélectionnez au moins un véhicule pour ce type de restriction.","Selecciona al menos un vehículo para este tipo de restricción.","Wähle mindestens eine Fahrzeugart für diese Beschränkung.","Seleciona pelo menos um veículo para este tipo de restrição."],
        rule_preview:["Regola principale","Default behavior","Règle principale","Regla principal","Grundregel","Regra principal"],
        summary:["Riepilogo","Summary","Résumé","Resumen","Übersicht","Resumo"],
        advanced:["Condizioni aggiuntive","Additional conditions","Conditions supplémentaires","Condiciones adicionales","Zusätzliche Bedingungen","Condições adicionais"],
        advanced_allowed_intro:["Per ogni tipo di veicolo scegli se sono necessari un pass o un numero minimo di occupanti. Senza condizioni aggiuntive, il veicolo è autorizzato direttamente.","For each vehicle type, choose whether a permit or minimum occupancy is required. With neither selected, access is unconditional.","Pour chaque véhicule, choisissez permis ou occupants. Sans condition, accès direct.","Para cada tipo de vehículo, selecciona permiso u ocupantes. Sin condiciones, acceso directo.","Für jeden Fahrzeugtyp Berechtigung oder Insassen wählen. Ohne Bedingungen direkte Zulassung.","Para cada veículo, selecione autorização ou ocupantes. Sem condições, acesso direto."],
        requires_pass:["Richiede un pass","Requires a permit","Permis obligatoire","Requiere un permiso","Berechtigung erforderlich","Requer autorização"],
        requires_occupancy:["Richiede un numero minimo di occupanti","Requires minimum occupancy","Occupants minimum requis","Requiere ocupantes mínimos","Mindestinsassen erforderlich","Requer ocupação mínima"],
        direct_access:["Autorizzato direttamente, senza condizioni aggiuntive","Authorized directly, no extra conditions","Autorisé directement, sans condition","Autorizado directamente, sin condiciones","Direkt berechtigt, ohne weitere Bedingungen","Autorizado diretamente, sem condições"],
        vehicle_occupancy:["Occupanti minimi per questo veicolo","Minimum occupants for this vehicle","Occupants minimum pour ce véhicule","Ocupantes mínimos para este vehículo","Mindestinsassen für dieses Fahrzeug","Ocupantes mínimos para este veículo"],
        missing_vehicle_pass:["Seleziona almeno un pass per questo veicolo.","Select at least one permit for this vehicle.","Sélectionnez au moins un permis pour ce véhicule.","Selecciona al menos un permiso para este vehículo.","Wähle mindestens eine Berechtigung für dieses Fahrzeug.","Selecione pelo menos uma autorização para este veículo."],
        missing_vehicle_occupancy:["Indica almeno 2 occupanti per questo veicolo.","Enter at least 2 occupants for this vehicle.","Saisissez au moins 2 occupants pour ce véhicule.","Indica al menos 2 ocupantes para este vehículo.","Mindestens 2 Insassen für dieses Fahrzeug eingeben.","Indique pelo menos 2 ocupantes para este veículo."],
        vehicle_rules_summary:["Condizioni per ciascun veicolo autorizzato","Conditions for each authorized vehicle","Conditions pour chaque véhicule autorisé","Condiciones para cada vehículo autorizado","Bedingungen für jedes zugelassene Fahrzeug","Condições por veículo autorizado"],
        both_conditions:["Per questo veicolo sono richiesti sia il pass sia il numero minimo di occupanti.","Both permit and minimum occupancy are required for this vehicle.","Permis et nombre minimal d’occupants requis pour ce véhicule.","Se requieren permiso y ocupantes mínimos para este vehículo.","Für dieses Fahrzeug sind Berechtigung und Mindestinsassen erforderlich.","São exigidos autorização e ocupação mínima para este veículo."],
        country_permits:["Pass disponibili per questo Paese","Permits available for this country","Permis disponibles pour ce pays","Permisos disponibles para este país","Verfügbare Berechtigungen für dieses Land","Autorizações disponíveis para este país"],
        permit_search:["Cerca un pass","Search for a permit","Rechercher un permis","Buscar un permiso","Berechtigung suchen","Pesquisar uma autorização"],
        permit_search_placeholder:["Digita il nome del pass...","Type a permit name...","Saisissez un nom de permis...","Escribe el nombre del permiso...","Name der Berechtigung eingeben...","Introduza o nome da autorização..."],
        permit_search_empty:["Nessun pass corrispondente","No matching permits","Aucun permis correspondant","No se encontraron permisos","Keine passenden Berechtigungen","Nenhuma autorização correspondente"],
        permit_selected_count:["Pass selezionati","Selected permits","Permis sélectionnés","Permisos seleccionados","Ausgewählte Berechtigungen","Autorizações selecionadas"],
        permits_missing:["Elenco pass non disponibile.","Permit list unavailable.","Liste de permis indisponible.","Lista de permisos no disponible.","Berechtigungsliste nicht verfügbar.","Lista de autorizações indisponível."],
        permits_empty:["Nessun pass disponibile per questo Paese.","No permits available for this country.","Aucun permis disponible pour ce pays.","No hay permisos disponibles para este país.","Keine Berechtigungen für dieses Land verfügbar.","Nenhuma autorização disponível para este país."],
        requires_plate:["Richiede una regola sul numero di targa","Requires a license plate rule","Requiert une règle de plaque d’immatriculation","Requiere una regla de matrícula","Erfordert eine Kennzeichenregel","Requer uma regra de matrícula"],
        vehicle_plate:["Regola sul numero di targa","License plate rule","Règle de plaque d’immatriculation","Regla de matrícula","Kennzeichenregel","Regra de matrícula"],
        plate_select_placeholder:["-- Seleziona regola targa --","-- Select plate rule --","-- Choisir une règle de plaque --","-- Selecciona regla de matrícula --","-- Kennzeichenregel wählen --","-- Seleciona regra de matrícula --"],
        missing_vehicle_plate:["Seleziona una regola sulla targa per questo veicolo.","Select a license plate rule for this vehicle.","Sélectionnez une règle de plaque pour ce véhicule.","Selecciona una regla de matrícula para este vehículo.","Wähle eine Kennzeichenregel für dieses Fahrzeug.","Seleciona uma regra de matrícula para este veículo."],
        plate_even:["Cifra finale pari","Ends with even digit","Se termine par un chiffre pair","Termina en dígito par","Endet auf gerade Ziffer","Termina em dígito par"],
        plate_odd:["Cifra finale dispari","Ends with odd digit","Se termine par un chiffre impair","Termina en dígito impar","Endet auf ungerade Ziffer","Termina em dígito ímpar"],
        plate_ends_with:["Termina con","Ends with","Se termine par","Termina en","Endet auf","Termina em"],
        tip_vehicle_plate:["Disponibile solo nei Paesi abilitati da Waze (Brasile, Colombia, Costa Rica, Ecuador, Filippine, Indonesia, Messico, Perù): consente il transito solo ai veicoli la cui targa rispetta la regola scelta.","Available only in Waze-enabled countries (Brazil, Colombia, Costa Rica, Ecuador, Philippines, Indonesia, Mexico, Peru): allows traffic only when the license plate matches the selected rule.","Disponible uniquement dans les pays pris en charge par Waze (Brésil, Colombie, Costa Rica, Équateur, Philippines, Indonésie, Mexique, Pérou) : autorise la circulation selon le dernier chiffre de la plaque.","Disponible solo en los países habilitados por Waze (Brasil, Colombia, Costa Rica, Ecuador, Filipinas, Indonesia, México, Perú): permite circular según el último dígito de la matrícula.","Nur in von Waze unterstützten Ländern verfügbar (Brasilien, Kolumbien, Costa Rica, Ecuador, Philippinen, Indonesien, Mexiko, Peru): erlaubt Durchfahrt nach letzter Kennzeichenziffer.","Disponível apenas nos países suportados pelo Waze (Brasil, Colômbia, Costa Rica, Equador, Filipinas, Indonésia, México, Peru): permite a circulação conforme o último dígito da matrícula."],
        serializer_plate_country_blocked:["Le regole sul numero di targa non sono abilitate nel Paese di questo segmento.","License plate rules are not enabled in this segment’s country.","Les règles de plaque ne sont pas activées dans le pays de ce segment.","Las reglas de matrícula no están habilitadas en el país de este segmento.","Kennzeichenregeln sind im Land dieses Segments nicht aktiviert.","As regras de matrícula não estão ativadas no país deste segmento."],
        no_condition:["Nessuna","None","Aucune","Ninguna","Keine","Nenhuma"],
        motorcycle_step:["Condizioni motore per motociclette","Motorcycle engine conditions","Conditions moteur pour motos","Condiciones de motor para motocicletas","Motorrad-Motorbedingungen","Condições de motor para motociclos"],
        motor_select_fuel:["Carburante","Fuel powered","À carburant","Combustible","Verbrennungsmotor","Combustível"],
        motor_select_electric:["Completamente elettrico","Fully electric","Entièrement électrique","Completamente eléctrico","Rein elektrisch","Completamente elétrico"],
        motor_limit_cc:["Cilindrata (cc)","Displacement (cc)","Cylindrée (cm³)","Cilindrada (cc)","Hubraum (cm³)","Cilindrada (cc)"],
        motor_limit_kw:["Potenza erogata (kW)","Power output (kW)","Puissance (kW)","Potencia (kW)","Leistung (kW)","Potência (kW)"],
        motor_compare_all:["Tutti","All","Tous","Todos","Alle","Todos"],
        motor_compare_lt:["Inferiore a (<)","Less than (<)","Inférieur à (<)","Menor que (<)","Kleiner als (<)","Menor que (<)"],
        motor_compare_lte:["Minore o uguale a (≤)","Less than or equal to (≤)","Inférieur ou égal à (≤)","Menor o igual que (≤)","Kleiner oder gleich (≤)","Menor ou igual a (≤)"],
        motor_select_required:["Seleziona almeno una tipologia di motore.","Select at least one engine type.","Sélectionnez au moins un type de moteur.","Selecciona al menos un tipo de motor.","Wähle mindestens einen Motortyp.","Selecione pelo menos um tipo de motor."],
        motor_threshold_required:["Inserisci un valore numerico positivo per la soglia selezionata.","Enter a positive number for the selected threshold.","Saisissez un nombre positif.","Introduce un número positivo.","Einen positiven Wert eingeben.","Introduza um número positivo."],
        motorcycle_intro:["Facoltativo, solo per le motociclette a cui vietare il transito. Senza condizioni motore, tutte le motociclette selezionate saranno vietate.","Optional, for prohibited motorcycles only. Without engine conditions, all selected motorcycles are blocked.","Facultatif, motos interdites uniquement. Sans condition moteur, toutes les motos sélectionnées sont interdites.","Opcional, solo para motocicletas prohibidas. Sin condiciones de motor, se prohíben todas las motocicletas seleccionadas.","Optional, nur für gesperrte Motorräder. Ohne Motorbedingungen werden alle gewählten Motorräder gesperrt.","Opcional, apenas para motociclos proibidos. Sem condições do motor, todos os motociclos selecionados ficam proibidos."],
        motorcycle_enable:["Limita il divieto in base al motore","Limit the prohibition by engine","Limiter l'interdiction selon le moteur","Limitar la prohibición por motor","Verbot nach Motor einschränken","Limitar a proibição pelo motor"],
        red_schedule:["Date e fasce orarie del divieto","Restriction dates and time ranges","Dates et plages horaires de l'interdiction","Fechas y horarios de la prohibición","Daten und Zeitfenster des Verbots","Datas e horários da proibição"],
        red_schedule_intro:["Imposta date, giorni della settimana e fasce orarie del divieto.","Set the dates, weekdays and time ranges for the prohibition.","Définissez les dates, les jours de la semaine et les plages horaires de l’interdiction.","Indica las fechas, los días de la semana y las franjas horarias de la prohibición.","Lege Daten, Wochentage und Zeitfenster für das Verbot fest.","Define as datas, os dias da semana e os horários da proibição."],
        schedule_start:["Data di inizio (facoltativa)","Start date (optional)","Date de début (facultative)","Fecha de inicio (opcional)","Startdatum (optional)","Data de início (opcional)"],
        schedule_end:["Data di fine (facoltativa)","End date (optional)","Date de fin (facultative)","Fecha de fin (opcional)","Enddatum (optional)","Data de fim (opcional)"],
        schedule_days:["Giorni della settimana","Days of the week","Jours de la semaine","Días de la semana","Wochentage","Dias da semana"],
        schedule_all_day:["Tutto il giorno","All day","Toute la journée","Todo el día","Ganztägig","Todo o dia"],
        schedule_add_slot:["Aggiungi fascia oraria","Add time range","Ajouter une plage horaire","Añadir horario","Zeitfenster hinzufügen","Adicionar horário"],
        schedule_remove_slot:["Rimuovi fascia","Remove time range","Supprimer la plage","Eliminar horario","Zeitfenster entfernen","Remover horário"],
        schedule_from:["Dalle","From","De","Desde","Von","Das"],
        schedule_to:["Alle","To","À","Hasta","Bis","Até"],
        schedule_overnight:["La fascia inizia nei giorni selezionati e termina il giorno successivo.","The range starts on the selected days and ends the following day.","La plage commence les jours sélectionnés et se termine le lendemain.","La franja empieza los días seleccionados y termina al día siguiente.","Das Zeitfenster beginnt an den ausgewählten Tagen und endet am Folgetag.","O intervalo começa nos dias selecionados e termina no dia seguinte."],
        schedule_next_day:["giorno successivo","next day","lendemain","día siguiente","Folgetag","dia seguinte"],
        schedule_invalid:["Controlla le date, i giorni e gli orari: serve una fascia valida e non si può superare il limite di 20 fasce.","Check dates, days and time ranges; valid times and at most 20 ranges are required.","Vérifiez dates, jours et horaires ; maximum 20 plages.","Comprueba fechas, días y horarios; máximo 20 rangos.","Daten, Wochentage und Zeiten prüfen; höchstens 20 Zeitfenster.","Verifique datas, dias e horários; máximo 20 intervalos."],
        schedule_summary:["Date e orari","Dates & times","Dates et horaires","Fechas y horarios","Daten & Zeiten","Datas e horários"],
        MONDAY:["Lun","Mon","Lun","Lun","Mo","Seg"],
        TUESDAY:["Mar","Tue","Mar","Mar","Di","Ter"],
        WEDNESDAY:["Mer","Wed","Mer","Mié","Mi","Qua"],
        THURSDAY:["Gio","Thu","Jeu","Jue","Do","Qui"],
        FRIDAY:["Ven","Fri","Ven","Vie","Fr","Sex"],
        SATURDAY:["Sab","Sat","Sam","Sáb","Sa","Sáb"],
        SUNDAY:["Dom","Sun","Dim","Dom","So","Dom"],
        changed:["La selezione è cambiata. Chiudi e riapri la procedura.","Selection changed. Close and reopen the wizard.","La sélection a changé. Rouvrez l'assistant.","La selección ha cambiado. Vuelve a abrir el asistente.","Auswahl geändert. Assistent erneut öffnen.","A seleção mudou. Reabre o assistente."],
        anchor:["Pulsante nel pannello WME","Button in WME panel","Bouton dans WME","Botón en WME","Schaltfläche in WME","Botão no WME"],
        multi_selected:["Segmenti selezionati","Selected segments","Segments sélectionnés","Segmentos seleccionados","Ausgewählte Segmente","Segmentos selecionados"],
        multi_over_safe12:["Limite SAFE20 superato: seleziona al massimo 20 segmenti (massimo 20 restrizioni e 20 fasce per intera operazione).","SAFE20 limit exceeded: select at most 20 segments (maximum 20 restrictions and 20 time frames per entire operation).","Limite SAFE20 dépassée : sélectionnez au maximum 20 segments (maximum 20 restrictions et 20 plages par opération).","Límite SAFE20 superado: selecciona como máximo 20 segmentos (máximo 20 restricciones y 20 franjas por operación).","SAFE20-Limit überschritten: höchstens 20 Segmente auswählen (maximal 20 Beschränkungen und 20 Zeitfenster je Vorgang).","Limite SAFE20 excedido: seleciona no máximo 20 segmentos (máximo 20 restrições e 20 intervalos por operação)."],
        multi_no_common_direction:["Nessuna direzione comune tra i segmenti selezionati (es. sensi unici opposti): impossibile applicare la stessa restrizione al gruppo.","No common direction across the selected segments (e.g. opposite one-ways): the same restriction cannot be applied to the group.","Aucun sens commun entre les segments sélectionnés (ex. sens uniques opposés) : impossible d’appliquer la même restriction au groupe.","Ninguna dirección común entre los segmentos seleccionados (p. ej. sentidos únicos opuestos): no se puede aplicar la misma restricción al grupo.","Keine gemeinsame Richtung für die ausgewählten Segmente (z. B. entgegengesetzte Einbahnstraßen): gleiche Beschränkung nicht anwendbar.","Nenhuma direção comum entre os segmentos selecionados (ex. sentidos únicos opostos): impossível aplicar a mesma restrição ao grupo."],
        multi_country_mismatch:["I segmenti selezionati appartengono a Paesi diversi: elenco pass non disponibile per il gruppo.","Selected segments belong to different countries: permit list is unavailable for this group.","Les segments sélectionnés appartiennent à des pays différents : liste des permis indisponible pour le groupe.","Los segmentos seleccionados pertenecen a países distintos: lista de permisos no disponible para el grupo.","Die ausgewählten Segmente gehören zu verschiedenen Ländern: Berechtigungsliste für die Gruppe nicht verfügbar.","Os segmentos selecionados pertencem a países diferentes: lista de autorizações indisponível para o grupo."],
        multi_existing_alert_title:["Attenzione: restrizioni già presenti su alcuni segmenti","Warning: existing restrictions on some segments","Attention : restrictions déjà présentes sur certains segments","Atención: ya existen restricciones en algunos segmentos","Achtung: vorhandene Beschränkungen auf einigen Segmenten","Atenção: já existem restrições em alguns segmentos"],
        multi_existing_alert_body:["Per modificare o eliminare una singola restrizione esistente, seleziona solo quel segmento. Nel flusso multi-segmento l’aggiunta resta bloccata se anche un solo segmento presenta conflitti o sovrapposizioni.","To edit or delete a single existing restriction, select that segment alone. In multi-segment mode, adding stays blocked if even one segment has conflicts or overlaps.","Pour modifier ou supprimer une restriction existante, sélectionnez ce segment seul. En mode multi-segments, l’ajout reste bloqué si un seul segment présente un conflit ou chevauchement.","Para editar o eliminar una restricción existente, selecciona solo ese segmento. En modo multisegmento, añadir queda bloqueado si al menos un segmento tiene conflictos o solapamientos.","Um eine bestehende Beschränkung zu bearbeiten oder zu löschen, wähle dieses Segment einzeln aus. Im Mehrfachmodus bleibt das Hinzufügen bei jedem Konflikt oder jeder Überlappung blockiert.","Para editar ou eliminar uma restrição existente, seleciona apenas esse segmento. No modo multissegmento, adicionar fica bloqueado se pelo menos um segmento tiver conflitos ou sobreposições."],
        multi_segment_label:["Segmento","Segment","Segment","Segmento","Segment","Segmento"],
        multi_launch_suffix:["segmenti","segments","segments","segmentos","Segmente","segmentos"],
        multi_mode_banner:["Creazione guidata multi-segmento","Multi-segment guided creation","Création guidée multi-segments","Creación guiada multisegmento","Geführte Mehrfach-Erstellung","Criação guiada multissegmento"],
        multi_conflict_ok:["Nessun conflitto rilevato su tutti i segmenti selezionati","No conflicts detected across all selected segments","Aucun conflit détecté sur l’ensemble des segments sélectionnés","No se detectaron conflictos en los segmentos seleccionados","Keine Konflikte auf allen ausgewählten Segmenten erkannt","Nenhum conflito detetado em todos os segmentos selecionados"],
        multi_conflict_blocked:["Creazione bloccata: uno o più segmenti selezionati hanno conflitti, sovrapposizioni o dati non verificabili.","Creation blocked: one or more selected segments have conflicts, overlaps, or unverifiable data.","Création bloquée : un ou plusieurs segments sélectionnés présentent des conflits, chevauchements ou données non vérifiables.","Creación bloqueada: uno o más segmentos seleccionados tienen conflictos, solapamientos o datos no verificables.","Erstellung blockiert: mindestens ein ausgewähltes Segment hat Konflikte, Überlappungen oder nicht prüfbare Daten.","Criação bloqueada: um ou mais segmentos selecionados têm conflitos, sobreposições ou dados não verificáveis."],
        multi_safe12_live:["Stima totale operazione (SAFE20)","Total operation estimate (SAFE20)","Estimation totale (SAFE20)","Estimación total (SAFE20)","Gesamtschätzung (SAFE20)","Estimativa total (SAFE20)"],
        multi_safe12_over:["Limite SAFE20 superato (massimo 20 restrizioni e 20 fasce sull’intera operazione). Riduci fasce orarie o segmenti selezionati.","SAFE20 limit exceeded (maximum 20 restrictions and 20 time frames across the entire operation). Reduce time frames or selected segments.","Limite SAFE20 dépassée (maximum 20 restrictions et 20 plages sur toute l’opération). Réduisez les plages ou les segments.","Límite SAFE20 superado (máximo 20 restricciones y 20 franjas en toda la operación). Reduce franjas o segmentos.","SAFE20-Limit überschritten (maximal 20 Beschränkungen und 20 Zeitfenster insgesamt). Reduziere Zeitfenster oder Segmente.","Limite SAFE20 excedido (máximo 20 restrições e 20 intervalos em toda a operação). Reduz horários ou segmentos."],
        multi_toll_incompatible:["Esenzione pedaggio non compatibile su uno o più segmenti del gruppo","Toll exemption is incompatible on one or more segments in the group","Exemption de péage incompatible sur un ou plusieurs segments du groupe","Exención de peaje incompatible en uno o más segmentos del grupo","Mautbefreiung auf mindestens einem Segment der Gruppe nicht kompatibel","Isenção de portagem incompatível num ou mais segmentos do grupo"],
        multi_apply_btn:["Applica in sospeso su WME (tutti i segmenti)","Apply pending edits in WME (all segments)","Appliquer en attente dans WME (tous les segments)","Aplicar cambios pendientes en WME (todos los segmentos)","Ausstehend in WME anwenden (alle Segmente)","Aplicar pendentes no WME (todos os segmentos)"],
        multi_write_success_title:["Modifiche in sospeso applicate e verificate su tutti i segmenti","Pending edits applied and verified on all segments","Modifications en attente appliquées et vérifiées sur tous les segments","Cambios pendientes aplicados y verificados en todos los segmentos","Ausstehende Änderungen auf allen Segmenten angewendet und geprüft","Alterações pendentes aplicadas e verificadas em todos os segmentos"],
        multi_write_success_body:["Tutte le restrizioni sono state verificate su ciascun segmento. Il salvataggio WME è sempre manuale: controlla e salva in WME, oppure premi Ctrl+Z per annullare (1 volta per segmento).","All restrictions were verified on each segment. WME Save is always manual: review and save in WME, or press Ctrl+Z to undo (once per segment).","Toutes les restrictions ont été vérifiées sur chaque segment. L’enregistrement WME reste manuel : vérifiez puis enregistrez, ou utilisez Ctrl+Z (1 fois par segment).","Todas las restricciones se verificaron en cada segmento. El guardado en WME es siempre manual: revisa y guarda en WME, o pulsa Ctrl+Z (1 vez por segmento).","Alle Beschränkungen wurden je Segment geprüft. WME-Speichern bleibt manuell: prüfe und speichere in WME oder nutze Strg+Z (1× pro Segment).","Todas as restrições foram verificadas em cada segmento. A gravação no WME é sempre manual: revê e grava no WME, ou prime Ctrl+Z (1 vez por segmento)."],
        multi_write_rolled_back_all:["Errore o verifica fallita su un segmento del gruppo: tutte le modifiche appena eseguite sono state annullate automaticamente. Nessun segmento è stato modificato.","Error or verification failure on a segment in the group: all newly applied edits were rolled back automatically. No segment was modified.","Erreur ou vérification échouée sur un segment du groupe : toutes les modifications viennent d’être annulées automatiquement. Aucun segment modifié.","Error o fallo de verificación en un segmento del grupo: todos los cambios recién aplicados se revirtieron automáticamente. Ningún segmento fue modificado.","Fehler oder Prüfungsabweichung bei einem Segment: alle soeben ausgeführten Änderungen wurden automatisch rückgängig gemacht. Kein Segment wurde verändert.","Erro ou falha de verificação num segmento do grupo: todas as alterações recém-aplicadas foram revertidas automaticamente. Nenhum segmento foi modificado."],
        multi_write_partial_manual_undo:["Errore durante l’applicazione o il ripristino automatico del gruppo: controlla le modifiche in sospeso in WME e usa Annulla (Ctrl+Z) se necessario.","Error during group apply or automatic rollback: inspect pending edits in WME and use Undo (Ctrl+Z) if needed.","Erreur lors de l’application ou du retour arrière automatique du groupe : vérifiez les modifications en attente dans WME et utilisez Annuler (Ctrl+Z) si besoin.","Error durante la aplicación o la reversión automática del grupo: revisa los cambios pendientes en WME y usa Deshacer (Ctrl+Z) si es necesario.","Fehler beim Anwenden oder automatischen Rückgängigmachen der Gruppe: prüfe ausstehende Änderungen in WME und nutze bei Bedarf Rückgängig (Strg+Z).","Erro durante a aplicação ou reversão automática do grupo: verifica as alterações pendentes no WME e usa Anular (Ctrl+Z) se necessário."],
        multi_segment_ready:["Pronto","Ready","Prêt","Listo","Bereit","Pronto"],
        multi_segment_blocked:["Bloccato","Blocked","Bloqué","Bloqueado","Blockiert","Bloqueado"],
        schedule_split_toggle:["Imposta orari diversi per A→B e B→A","Set different schedules for A→B and B→A","Définir des horaires différents pour A→B et B→A","Configurar horarios diferentes para A→B y B→A","Unterschiedliche Zeiten für A→B und B→A festlegen","Definir horários diferentes para A→B e B→A"],
        schedule_split_intro:["Crea automaticamente restrizioni separate per A→B e B→A con i rispettivi orari (max 20 fasce).","Automatically creates separate A→B and B→A restrictions with their own schedules (max 20 frames).","Crée automatiquement des restrictions distinctes A→B et B→A avec leurs horaires (max 20 plages).","Crea automáticamente restricciones separadas para A→B y B→A con sus horarios (máx. 20 franjas).","Erstellt automatisch getrennte A→B- und B→A-Beschränkungen mit eigenen Zeiten (max. 20 Fenster).","Cria automaticamente restrições separadas para A→B e B→A com os respetivos horários (máx. 20 intervalos)."],
        schedule_split_copy:["Copia orari A→B in B→A","Copy A→B schedule to B→A","Copier les horaires A→B vers B→A","Copiar horarios A→B a B→A","A→B-Zeitplan nach B→A kopieren","Copiar horários A→B para B→A"],
        schedule_split_fwd:["Orari A→B","A→B schedule","Horaires A→B","Horarios A→B","Zeiten A→B","Horários A→B"],
        schedule_split_rev:["Orari B→A","B→A schedule","Horaires B→A","Horarios B→A","Zeiten B→A","Horários B→A"],
        schedule_split_summary_badge:["Orari separati per direzione (A→B e B→A)","Separate schedules by direction (A→B and B→A)","Horaires distincts par sens (A→B et B→A)","Horarios separados por dirección (A→B y B→A)","Getrennte Zeiten pro Richtung (A→B und B→A)","Horários separados por sentido (A→B e B→A)"],
        preset_section_title:["Preset locali","Local presets","Préréglages locaux","Preajustes locales","Lokale Vorlagen","Predefinições locais"],
        preset_select_placeholder:["-- Seleziona un preset --","-- Select a preset --","-- Sélectionnez un préréglage --","-- Selecciona un preajuste --","-- Vorlage auswählen --","-- Seleciona uma predefinição --"],
        preset_name_placeholder:["Nome del preset...","Preset name...","Nom du préréglage...","Nombre del preajuste...","Name der Vorlage...","Nome da predefinição..."],
        preset_none_saved:["Nessun preset locale salvato.","No local presets saved.","Aucun préréglage local enregistré.","No hay preajustes locales guardados.","Keine lokalen Vorlagen gespeichert.","Nenhuma predefinição local guardada."],
        preset_save_segment_btn:["Salva dal segmento","Save from segment","Enregistrer du segment","Guardar del segmento","Vom Segment speichern","Guardar do segmento"],
        preset_save_draft_title:["Salva questa configurazione come preset locale","Save this configuration as a local preset","Enregistrer cette configuration en préréglage local","Guardar esta configuración como preajuste local","Diese Konfiguration als lokale Vorlage speichern","Guardar esta configuração como predefinição local"],
        preset_save_draft_btn:["Salva preset","Save preset","Enregistrer préréglage","Guardar preajuste","Vorlage speichern","Guardar predefinição"],
        preset_preview_apply_btn:["Anteprima e applica","Preview and apply","Aperçu et appliquer","Vista previa y aplicar","Vorschau und anwenden","Pré-visualizar e aplicar"],
        preset_rename_btn:["Rinomina","Rename","Renommer","Renombrar","Umbenennen","Renomear"],
        preset_delete_btn:["Elimina","Delete","Supprimer","Eliminar","Löschen","Eliminar"],
        preset_saved_ok:["Preset salvato localmente.","Preset saved locally.","Préréglage enregistré localement.","Preajuste guardado localmente.","Vorlage lokal gespeichert.","Predefinição guardada localmente."],
        preset_deleted_ok:["Preset eliminato.","Preset deleted.","Préréglage supprimé.","Preajuste eliminado.","Vorlage gelöscht.","Predefinição eliminada."],
        preset_renamed_ok:["Preset rinominato.","Preset renamed.","Préréglage renommé.","Preajuste renombrado.","Vorlage umbenannt.","Predefinição renomeada."],
        preset_invalid_name:["Inserisci un nome preset valido.","Enter a valid preset name.","Saisissez un nom de préréglage valide.","Introduce un nombre de preajuste válido.","Einen gültigen Vorlagennamen eingeben.","Introduz um nome de predefinição válido."],
        preset_confirm_overwrite:["Esiste già un preset con questo nome. Sovrascriverlo?","A preset with this name already exists. Overwrite it?","Un préréglage porte déjà ce nom. L’écraser ?","Ya existe un preajuste con este nombre. ¿Sobrescribirlo?","Eine Vorlage mit diesem Namen existiert bereits. Überschreiben?","Já existe uma predefinição com este nome. Substituir?"],
        preset_confirm_delete:["Eliminare definitivamente questo preset locale?","Permanently delete this local preset?","Supprimer définitivement ce préréglage local ?","¿Eliminar definitivamente este preajuste local?","Diese lokale Vorlage endgültig löschen?","Eliminar definitivamente esta predefinição local?"],
        preset_rename_prompt:["Nuovo nome per il preset:","New name for the preset:","Nouveau nom pour le préréglage :","Nuevo nombre para el preajuste:","Neuer Name für die Vorlage:","Novo nome para a predefinição:"],
        preset_preview_title:["Anteprima applicazione preset","Preset apply preview","Aperçu d’application du préréglage","Vista previa de aplicación del preajuste","Vorschau Vorlagenanwendung","Pré-visualização da predefinição"],
        preset_inverted_note:["Direzione invertita automaticamente (A→B ↔ B→A) per adattarsi al senso unico del segmento.","Direction automatically inverted (A→B ↔ B→A) to match the segment one-way direction.","Sens inversé automatiquement (A→B ↔ B→A) pour correspondre au sens unique du segment.","Dirección invertida automáticamente (A→B ↔ B→A) para adaptarse al sentido único del segmento.","Richtung automatisch umgekehrt (A→B ↔ B→A) für die Einbahnrichtung des Segments.","Sentido invertido automaticamente (A→B ↔ B→A) para corresponder ao sentido único do segmento."],
        preset_moto_missing_data:["Preset moto salvato senza i dati completi delle condizioni motore: risalvalo dalla restrizione originale.","Motorcycle preset was saved without complete engine data: re-save it from the original restriction.","Préréglage moto enregistré sans données moteur complètes : réenregistrez-le depuis la règle d’origine.","Preajuste de moto guardado sin datos completos del motor: vuelve a guardarlo desde la restricción original.","Motorrad-Vorlage ohne vollständige Motordaten gespeichert: bitte aus der Originalbeschränkung neu speichern.","Predefinição de motociclo guardada sem dados completos do motor: volta a guardar a partir da restrição original."],
        preset_direction_unavailable:["La direzione di una restrizione del preset non è compatibile con il senso di marcia del segmento selezionato.","A restriction direction in this preset is not compatible with the selected segment’s travel direction.","Le sens d’une restriction de ce préréglage est incompatible avec le segment sélectionné.","La dirección de una restricción de este preajuste no es compatible con el segmento seleccionado.","Eine Beschränkungsrichtung dieser Vorlage ist nicht mit dem gewählten Segment kompatibel.","O sentido de uma restrição desta predefinição não é compatível com o segmento selecionado."],
        preset_conflict_blocked:["Applicazione del preset bloccata: una o più restrizioni del preset risultano in conflitto o sovrapposte a restrizioni già presenti.","Preset apply blocked: one or more preset restrictions conflict with or overlap existing restrictions.","Application du préréglage bloquée : conflit ou chevauchement avec des restrictions existantes.","Aplicación del preajuste bloqueada: conflicto o solapamiento con restricciones existentes.","Vorlagenanwendung blockiert: Konflikt oder Überlappung mit bestehenden Beschränkungen.","Aplicação da predefinição bloqueada: conflito ou sobreposição com restrições existentes."],
        preset_empty_segment:["Seleziona un solo segmento con almeno una restrizione per salvare un preset.","Select a single segment with at least one restriction to save a preset.","Sélectionnez un seul segment avec au moins une restriction pour enregistrer un préréglage.","Selecciona un solo segmento con al menos una restricción para guardar un preajuste.","Wähle ein einzelnes Segment mit mindestens einer Beschränkung zum Speichern.","Seleciona um único segmento com pelo menos uma restrição para guardar uma predefinição."],
        preset_two_way_badge:["doppio senso","two-way","double sens","doble sentido","beide Richtungen","dois sentidos"],
        preset_corrupt_error:["Preset non leggibile o formato non supportato.","Preset is unreadable or uses an unsupported format.","Préréglage illisible ou format non pris en charge.","Preajuste ilegible o formato no compatible.","Vorlage unlesbar oder nicht unterstütztes Format.","Predefinição ilegível ou formato não suportado."],
        preset_storage_unavailable:["Archivio locale del browser (localStorage) non disponibile.","Browser local storage (localStorage) is unavailable.","Stockage local du navigateur (localStorage) indisponible.","Almacenamiento local del navegador (localStorage) no disponible.","Lokaler Browserspeicher (localStorage) nicht verfügbar.","Armazenamento local do navegador (localStorage) indisponível."],
        preset_sync_label:["Salva automaticamente anche i preset nel foglio «Preset» di questo Foglio Google","Also save presets automatically to the “Preset” sheet of this Google Sheet","Enregistrer aussi automatiquement les préréglages dans la feuille « Preset » de ce Google Sheet","Guardar también automáticamente los preajustes en la hoja «Preset» de esta Hoja de Google","Voreinstellungen zusätzlich automatisch im Blatt „Preset“ dieser Google-Tabelle speichern","Guardar também automaticamente as predefinições na folha «Preset» desta Folha do Google"],
        preset_sync_hint:["Ogni preset creato, modificato o eliminato viene salvato sul Foglio e ripristinato sugli altri browser collegati. Se avevi già collegato il Foglio, copia di nuovo il codice Apps Script, incollalo al posto del precedente e pubblica una nuova versione (Esegui deployment → Gestisci deployment → Modifica → Nuova versione): l'URL resta lo stesso. Il foglio «Preset» contiene i dati completi dei preset (anche pass e regole targa): non condividerlo.","Every preset you create, edit or delete is saved to the Sheet and restored in the other linked browsers. If the Sheet was already linked, copy the Apps Script code again, paste it over the old one and publish a new version (Deploy → Manage deployments → Edit → New version): the URL stays the same. The “Preset” sheet holds the full preset data (including permits and plate rules): do not share it.","Chaque préréglage créé, modifié ou supprimé est enregistré dans la feuille et restauré dans les autres navigateurs liés. Si la feuille était déjà liée, copiez à nouveau le code Apps Script, collez-le à la place de l’ancien et publiez une nouvelle version (Déployer → Gérer les déploiements → Modifier → Nouvelle version) : l’URL reste la même. La feuille « Preset » contient les données complètes des préréglages (y compris pass et règles de plaque) : ne la partagez pas.","Cada preajuste creado, modificado o eliminado se guarda en la hoja y se restaura en los demás navegadores vinculados. Si la hoja ya estaba vinculada, copia de nuevo el código de Apps Script, pégalo en lugar del anterior y publica una nueva versión (Implementar → Gestionar implementaciones → Editar → Nueva versión): la URL no cambia. La hoja «Preset» contiene los datos completos de los preajustes (también pases y reglas de matrícula): no la compartas.","Jede erstellte, geänderte oder gelöschte Voreinstellung wird im Blatt gespeichert und in den anderen verbundenen Browsern wiederhergestellt. War die Tabelle bereits verbunden, kopiere den Apps-Script-Code erneut, ersetze damit den alten und veröffentliche eine neue Version (Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Neue Version): die URL bleibt gleich. Das Blatt „Preset“ enthält die vollständigen Daten der Voreinstellungen (auch Berechtigungen und Kennzeichenregeln): nicht teilen.","Cada predefinição criada, alterada ou eliminada é guardada na folha e restaurada nos outros navegadores ligados. Se a folha já estava ligada, copie de novo o código Apps Script, cole-o no lugar do anterior e publique uma nova versão (Implementar → Gerir implementações → Editar → Nova versão): o URL mantém-se. A folha «Preset» contém os dados completos das predefinições (incluindo passes e regras de matrícula): não a partilhe."],
        preset_sync_active:["Salvataggio automatico dei preset sul Foglio Google attivo","Automatic preset backup to Google Sheet is on","Sauvegarde automatique des préréglages dans Google Sheet activée","Copia automática de los preajustes en Hoja de Google activada","Automatische Sicherung der Voreinstellungen in Google Tabellen aktiv","Cópia automática das predefinições na Folha do Google ativa"],
        preset_sync_last:["ultimo salvataggio {time}","last saved {time}","dernier enregistrement {time}","último guardado {time}","zuletzt gespeichert {time}","última gravação {time}"],
        preset_sync_ok:["Preset salvati sul Foglio Google: {n} (aggiornati da altri browser: {i}).","Presets saved to Google Sheet: {n} (updated from other browsers: {i}).","Préréglages enregistrés dans Google Sheet : {n} (mis à jour depuis d’autres navigateurs : {i}).","Preajustes guardados en Hoja de Google: {n} (actualizados desde otros navegadores: {i}).","In Google Tabellen gespeicherte Voreinstellungen: {n} (aus anderen Browsern aktualisiert: {i}).","Predefinições guardadas na Folha do Google: {n} (atualizadas de outros navegadores: {i})."],
        preset_sync_now_btn:["Salva ora sul Foglio","Save to Sheet now","Enregistrer maintenant","Guardar ahora en la hoja","Jetzt im Blatt speichern","Guardar agora na folha"],
        preset_sync_script_outdated:["Il codice Apps Script del Foglio è di una versione precedente e non può salvare i preset: in «Configura Foglio Google» copia di nuovo il codice, incollalo al posto del precedente e pubblica una nuova versione del deployment.","The Sheet's Apps Script code is from an older version and cannot save presets: in “Set up Google Sheet” copy the code again, paste it over the old one and publish a new deployment version.","Le code Apps Script de la feuille provient d’une version antérieure et ne peut pas enregistrer les préréglages : dans « Configurer Google Sheet », copiez à nouveau le code, collez-le à la place de l’ancien et publiez une nouvelle version du déploiement.","El código de Apps Script de la hoja es de una versión anterior y no puede guardar preajustes: en «Configurar Hoja de Google» copia de nuevo el código, pégalo en lugar del anterior y publica una nueva versión de la implementación.","Der Apps-Script-Code der Tabelle stammt aus einer älteren Version und kann keine Voreinstellungen speichern: Kopiere unter „Google Sheet einrichten“ den Code erneut, ersetze damit den alten und veröffentliche eine neue Bereitstellungsversion.","O código Apps Script da folha é de uma versão anterior e não consegue guardar predefinições: em «Configurar Folha Google» copie de novo o código, cole-o no lugar do anterior e publique uma nova versão da implementação."],
        preset_sync_too_large:["{n} preset troppo grandi per il Foglio: conservali con il Backup JSON.","{n} presets are too large for the Sheet: keep them with the JSON Backup.","{n} préréglages trop volumineux pour la feuille : conservez-les avec la sauvegarde JSON.","{n} preajustes demasiado grandes para la hoja: consérvalos con la copia JSON.","{n} Voreinstellungen sind zu groß für das Blatt: sichere sie mit dem JSON-Backup.","{n} predefinições demasiado grandes para a folha: guarde-as com a cópia JSON."],
        preset_sync_invalid:["{n} preset non validi ignorati.","{n} invalid presets ignored.","{n} préréglages non valides ignorés.","{n} preajustes no válidos ignorados.","{n} ungültige Voreinstellungen ignoriert.","{n} predefinições inválidas ignoradas."],
        preset_local_warning:["I preset sono salvati solo in questo browser: se cancelli i dati di navigazione, cambi browser o PC, potrebbero andare persi. Esporta regolarmente il Backup JSON oppure attiva il salvataggio automatico sul Foglio Google (Scadenze e Foglio Google → Configura Foglio Google).","Presets are stored only in this browser: clearing browsing data or changing browser or PC can lose them. Export the JSON Backup regularly or turn on automatic saving to Google Sheet (Expirations & Google Sheet → Set up Google Sheet).","Les préréglages sont enregistrés uniquement dans ce navigateur : effacer les données de navigation ou changer de navigateur ou de PC peut les faire perdre. Exportez régulièrement la sauvegarde JSON ou activez l’enregistrement automatique dans Google Sheet (Échéances et Google Sheet → Configurer Google Sheet).","Los preajustes se guardan solo en este navegador: si borras los datos de navegación o cambias de navegador o PC, podrían perderse. Exporta regularmente la copia JSON o activa el guardado automático en Hoja de Google (Vencimientos y Hoja de Google → Configurar Hoja de Google).","Voreinstellungen werden nur in diesem Browser gespeichert: Beim Löschen der Browserdaten oder beim Wechsel von Browser oder PC können sie verloren gehen. Exportiere regelmäßig das JSON-Backup oder aktiviere das automatische Speichern in Google Tabellen (Ablaufdaten & Google Sheet → Google Sheet einrichten).","As predefinições são guardadas apenas neste navegador: se apagar os dados de navegação ou mudar de navegador ou PC, podem perder-se. Exporte regularmente a cópia JSON ou ative a gravação automática na Folha do Google (Validades e Folha Google → Configurar Folha Google)."],
        backup_local_warning:["Preset e calendari sono salvati solo in questo browser: senza un backup potrebbero andare persi se cancelli i dati di navigazione o cambi browser o PC. Esporta regolarmente il JSON (i preset possono anche essere salvati in automatico sul Foglio Google).","Presets and calendars are stored only in this browser: without a backup they can be lost if you clear browsing data or change browser or PC. Export the JSON regularly (presets can also be saved automatically to Google Sheet).","Préréglages et calendriers sont enregistrés uniquement dans ce navigateur : sans sauvegarde, ils peuvent être perdus si vous effacez les données de navigation ou changez de navigateur ou de PC. Exportez régulièrement le JSON (les préréglages peuvent aussi être enregistrés automatiquement dans Google Sheet).","Preajustes y calendarios se guardan solo en este navegador: sin una copia podrían perderse si borras los datos de navegación o cambias de navegador o PC. Exporta regularmente el JSON (los preajustes también pueden guardarse automáticamente en Hoja de Google).","Voreinstellungen und Kalender werden nur in diesem Browser gespeichert: Ohne Backup können sie beim Löschen der Browserdaten oder beim Wechsel von Browser oder PC verloren gehen. Exportiere regelmäßig das JSON (Voreinstellungen können auch automatisch in Google Tabellen gespeichert werden).","Predefinições e calendários são guardados apenas neste navegador: sem uma cópia podem perder-se se apagar os dados de navegação ou mudar de navegador ou PC. Exporte regularmente o JSON (as predefinições também podem ser guardadas automaticamente na Folha do Google)."],
        cal_section_title:["Calendari avanzati","Advanced calendars","Calendriers avancés","Calendarios avanzados","Erweiterte Kalender","Calendários avançados"],
        cal_select_placeholder:["-- Seleziona un calendario --","-- Select a calendar --","-- Sélectionnez un calendrier --","-- Selecciona un calendario --","-- Kalender auswählen --","-- Seleciona um calendário --"],
        cal_none_saved:["Nessun calendario avanzato salvato.","No advanced calendars saved.","Aucun calendrier avancé enregistré.","No hay calendarios avanzados guardados.","Keine erweiterten Kalender gespeichert.","Nenhum calendário avançado guardado."],
        cal_new_btn:["Nuovo calendario","New calendar","Nouveau calendrier","Nuevo calendario","Neuer Kalender","Novo calendário"],
        cal_edit_btn:["Modifica","Edit","Modifier","Editar","Bearbeiten","Editar"],
        cal_apply_only_btn:["Applica solo calendario","Apply calendar only","Appliquer calendrier seul","Aplicar solo calendario","Nur Kalender anwenden","Aplicar só calendário"],
        cal_link_preset_btn:["Collega al preset","Link to preset","Lier au préréglage","Vincular al preajuste","Mit Vorlage verknüpfen","Ligar à predefinição"],
        cal_unlink_preset_btn:["Scollega dal preset","Unlink from preset","Délier du préréglage","Desvincular del preajuste","Von Vorlage trennen","Desligar da predefinição"],
        cal_delete_btn:["Elimina","Delete","Supprimer","Eliminar","Löschen","Eliminar"],
        cal_renew_btn:["Rinnova","Renew","Renouveler","Renovar","Verlängern","Renovar"],
        cal_editor_title:["Editor calendario avanzato","Advanced calendar editor","Éditeur de calendrier avancé","Editor de calendario avanzado","Erweiterter Kalender-Editor","Editor de calendário avançado"],
        cal_name_label:["Nome del calendario","Calendar name","Nom du calendrier","Nombre del calendario","Kalendername","Nome do calendário"],
        cal_timezone_label:["Fuso orario (IANA, es. Europe/Rome)","Time zone (IANA, e.g. Europe/Rome)","Fuseau horaire (IANA, ex. Europe/Rome)","Zona horaria (IANA, ej. Europe/Rome)","Zeitzone (IANA, z. B. Europe/Rome)","Fuso horário (IANA, ex. Europe/Rome)"],
        cal_ranged_label:["Limita a un intervallo di date preciso","Limit to an exact date range","Limiter à une période précise","Limitar a un intervalo de fechas","Auf einen genauen Zeitraum begrenzen","Limitar a um intervalo de datas"],
        cal_repeat_yearly_label:["Ripeti ogni anno","Repeat yearly","Répéter chaque année","Repetir cada año","Jährlich wiederholen","Repetir todos os anos"],
        cal_slots_title:["Fasce settimanali","Weekly time slots","Plages hebdomadaires","Franjas semanales","Wöchentliche Zeitfenster","Horários semanais"],
        cal_holidays_title:["Festività pubbliche (Nager.Holidays)","Public holidays (Nager.Holidays)","Jours fériés (Nager.Holidays)","Festivos públicos (Nager.Holidays)","Gesetzliche Feiertage (Nager.Holidays)","Feriados públicos (Nager.Holidays)"],
        cal_wiz_step_type:["Tipo","Type","Type","Tipo","Art","Tipo"],
        cal_wiz_step_period:["Nome e periodo","Name and period","Nom et période","Nombre y periodo","Name und Zeitraum","Nome e período"],
        cal_wiz_step_slots:["Giorni e orari","Days and times","Jours et horaires","Días y horarios","Tage und Uhrzeiten","Dias e horários"],
        cal_wiz_step_rules:["Ricorrenze","Recurrences","Récurrences","Recurrencias","Wiederholungen","Recorrências"],
        cal_wiz_step_holidays:["Festività","Holidays","Jours fériés","Festivos","Feiertage","Feriados"],
        cal_wiz_step_extras:["Esclusioni","Exclusions","Exclusions","Exclusiones","Ausschlüsse","Exclusões"],
        cal_wiz_step_summary:["Riepilogo","Summary","Récapitulatif","Resumen","Zusammenfassung","Resumo"],
        cal_wiz_type_q:["Quando deve essere attiva la restrizione?","When should the restriction be active?","Quand la restriction doit-elle être active ?","¿Cuándo debe estar activa la restricción?","Wann soll die Einschränkung aktiv sein?","Quando deve a restrição estar ativa?"],
        cal_type_weekly:["Ogni settimana, in giorni e orari fissi","Every week, on fixed days and times","Chaque semaine, à jours et heures fixes","Cada semana, en días y horarios fijos","Jede Woche, an festen Tagen und Zeiten","Todas as semanas, em dias e horários fixos"],
        cal_type_weekly_desc:["Es. dal lunedì al venerdì dalle 8 alle 18 (ZTL, scuole, mercati settimanali).","E.g. Monday to Friday 8:00–18:00 (limited traffic zones, schools, weekly markets).","Ex. du lundi au vendredi de 8 h à 18 h (zones à trafic limité, écoles, marchés).","Ej. de lunes a viernes de 8 a 18 (zonas restringidas, colegios, mercados semanales).","Z. B. Montag bis Freitag 8–18 Uhr (Verkehrsberuhigung, Schulen, Wochenmärkte).","Ex. de segunda a sexta das 8 às 18 (zonas condicionadas, escolas, mercados semanais)."],
        cal_type_holidays:["Solo nei giorni festivi","On holidays only","Uniquement les jours fériés","Solo en festivos","Nur an Feiertagen","Apenas nos feriados"],
        cal_type_holidays_desc:["Es. chiusura al traffico a Natale, Pasqua e nelle altre festività nazionali o regionali.","E.g. closed to traffic at Christmas, Easter and other national or regional holidays.","Ex. fermeture à Noël, Pâques et les autres jours fériés nationaux ou régionaux.","Ej. cierre al tráfico en Navidad, Semana Santa y otros festivos nacionales o regionales.","Z. B. Sperrung an Weihnachten, Ostern und anderen gesetzlichen Feiertagen.","Ex. fecho ao trânsito no Natal, Páscoa e outros feriados nacionais ou regionais."],
        cal_type_special:["In date ricorrenti speciali","On special recurring dates","À des dates récurrentes spéciales","En fechas recurrentes especiales","An besonderen wiederkehrenden Terminen","Em datas recorrentes especiais"],
        cal_type_special_desc:["Es. mercato il 2° lunedì del mese, il giorno 15 di ogni mese o a Pasqua.","E.g. market on the 2nd Monday of the month, on the 15th of each month or at Easter.","Ex. marché le 2e lundi du mois, le 15 de chaque mois ou à Pâques.","Ej. mercado el 2.º lunes del mes, el día 15 de cada mes o en Pascua.","Z. B. Markt am 2. Montag im Monat, am 15. jedes Monats oder an Ostern.","Ex. mercado na 2.ª segunda-feira do mês, no dia 15 de cada mês ou na Páscoa."],
        cal_wiz_period_hint:["Dai un nome riconoscibile e scegli il periodo di validità. Con una data di fine riceverai un avviso prima della scadenza.","Give a recognisable name and choose the validity period. With an end date you will be warned before it expires.","Donnez un nom reconnaissable et choisissez la période de validité. Avec une date de fin, vous serez averti avant l’échéance.","Pon un nombre reconocible y elige el periodo de validez. Con fecha de fin recibirás un aviso antes del vencimiento.","Gib einen erkennbaren Namen und wähle den Gültigkeitszeitraum. Mit Enddatum wirst du vor dem Ablauf gewarnt.","Dá um nome reconhecível e escolhe o período de validade. Com data de fim recebes um aviso antes do vencimento."],
        cal_wiz_period_required:["Questo tipo di calendario richiede una data di inizio e una di fine.","This calendar type needs a start and an end date.","Ce type de calendrier exige une date de début et de fin.","Este tipo de calendario requiere fecha de inicio y de fin.","Dieser Kalendertyp benötigt ein Start- und Enddatum.","Este tipo de calendário exige data de início e de fim."],
        cal_wiz_timezone_more:["Fuso orario (avanzato)","Time zone (advanced)","Fuseau horaire (avancé)","Zona horaria (avanzado)","Zeitzone (erweitert)","Fuso horário (avançado)"],
        cal_wiz_slots_hint:["Scegli i giorni della settimana e gli orari in cui la restrizione è attiva. Puoi aggiungere più fasce (es. mattina e pomeriggio).","Choose the weekdays and times when the restriction is active. You can add several slots (e.g. morning and afternoon).","Choisissez les jours et horaires où la restriction est active. Vous pouvez ajouter plusieurs plages (ex. matin et après-midi).","Elige los días y horarios en que la restricción está activa. Puedes añadir varias franjas (ej. mañana y tarde).","Wähle Wochentage und Uhrzeiten, an denen die Einschränkung gilt. Mehrere Zeitfenster sind möglich (z. B. vormittags und nachmittags).","Escolhe os dias e horários em que a restrição está ativa. Podes adicionar várias faixas (ex. manhã e tarde)."],
        cal_wiz_rules_hint:["Aggiungi una o più ricorrenze: n-esimo giorno della settimana del mese, giorno fisso del mese, n-esimo giorno di un mese dell'anno o Pasqua.","Add one or more recurrences: nth weekday of the month, fixed day of the month, nth weekday of a month each year, or Easter.","Ajoutez une ou plusieurs récurrences : n-ième jour de la semaine du mois, jour fixe du mois, n-ième jour d’un mois de l’année ou Pâques.","Añade una o más recurrencias: n-ésimo día de la semana del mes, día fijo del mes, n-ésimo día de un mes del año o Pascua.","Füge eine oder mehrere Wiederholungen hinzu: n-ter Wochentag im Monat, fester Monatstag, n-ter Wochentag eines Monats jährlich oder Ostern.","Adiciona uma ou mais recorrências: n-ésimo dia da semana do mês, dia fixo do mês, n-ésimo dia de um mês do ano ou Páscoa."],
        cal_wiz_holidays_hint_exclude:["Facoltativo: se attivi l'opzione, nei giorni festivi la restrizione NON sarà attiva.","Optional: when enabled, the restriction will NOT be active on holidays.","Facultatif : si activé, la restriction ne sera PAS active les jours fériés.","Opcional: si lo activas, la restricción NO estará activa en festivos.","Optional: Wenn aktiviert, gilt die Einschränkung an Feiertagen NICHT.","Opcional: se ativares, a restrição NÃO estará ativa nos feriados."],
        cal_wiz_holidays_hint_only:["Carica le festività del Paese (e facoltativamente della Regione) per il periodo scelto: saranno gli unici giorni in cui la restrizione è attiva.","Load the holidays of the country (and optionally the region) for the chosen period: they will be the only days the restriction is active.","Chargez les jours fériés du pays (et éventuellement de la région) pour la période : ce seront les seuls jours actifs.","Carga los festivos del país (y opcionalmente de la región) para el periodo: serán los únicos días activos.","Lade die Feiertage des Landes (optional der Region) für den Zeitraum: Sie sind die einzigen aktiven Tage.","Carrega os feriados do país (e opcionalmente da região) para o período: serão os únicos dias ativos."],
        cal_wiz_holidays_exclude_label:["Escludi le festività pubbliche (restrizione NON attiva nei giorni festivi)","Exclude public holidays (restriction NOT active on holidays)","Exclure les jours fériés (restriction NON active ces jours-là)","Excluir los festivos (restricción NO activa en festivos)","Feiertage ausschließen (Einschränkung an Feiertagen NICHT aktiv)","Excluir os feriados (restrição NÃO ativa nos feriados)"],
        cal_wiz_extras_hint:["Facoltativo: aggiungi periodi in cui la restrizione non deve essere attiva (es. vacanze scolastiche) o feste locali annuali (es. Santo Patrono).","Optional: add periods when the restriction must not be active (e.g. school breaks) or local annual holidays (e.g. patron saint).","Facultatif : ajoutez des périodes sans restriction (ex. vacances scolaires) ou des fêtes locales annuelles (ex. saint patron).","Opcional: añade periodos sin restricción (ej. vacaciones escolares) o festivos locales anuales (ej. santo patrón).","Optional: Zeiträume ohne Einschränkung (z. B. Schulferien) oder lokale jährliche Feiertage (z. B. Schutzpatron) hinzufügen.","Opcional: adiciona períodos sem restrição (ex. férias escolares) ou feriados locais anuais (ex. santo padroeiro)."],
        cal_wiz_extras_only_hint:["In modalità «Solo nei giorni festivi» le feste locali annuali si aggiungono alle festività attive; i periodi esclusi restano sempre esclusi.","In “holidays only” mode, local annual holidays are added to the active holidays; excluded periods always stay excluded.","En mode « jours fériés uniquement », les fêtes locales s’ajoutent aux jours actifs ; les périodes exclues restent exclues.","En modo «solo festivos», los festivos locales se suman a los días activos; los periodos excluidos siguen excluidos.","Im Modus „Nur an Feiertagen“ kommen lokale Feiertage zu den aktiven Tagen hinzu; ausgeschlossene Zeiträume bleiben ausgeschlossen.","No modo «apenas feriados», os feriados locais juntam-se aos dias ativos; os períodos excluídos continuam excluídos."],
        cal_wiz_extras_special_title:["Date speciali aggiuntive (avanzato)","Additional special dates (advanced)","Dates spéciales supplémentaires (avancé)","Fechas especiales adicionales (avanzado)","Zusätzliche besondere Termine (erweitert)","Datas especiais adicionais (avançado)"],
        cal_wiz_summary_hint:["Controlla il riepilogo e l'anteprima delle fasce, poi salva il calendario.","Check the summary and the time frame preview, then save the calendar.","Vérifiez le récapitulatif et l’aperçu des plages, puis enregistrez le calendrier.","Revisa el resumen y la vista previa de las franjas y guarda el calendario.","Prüfe Zusammenfassung und Vorschau der Zeitfenster und speichere den Kalender.","Verifica o resumo e a pré-visualização das faixas e guarda o calendário."],
        cal_wiz_err_name:["Inserisci un nome per il calendario.","Enter a name for the calendar.","Saisissez un nom pour le calendrier.","Escribe un nombre para el calendario.","Gib einen Namen für den Kalender ein.","Escreve um nome para o calendário."],
        cal_wiz_err_dates:["Controlla le date: la data di inizio non può essere successiva a quella di fine.","Check the dates: the start date cannot be after the end date.","Vérifiez les dates : le début ne peut pas suivre la fin.","Revisa las fechas: el inicio no puede ser posterior al fin.","Prüfe die Daten: Der Beginn darf nicht nach dem Ende liegen.","Verifica as datas: o início não pode ser posterior ao fim."],
        cal_wiz_err_slots_empty:["Aggiungi almeno una fascia oraria.","Add at least one time slot.","Ajoutez au moins une plage horaire.","Añade al menos una franja horaria.","Füge mindestens ein Zeitfenster hinzu.","Adiciona pelo menos uma faixa horária."],
        cal_wiz_err_slot_days:["Ogni fascia deve avere almeno un giorno della settimana.","Each slot needs at least one weekday.","Chaque plage doit avoir au moins un jour.","Cada franja necesita al menos un día.","Jedes Zeitfenster braucht mindestens einen Wochentag.","Cada faixa precisa de pelo menos um dia."],
        cal_wiz_err_slot_time:["In ogni fascia l'orario di inizio deve essere diverso da quello di fine.","In each slot the start time must differ from the end time.","Dans chaque plage, l’heure de début doit différer de celle de fin.","En cada franja la hora de inicio debe ser distinta de la de fin.","In jedem Zeitfenster müssen Beginn und Ende verschieden sein.","Em cada faixa a hora de início deve ser diferente da de fim."],
        cal_wiz_err_rules_empty:["Aggiungi almeno una ricorrenza.","Add at least one recurrence.","Ajoutez au moins une récurrence.","Añade al menos una recurrencia.","Füge mindestens eine Wiederholung hinzu.","Adiciona pelo menos uma recorrência."],
        cal_wiz_err_holidays:["Carica le festività per il Paese, la Regione e il periodo scelti.","Load the holidays for the chosen country, region and period.","Chargez les jours fériés du pays, de la région et de la période choisis.","Carga los festivos del país, región y periodo elegidos.","Lade die Feiertage für Land, Region und Zeitraum.","Carrega os feriados do país, região e período escolhidos."],
        cal_wiz_preview_compact:["Anteprima: {n} / 20 fasce","Preview: {n} / 20 time frames","Aperçu : {n} / 20 plages","Vista previa: {n} / 20 franjas","Vorschau: {n} / 20 Zeitfenster","Pré-visualização: {n} / 20 faixas"],
        cal_sum_type:["Tipo","Type","Type","Tipo","Art","Tipo"],
        cal_sum_period:["Periodo","Period","Période","Periodo","Zeitraum","Período"],
        cal_sum_no_end:["Senza scadenza","No end date","Sans échéance","Sin vencimiento","Ohne Ablauf","Sem fim"],
        cal_sum_yearly:["ripetuto ogni anno","repeated every year","répété chaque année","repetido cada año","jährlich wiederholt","repetido todos os anos"],
        cal_sum_slots:["Giorni e orari","Days and times","Jours et horaires","Días y horarios","Tage und Uhrzeiten","Dias e horários"],
        cal_sum_rules:["Ricorrenze","Recurrences","Récurrences","Recurrencias","Wiederholungen","Recorrências"],
        cal_sum_holidays:["Festività","Holidays","Jours fériés","Festivos","Feiertage","Feriados"],
        cal_sum_holidays_none:["Non usate","Not used","Non utilisés","No usados","Nicht verwendet","Não usados"],
        cal_sum_holidays_excluded:["Escluse ({place}, {n} giorni)","Excluded ({place}, {n} days)","Exclus ({place}, {n} jours)","Excluidos ({place}, {n} días)","Ausgeschlossen ({place}, {n} Tage)","Excluídos ({place}, {n} dias)"],
        cal_sum_holidays_only:["Solo nei giorni festivi ({place}, {n} giorni)","Holidays only ({place}, {n} days)","Jours fériés uniquement ({place}, {n} jours)","Solo festivos ({place}, {n} días)","Nur Feiertage ({place}, {n} Tage)","Apenas feriados ({place}, {n} dias)"],
        cal_sum_extras:["Esclusioni","Exclusions","Exclusions","Exclusiones","Ausschlüsse","Exclusões"],
        cal_sum_extras_value:["{r} periodi esclusi · {l} feste locali","{r} excluded periods · {l} local holidays","{r} périodes exclues · {l} fêtes locales","{r} periodos excluidos · {l} festivos locales","{r} ausgeschlossene Zeiträume · {l} lokale Feiertage","{r} períodos excluídos · {l} feriados locais"],
        cal_save_next_hint:["Il calendario viene salvato localmente: potrai applicarlo alle restrizioni dallo Step «Quando» della procedura guidata o con «Applica solo calendario».","The calendar is saved locally: apply it from the wizard “When” step or with “Apply calendar only”.","Le calendrier est enregistré localement : appliquez-le depuis l’étape « Quand » ou avec « Appliquer le calendrier seul ».","El calendario se guarda localmente: aplícalo desde el paso «Cuándo» o con «Aplicar solo calendario».","Der Kalender wird lokal gespeichert: Anwenden im Schritt „Wann“ oder mit „Nur Kalender anwenden“.","O calendário é guardado localmente: aplica-o no passo «Quando» ou com «Aplicar apenas calendário»."],
        cal_holiday_mode_only_hint:["Le fasce orarie si applicano solo alle festività (pubbliche e locali annuali) che cadono nei giorni della settimana selezionati; i periodi esclusi personalizzati restano esclusi.","Time slots apply only to holidays (public and local annual) falling on the selected weekdays; custom excluded periods stay excluded.","Les plages horaires ne s’appliquent qu’aux jours fériés (publics et locaux annuels) tombant les jours de semaine choisis ; les périodes exclues personnalisées restent exclues.","Las franjas horarias solo se aplican a los festivos (públicos y locales anuales) que caen en los días de la semana elegidos; los periodos excluidos personalizados siguen excluidos.","Zeitfenster gelten nur für Feiertage (gesetzliche und lokale jährliche), die auf die gewählten Wochentage fallen; eigene ausgeschlossene Zeiträume bleiben ausgeschlossen.","As faixas horárias aplicam-se apenas aos feriados (públicos e locais anuais) que caem nos dias da semana escolhidos; os períodos excluídos personalizados continuam excluídos."],
        cal_holiday_only_all_days_btn:["Tutti i giorni · Tutto il giorno","Every day · All day","Tous les jours · Toute la journée","Todos los días · Todo el día","Jeden Tag · Ganztägig","Todos os dias · Todo o dia"],
        cal_holiday_only_empty:["Nessuna festività nel periodo per i giorni della settimana selezionati: carica le festività o controlla le fasce orarie.","No holiday in the period on the selected weekdays: load the holidays or check the time slots.","Aucun jour férié dans la période pour les jours de semaine choisis : chargez les jours fériés ou vérifiez les plages horaires.","Ningún festivo en el periodo para los días de la semana elegidos: carga los festivos o revisa las franjas horarias.","Kein Feiertag im Zeitraum an den gewählten Wochentagen: Feiertage laden oder Zeitfenster prüfen.","Nenhum feriado no período nos dias da semana escolhidos: carrega os feriados ou verifica as faixas horárias."],
        cal_holiday_country:["Paese ISO (2 lettere, es. IT)","Country ISO (2 letters, e.g. IT)","Pays ISO (2 lettres, ex. FR)","País ISO (2 letras, ej. ES)","Land ISO (2 Buchstaben, z. B. DE)","País ISO (2 letras, ex. PT)"],
        cal_holiday_region:["Regione ISO opzionale (es. IT-25)","Optional Region ISO (e.g. DE-BY)","Région ISO facultative (ex. FR-IDF)","Región ISO opcional (ej. ES-MD)","Optionale Region ISO (z. B. DE-BY)","Região ISO opcional (ex. PT-11)"],
        cal_holiday_load_btn:["Carica festività","Load holidays","Charger les jours fériés","Cargar festivos","Feiertage laden","Carregar feriados"],
        cal_holiday_loading:["Caricamento festività…","Loading holidays…","Chargement des jours fériés…","Cargando festivos…","Feiertage werden geladen…","A carregar feriados…"],
        cal_holiday_loaded:["Festività caricate","Holidays loaded","Jours fériés chargés","Festivos cargados","Feiertage geladen","Feriados carregados"],
        cal_holiday_none:["Nessun archivio festività caricato.","No holiday snapshot loaded.","Aucune archive de jours fériés.","Sin archivo de festivos cargado.","Keine Feiertagsdaten geladen.","Nenhum ficheiro de feriados carregado."],
        cal_local_holidays_title:["Festività locali annuali (es. Santo Patrono)","Local annual holidays","Fêtes locales annuelles","Festivos locales anuales","Lokale jährliche Feiertage","Feriados locais anuais"],
        cal_local_holiday_add:["+ Festa locale","+ Local holiday","+ Fête locale","+ Festivo local","+ Lokaler Feiertag","+ Feriado local"],
        cal_exclusion_add:["+ Esclusione","+ Exclusion","+ Exclusion","+ Exclusión","+ Ausschluss","+ Exclusão"],
        cal_special_title:["Ricorrenze speciali (mensili, annuali, Pasqua)","Special recurrences (monthly, yearly, Easter)","Récurrences spéciales (mensuelles, annuelles, Pâques)","Recurrencias especiales (mensuales, anuales, Pascua)","Besondere Wiederholungen (monatlich, jährlich, Ostern)","Recorrências especiais (mensais, anuais, Páscoa)"],
        cal_special_add:["+ Ricorrenza","+ Recurrence","+ Récurrence","+ Recurrencia","+ Wiederholung","+ Recorrência"],
        cal_special_years:["Anni ricorrenze annuali/Pasqua","Years for yearly/Easter rules","Années pour règles annuelles/Pâques","Años para reglas anuales/Pascua","Jahre für jährliche/Oster-Regeln","Anos para regras anuais/Páscoa"],
        cal_monthly_start:["Mese iniziale finestra mensile (YYYY-MM)","Monthly window start (YYYY-MM)","Mois de début mensuel (AAAA-MM)","Mes inicial mensual (AAAA-MM)","Startmonat monatliches Fenster (JJJJ-MM)","Mês inicial mensal (AAAA-MM)"],
        cal_monthly_months:["Numero mesi (1–20)","Months count (1–20)","Nombre de mois (1–20)","Número de meses (1–20)","Anzahl Monate (1–20)","Número de meses (1–20)"],
        cal_special_monthly_nth:["Mensile: N-esimo giorno della settimana","Monthly: Nth weekday","Mensuel : N-ième jour de la semaine","Mensual: N-ésimo día de la semana","Monatlich: N-ter Wochentag","Mensal: N-ésimo dia da semana"],
        cal_special_monthly_day:["Mensile: giorno del mese (1–31)","Monthly: day of month (1–31)","Mensuel : jour du mois (1–31)","Mensual: día del mes (1–31)","Monatlich: Tag des Monats (1–31)","Mensal: dia do mês (1–31)"],
        cal_special_nth:["Annuale: N-esimo giorno della settimana","Yearly: Nth weekday","Annuel : N-ième jour de la semaine","Anual: N-ésimo día de la semana","Jährlich: N-ter Wochentag","Anual: N-ésimo dia da semana"],
        cal_special_easter:["Pasqua (± giorni)","Easter (± days)","Pâques (± jours)","Pascua (± días)","Ostern (± Tage)","Páscoa (± dias)"],
        cal_preview_title:["Anteprima fasce generate (SAFE20)","Generated time frames preview (SAFE20)","Aperçu des plages générées (SAFE20)","Vista previa de franjas generadas (SAFE20)","Vorschau erzeugter Zeitfenster (SAFE20)","Pré-visualização dos intervalos (SAFE20)"],
        cal_save_btn:["Salva calendario","Save calendar","Enregistrer le calendrier","Guardar calendario","Kalender speichern","Guardar calendário"],
        cal_saved_ok:["Calendario salvato localmente.","Calendar saved locally.","Calendrier enregistré localement.","Calendario guardado localmente.","Kalender lokal gespeichert.","Calendário guardado localmente."],
        cal_deleted_ok:["Calendario eliminato.","Calendar deleted.","Calendrier supprimé.","Calendario eliminado.","Kalender gelöscht.","Calendário eliminado."],
        cal_linked_ok:["Calendario collegato al preset selezionato.","Calendar linked to the selected preset.","Calendrier lié au préréglage sélectionné.","Calendario vinculado al preajuste seleccionado.","Kalender mit der gewählten Vorlage verknüpft.","Calendário ligado à predefinição selecionada."],
        cal_unlinked_ok:["Calendario scollegato dal preset.","Calendar unlinked from preset.","Calendrier délié du préréglage.","Calendario desvinculado del preajuste.","Kalender von Vorlage getrennt.","Calendário desligado da predefinição."],
        cal_confirm_delete:["Eliminare questo calendario avanzato? Eventuali preset collegati verranno scollegati.","Delete this advanced calendar? Linked presets will be unlinked.","Supprimer ce calendrier avancé ? Les préréglages liés seront déliés.","¿Eliminar este calendario avanzado? Los preajustes vinculados se desvincularán.","Diesen erweiterten Kalender löschen? Verknüpfte Vorlagen werden getrennt.","Eliminar este calendário avançado? As predefinições ligadas serão desligadas."],
        cal_apply_only_title:["Anteprima «Applica solo calendario»","“Apply calendar only” preview","Aperçu « Appliquer calendrier seul »","Vista previa «Aplicar solo calendario»","Vorschau „Nur Kalender anwenden“","Pré-visualização «Aplicar só calendário»"],
        cal_expiry_title:["Scadenze calendari da controllare","Calendar expirations to review","Échéances de calendriers à vérifier","Vencimientos de calendarios por revisar","Kalenderabläufe prüfen","Validades de calendários a rever"],
        cal_expired_badge:["Scaduto","Expired","Expiré","Caducado","Abgelaufen","Expirado"],
        cal_expiring_badge:["In scadenza","Expiring soon","Expire bientôt","Próximo a caducar","Läuft bald ab","A expirar"],
        cal_step7_saved_label:["Oppure usa un calendario salvato","Or use a saved calendar","Ou utiliser un calendrier enregistré","O usar un calendario guardado","Oder gespeicherten Kalender nutzen","Ou usar um calendário guardado"],
        cal_step7_manual_opt:["-- Inserimento manuale --","-- Manual schedule --","-- Saisie manuelle --","-- Horario manual --","-- Manuelle Eingabe --","-- Horário manual --"],
        cal_step7_using_note:["Fasce temporali prese dal calendario selezionato:","Time frames loaded from the selected calendar:","Plages horaires chargées depuis le calendrier sélectionné :","Franjas horarias cargadas del calendario seleccionado:","Zeitfenster aus dem gewählten Kalender geladen:","Intervalos carregados do calendário selecionado:"],
        cal_invalid_error:["Calendario non valido o incompleto: controlla nome, fuso orario, date, festività e fasce (max 20 SAFE20).","Invalid or incomplete calendar: check name, time zone, dates, holidays and slots (max 20 SAFE20).","Calendrier invalide ou incomplet : vérifiez nom, fuseau, dates, jours fériés et plages (max 20 SAFE20).","Calendario no válido o incompleto: revisa nombre, zona horaria, fechas, festivos y franjas (máx. 20 SAFE20).","Ungültiger oder unvollständiger Kalender: Name, Zeitzone, Daten, Feiertage und Zeitfenster prüfen (max. 20 SAFE20).","Calendário inválido ou incompleto: verifica nome, fuso horário, datas, feriados e intervalos (máx. 20 SAFE20)."],
        cal_network_denied:["Tampermonkey non ha concesso GM_xmlhttpRequest per nagerholidays.com. Aggiorna lo script e autorizza il dominio.","Tampermonkey did not grant GM_xmlhttpRequest for nagerholidays.com. Update the script and allow the domain.","Tampermonkey n’a pas accordé GM_xmlhttpRequest pour nagerholidays.com.","Tampermonkey no concedió GM_xmlhttpRequest para nagerholidays.com.","Tampermonkey hat GM_xmlhttpRequest für nagerholidays.com nicht freigegeben.","O Tampermonkey não concedeu GM_xmlhttpRequest para nagerholidays.com."],
        cal_network_error:["Impossibile contattare nagerholidays.com: controlla connessione e autorizzazione Tampermonkey.","Unable to reach nagerholidays.com: check connection and Tampermonkey permission.","Impossible de joindre nagerholidays.com.","No se pudo contactar con nagerholidays.com.","nagerholidays.com nicht erreichbar.","Não foi possível contactar nagerholidays.com."],
        cal_empty_segment_error:["Uno o più segmenti non hanno restrizioni modificabili su cui applicare il calendario.","One or more segments have no editable restrictions to apply the calendar to.","Un ou plusieurs segments n’ont aucune restriction modifiable pour appliquer le calendrier.","Uno o más segmentos no tienen restricciones editables para aplicar el calendario.","Mindestens ein Segment hat keine bearbeitbaren Beschränkungen für den Kalender.","Um ou mais segmentos não têm restrições editáveis para aplicar o calendário."],
        cal_linked_calendar_note:["Calendario avanzato collegato applicato (espansione automatica fasce):","Linked advanced calendar applied (automatic frame expansion):","Calendrier avancé lié appliqué (expansion automatique) :","Calendario avanzado vinculado aplicado (expansión automática):","Verknüpfter erweiterter Kalender angewendet (automatische Erweiterung):","Calendário avançado ligado aplicado (expansão automática):"],
        cal_linked_missing_error:["Il calendario collegato al preset non esiste più. Ricollega o scollega il calendario.","The calendar linked to this preset no longer exists. Relink or unlink it.","Le calendrier lié à ce préréglage n’existe plus.","El calendario vinculado a este preajuste ya no existe.","Der mit dieser Vorlage verknüpfte Kalender existiert nicht mehr.","O calendário ligado a esta predefinição já não existe."],
        backup_section_title:["Backup JSON","JSON Backup","Sauvegarde JSON","Copia JSON","JSON-Backup","Cópia JSON"],
        backup_export_btn:["⬇️ Esporta JSON","⬇️ Export JSON","⬇️ Exporter JSON","⬇️ Exportar JSON","⬇️ JSON exportieren","⬇️ Exportar JSON"],
        backup_import_btn:["⬆️ Importa JSON","⬆️ Import JSON","⬆️ Importer JSON","⬆️ Importar JSON","⬆️ JSON importieren","⬆️ Importar JSON"],
        backup_exported_ok:["Backup esportato","Backup exported","Sauvegarde exportée","Copia exportada","Backup exportiert","Cópia exportada"],
        backup_imported_ok:["Backup importato","Backup imported","Sauvegarde importée","Copia importada","Backup importiert","Cópia importada"],
        backup_empty_error:["Il file di backup è vuoto (0 preset e 0 calendari).","Backup file is empty (0 presets and 0 calendars).","Le fichier de sauvegarde est vide (0 préréglage, 0 calendrier).","El archivo de copia está vacío (0 preajustes y 0 calendarios).","Die Backup-Datei ist leer (0 Vorlagen und 0 Kalender).","O ficheiro de cópia está vazio (0 predefinições e 0 calendários)."],
        backup_invalid_json:["File JSON non valido o corrotto.","Invalid or corrupted JSON file.","Fichier JSON invalide ou corrompu.","Archivo JSON no válido o dañado.","Ungültige oder beschädigte JSON-Datei.","Ficheiro JSON inválido ou corrompido."],
        backup_invalid_preset:["Uno o più preset nel backup non sono validi: importazione annullata senza modifiche.","One or more presets in the backup are invalid: import aborted with no changes.","Un ou plusieurs préréglages sont invalides : importation annulée.","Uno o más preajustes no son válidos: importación cancelada.","Mindestens eine Vorlage im Backup ist ungültig: Import abgebrochen.","Uma ou mais predefinições são inválidas: importação cancelada."],
        backup_invalid_calendar:["Uno o più calendari nel backup non sono validi o superano SAFE20: importazione annullata.","One or more calendars in the backup are invalid or exceed SAFE20: import aborted.","Un ou plusieurs calendriers sont invalides ou dépassent SAFE20 : importation annulée.","Uno o más calendarios no son válidos o superan SAFE20: importación cancelada.","Mindestens ein Kalender im Backup ist ungültig oder überschreitet SAFE20: Import abgebrochen.","Um ou mais calendários são inválidos ou excedem SAFE20: importação cancelada."],
        backup_duplicate_calendar_id:["Il backup contiene ID calendario duplicati: importazione annullata.","Backup contains duplicate calendar IDs: import aborted.","La sauvegarde contient des identifiants de calendrier en double : importation annulée.","La copia contiene ID de calendario duplicados: importación cancelada.","Das Backup enthält doppelte Kalender-IDs: Import abgebrochen.","A cópia contém IDs de calendário duplicados: importação cancelada."],
        backup_confirm_import:["Importare il backup selezionato?","Import the selected backup?","Importer la sauvegarde sélectionnée ?","¿Importar la copia seleccionada?","Ausgewähltes Backup importieren?","Importar a cópia selecionada?"],
        backup_overwrite_warning:["Gli elementi con lo stesso nome o ID saranno sovrascritti. Gli altri preset/calendari locali resteranno intatti.","Items with the same name or ID will be overwritten. Other local presets/calendars will remain untouched.","Les éléments portant le même nom ou ID seront remplacés. Les autres éléments locaux restent intacts.","Los elementos con el mismo nombre o ID se sobrescribirán. Los demás elementos locales permanecerán intactos.","Einträge mit gleichem Namen oder gleicher ID werden überschrieben. Andere lokale Einträge bleiben erhalten.","Os itens com o mesmo nome ou ID serão substituídos. Os restantes itens locais permanecem intactos."],
        description_label:["Informazioni aggiuntive (facoltativo)","Additional info (optional)","Informations complémentaires (facultatif)","Información adicional (opcional)","Zusätzliche Informationen (optional)","Informações adicionais (opcional)"],
        description_placeholder:["Descrizione della restrizione","Restriction description","Description de la restriction","Descripción de la restricción","Beschreibung der Beschränkung","Descrição da restrição"],
        tip_launch:["Avvia la procedura guidata passo-passo per creare o modificare una restrizione in sicurezza. Nulla viene salvato su Waze finché non clicchi Salva in WME.","Start the step-by-step wizard to safely create or edit a restriction. Nothing is saved to Waze until you click Save in WME.","Lance l’assistant étape par étape pour créer ou modifier une restriction en toute sécurité. Rien n’est enregistré sans clic sur Enregistrer dans WME.","Inicia el asistente paso a paso para crear o editar una restricción con seguridad. Nada se guarda hasta pulsar Guardar en WME.","Startet den Schritt-für-Schritt-Assistenten zum sicheren Erstellen oder Bearbeiten. Nichts wird gespeichert, bis du in WME auf Speichern klickst.","Inicia o assistente passo a passo para criar ou editar uma restrição em segurança. Nada é guardado até clicares em Guardar no WME."],
        tip_edit_guided:["Apre questa restrizione nel wizard con i valori già caricati, così puoi cambiare solo ciò che serve.","Opens this restriction in the wizard with its current values preloaded so you can change only what you need.","Ouvre cette restriction dans l’assistant avec ses valeurs préchargées pour ne modifier que le nécessaire.","Abre esta restricción en el asistente con sus valores cargados para cambiar solo lo necesario.","Öffnet diese Beschränkung vorausgefüllt im Assistenten, um gezielt einzelne Werte anzupassen.","Abre esta restrição no assistente com os valores carregados para alterar apenas o necessário."],
        tip_delete_recreate:["Rimuove questa restrizione e ti guida a crearne subito una nuova al suo posto.","Removes this restriction and guides you to create a new one in its place.","Supprime cette restriction et vous guide pour en créer une nouvelle à sa place.","Elimina esta restricción y te guía para crear una nueva en su lugar.","Entfernt diese Beschränkung und führt dich direkt zur Neuerstellung.","Remove esta restrição e guia-te para criar uma nova no seu lugar."],
        tip_delete_rule:["Mostra l’anteprima Prima/Dopo per rimuovere solo questa restrizione, lasciando intatte le altre.","Shows a Before/After preview to remove only this restriction while keeping all others intact.","Affiche un aperçu Avant/Après pour supprimer uniquement cette restriction sans toucher aux autres.","Muestra una vista previa Antes/Después para eliminar solo esta restricción sin tocar las demás.","Zeigt eine Vorher/Nachher-Vorschau, um nur diese Beschränkung zu entfernen.","Mostra uma pré-visualização Antes/Depois para remover apenas esta restrição mantendo as outras intactas."],
        tip_open_native:["Apre il pannello standard delle restrizioni di WME per questo segmento.","Opens the standard WME restriction panel for this segment.","Ouvre le panneau natif des restrictions WME pour ce segment.","Abre el panel nativo de restricciones de WME para este segmento.","Öffnet das native WME-Beschränkungspanel für dieses Segment.","Abre o painel nativo de restrições do WME para este segmento."],
        tip_step_direction:["Scegli in quale senso di marcia (A→B, B→A o entrambi) vale la restrizione.","Choose which travel direction (A→B, B→A, or both) the restriction applies to.","Choisissez le sens de circulation (A→B, B→A ou les deux) concerné par la restriction.","Elige en qué sentido de circulación (A→B, B→A o ambos) se aplica la restricción.","Wähle die Fahrtrichtung (A→B, B→A oder beide), für die die Beschränkung gilt.","Escolhe em que sentido de circulação (A→B, B→A ou ambos) a restrição se aplica."],
        tip_step_scope:["Indica se la regola riguarda l’intero segmento o una sola corsia (sinistra, centrale o destra rispetto al senso di marcia).","Choose whether the rule applies to the whole segment or a single lane relative to travel direction.","Indiquez si la règle s’applique à tout le segment ou à une seule voie selon le sens de circulation.","Indica si la regla afecta a todo el segmento o a un solo carril según el sentido.","Lege fest, ob die Regel für das ganze Segment oder eine einzelne Spur gilt.","Indica se a regra se aplica a todo o segmento ou a uma única via."],
        tip_step_lane:["Assegna facoltativamente una tipologia speciale alla corsia (HOV, Express, Mezzi pubblici, ecc.) oppure lascia normale.","Optionally assign a special lane type (HOV, Express, Public transport, etc.) or keep it standard.","Attribuez éventuellement un type de voie spécial (HOV, Express, Transports en commun, etc.) ou laissez normal.","Asigna opcionalmente un tipo de carril especial (HOV, Express, Transporte público, etc.) o déjalo normal.","Weise optional einen besonderen Spurtyp (HOV, Express, ÖPNV usw.) zu oder belasse ihn normal.","Atribui opcionalmente um tipo de via especial (HOV, Express, Transportes públicos, etc.) ou deixa normal."],
        tip_step_kind:["Rosso: vieta il transito (a tutti o solo ai veicoli scelti). Verde: consente solo ai veicoli scelti (con pass o occupanti). Azzurro: esenta dal pedaggio i veicoli scelti.","Red: blocks traffic (everyone or selected vehicles). Green: allows only selected vehicles (with passes or occupancy). Blue: exempts selected vehicles from tolls.","Rouge : interdit le passage (tous ou véhicules choisis). Vert : autorise uniquement les véhicules choisis. Bleu : exonère de péage les véhicules choisis.","Rojo: prohíbe el paso (a todos o a los vehículos elegidos). Verde: permite solo a los vehículos elegidos. Azul: exime de peaje a los vehículos elegidos.","Rot: verbietet Durchfahrt (alle oder gewählte Fahrzeuge). Grün: erlaubt nur gewählte Fahrzeuge. Blau: befreit gewählte Fahrzeuge von Maut.","Vermelho: proíbe o trânsito (a todos ou aos veículos escolhidos). Verde: permite apenas os veículos escolhidos. Azul: isenta de portagem os veículos escolhidos."],
        tip_step_vehicles:["Seleziona le categorie interessate. Nel Rosso, nessuna selezione equivale a «tutti i veicoli vietati».","Select the target vehicle categories. In Red mode, leaving all unchecked means “all vehicles blocked”.","Sélectionnez les catégories concernées. En mode Rouge, aucune case cochée signifie « tous les véhicules interdits ».","Selecciona las categorías afectadas. En modo Rojo, sin selección significa «todos los vehículos prohibidos».","Wähle die betroffenen Fahrzeugkategorien. Im Rot-Modus bedeutet keine Auswahl „alle Fahrzeuge gesperrt“.","Seleciona as categorias abrangidas. No modo Vermelho, nenhuma seleção significa «todos os veículos proibidos»."],
        tip_step_conditions:["Imposta eventuali condizioni specifiche: pass o numero minimo di occupanti (Verde) oppure cilindrata/potenza moto (Rosso).","Configure optional conditions: permits or minimum occupancy (Green), or motorcycle engine limits (Red).","Définissez des conditions facultatives : permis ou occupants (Vert), ou cylindrée/puissance moto (Rouge).","Configura condiciones opcionales: permisos u ocupantes (Verde), o cilindrada/potencia de moto (Rojo).","Lege optionale Bedingungen fest: Berechtigungen/Insassen (Grün) oder Motorrad-Motorwerte (Rot).","Define condições opcionais: autorizações/ocupantes (Verde) ou cilindrada/potência de moto (Vermelho)."],
        tip_step_schedule:["Imposta date, giorni e fasce orarie (anche notturne es. 22:00–06:00), oppure scegli un calendario avanzato salvato.","Set dates, weekdays and time slots (including overnight e.g. 22:00–06:00), or pick a saved advanced calendar.","Définissez dates, jours et horaires (y compris nocturnes ex. 22:00–06:00), ou choisissez un calendrier enregistré.","Configura fechas, días y horarios (incluidos nocturnos p. ej. 22:00–06:00), o elige un calendario guardado.","Lege Daten, Tage und Zeiten fest (auch über Mitternacht, z. B. 22:00–06:00) oder wähle einen gespeicherten Kalender.","Define datas, dias e horários (incluindo noturnos ex. 22:00–06:00), ou escolhe um calendário guardado."],
        tip_description:["Nota facoltativa puramente descrittiva (come «Informazioni aggiuntive» in WME): aiuta a riconoscere la restrizione ma non modifica il routing né il tipo di regola.","Optional purely descriptive note (matching WME “Additional info”): helps identify the restriction without affecting routing or rule behavior.","Note facultative purement descriptive (comme « Informations complémentaires » dans WME) : n’affecte pas le routage ni le type de règle.","Nota opcional puramente descriptiva (como «Información adicional» en WME): ayuda a identificar la restricción sin afectar al enrutamiento.","Optionale rein beschreibende Notiz (wie „Zusätzliche Informationen“ in WME): beeinflusst weder Routing noch Regeltyp.","Nota opcional puramente descritiva (como «Informações adicionais» no WME): ajuda a identificar a restrição sem afetar o encaminhamento."],
        tip_step_summary:["Controlla il riepilogo Prima/Dopo e conferma per applicare in sospeso su WME. Potrai sempre verificare o annullare con Ctrl+Z prima di salvare.","Review the Before/After summary and confirm to apply as a pending edit in WME. You can always review or press Ctrl+Z before saving.","Vérifiez l’aperçu Avant/Après et confirmez pour appliquer en attente dans WME. Vous pourrez toujours annuler avec Ctrl+Z avant d’enregistrer.","Revisa el resumen Antes/Después y confirma para aplicar como pendiente en WME. Siempre podrás deshacer con Ctrl+Z antes de guardar.","Prüfe die Vorher/Nachher-Übersicht und bestätige das ausstehende Anwenden in WME. Vor dem Speichern ist Strg+Z jederzeit möglich.","Revê o resumo Antes/Depois e confirma para aplicar como pendente no WME. Podes sempre anular com Ctrl+Z antes de guardar."],
        tip_preset_section:["Salva configurazioni riutilizzabili dal segmento o dal wizard e applicale in un clic su 1–20 segmenti (con inversione automatica A→B ↔ B→A sui sensi unici).","Save reusable restriction templates from a segment or wizard and apply them to 1–20 segments (with automatic A→B ↔ B→A inversion on one-ways).","Enregistrez des modèles réutilisables et appliquez-les sur 1 à 20 segments (avec inversion automatique A→B ↔ B→A sur sens uniques).","Guarda plantillas reutilizables y aplícalas en 1–20 segmentos (con inversión automática A→B ↔ B→A en sentidos únicos).","Speichere wiederverwendbare Vorlagen und wende sie auf 1–20 Segmente an (mit automatischer Richtungsumkehr bei Einbahnstraßen).","Guarda modelos reutilizáveis e aplica-os em 1–20 segmentos (com inversão automática A→B ↔ B→A em sentidos únicos)."],
        tip_cal_section:["Crea calendari riutilizzabili con festività pubbliche/locali, esclusioni, ricorrenze mensili e rinnovo assistito (fino a 20 fasce SAFE20).","Create reusable calendars with public/local holidays, exclusions, monthly recurrences, and assisted renewal (up to 20 SAFE20 frames).","Créez des calendriers avec jours fériés, exclusions, récurrences mensuelles et renouvellement assisté (jusqu’à 20 plages SAFE20).","Crea calendarios con festivos, exclusiones, recurrencias mensuales y renovación asistida (hasta 20 franjas SAFE20).","Erstelle Kalender mit Feiertagen, Ausschlüssen, monatlichen Wiederholungen und Verlängerung (bis 20 Zeitfenster SAFE20).","Cria calendários com feriados, exclusões, recorrências mensais e renovação assistida (até 20 intervalos SAFE20)."],
        tip_backup_section:["Esporta tutti i preset e i calendari in un file JSON per conservarli o trasferirli su un altro browser (compatibile con i backup v3.2).","Export all presets and calendars to a JSON file to back them up or move to another browser (compatible with v3.2 backups).","Exportez tous vos préréglages et calendriers en JSON pour les sauvegarder ou les transférer (compatible v3.2).","Exporta todos tus preajustes y calendarios en JSON para guardarlos o moverlos a otro navegador (compatible v3.2).","Exportiere alle Vorlagen und Kalender als JSON-Datei zur Sicherung oder Übertragung (v3.2-kompatibel).","Exporta todas as predefinições e calendários em JSON para cópia de segurança ou transferência (compatível v3.2)."],
        exp_section_title:["Scadenze e Foglio Google","Expirations & Google Sheet","Échéances et Google Sheet","Vencimientos y Hoja de Google","Ablaufdaten & Google Sheet","Validades e Folha Google"],
        tip_exp_section:["Tiene traccia delle restrizioni con data di scadenza, ti avvisa in WME prima che scadano e (se vuoi) le salva sul tuo Foglio Google personale.","Tracks restrictions with an expiration date, alerts you in WME before they expire, and optionally backs them up to your personal Google Sheet.","Suit les restrictions avec date de fin, vous alerte dans WME avant expiration et les sauvegarde en option dans votre Google Sheet personnel.","Registra restricciones con fecha de fin, te avisa en WME antes de caducar y opcionalmente las respalda en tu Hoja de Google personal.","Verfolgt Beschränkungen mit Ablaufdatum, warnt dich rechtzeitig in WME und sichert sie optional in deinem persönlichen Google Sheet.","Regista restrições com data de fim, avisa-te no WME antes de expirarem e opcionalmente guarda-as na tua Folha Google pessoal."],
        exp_alert_title:["Restrizioni da aggiornare","Restrictions to renew","Restrictions à renouveler","Restricciones por renovar","Zu erneuernde Beschränkungen","Restrições a renovar"],
        exp_expired_badge:["Scaduta","Expired","Expirée","Caducada","Abgelaufen","Expirada"],
        exp_due_today:["Scade oggi","Expires today","Expire aujourd’hui","Caduca hoy","Läuft heute ab","Expira hoje"],
        exp_due_days:["Tra {n} gg","In {n}d","Dans {n} j","En {n} d","In {n} T.","Em {n} d"],
        exp_pending_title:["In attesa di Salva in WME","Waiting for WME Save","En attente d’enregistrement WME","Pendiente de guardar en WME","Wartet auf WME-Speichern","A aguardar Gravar no WME"],
        exp_pending_hint:["Queste scadenze verranno confermate (e inviate al Foglio Google, se collegato) quando clicchi Salva in WME.","These entries will be confirmed (and synced to Google Sheets, if linked) when you click Save in WME.","Ces entrées seront confirmées (et synchronisées avec Google Sheets) lorsque vous cliquerez sur Enregistrer dans WME.","Estas entradas se confirmarán (y sincronizarán con Google Sheets) cuando pulses Guardar en WME.","Diese Einträge werden bestätigt (und mit Google Sheets synchronisiert), sobald du in WME auf Speichern klickst.","Estes registos serão confirmados (e sincronizados com o Google Sheets) quando clicares em Guardar no WME."],
        exp_none:["Nessuna scadenza registrata.","No tracked expirations.","Aucune échéance enregistrée.","No hay vencimientos registrados.","Keine gespeicherten Ablaufdaten.","Nenhuma validade registada."],
        exp_goto_btn:["Vai al segmento","Go to segment","Aller au segment","Ir al segmento","Zum Segment","Ir para o segmento"],
        exp_done_btn:["Aggiornata","Mark renewed","Renouvelée","Renovada","Erneuert","Renovada"],
        exp_delete_btn:["Rimuovi","Remove","Supprimer","Eliminar","Entfernen","Remover"],
        exp_track_seg_btn:["Traccia dal segmento","Track from segment","Suivre depuis le segment","Registrar del segmento","Vom Segment erfassen","Registar do segmento"],
        tip_exp_track_seg:["Aggiunge al registro le restrizioni con data di fine già presenti sul segmento selezionato.","Adds existing restrictions with an end date on the selected segment to the tracker.","Ajoute au suivi les restrictions avec date de fin déjà présentes sur le segment sélectionné.","Añade al registro las restricciones con fecha de fin del segmento seleccionado.","Fügt vorhandene Beschränkungen mit Enddatum auf dem gewählten Segment zur Liste hinzu.","Adiciona ao registo as restrições com data de fim já presentes no segmento selecionado."],
        exp_setup_btn:["Configura Foglio Google","Set up Google Sheet","Configurer Google Sheet","Configurar Hoja de Google","Google Sheet einrichten","Configurar Folha Google"],
        tip_exp_setup:["Collega facoltativamente un tuo Foglio Google personale per conservare il backup delle scadenze e sincronizzarle fra più PC.","Optionally connect your personal Google Sheet to back up expirations and sync them across devices.","Connectez en option votre Google Sheet personnel pour sauvegarder et synchroniser vos échéances.","Conecta opcionalmente tu Hoja de Google personal para respaldar y sincronizar vencimientos.","Verbinde optional dein persönliches Google Sheet zur Sicherung und Synchronisierung von Ablaufdaten.","Liga opcionalmente a tua Folha Google pessoal para guardar e sincronizar validades."],
        exp_sync_btn:["Sincronizza ora","Sync now","Synchroniser","Sincronizar ahora","Jetzt synchronisieren","Sincronizar agora"],
        tip_exp_sync:["Invia le scadenze confermate al tuo Foglio Google e scarica eventuali aggiornamenti da altri browser.","Sends confirmed expirations to your Google Sheet and pulls updates from other browsers.","Envoie les échéances confirmées vers votre Google Sheet et récupère les mises à jour.","Envía los vencimientos confirmados a tu Hoja de Google y descarga actualizaciones.","Sendet bestätigte Ablaufdaten an dein Google Sheet und lädt Änderungen herunter.","Envia as validades confirmadas para a tua Folha Google e transfere atualizações."],
        exp_all_list:["Tutte le scadenze registrate","All tracked expirations","Toutes les échéances suivies","Todos los vencimientos registrados","Alle verfolgten Ablaufdaten","Todas as validades registadas"],
        exp_tracked_ok:["Scadenza registrata","Expiration tracked","Échéance enregistrée","Vencimiento registrado","Ablaufdatum erfasst","Validade registada"],
        exp_track_none:["Il segmento selezionato non ha restrizioni con data di fine.","The selected segment has no restrictions with an end date.","Le segment sélectionné n’a aucune restriction avec date de fin.","El segmento seleccionado no tiene restricciones con fecha de fin.","Das gewählte Segment hat keine Beschränkungen mit Enddatum.","O segmento selecionado não tem restrições com data de fim."],
        exp_sheet_linked:["Foglio Google collegato","Google Sheet connected","Google Sheet connecté","Hoja de Google conectada","Google Sheet verbunden","Folha Google ligada"],
        exp_sheet_not_linked:["Foglio Google non collegato (solo archivio locale)","Google Sheet not connected (local only)","Google Sheet non connecté (local uniquement)","Hoja de Google no conectada (solo local)","Google Sheet nicht verbunden (nur lokal)","Folha Google não ligada (apenas local)"],
        exp_setup_title:["Configurazione Foglio Google (facoltativa)","Google Sheet Setup (optional)","Configuration Google Sheet (optionnelle)","Configuración de Hoja de Google (opcional)","Google-Sheet-Einrichtung (optional)","Configuração da Folha Google (opcional)"],
        exp_setup_intro:["Le scadenze funzionano già localmente nel browser. Se vuoi un backup sul tuo Foglio Google personale, segui questi 4 passaggi:","Expirations already work locally in your browser. To also back them up to your personal Google Sheet, follow these 4 steps:","Les échéances fonctionnent déjà en local. Pour les sauvegarder aussi dans votre Google Sheet personnel, suivez ces 4 étapes :","Los vencimientos ya funcionan en local. Para respaldarlos también en tu Hoja de Google personal, sigue estos 4 pasos:","Ablaufdaten funktionieren bereits lokal. Für ein zusätzliches Backup in deinem persönlichen Google Sheet folge diesen 4 Schritten:","As validades já funcionam localmente. Para também as guardar na tua Folha Google pessoal, segue estes 4 passos:"],
        exp_setup_step1:["1. Apri un nuovo Foglio Google e clicca Estensioni → Apps Script.","1. Open a new Google Sheet and click Extensions → Apps Script.","1. Ouvrez un nouveau Google Sheet et cliquez sur Extensions → Apps Script.","1. Abre una nueva Hoja de Google y pulsa Extensiones → Apps Script.","1. Öffne ein neues Google Sheet und klicke auf Erweiterungen → Apps Script.","1. Abre uma nova Folha Google e clica em Extensões → Apps Script."],
        exp_setup_step2:["2. Clicca «Copia codice Apps Script» qui sotto e incollalo nell’editor di Apps Script.","2. Click “Copy Apps Script code” below and paste it into the Apps Script editor.","2. Cliquez sur « Copier le code Apps Script » ci-dessous et collez-le dans l’éditeur.","2. Pulsa «Copiar código Apps Script» abajo y pégalo en el editor de Apps Script.","2. Klicke unten auf „Apps-Script-Code kopieren“ und füge ihn im Editor ein.","2. Clica em «Copiar código Apps Script» abaixo e cola-o no editor Apps Script."],
        exp_setup_step3:["3. Clicca Esegui deployment → Nuovo deployment → App web → Chi può accedere: Chiunque → copia l’URL (…/exec).","3. Click Deploy → New deployment → Web app → Who has access: Anyone → copy the URL (…/exec).","3. Cliquez sur Déployer → Nouveau déploiement → Application Web → Accès : Tout le monde → copiez l’URL (…/exec).","3. Pulsa Implementar → Nueva implementación → Aplicación web → Acceso: Cualquier usuario → copia la URL (…/exec).","3. Klicke auf Bereitstellen → Neue Bereitstellung → Web-App → Zugriff: Jeder → kopiere die URL (…/exec).","3. Clica em Implementar → Nova implementação → Aplicação Web → Acesso: Qualquer pessoa → copia o URL (…/exec)."],
        exp_setup_step4:["4. Incolla l’URL qui sotto e clicca «Verifica e salva».","4. Paste the URL below and click “Test & save”.","4. Collez l’URL ci-dessous et cliquez sur « Tester et enregistrer ».","4. Pega la URL abajo y pulsa «Probar y guardar».","4. Füge die URL unten ein und klicke auf „Prüfen & speichern“.","4. Cola o URL abaixo e clica em «Testar e guardar»."],
        exp_copy_script_btn:["Copia codice Apps Script","Copy Apps Script code","Copier le code Apps Script","Copiar código Apps Script","Apps-Script-Code kopieren","Copiar código Apps Script"],
        exp_copied_ok:["Codice Apps Script copiato negli appunti!","Apps Script code copied to clipboard!","Code Apps Script copié !","¡Código Apps Script copiado!","Apps-Script-Code kopiert!","Código Apps Script copiado!"],
        exp_url_label:["URL Web App Google Apps Script","Google Apps Script Web App URL","URL Web App Google Apps Script","URL Web App Google Apps Script","Google Apps Script Web-App-URL","URL Web App Google Apps Script"],
        exp_url_placeholder:["https://script.google.com/macros/s/.../exec","https://script.google.com/macros/s/.../exec","https://script.google.com/macros/s/.../exec","https://script.google.com/macros/s/.../exec","https://script.google.com/macros/s/.../exec","https://script.google.com/macros/s/.../exec"],
        exp_token_label:["Chiave personale di sicurezza (inclusa nel codice copiato)","Personal security key (embedded in the copied code)","Clé de sécurité personnelle (incluse dans le code copié)","Clave personal de seguridad (incluida en el código copiado)","Persönlicher Sicherheitsschlüssel (im kopierten Code enthalten)","Chave pessoal de segurança (incluída no código copiado)"],
        exp_warn_days_label:["Avvisa quanti giorni prima della scadenza (1–180)","Warn how many days before expiration (1–180)","Alerter combien de jours avant expiration (1–180)","Avisar cuántos días antes del vencimiento (1–180)","Wie viele Tage vor Ablauf warnen (1–180)","Avisar quantos dias antes da validade (1–180)"],
        exp_save_settings_btn:["Salva impostazioni","Save settings","Enregistrer","Guardar ajustes","Einstellungen speichern","Guardar definições"],
        exp_test_save_btn:["Verifica e salva","Test & save","Tester et enregistrer","Probar y guardar","Prüfen & speichern","Testar e guardar"],
        exp_disconnect_btn:["Scollega Foglio Google","Disconnect Google Sheet","Déconnecter Google Sheet","Desconectar Hoja de Google","Google Sheet trennen","Desligar Folha Google"],
        exp_sync_ok:["Sincronizzazione completata","Sync completed","Synchronisation terminée","Sincronización completada","Synchronisierung abgeschlossen","Sincronização concluída"],
        exp_invalid_sheet_url:["URL non valido: deve iniziare con https://script.google.com/macros/s/… e terminare con /exec.","Invalid URL: must start with https://script.google.com/macros/s/… and end with /exec.","URL invalide : doit commencer par https://script.google.com/macros/s/… et finir par /exec.","URL no válida: debe empezar por https://script.google.com/macros/s/… y terminar en /exec.","Ungültige URL: muss mit https://script.google.com/macros/s/… beginnen und auf /exec enden.","URL inválido: deve começar por https://script.google.com/macros/s/… e terminar em /exec."],
        exp_network_denied:["Tampermonkey non ha concesso l’accesso a script.google.com. Autorizza il dominio quando richiesto.","Tampermonkey did not grant access to script.google.com. Allow the domain when prompted.","Tampermonkey n’a pas autorisé script.google.com. Autorisez le domaine.","Tampermonkey no concedió acceso a script.google.com. Autoriza el dominio.","Tampermonkey hat den Zugriff auf script.google.com nicht erlaubt.","O Tampermonkey não autorizou script.google.com."],
        exp_network_error:["Errore di collegamento al Foglio Google: verifica l’URL e i permessi del deployment.","Error connecting to Google Sheet: check the URL and deployment access settings.","Erreur de connexion à Google Sheet : vérifiez l’URL et le déploiement.","Error al conectar con Hoja de Google: revisa la URL y el despliegue.","Verbindungsfehler zu Google Sheet: prüfe URL und Bereitstellung.","Erro ao ligar à Folha Google: verifica o URL e a implementação."],
        exp_sheet_auth_error:["Chiave di sicurezza non corrispondente sul Foglio Google.","Security key mismatch on Google Sheet.","Clé de sécurité non correspondante sur Google Sheet.","La clave de seguridad no coincide en Hoja de Google.","Sicherheitsschlüssel stimmt im Google Sheet nicht überein.","A chave de segurança não corresponde na Folha Google."],
        exp_status_done:["Aggiornata","Renewed","Renouvelée","Renovada","Erneuert","Renovada"],
        exp_status_active:["Attiva","Active","Active","Activa","Aktiv","Ativa"],
        notif_pill_label:["Scadenze","Expirations","Échéances","Vencimientos","Abläufe","Vencimentos"],
        notif_card_title:["Scadenze in arrivo","Upcoming expirations","Échéances à venir","Vencimientos próximos","Anstehende Abläufe","Vencimentos próximos"],
        notif_open_btn:["Apri","Open","Ouvrir","Abrir","Öffnen","Abrir"],
        notif_minimize_btn:["Riduci","Minimize","Réduire","Minimizar","Minimieren","Minimizar"],
        notif_dismiss_btn:["Nascondi","Hide","Masquer","Ocultar","Ausblenden","Ocultar"],
        notif_update_btn:["Aggiorna","Update","Mettre à jour","Actualizar","Aktualisieren","Atualizar"],
        update_title:["Restriction Manager aggiornato alla versione {v}","Restriction Manager updated to version {v}","Restriction Manager mis à jour en version {v}","Restriction Manager actualizado a la versión {v}","Restriction Manager auf Version {v} aktualisiert","Restriction Manager atualizado para a versão {v}"],
        update_from:["(da {prev})","(from {prev})","(depuis {prev})","(desde {prev})","(von {prev})","(de {prev})"],
        update_highlights:[
            "Novità: i preset possono essere salvati in automatico nel foglio «Preset» del tuo Foglio Google delle scadenze (da attivare in Configura Foglio Google, con il codice Apps Script aggiornato). Avviso quando i dati sono solo nel browser.",
            "What's new: presets can be saved automatically to the “Preset” sheet of your expirations Google Sheet (turn it on in Set up Google Sheet, with the updated Apps Script code). A notice when data is stored only in the browser.",
            "Nouveautés : les préréglages peuvent être enregistrés automatiquement dans la feuille « Preset » de votre Google Sheet des échéances (à activer dans Configurer Google Sheet, avec le code Apps Script à jour).",
            "Novedades: los preajustes pueden guardarse automáticamente en la hoja «Preset» de tu Hoja de Google de vencimientos (actívalo en Configurar Hoja de Google, con el código Apps Script actualizado).",
            "Neu: Voreinstellungen können automatisch im Blatt „Preset“ deiner Ablaufdaten-Tabelle gespeichert werden (unter Google Sheet einrichten aktivieren, mit aktualisiertem Apps-Script-Code).",
            "Novidades: as predefinições podem ser guardadas automaticamente na folha «Preset» da sua Folha Google de validades (ative em Configurar Folha Google, com o código Apps Script atualizado)."
        ],
        update_notes_btn:["Novità","What's new","Nouveautés","Novedades","Neuigkeiten","Novidades"],
        update_dismiss_btn:["Chiudi","Close","Fermer","Cerrar","Schließen","Fechar"],
        notif_type_calendar:["Calendario","Calendar","Calendrier","Calendario","Kalender","Calendário"],
        notif_type_restriction:["Restrizione","Restriction","Restriction","Restricción","Einschränkung","Restrição"],
        notif_zone_label:["Zona","Zone","Zone","Zona","Zone","Zona"],
        notif_segments_count:["segmenti","segments","segments","segmentos","Segmente","segmentos"],
        notif_segment_single:["1 segmento","1 segment","1 segment","1 segmento","1 Segment","1 segmento"],
        notif_loading_map:["Spostamento mappa e selezione segmenti…","Moving map and selecting segments…","Déplacement de la carte et sélection des segments…","Moviendo el mapa y seleccionando segmentos…","Karte wird verschoben und Segmente werden ausgewählt…","Movendo o mapa e selecionando segmentos…"],
        notif_partial_select:["Selezionati {ok} di {total} segmenti (gli altri non sono visibili o sono stati rimossi).","Selected {ok} of {total} segments (others are not visible or were removed).","Sélectionné {ok} sur {total} segments (les autres ne sont pas visibles ou ont été supprimés).","Seleccionados {ok} de {total} segmentos (los demás no son visibles o fueron eliminados).","{ok} von {total} Segmenten ausgewählt (andere sind nicht sichtbar oder wurden entfernt).","Selecionados {ok} de {total} segmentos (os outros não estão visíveis ou foram removidos)."],
        notif_not_found:["Impossibile trovare il segmento sulla mappa. Verifica se è stato diviso o rimosso.","Could not find the segment on the map. Check if it was split or removed.","Impossible de trouver le segment sur la carte. Vérifiez s’il a été divisé ou supprimé.","No se pudo encontrar el segmento en el mapa. Compruebe si fue dividido o eliminado.","Segment auf der Karte nicht gefunden. Prüfen Sie, ob es geteilt oder entfernt wurde.","Não foi possível encontrar o segmento no mapa. Verifique se foi dividido ou removido."],
        notif_next_zone_prompt:["Zona pronta! Passa alla zona successiva:","Zone ready! Continue with the next zone:","Zone prête ! Passez à la zone suivante :","¡Zona lista! Continúa con la siguiente zona:","Zone bereit! Weiter zur nächsten Zone:","Zona pronta! Continue para a próxima zona:"],
        notif_next_zone_btn:["Aggiorna zona successiva","Update next zone","Mettre à jour la zone suivante","Actualizar zona siguiente","Nächste Zone aktualisieren","Atualizar próxima zona"],
        notif_apply_cal_title:["Calendario salvato! Ora puoi applicarlo ai segmenti selezionati.","Calendar saved! You can now apply it to the selected segments.","Calendrier enregistré ! Vous pouvez maintenant l’appliquer aux segments sélectionnés.","¡Calendario guardado! Ahora puedes aplicarlo a los segmentos seleccionados.","Kalender gespeichert! Du kannst ihn jetzt auf die ausgewählten Segmente anwenden.","Calendário salvo! Agora você pode aplicá-lo aos segmentos selecionados."],
        tip_notif_update:["Sposta la mappa sul segmento o sui segmenti in scadenza, li seleziona e apre subito la finestra di modifica.","Centers the map on the expiring segment(s), selects them, and opens the edit screen directly.","Centre la carte sur le ou les segments concernés, les sélectionne et ouvre directement l’écran de modification.","Centra el mapa en los segmentos afectados, los selecciona y abre directamente la pantalla de edición.","Zentriert die Karte auf die betroffenen Segmente, wählt sie aus und öffnet direkt die Bearbeitung.","Centraliza o mapa nos segmentos afetados, seleciona-os e abre diretamente a tela de edição."],
        cal_ord_1:["1° (Primo)","1st (First)","1er (Premier)","1.º (Primero)","1. (Erster)","1.º (Primeiro)"],
        cal_ord_2:["2° (Secondo)","2nd (Second)","2e (Deuxième)","2.º (Segundo)","2. (Zweiter)","2.º (Segundo)"],
        cal_ord_3:["3° (Terzo)","3rd (Third)","3e (Troisième)","3.º (Tercero)","3. (Dritter)","3.º (Terceiro)"],
        cal_ord_4:["4° (Quarto)","4th (Fourth)","4e (Quatrième)","4.º (Cuarto)","4. (Vierter)","4.º (Quarto)"],
        cal_ord_5:["5° (Quinto)","5th (Fifth)","5e (Cinquième)","5.º (Quinto)","5. (Fünfter)","5.º (Quinto)"],
        cal_ord_last:["Ultimo","Last","Dernier","Último","Letzter","Último"],
        cal_month_1:["Gennaio","January","Janvier","Enero","Januar","Janeiro"],
        cal_month_2:["Febbraio","February","Février","Febrero","Februar","Fevereiro"],
        cal_month_3:["Marzo","March","Mars","Marzo","März","Março"],
        cal_month_4:["Aprile","April","Avril","Abril","April","Abril"],
        cal_month_5:["Maggio","May","Mai","Mayo","Mai","Maio"],
        cal_month_6:["Giugno","June","Juin","Junio","Juni","Junho"],
        cal_month_7:["Luglio","July","Juillet","Julio","Juli","Julho"],
        cal_month_8:["Agosto","August","Août","Agosto","August","Agosto"],
        cal_month_9:["Settembre","September","Septembre","Septiembre","September","Setembro"],
        cal_month_10:["Ottobre","October","Octobre","Octubre","Oktober","Outubro"],
        cal_month_11:["Novembre","November","Novembre","Noviembre","November","Novembro"],
        cal_month_12:["Dicembre","December","Décembre","Diciembre","Dezember","Dezembro"],
        cal_holiday_locality:["Località (facoltativa)","Locality (optional)","Localité (facultatif)","Localidad (opcional)","Ort (optional)","Localidade (opcional)"],
        cal_holiday_regions_count:["Regioni disponibili: {count} (puoi anche scrivere il codice manualmente).","Available regions: {count} (or type a code manually).","Régions disponibles : {count} (ou saisissez un code).","Regiones disponibles: {count} (o escribe el código).","Verfügbare Regionen: {count} (oder Code manuell eingeben).","Regiões disponíveis: {count} (ou escreve o código)."],
        cal_holiday_select_country_first:["Seleziona prima un Paese (es. IT, DE, PT).","Select a country first (e.g. IT, DE, PT).","Sélectionnez d’abord un pays (ex. FR, IT, DE).","Selecciona primero un país (p. ej. ES, IT, DE).","Wähle zuerst ein Land (z. B. DE, IT, PT).","Seleciona primeiro um país (ex. PT, IT, DE)."],
        cal_excluded_ranges_title:["Periodi esclusi personalizzati (es. vacanze scolastiche, ferie)","Custom excluded periods (e.g. school holidays, closures)","Périodes exclues personnalisées (ex. vacances scolaires)","Periodos excluidos personalizados (p. ej. vacaciones escolares)","Benutzerdefinierte Ausschlusszeiträume (z. B. Schulferien)","Períodos excluídos personalizados (ex. férias escolares)"],
        cal_exclusion_reason_ph:["Motivo (es. Vacanze scolastiche)","Reason (e.g. School holidays)","Motif (ex. Vacances scolaires)","Motivo (p. ej. Vacaciones escolares)","Grund (z. B. Schulferien)","Motivo (ex. Férias escolares)"],
        cal_local_name_ph:["Nome (es. Santo Patrono)","Name (e.g. Local patron saint)","Nom (ex. Fête locale)","Nombre (p. ej. Fiesta local)","Name (z. B. Lokaler Feiertag)","Nome (ex. Feriado municipal)"],
        cal_month_label:["Mese","Month","Mois","Mes","Monat","Mês"],
        cal_day_label:["Giorno","Day","Jour","Día","Tag","Dia"],
        cal_special_intro:["Perfetto per mercati rionali o pulizia strade: es. 2° lunedì del mese, 1ª domenica del mese, giorno fisso o Pasqua.","Ideal for local markets or street cleaning: e.g. 2nd Monday of the month, 1st Sunday, fixed day of month, or Easter.","Idéal pour les marchés ou le nettoyage : ex. 2e lundi du mois, 1er dimanche, jour fixe ou Pâques.","Ideal para mercados o limpieza: p. ej. 2.º lunes del mes, 1.er domingo, día fijo o Pascua.","Ideal für Märkte oder Straßenreinigung: z. B. 2. Montag im Monat, 1. Sonntag, fester Tag oder Ostern.","Ideal para mercados ou limpeza: ex. 2.ª segunda-feira do mês, 1.º domingo, dia fixo ou Páscoa."],
        cal_special_only_btn:["Usa solo ricorrenze mensili (rimuovi fasce settimanali)","Use monthly recurrences only (remove weekly slots)","Utiliser uniquement les récurrences mensuelles","Usar solo recurrencias mensuales (quitar franjas semanales)","Nur monatliche Wiederholungen nutzen (Wochenzeiten entfernen)","Usar apenas recorrências mensais (remover faixas semanais)"],
        cal_slots_optional_hint:["Puoi rimuovere tutte le fasce settimanali se usi solo ricorrenze mensili o date mobili qui sotto.","You can remove all weekly slots if you only use monthly recurrences or movable dates below.","Vous pouvez supprimer les créneaux hebdomadaires si vous utilisez uniquement les récurrences mensuelles ci-dessous.","Puedes quitar las franjas semanales si solo usas recurrencias mensuales o fechas móviles abajo.","Du kannst Wochenzeiten entfernen, wenn du unten nur monatliche Wiederholungen oder bewegliche Daten nutzt.","Podes remover as faixas semanais se usares apenas recorrências mensais ou datas móveis abaixo."],
        cal_create_from_step7_btn:["➕ Crea calendario avanzato (mensile / festività / vacanze)","➕ Create advanced calendar (monthly / holidays / school breaks)","➕ Créer un calendrier avancé (mensuel / jours fériés / vacances)","➕ Crear calendario avanzado (mensual / festivos / vacaciones)","➕ Erweiterten Kalender erstellen (monatlich / Feiertage / Ferien)","➕ Criar calendário avançado (mensal / feriados / férias)"],
        cal_renew_inline_btn:["🔄 Prepara rinnovo mensile","🔄 Prepare monthly renewal","🔄 Préparer le renouvellement mensuel","🔄 Preparar renovación mensual","🔄 Monatliche Verlängerung vorbereiten","🔄 Preparar renovação mensal"],
        cal_offset_days_label:["Giorni da Pasqua","Days from Easter","Jours depuis Pâques","Días desde Pascua","Tage ab Ostern","Dias desde a Páscoa"],
        step_where:["Dove si applica","Where it applies","Où s’applique-t-elle","Dónde se aplica","Wo sie gilt","Onde se aplica"],
        step_progress:["Passo","Step","Étape","Paso","Schritt","Passo"],
        step_of:["di","of","sur","de","von","de"],
        edit_nav_where:["Dove","Where","Où","Dónde","Wo","Onde"],
        days_all:["Tutti","All","Tous","Todos","Alle","Todos"],
        days_weekdays:["Lun–Ven","Mon–Fri","Lun–Ven","Lun–Vie","Mo–Fr","Seg–Sex"],
        days_weekend:["Weekend","Weekend","Week-end","Fin de semana","Wochenende","Fim de semana"],
        multi_delete_btn:["🗑 Elimina restrizioni modificabili","🗑 Delete editable restrictions","🗑 Supprimer les restrictions modifiables","🗑 Eliminar restricciones editables","🗑 Bearbeitbare Beschränkungen löschen","🗑 Eliminar restrições editáveis"],
        multi_delete_title:["Elimina restrizioni modificabili su più segmenti","Delete editable restrictions on multiple segments","Supprimer les restrictions modifiables sur plusieurs segments","Eliminar restricciones editables en varios segmentos","Bearbeitbare Beschränkungen auf mehreren Segmenten löschen","Eliminar restrições editáveis em vários segmentos"],
        multi_delete_intro:["Verranno rimosse solo le restrizioni modificabili sui segmenti selezionati. Eventuali restrizioni protette resteranno intatte.","Only editable restrictions on the selected segments will be removed. Protected restrictions remain untouched.","Seules les restrictions modifiables sur les segments sélectionnés seront supprimées. Les restrictions protégées restent intactes.","Solo se eliminarán las restricciones editables en los segmentos seleccionados. Las protegidas permanecerán intactas.","Es werden nur bearbeitbare Beschränkungen auf den gewählten Segmenten entfernt. Geschützte bleiben unverändert.","Apenas as restrições editáveis nos segmentos selecionados serão removidas. As protegidas permanecem intactas."],
        multi_delete_summary_removed:["Restrizioni da rimuovere","Restrictions to remove","Restrictions à supprimer","Restricciones a eliminar","Zu entfernende Beschränkungen","Restrições a remover"],
        multi_delete_summary_kept:["Restrizioni protette conservate","Protected restrictions kept","Restrictions protégées conservées","Restricciones protegidas conservadas","Geschützte Beschränkungen behalten","Restrições protegidas mantidas"],
        multi_delete_seg_line:["Da rimuovere","To remove","À supprimer","A eliminar","Zu entfernen","A remover"],
        multi_delete_apply_btn:["Elimina in sospeso","Delete as pending","Supprimer en attente","Eliminar como pendiente","Als ausstehend löschen","Eliminar como pendente"],
        multi_delete_none_editable:["Nessuna restrizione modificabile trovata sui segmenti selezionati.","No editable restrictions found on the selected segments.","Aucune restriction modifiable trouvée sur les segments sélectionnés.","No se encontraron restricciones editables en los segmentos seleccionados.","Keine bearbeitbaren Beschränkungen auf den gewählten Segmenten gefunden.","Nenhuma restrição editável encontrada nos segmentos selecionados."],
        save_single_preset_btn:["💾 Salva come preset","💾 Save as preset","💾 Enregistrer en préréglage","💾 Guardar como ajuste","💾 Als Vorlage speichern","💾 Guardar como predefinição"],
        save_single_preset_saved:["Preset salvato da questa restrizione.","Preset saved from this restriction.","Préréglage enregistré depuis cette restriction.","Ajuste guardado desde esta restricción.","Vorlage aus dieser Beschränkung gespeichert.","Predefinição guardada desta restrição."],
        expiry_refresh_notif_btn:["🔄 Aggiorna notifiche ora","🔄 Refresh notifications now","🔄 Actualiser les notifications","🔄 Actualizar notificaciones ahora","🔄 Benachrichtigungen jetzt aktualisieren","🔄 Atualizar notificações agora"],
        expiry_refresh_notif_done:["Notifiche scadenze aggiornate.","Expiration notifications refreshed.","Notifications d’échéance actualisées.","Notificaciones de vencimiento actualizadas.","Ablauf-Benachrichtigungen aktualisiert.","Notificações de validade atualizadas."],
        date_always_active:["Sempre attiva (senza scadenza)","Always active (no date limit)","Toujours active (sans date limite)","Siempre activa (sin fecha límite)","Immer aktiv (ohne Enddatum)","Sempre ativa (sem data limite)"],
        date_from_open:["Dal {start} (senza scadenza)","From {start} (no end date)","À partir du {start} (sans fin)","Desde el {start} (sin fin)","Ab {start} (ohne Enddatum)","Desde {start} (sem fim)"],
        date_until:["Fino al {end}","Until {end}","Jusqu’au {end}","Hasta el {end}","Bis {end}","Até {end}"],
        date_single_day:["Solo il {date}","Only on {date}","Uniquement le {date}","Solo el {date}","Nur am {date}","Apenas em {date}"],
        date_range:["Dal {start} al {end}","From {start} to {end}","Du {start} au {end}","Del {start} al {end}","Vom {start} bis {end}","De {start} a {end}"],
        days_every_day:["Tutti i giorni","Every day","Tous les jours","Todos los días","Jeden Tag","Todos os dias"],
        summary_where_label:["Dove","Where","Où","Dónde","Wo","Onde"],
        summary_rule_label:["Regola","Rule","Règle","Regla","Regel","Regra"],
        summary_period_label:["Periodo","Period","Période","Periodo","Zeitraum","Período"]
    };
    // Labels for the four user-selected wizard options, in UI order.
    const vehicleLabels = {
        PRIVATE:["Auto private","Private cars","Voitures particulières","Coches particulares","Private Pkw","Automóveis particulares"],
        EV:["Veicoli elettrici","Electric vehicles","Véhicules électriques","Vehículos eléctricos","Elektrofahrzeuge","Veículos elétricos"],
        MOTORCYCLE:["Motociclette","Motorcycles","Motos","Motocicletas","Motorräder","Motociclos"],
        TAXI:["Taxi","Taxis","Taxis","Taxis","Taxis","Táxis"]
    };
    // The native action changes when a selected segment already has restrictions.
    // Treat ADD and EDIT as distinct actions; never click either native control.
    const nativeAddLabels = new Set([
        "aggiungi restrizioni","aggiungi restrizione",
        "add restrictions","add restriction",
        "ajouter des restrictions","ajouter une restriction",
        "añadir restricciones","agregar restricciones","añadir restricción",
        "beschränkungen hinzufügen","beschränkung hinzufügen",
        "adicionar restrições","adicionar restrição"
    ]);
    const nativeEditLabels = new Set([
        "modifica restrizioni","modifica restrizione",
        "edit restrictions","edit restriction",
        "modifier les restrictions","modifier la restriction",
        "editar restricciones","modificar restricciones","editar restricción","modificar restricción",
        "beschränkungen bearbeiten","beschränkung bearbeiten",
        "editar restrições","modificar restrições","editar restrição"
    ]);
    function normalizeLabel(value) {
        return String(value || "").normalize("NFKC").replace(/^[+\s]+/,"").replace(/\s+/g," ").trim().toLowerCase();
    }
    function nativeRestrictionAction(value) {
        const normalized=normalizeLabel(value);
        return nativeAddLabels.has(normalized)?"add":
            nativeEditLabels.has(normalized)?"edit":null;
    }
    function availableDirections(segment) {
        const a = segment?.isAtoB === true || segment?.isTwoWay === true;
        const b = segment?.isBtoA === true || segment?.isTwoWay === true;
        return [...(a ? ["FWD"] : []), ...(b ? ["REV"] : []), ...(a && b ? ["BOTH"] : [])];
    }
    // Phase 5A: common directions shared by every selected segment (fail-closed).
    function availableDirectionsForSegments(segments) {
        if (!Array.isArray(segments) || !segments.length) return [];
        const order = ["FWD", "REV", "BOTH"];
        let common = availableDirections(segments[0]);
        for (let i = 1; i < segments.length && common.length; i++) {
            const dirs = availableDirections(segments[i]);
            common = order.filter(d => common.includes(d) && dirs.includes(d));
        }
        return common;
    }
    function countryIdentity(address) {
        const c = address?.country;
        if (!c || (typeof c.id !== "number" && typeof c.id !== "string")) return null;
        const rawCode = typeof c.code === "string" && c.code.trim()
            ? c.code.trim().toUpperCase()
            : (typeof c.abbr === "string" && c.abbr.trim() ? c.abbr.trim().toUpperCase() : null);
        return {id:c.id, name:typeof c.name === "string" ? c.name : String(c.id), code:rawCode};
    }
    function isLicensePlateCountry(country) {
        if (!country || typeof country !== "object") return false;
        const code = typeof country.code === "string" && country.code.trim()
            ? country.code.trim().toUpperCase()
            : (typeof country.abbr === "string" && country.abbr.trim() ? country.abbr.trim().toUpperCase() : null);
        if (code) return LICENSE_PLATE_COUNTRIES.includes(code);
        if (typeof country.name === "string" && country.name.trim()) {
            const norm = country.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
            return LICENSE_PLATE_COUNTRY_NAMES.includes(norm);
        }
        return false;
    }
    function isLicensePlateAllowedForEntries(target) {
        if (Array.isArray(target)) {
            return target.length > 0 && target.every(entry => isLicensePlateCountry(entry?.country ?? entry));
        }
        return isLicensePlateCountry(target);
    }
    function selectedVehicleTypes(types) {
        if (!Array.isArray(types) || types.some(type => !VEHICLE_TYPES.includes(type))) throw new Error("Invalid vehicle selection");
        return VEHICLE_TYPES.filter(type => types.includes(type));
    }
    // SDK semantics: BLOCKED defaults can have FREE vehicle rules; TOLL can have FREE
    // exemptions. The green ALLOWED wizard intent is a BLOCKED default plus a FREE
    // whitelist; it must never turn into SDK defaultType FREE (which would allow all).
    function hasAllowedCriteria(draft) {
        // A whitelist requires a vehicle category; passes/occupancy can only refine it.
        return selectedVehicleTypes(draft.vehicleTypes).length>0;
    }
    function sortPermits(permits,locale="en") {
        const collator=new Intl.Collator(LANGS.includes(locale)?locale:"en",
            {sensitivity:"base",numeric:true});
        return [...permits].sort((a,b)=>
            collator.compare(a.name,b.name)||String(a.id).localeCompare(String(b.id)));
    }
    function normalizePermitSearch(value) {
        return String(value??"").normalize("NFD")
            .replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase().trim().replace(/\s+/g," ");
    }
    function filterPermits(permits,search,locale="en") {
        const term=normalizePermitSearch(search);
        const sorted=sortPermits(permits,locale);
        return term?sorted.filter(permit=>normalizePermitSearch(permit.name).includes(term)):sorted;
    }
    function inspectLaneDraft(draft,restrictions) {
        if(!SCOPES.includes(draft?.scope))throw Error("Invalid lane scope");
        if(!LANES.includes(draft?.lane))throw Error("Invalid special lane type");
        const readAvailable=Array.isArray(restrictions);
        const rows=readAvailable?restrictions:[];
        const candidate=LANE_SCOPE_CANDIDATES[draft.scope];
        const observedScope=rows.some(r=>
            r?.laneScope===candidate||r?.disposition===candidate);
        const observedLaneTypes=[...new Set(rows
            .map(r=>r?.laneType)
            .filter(value=>typeof value==="string"&&value.trim()))].sort();
        const sdkLaneType=LANE_TYPE_TO_SDK[draft.lane]??null;
        return {
            designScope:draft.scope,
            laneScopeCandidate:candidate,
            observedScope,readAvailable,
            designLaneType:draft.lane,
            sdkLaneType,
            laneTypeStatus:draft.lane==="lane_none"?"NONE_REQUESTED":(sdkLaneType?"MAPPED":"UNMAPPED"),
            observedLaneTypes,
            verified:false
        };
    }
    function normalizeDraft(draft, segment) {
        if (!availableDirections(segment).includes(draft.direction)) throw new Error("Direction unavailable");
        if (!SCOPES.includes(draft.scope)) throw new Error("Invalid scope");
        if (!LANES.includes(draft.lane)) throw new Error("Invalid lane design option");
        // Scope and lane labels are not yet verified SDK enum values.
        if (!RESTRICTION_TYPES.includes(draft.restrictionType)) throw new Error("Invalid restriction intent");
        const vehicleTypes = selectedVehicleTypes(draft.vehicleTypes);
        if (draft.restrictionType==="TOLL" && !vehicleTypes.length) {
            throw new Error("TOLL requires explicit vehicle exemption rules");
        }
        if (draft.restrictionType==="ALLOWED" && !hasAllowedCriteria(draft)) {
            throw new Error("ALLOWED requires at least one authorized vehicle type");
        }
        const description = typeof draft.description === "string" && draft.description.trim() ?
            draft.description.trim().slice(0, 200) : null;
        return {
            direction:draft.direction, scope:draft.scope, lane:draft.lane,
            restrictionIntent:draft.restrictionType,
            defaultType:draft.restrictionType==="BLOCKED"&&vehicleTypes.length?
                "FREE":DEFAULT_TYPES[draft.restrictionType],
            overrideType:draft.restrictionType==="BLOCKED"&&vehicleTypes.length?
                "BLOCKED":OVERRIDE_TYPES[draft.restrictionType],
            vehicleTypes,description,verified:false
        };
    }
    function normalizeAdvanced(advanced,permits) {
        const minPassengers=advanced?.minPassengers??null;
        if(minPassengers!==null&&(!Number.isSafeInteger(minPassengers)||minPassengers<2))throw Error("Invalid occupancy");
        if(!Array.isArray(advanced?.permitIds))throw Error("Invalid permits");
        const permitIds=[...new Set(advanced.permitIds)];
        const allowed=new Set((permits||[]).map(p=>p.id));
        if(permitIds.some(id=>typeof id!=="string"||!allowed.has(id)))throw Error("Unrecognized country permit");
        return {minPassengers,permitIds,verified:false};
    }
    // Read-only whitelist draft: every selected vehicle has its own rules.
    // No conditions means directly allowed; conditions on a different vehicle
    // never imply a requirement for this one.
    // Planned toll flag mutation, deliberately NEVER executed in the read-only Alpha.
    // SDK segment toll updates set BOTH traffic directions; do not invoke here.
    function normalizeTollActivationDraft(draft,segmentIds) {
        if(draft?.restrictionIntent!=="TOLL")throw Error("Toll intent required");
        if(!Array.isArray(segmentIds)||!segmentIds.length||
           segmentIds.some(id=>!Number.isSafeInteger(id)||id<=0)||
           new Set(segmentIds).size!==segmentIds.length)
            throw Error("Invalid toll target segments");
        return {segmentIds:[...segmentIds],hasToll:true,directions:"BOTH",
            required:true,applied:false,verified:false};
    }
    // Count the complete list of retained and generated restrictions for each
    // segment, following the stable SAFE12 limits for the whole operation.
    function countSafe12Operation(restrictionsBySegment) {
        if(!Array.isArray(restrictionsBySegment)||!restrictionsBySegment.length)return null;
        let restrictions=0,timeFrames=0;
        for(const segmentRestrictions of restrictionsBySegment){
            if(!Array.isArray(segmentRestrictions))return null;
            for(const restriction of segmentRestrictions){
                if(!Array.isArray(restriction?.timeFrames))return null;
                for(const frame of restriction.timeFrames){
                    if(!frame||typeof frame!=="object"||Array.isArray(frame))return null;
                    timeFrames++;
                }
                restrictions++;
            }
        }
        if(!Number.isSafeInteger(restrictions)||!Number.isSafeInteger(timeFrames))return null;
        return {restrictions,timeFrames,overLimit:restrictions>MAX_DRAFT_TIME_FRAMES||
            timeFrames>MAX_DRAFT_TIME_FRAMES};
    }
    function estimateSafe12Budget(existingRestrictions, proposedTimeFrames) {
        return estimateGuidedOperationBudget([{existingRestrictions,proposedTimeFrames}]);
    }
    // Count the same projection used by the preview: retain every existing
    // restriction and plan one additional restriction per draft time frame.
    function estimateGuidedOperationBudget(segments) {
        const unknown={
            status:"UNKNOWN",existingRestrictions:null,existingFrames:null,
            proposedRestrictions:null,proposedFrames:null,
            projectedRestrictions:null,projectedFrames:null,
            limit:MAX_DRAFT_TIME_FRAMES,verified:false
        };
        if(!Array.isArray(segments)||!segments.length)return unknown;
        const existingBySegment=[],proposedBySegment=[];
        for(const entry of segments){
            const {existingRestrictions,proposedTimeFrames}=entry??{};
            if(!Array.isArray(existingRestrictions)||!Array.isArray(proposedTimeFrames)||
               !proposedTimeFrames.length)return unknown;
            existingBySegment.push(existingRestrictions);
            proposedBySegment.push(Array.from(proposedTimeFrames,frame=>({timeFrames:[frame]})));
        }
        const existing=countSafe12Operation(existingBySegment);
        if(!existing)return unknown;
        const projected=countSafe12Operation([...existingBySegment,...proposedBySegment]);
        if(!projected)return unknown;
        return {
            status:projected.overLimit?"OVER":"WITHIN_ESTIMATE",
            existingRestrictions:existing.restrictions,existingFrames:existing.timeFrames,
            proposedRestrictions:projected.restrictions-existing.restrictions,
            proposedFrames:projected.timeFrames-existing.timeFrames,
            projectedRestrictions:projected.restrictions,projectedFrames:projected.timeFrames,
            limit:MAX_DRAFT_TIME_FRAMES,
            verified:false
        };
    }
    // Projection for the summary. Keep every existing row by position and
    // represent proposed additions as calendar labels, never as SDK data.
    function previewDraftBeforeAfter(segment,schedule) {
        const existing=Array.isArray(segment?.restrictions)?
            Array.from(segment.restrictions,(_,index)=>index+1):null;
        const additions=schedule.timeFrames.map(({startDate,endDate,weekdays,fromTime,toTime})=>
            ({startDate,endDate,weekdays:[...weekdays],fromTime,toTime}));
        return {before:existing,after:{retained:existing?.slice()??null,additions},
            verified:false,saveAllowed:false};
    }
    function wizardStepSequence(intent,types=[]) {
        const hasConditions=(intent==="ALLOWED")||(intent==="BLOCKED"&&Array.isArray(types)&&types.includes("MOTORCYCLE"));
        return hasConditions?[0,3,4,5,7,6]:[0,3,4,7,6];
    }
    function nextWizardStep(step,intent,types=[]) {
        if(step===0)return 3;
        if(step===1||step===2)return 3;
        if(step===3)return 4;
        if(step===4&&intent==="BLOCKED")return types.includes("MOTORCYCLE")?5:7;
        if(step===4&&intent==="TOLL")return 7;
        if(step===4&&intent==="ALLOWED")return 5;
        if(step===5&&(intent==="BLOCKED"||intent==="ALLOWED"))return 7;
        if(step===7&&RESTRICTION_TYPES.includes(intent))return 6;
        return null;
    }
    function previousWizardStep(step,intent,types=[]) {
        if(step===6&&RESTRICTION_TYPES.includes(intent))return 7;
        if(step===7&&intent==="BLOCKED")return types.includes("MOTORCYCLE")?5:4;
        if(step===7&&intent==="ALLOWED")return 5;
        if(step===7&&intent==="TOLL")return 4;
        if(step===5)return 4;
        if(step===4)return 3;
        if(step===3)return 0;
        return null;
    }
    function normalizeMotorDraft(value,hasMotorcycle) {
        // Pure experimental draft. FUEL/ELECTRIC and ALL/LT/LTE are only UI
        // design identifiers and must never be serialized as native SDK values.
        if(!hasMotorcycle){
            if(value?.enabled)throw Error("Motorcycle type not selected");
            return {mode:"ALL_MOTORCYCLES",conditions:[],verified:false};
        }
        if(!value?.enabled)return {mode:"ALL_MOTORCYCLES",conditions:[],verified:false};
        if(!Array.isArray(value.conditions)||!value.conditions.length)
            throw Error("Select at least one motorcycle engine");
        const unique=new Set();
        const conditions=value.conditions.map(c=>{
            if(!MOTOR_ENGINE_TYPES.includes(c?.engineType)||
               !MOTOR_COMPARATORS.includes(c?.operator)||
               unique.has(c.engineType))throw Error("Invalid motorcycle engine condition");
            unique.add(c.engineType);
            const threshold=c.capacityThreshold??null;
            if(c.operator==="ALL"&&threshold!==null)
                throw Error("ALL engine condition cannot have threshold");
            if(c.operator!=="ALL"&&(!Number.isFinite(threshold)||
               threshold<=0||(c.engineType==="FUEL"&&!Number.isSafeInteger(threshold))))
                throw Error("Invalid motorcycle engine threshold");
            return {engineType:c.engineType,operator:c.operator,capacityThreshold:threshold};
        });
        return {mode:"MATCHING_ENGINES",conditions,verified:false};
    }
    function isScheduleTime(value) {
        return typeof value==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
    }
    function isScheduleDate(value) {
        return typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
            !Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
    }
    function isSdkPlateRule(value) {
        return typeof value==="string"&&/^ENDS_WITH_(?:[0-9]|EVEN|ODD)$/.test(value);
    }
    function crossesMidnight(frame) {
        return Boolean(frame.fromTime&&frame.toTime&&frame.fromTime>frame.toTime);
    }
    // Pure draft matching the stable v3.2 calendar's day/date/time vocabulary.
    // No native WME SDK serialization occurs in this prototype.
    function normalizeRedSchedule(schedule) {
        if(!schedule||typeof schedule!=="object")throw Error("Invalid schedule");
        const start=schedule.startDate||null,end=schedule.endDate||null;
        if((start&&!isScheduleDate(start))||(end&&!isScheduleDate(end))||(start&&end&&start>end))
            throw Error("Invalid dates");
        const days=schedule.weekdays;
        if(!Array.isArray(days)||!days.length||
            days.some(day=>!WEEKDAYS.includes(day))||new Set(days).size!==days.length)
            throw Error("Invalid weekdays");
        if(typeof schedule.allDay!=="boolean")throw Error("Invalid all-day setting");
        if(!Array.isArray(schedule.slots))throw Error("Invalid time slots");
        const raw=schedule.allDay?[{fromTime:null,toTime:null}]:schedule.slots;
        if(!raw.length||raw.length>MAX_DRAFT_TIME_FRAMES)throw Error("SAFE12 draft limit");
        const frames=Array.from(raw,slot=>{
            if(!schedule.allDay&&(!isScheduleTime(slot?.fromTime)||!isScheduleTime(slot?.toTime)||
               slot.fromTime===slot.toTime))throw Error("Invalid time range");
            return {startDate:start,endDate:end,weekdays:[...days],
                fromTime:slot.fromTime,toTime:slot.toTime,
                timeZone:null,verified:false};
        });
        return {timeFrames:frames,verified:false};
    }
    // Phase 5B (Issue #3): normalize either a single shared schedule or separate
    // A->B (FWD) and B->A (REV) schedules when draft.direction === "BOTH".
    function normalizeDirectionalSchedules(draft,schedule,directionalSchedules=null) {
        if(!directionalSchedules?.enabled || draft?.direction!=="BOTH"){
            return [{direction:draft?.direction,schedule:normalizeRedSchedule(schedule)}];
        }
        const fwd=normalizeRedSchedule(directionalSchedules.fwd);
        const rev=normalizeRedSchedule(directionalSchedules.rev);
        if(fwd.timeFrames.length+rev.timeFrames.length>MAX_DRAFT_TIME_FRAMES){
            throw Error("SAFE12 draft limit");
        }
        return [
            {direction:"FWD",schedule:fwd},
            {direction:"REV",schedule:rev}
        ];
    }
    function internalSegmentRestrictions(page,segmentId) {
        return page?.W?.model?.segments?.getObjectById?.(segmentId)?.attributes?.restrictions;
    }
    // Like v3.2, read engineType from the private model only when already present;
    // this DOES NOT infer a complete list of supported engine enum values.
    function observedMotorTypes(page,segmentId) {
        try {
            const restrictions=internalSegmentRestrictions(page,segmentId);
            if(!Array.isArray(restrictions))return [];
            const names=new Set();
            for(const restriction of restrictions){
                const profiles=restriction?.getDriveProfileList?.("BLOCKED")?.getDriveProfiles?.()||[];
                for(const profile of profiles)
                    for(const item of profile?.getEngineCapacities?.()||[]){
                        const attr=item?.attributes||item;
                        if(attr?.vehicleType==="MOTORCYCLE"&&typeof attr.engineType==="string"&&attr.engineType.trim())
                            names.add(attr.engineType.trim());
                    }
            }
            return [...names].sort((a,b)=>a.localeCompare(b));
        }catch(_){return [];}
    }
    function readInternalEngineProfiles(restriction) {
        if(typeof restriction?.getDriveProfileList!=="function")return null;
        const list=restriction.getDriveProfileList("BLOCKED");
        if(list===null)return [];
        const profiles=list?.getDriveProfiles?.();
        if(!Array.isArray(profiles))return null;
        const items=[];
        for(const profile of profiles){
            if(typeof profile?.getEngineCapacities!=="function")return null;
            // The native getter returns undefined for a profile without engines.
            const conditions=profile.getEngineCapacities();
            if(conditions===undefined){items.push([]);continue;}
            if(!Array.isArray(conditions))return null;
            for(const condition of conditions){
                if(!condition||typeof condition!=="object"||Array.isArray(condition))return null;
            }
            items.push(conditions);
        }
        return items;
    }
    function readInternalEngineRows(page,segmentId) {
        try{
            const restrictions=internalSegmentRestrictions(page,segmentId);
            if(!Array.isArray(restrictions))return null;
            const rows=Array.from(restrictions,restriction=>{
                try{return {restriction,profiles:readInternalEngineProfiles(restriction)};}
                catch(_){return {restriction,profiles:null};}
            });
            const count=rows.every(row=>row.profiles!==null)?countEngineProfiles(rows.flatMap(row=>row.profiles)):null;
            return {rows,count};
        }catch(_){return null;}
    }
    function countEngineProfiles(profiles) {
        if(!profiles)return null;
        const count=profiles.reduce((total,conditions)=>total+conditions.length,0);
        return Number.isSafeInteger(count)?count:null;
    }
    function countInternalEngineConditions(page,segmentId) {
        return readInternalEngineRows(page,segmentId)?.count??null;
    }
    function readInternalRestrictionJson(restrictions) {
        if(!Array.isArray(restrictions))return null;
        return Array.from(restrictions,restriction=>{
            try{
                const record=restriction?.toJSON?.();
                return record&&typeof record==="object"&&!Array.isArray(record)?record:null;
            }catch(_){return null;}
        });
    }
    function pairInternalRestrictionRows(sdk,raw) {
        if(!Array.isArray(sdk))return [];
        // Missing private identity fields limit pairing to what both models
        // expose. A match must be unique in both directions.
        const decodeLane=(value,codes)=>typeof value==="number"?codes[value]??value:value;
        const differences=(internal,visible)=>{
            if(internal.direction!==visible.direction)return ["direction"];
            const disposition=decodeLane(internal.disposition,INTERNAL_LANE_SCOPES);
            const scope=internal.laneScope??disposition;
            const laneType=decodeLane(internal.laneType,INTERNAL_LANE_TYPES);
            const fields=[];
            if(internal.defaultType!=null&&internal.defaultType!==visible.defaultType)fields.push("defaultType");
            if((disposition!=null&&disposition!==scope)||
               (scope!=null&&(!INTERNAL_LANE_SCOPES.includes(scope)||scope!==(visible.laneScope??visible.disposition))))
                fields.push("laneScope");
            if(laneType!=null&&(!INTERNAL_LANE_TYPES.includes(laneType)||laneType!==visible.laneType))fields.push("laneType");
            return fields;
        };
        const directions=["FWD","REV","BOTH"];
        return Array.from(sdk,(visible,index)=>{
            const fallback=(reason,fields=[])=>({index:index+1,reason,fields});
            try{
                if(!raw)return fallback("native_engine_pair_model");
                if(raw.length!==sdk.length)return fallback("native_engine_pair_count");
                // An unreadable private identity could also match this SDK row.
                if(raw.some(record=>!record))return fallback("native_engine_pair_json");
                if(visible?.direction==null||raw.some(record=>record.direction==null))
                    return fallback("native_engine_pair_direction_missing");
                if(!directions.includes(visible?.direction)||raw.some(record=>!directions.includes(record.direction)))
                    return fallback("native_engine_pair_direction");
                const checks=raw.map((record,position)=>({position,fields:differences(record,visible)}));
                const candidates=checks.filter(check=>!check.fields.length).map(check=>check.position);
                if(!candidates.length){
                    const sameDirection=checks.filter(check=>!check.fields.includes("direction"));
                    const fields=sameDirection.length?[...new Set(sameDirection.flatMap(check=>check.fields))]:["direction"];
                    return fallback("native_engine_pair_fields",fields);
                }
                if(candidates.length>1)return fallback("native_engine_pair_ambiguous");
                const [position]=candidates;
                if(sdk.filter(entry=>entry&&!differences(raw[position],entry).length).length!==1)
                    return fallback("native_engine_pair_ambiguous");
                return {index:index+1,position};
            }catch(_){return fallback("native_engine_pair_unreadable");}
        });
    }
    function readEnginePreservation(page,segment,onMatch) {
        const read=readInternalEngineRows(page,segment?.id);
        const native=read?.rows;
        const sdk=segment?.restrictions;
        const count=read?.count??null;
        const raw=readInternalRestrictionJson(native?.map(row=>row.restriction));
        const stamp=data=>{
            if(!data||typeof data!=="object"||Array.isArray(data))throw Error("Missing engine condition");
            const {vehicleType,engineType,operator}=data;
            if(![vehicleType,engineType,operator].every(value=>
                (typeof value==="string"&&value.length>0)||Number.isFinite(value)))
                throw Error("Invalid engine condition");
            const value=data.capacityThreshold;
            const threshold=typeof value==="string"&&value.trim()?Number(value):value;
            if(threshold!=null&&!Number.isFinite(threshold))throw Error("Invalid engine threshold");
            return JSON.stringify({vehicleType,engineType,operator,capacityThreshold:threshold??null});
        };
        const comparison=(profiles,record)=>{
            if(!profiles||!record)return {status:"UNAVAILABLE"};
            try{
                const rules=record.driveProfiles??record.vehicleRules;
                if(rules!=null&&(typeof rules!=="object"||Array.isArray(rules)))return {status:"UNAVAILABLE"};
                const blocked=rules?.BLOCKED??[];
                if(!Array.isArray(blocked))return {status:"UNAVAILABLE"};
                const json=Array.from(blocked,profile=>{
                    if(!profile||typeof profile!=="object"||Array.isArray(profile))throw Error("Invalid profile");
                    const items=profile.engineCapacities??[];
                    if(!Array.isArray(items))throw Error("Invalid engine conditions");
                    return Array.from(items,stamp).sort();
                });
                const direct=profiles.map(items=>Array.from(items,item=>stamp(item.attributes??item)).sort());
                const snapshot=JSON.stringify(direct);
                return snapshot===JSON.stringify(json)?{status:"MATCH",snapshot}:{status:"DIFFERENT"};
            }catch(_){return {status:"UNAVAILABLE"};}
        };
        const comparisons=(native??[]).map((row,index)=>comparison(row.profiles,raw[index]));
        const internal=(native??[]).map((row,index)=>({index:index+1,count:countEngineProfiles(row.profiles),
            status:comparisons[index].status}));
        const paired=new Set();
        const rows=pairInternalRestrictionRows(sdk,raw).map(({index,position,reason,fields})=>{
            if(reason)return {index,count:null,status:"UNPAIRED",reason,fields};
            paired.add(position);
            const {snapshot}=comparisons[position];
            if(snapshot!==undefined)onMatch?.(index,{snapshot,count:internal[position].count});
            return {...internal[position],index};
        });
        return {count,rows,internalRows:internal.filter((_,position)=>!paired.has(position))};
    }
    function inspectInternalEnginePreservation(page,segment) {
        return readEnginePreservation(page,segment);
    }
    function trackInternalEnginePreservation(page,segment) {
        // Keep only matched snapshots inside this summary. No raw value is
        // returned and the private model is read only when the caller checks.
        const baseline=new Map();
        return ()=>{
            const current=new Map();
            const review=readEnginePreservation(page,segment,(index,snapshot)=>current.set(index,snapshot));
            const changes=[];
            for(const [index,first] of baseline){
                const next=current.get(index);
                if(!next)changes.push({index,status:"UNKNOWN"});
                else if(first.count>0||next.count>0)
                    changes.push({index,status:first.snapshot===next.snapshot?"SAME":"CHANGED"});
            }
            for(const [index,snapshot] of current){
                if(!baseline.has(index))baseline.set(index,snapshot);
            }
            return {...review,changes};
        };
    }
    function findEnginePreservationGaps(review) {
        // A segment-wide count or a disputed read cannot establish which SDK
        // restriction has engine conditions outside the SDK write contract.
        return review.rows.filter(row=>row.status==="MATCH"&&row.count>0)
            .map(({index,count})=>({index,count}));
    }
    function motorStampFromCapacities(capacities) {
        if(!Array.isArray(capacities))return null;
        try{
            const items=[];
            for(const d of capacities){
                if(!d||typeof d!=="object")return null;
                const thr=d.capacityThreshold;
                const num=typeof thr==="string"&&thr.trim()?Number(thr):thr;
                items.push(JSON.stringify({
                    vehicleType:d.vehicleType??null,
                    engineType:d.engineType??null,
                    operator:d.operator??null,
                    capacityThreshold:num??null
                }));
            }
            return JSON.stringify(items.sort());
        }catch(_){return null;}
    }
    // Fase 4A-bis: serialize validated wizard motorcycle conditions into the exact
    // WME internal engineCapacities format verified live (GAS/ELECTRIC, ANY/LESS_THAN/LESS_THAN_OR_EQUAL).
    function serializeMotorDraftForInternal(motorDraft,hasMotorcycle) {
        const motor=normalizeMotorDraft(motorDraft,hasMotorcycle);
        if(motor.mode!=="MATCHING_ENGINES")return null;
        const engineCapacities=motor.conditions.map(c=>{
            const engineType=WME_MOTOR_ENGINE_TO_INTERNAL[c.engineType];
            const operator=WME_MOTOR_OP_TO_INTERNAL[c.operator];
            if(!engineType||!operator)throw Error("Unverified motorcycle engine enum");
            const item={engineType,operator,vehicleType:"MOTORCYCLE"};
            if(c.operator!=="ALL")item.capacityThreshold=c.capacityThreshold;
            return item;
        });
        const motorStamp=motorStampFromCapacities(engineCapacities);
        if(!motorStamp||motorStamp==="[]")throw Error("Invalid motorcycle engine stamp");
        return {mode:"CREATE",engineCapacities,motorStamp,count:engineCapacities.length};
    }
    // Fase 4A-bis: decode live-verified internal WME engineCapacities back into
    // editable Step 5 motorDraft state. Returns decodable:false on any unknown enum
    // so Guided Edit falls back safely to verbatim rawJson preservation.
    function decodeInternalEngineCapacitiesToMotorDraft(rawJson) {
        if(!rawJson||typeof rawJson!=="object"||Array.isArray(rawJson))
            return {decodable:false,motorDraft:null};
        const rules=rawJson.driveProfiles??rawJson.vehicleRules;
        const blocked=Array.isArray(rules?.BLOCKED)?rules.BLOCKED:null;
        if(!blocked)return {decodable:false,motorDraft:null};
        const allItems=[];
        for(const profile of blocked){
            const caps=profile?.engineCapacities;
            if(Array.isArray(caps))allItems.push(...caps);
        }
        if(!allItems.length)return {decodable:false,motorDraft:null};
        const conditions=[];
        for(const item of allItems){
            if(!item||typeof item!=="object"||Array.isArray(item))return {decodable:false,motorDraft:null};
            if(item.vehicleType!=="MOTORCYCLE")return {decodable:false,motorDraft:null};
            const engineType=WME_MOTOR_ENGINE_FROM_INTERNAL[item.engineType];
            const operator=WME_MOTOR_OP_FROM_INTERNAL[item.operator];
            if(!engineType||!operator)return {decodable:false,motorDraft:null};
            const rawThr=item.capacityThreshold;
            const threshold=rawThr===undefined||rawThr===null?null:
                (typeof rawThr==="string"&&rawThr.trim()?Number(rawThr):rawThr);
            if(operator==="ALL"&&threshold!==null)return {decodable:false,motorDraft:null};
            conditions.push({engineType,operator,capacityThreshold:operator==="ALL"?null:threshold});
        }
        try{
            const normalized=normalizeMotorDraft({enabled:true,conditions},true);
            return {decodable:true,motorDraft:{enabled:true,conditions:normalized.conditions}};
        }catch(_){return {decodable:false,motorDraft:null};}
    }
    // Fase 4A: canonical internal motorcycle-engine stamp matching stable 3.2.0
    // (never displayed or logged; used solely for before/after equality checks).
    function extractNormalizedMotorStamp(restriction) {
        if(typeof restriction?.getDriveProfileList!=="function")return null;
        try{
            const list=restriction.getDriveProfileList("BLOCKED");
            const profiles=list?.getDriveProfiles?.()||[];
            const items=[];
            for(const profile of profiles){
                const caps=profile?.getEngineCapacities?.()||[];
                for(const item of caps){
                    const d=item?.attributes??item;
                    if(!d||typeof d!=="object")return null;
                    items.push(d);
                }
            }
            return motorStampFromCapacities(items);
        }catch(_){return null;}
    }
    // Fase 4A: capture uniquely paired internal raw JSON + motor stamp for
    // existing restrictions so ActionManager preservation can keep engine
    // conditions intact (exact mechanism verified in stable 3.2.0).
    function captureInternalMotorPreservation(page,segment) {
        const byIndex=new Map();
        const read=readInternalEngineRows(page,segment?.id);
        const native=read?.rows;
        const sdk=segment?.restrictions;
        const raw=readInternalRestrictionJson(native?.map(row=>row.restriction));
        const review=readEnginePreservation(page,segment);
        const paired=pairInternalRestrictionRows(sdk,raw);
        for(const row of review.rows){
            const pair=paired.find(p=>p.index===row.index);
            let rawJson=null,motorStamp=null;
            if(row.status==="MATCH"&&row.count>0&&pair&&!pair.reason&&raw[pair.position]&&native?.[pair.position]?.restriction){
                try{
                    rawJson=JSON.parse(JSON.stringify(raw[pair.position]));
                    motorStamp=extractNormalizedMotorStamp(native[pair.position].restriction);
                }catch(_){rawJson=null;motorStamp=null;}
            }
            byIndex.set(row.index,{...row,rawJson,motorStamp});
        }
        return byIndex;
    }
    function isRecordedTimeZone(value) {
        if(typeof value!=="string"||!/^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/.test(value))
            return false;
        try{Intl.DateTimeFormat("en",{timeZone:value});return true;}catch(_){return false;}
    }
    function compareInternalCalendarFrames(visible,record) {
        const result={status:"UNKNOWN",frameCount:null,fields:[],timeZones:[]};
        try{
            const sdk=visible.timeFrames,raw=record.timeFrames;
            if(!Array.isArray(sdk)||!Array.isArray(raw))
                return {...result,fields:["timeFrames"]};
            if(sdk.length!==raw.length)
                return {...result,status:"DIFFERENT",fields:["timeFrames"]};
            result.frameCount=sdk.length;
            const zones=new Set();
            let unreadable=false;
            for(let i=0;i<sdk.length;i++){
                const frame=sdk[i],stored=raw[i];
                const path="timeFrames["+i+"]";
                if(!frame||typeof frame!=="object"||Array.isArray(frame)||
                   !stored||typeof stored!=="object"||Array.isArray(stored)){
                    unreadable=true;
                    result.fields.push(path);
                    continue;
                }
                const check=(field,actual,expected,valid)=>{
                    if(!valid)unreadable=true;
                    if(!valid||actual!==expected)result.fields.push(path+"."+field);
                    return valid&&actual===expected;
                };
                for(const [field,validate] of [
                    ["startDate",isScheduleDate],["endDate",isScheduleDate],
                    ["fromTime",isScheduleTime],["toTime",isScheduleTime],
                    ["repeatYearly",value=>typeof value==="boolean"],["timeZone",isRecordedTimeZone]
                ]){
                    const actual=frame[field],expected=stored[field]??null;
                    const valid=(actual===null||validate(actual))&&(expected===null||validate(expected));
                    if(check(field,actual,expected,valid)&&field==="timeZone")zones.add(actual);
                }
                // Observed in the Standard and Beta bundles: Monday is bit 0,
                // Sunday is bit 6, and null is read as the full week.
                const days=Array.isArray(frame.weekdays)?Array.from(frame.weekdays):null;
                const sdkMask=days&&days.every(day=>WEEKDAYS.includes(day))&&new Set(days).size===days.length?
                    days.reduce((mask,day)=>mask|(1<<WEEKDAYS.indexOf(day)),0):null;
                const rawMask=stored.weekdays===null?127:stored.weekdays;
                check("weekdays",sdkMask,rawMask,sdkMask!==null&&Number.isInteger(rawMask)&&
                    rawMask>=0&&rawMask<=127);
                // The public dayAlternation field is the current SDK name.
                // Unknown private masks must not be mistaken for its null value.
                const alternation=stored.daysOfMonth??null;
                const expected=alternation===715827882?"EVEN_DAYS":
                    alternation===1431655765?"ODD_DAYS":null;
                check("dayAlternation",frame.dayAlternation,expected,
                    [null,"EVEN_DAYS","ODD_DAYS"].includes(frame.dayAlternation)&&
                    (alternation===null||expected!==null));
            }
            return {...result,status:unreadable?"UNKNOWN":result.fields.length?"DIFFERENT":"MATCH",
                timeZones:[...zones]};
        }catch(_){return {...result,fields:["timeFrames"]};}
    }
    // Opt-in read comparison. The SDK remains the input to the wizard;
    // the private JSON never supplies a proposed zone or a write payload.
    function inspectInternalCalendarPreservation(page,segment) {
        let raw=null;
        try{raw=readInternalRestrictionJson(internalSegmentRestrictions(page,segment?.id));}catch(_){}
        const sdk=segment?.restrictions;
        return pairInternalRestrictionRows(sdk,raw).map(({index,position,reason,fields})=>{
            if(reason)return {index,status:"UNPAIRED",reason,fields,frameCount:null,timeZones:[]};
            return {index,...compareInternalCalendarFrames(sdk[index-1],raw[position])};
        });
    }
    function normalizeVehicleRules(types,rules,permits) {
        const chosen=selectedVehicleTypes(types);
        if(!chosen.length)throw Error("No authorized vehicle types");
        if(!rules||typeof rules!=="object"||Array.isArray(rules))throw Error("Invalid vehicle rules");
        if(Object.keys(rules).some(type=>!chosen.includes(type)))
            throw Error("Conditions for an unselected vehicle");
        const validPermits=new Set((permits||[]).map(p=>p.id));
        const vehicles=chosen.map(vehicleType=>{
            const rule=rules[vehicleType]??{
                requiresPass:false,requiresOccupancy:false,requiresPlate:false,
                permitIds:[],minPassengers:null,licensePlateRule:null
            };
            if(typeof rule.requiresPass!=="boolean"||typeof rule.requiresOccupancy!=="boolean"||
               (rule.requiresPlate!==undefined&&typeof rule.requiresPlate!=="boolean")||
               !Array.isArray(rule.permitIds))throw Error("Invalid vehicle conditions");
            const requiresPlate=rule.requiresPlate===true;
            const permitIds=[...new Set(rule.permitIds)];
            if(permitIds.some(id=>typeof id!=="string"||!validPermits.has(id)))
                throw Error("Unrecognized vehicle permit");
            if(rule.requiresPass&&!permitIds.length)throw Error("Missing vehicle permit");
            if(!rule.requiresPass&&permitIds.length)throw Error("Inactive permit has IDs");
            const minPassengers=rule.minPassengers??null;
            if(rule.requiresOccupancy&&(!Number.isSafeInteger(minPassengers)||minPassengers<2))
                throw Error("Invalid vehicle occupancy");
            if(!rule.requiresOccupancy&&minPassengers!==null)throw Error("Inactive occupancy has value");
            const licensePlateRule=rule.licensePlateRule??null;
            if(requiresPlate&&!isSdkPlateRule(licensePlateRule))
                throw Error("Invalid vehicle license plate");
            if(!requiresPlate&&licensePlateRule!==null)
                throw Error("Inactive license plate has value");
            return {vehicleType,
                access:rule.requiresPass||rule.requiresOccupancy||requiresPlate?"CONDITIONAL":"DIRECT",
                requiresPass:rule.requiresPass,requiresOccupancy:rule.requiresOccupancy,requiresPlate,
                permitIds,minPassengers,licensePlateRule};
        });
        return {vehicles,verified:false};
    }
    // Only audit documented SDK read-model fields. Never treat a
    // SegmentRestriction object as an addable SegmentRestrictionData object.
    // Read only. Data exposed here is taken from the selected SDK Segment.
    // No implicit conversion of vehicle rules or native calendars is attempted.
    function inspectNativeTimeFrame(frame) {
        const validObject=frame&&typeof frame==="object"&&!Array.isArray(frame);
        const data=validObject?frame:{};
        const asString=value=>typeof value==="string"?value:null;
        const {startDate,endDate,fromTime,toTime,weekdays,timeZone,repeatYearly}=data;
        const alternation=data.dayAlternation??data.daysOfMonth??null;
        const reviewRequired=!validObject||Object.keys(data).some(key=>
            key!=="daysOfMonth"&&!SDK_TIME_FRAME_FIELDS.includes(key))||
            (repeatYearly!=null&&repeatYearly!==false)||alternation!==null||
            [startDate,endDate].some(value=>value!=null&&!isScheduleDate(value))||
            (startDate!=null&&endDate!=null&&startDate>endDate)||
            !Array.isArray(weekdays)||!weekdays.length||
            Array.from(weekdays).some(day=>!WEEKDAYS.includes(day))||
            ((fromTime!=null||toTime!=null)&&(!isScheduleTime(fromTime)||!isScheduleTime(toTime)||fromTime>=toTime))||
            (timeZone!=null&&(typeof timeZone!=="string"||!timeZone));
        const alternationAgrees=!Object.hasOwn(data,"dayAlternation")||
            !Object.hasOwn(data,"daysOfMonth")||data.dayAlternation===data.daysOfMonth;
        return {
            startDate:asString(startDate),endDate:asString(endDate),
            fromTime:asString(fromTime),toTime:asString(toTime),
            weekdays:Array.isArray(weekdays)?Array.from(weekdays,asString):
                typeof weekdays==="number"?String(weekdays):asString(weekdays),
            timeZone:asString(timeZone),repeatYearly:typeof repeatYearly==="boolean"?repeatYearly:null,
            dayAlternation:alternationAgrees&&["EVEN_DAYS","ODD_DAYS"].includes(alternation)?
                alternation:null,
            reviewRequired
        };
    }
    function listExistingRestrictions(segment) {
        if(!Array.isArray(segment?.restrictions))
            return {available:false,entries:[],verified:false};
        const primitive=value=>(typeof value==="string"||typeof value==="number")?
            String(value):null;
        return {available:true,verified:false,
            entries:Array.from(segment.restrictions,(r,index)=>{
                const frames=Array.isArray(r?.timeFrames)?
                    Array.from(r.timeFrames,inspectNativeTimeFrame):[];
                const groups=r?.vehicleRules&&typeof r.vehicleRules==="object"&&
                    !Array.isArray(r.vehicleRules)?Object.keys(r.vehicleRules).sort():[];
                return {
                    index:index+1,
                    defaultType:primitive(r?.defaultType),
                    direction:primitive(r?.direction),
                    laneScope:primitive(r?.laneScope??r?.disposition),
                    laneType:primitive(r?.laneType),
                    editable:r?.editable===true?true:r?.editable===false?false:null,
                    expired:r?.isExpired===true?true:r?.isExpired===false?false:null,
                    description:typeof r?.description==="string"?r.description.slice(0,200):null,
                    frames,framesKnown:Array.isArray(r?.timeFrames),
                    ruleGroups:groups,verified:false
                };
            })
        };
    }
    // SDK VehicleRule documents minPassengers and its deprecated alias.
    // AddableVehicleRule lists 0, 2, 3 and 4. Keep zero uncertain until its
    // meaning in existing native rules is checked in WME.
    function inspectNativeVehicleCondition(rule) {
        const unknown={status:"UNKNOWN",types:[],passCount:null,
            minPassengers:null,occupancyFields:[],occupancyStatus:"NOT_REPORTED",
            hasPlate:false,hasEngine:false,
            unknownFields:[],conditions:[],verified:false};
        if(!rule||typeof rule!=="object"||Array.isArray(rule))return unknown;
        const passengerKeys=["minPassengers","numPassengers"];
        const occupancyFields=passengerKeys.filter(key=>Object.hasOwn(rule,key));
        const keys=new Set([
            "vehicleTypes","subscriptions",...passengerKeys,
            "licensePlateNumber","licensePlateRule","engineType",
            "capacityThreshold","operator","engineCapacities"
        ]);
        const unknownFields=Object.keys(rule).filter(key=>!keys.has(key)).sort();
        const types=Array.isArray(rule.vehicleTypes)&&
            rule.vehicleTypes.length&&rule.vehicleTypes.every(x=>
                typeof x==="string"&&x.trim())?[...new Set(rule.vehicleTypes)]:[];
        let invalid=!types.length||unknownFields.length>0;
        const conditions=[];
        let passCount=null,minPassengers=null,hasEngine=false;
        let occupancyStatus="NOT_REPORTED";
        if(Object.prototype.hasOwnProperty.call(rule,"subscriptions")&&
           rule.subscriptions!=null){
            if(!Array.isArray(rule.subscriptions)||rule.subscriptions.some(x=>
                typeof x!=="string"))invalid=true;
            else {
                passCount=rule.subscriptions.length;
                if(passCount)conditions.push("PASS");
            }
        }
        if(occupancyFields.length){
            const value=rule[occupancyFields[0]];
            if(!SDK_MIN_PASSENGERS.includes(value)||
               occupancyFields.some(key=>rule[key]!==value)){
                occupancyStatus="UNKNOWN";
                invalid=true;
            }else if(value===0){
                occupancyStatus="ZERO";
                invalid=true;
            }else{
                occupancyStatus="MINIMUM";
                minPassengers=value;
                conditions.push("OCCUPANCY");
            }
        }
        // An empty legacy licensePlateNumber was documented in DriveProfileAttributes.
        const currentPlate=rule.licensePlateRule??null;
        const legacyPlate=rule.licensePlateNumber===""?null:rule.licensePlateNumber??null;
        const plates=[currentPlate,legacyPlate];
        const hasPlate=plates.some(value=>value!==null&&value!=="");
        if(hasPlate)conditions.push("PLATE");
        if(plates.some(value=>value!==null&&!isSdkPlateRule(value))||
           (Object.hasOwn(rule,"licensePlateRule")&&Object.hasOwn(rule,"licensePlateNumber")&&
            currentPlate!==legacyPlate))invalid=true;
        for(const field of ["engineType","capacityThreshold","operator","engineCapacities"]){
            const value=rule[field];
            if(value==null)continue;
            if(field==="engineCapacities"&&Array.isArray(value)&&value.length===0)
                continue;
            hasEngine=true;
        }
        if(hasEngine)conditions.push("ENGINE");
        // A public motorcycle rule can omit engine conditions visible in WME.
        const engineUncertain=types.includes("MOTORCYCLE")&&!conditions.length;
        return {
            status:invalid||engineUncertain?"UNKNOWN":conditions.length?"CONDITIONAL":"UNCONDITIONAL",
            types,passCount,minPassengers,occupancyFields,occupancyStatus,hasPlate,hasEngine,
            unknownFields,conditions,verified:false
        };
    }
    function sdkAliasTarget(field) {
        if(field==="disposition")return "laneScope";
        if(field==="driveProfiles")return "vehicleRules";
        if(/^timeFrames\[\d+\]\.daysOfMonth$/.test(field))return "dayAlternation";
        const ruleAlias=/^(?:vehicleRules|driveProfiles)\.(?:BLOCKED|FREE|TOLL)\[\d+\]\.(numPassengers|licensePlateNumber)$/.exec(field);
        if(ruleAlias)return ruleAlias[1]==="numPassengers"?"minPassengers":"licensePlateRule";
        return null;
    }
    // Exact snapshots reject opaque data. A diagnostic caller can inspect
    // the readable own data and receives only redacted paths and reason keys.
    function copyNativeData(value,report,forFreshness=false) {
        const ancestors=new WeakSet();
        const reject=(path,reason="preservation_snapshot_unsupported")=>{
            if(!report)throw Error("Unsupported native data");
            report({field:path||"SegmentRestriction",reason});
            return undefined;
        };
        const copy=(item,depth,path)=>{
            if(item===null||typeof item==="string"||typeof item==="boolean"||
               Number.isFinite(item))return item;
            if(item===undefined)return reject(path,"preservation_snapshot_undefined");
            if(typeof item!=="object"||depth>25)return reject(path);
            if(ancestors.has(item))return reject(path,"preservation_snapshot_cycle");
            let descriptors,isArray,plain=true;
            try{
                descriptors=Object.getOwnPropertyDescriptors(item);
                isArray=Array.isArray(item);
                if(!isArray){
                    const prototype=Object.getPrototypeOf(item);
                    if(prototype){
                        const ctor=Object.getOwnPropertyDescriptor(prototype,"constructor")?.value;
                        plain=Object.getPrototypeOf(prototype)===null&&typeof ctor==="function"&&
                            Object.getOwnPropertyDescriptor(ctor,"name")?.value==="Object";
                    }
                }
            }catch(_){return reject(path);}
            if(!plain)reject(path,"preservation_snapshot_object");
            const keys=Reflect.ownKeys(descriptors);
            const property=(descriptor,field)=>{
                if(!descriptor)return reject(field,"preservation_snapshot_array");
                if(!("value" in descriptor)){
                    return reject(field,sdkAliasTarget(field)?"preservation_snapshot_alias":"preservation_snapshot_accessor");
                }
                return copy(descriptor.value,depth+1,field);
            };
            const length=descriptors.length?.value;
            if(isArray&&keys.length!==length+1)return reject(path,"preservation_snapshot_array");
            ancestors.add(item);
            let result;
            if(isArray){
                result=Array.from({length},(_,index)=>property(descriptors[index],path+"["+index+"]"));
            }else{
                if(keys.some(key=>typeof key==="symbol"))reject(path);
                const entries=[];
                for(const key of keys.filter(key=>typeof key==="string").sort()){
                    const token=PRESERVATION_PATH_FIELDS.has(key)?key:"[…]";
                    const field=path?path+"."+token:token;
                    const descriptor=descriptors[key];
                    const sdkPath=forFreshness&&/^restrictions\[\d+\]\.(.+)$/.exec(field);
                    const alias=sdkPath&&sdkAliasTarget(sdkPath[1]);
                    // For freshness only, skip the known deprecated getter
                    // when its current field is an own data property.
                    const current=alias&&descriptors[alias];
                    if(current&&"value" in current&&typeof descriptor.get==="function"&&!descriptor.set)
                        continue;
                    entries.push([key,property(descriptor,field)]);
                }
                result=Object.fromEntries(entries);
            }
            ancestors.delete(item);
            return result;
        };
        return copy(value,0,"");
    }
    function nativeDataSnapshot(value) {
        return JSON.stringify(copyNativeData(value));
    }
    function compareLegacyVehicleRules(current,legacy) {
        if(legacy==null)return "ABSENT";
        if(typeof legacy!=="object"||Array.isArray(legacy))return "UNKNOWN";
        try{
            const snapshot=nativeDataSnapshot(legacy);
            if(snapshot==="{}")return "ABSENT";
            return nativeDataSnapshot(current)===snapshot?"SAME":"DIFFERENT";
        }
        catch(_){return "UNKNOWN";}
    }
    function inspectNativeVehicleRules(restriction) {
        const groups=restriction?.vehicleRules;
        if(!groups||typeof groups!=="object"||Array.isArray(groups))
            return {available:false,legacyComparison:"UNKNOWN",rows:[],verified:false};
        const rows=[];
        for(const group of Object.keys(groups).sort()){
            if(!Array.isArray(groups[group])){
                rows.push({group,index:1,...inspectNativeVehicleCondition(null)});
                continue;
            }
            groups[group].forEach((rule,index)=>
                rows.push({group,index:index+1,...inspectNativeVehicleCondition(rule)}));
        }
        return {available:true,
            legacyComparison:compareLegacyVehicleRules(
                groups,restriction?.driveProfiles),
            rows,verified:false};
    }
    // Alpha 21: conservative semantic comparison for the four editor-supported
    // categories. This is NOT a routing-engine evaluator: categories may
    // intersect, and the relative precedence of multiple restrictions is unknown.
    function reviewVehicleConflictEffects(existing,normalized,proposal={}) {
        const types=[...VEHICLE_TYPES];
        const unknown=()=>Object.fromEntries(types.map(type=>[type,"UNKNOWN"]));
        const isRuleObject=value=>value!==null&&typeof value==="object"&&
            !Array.isArray(value);
        const native=unknown();
        let nativeKnown=false,unmodeledNativeTypes=false;
        if(isRuleObject(existing)&&
           ["BLOCKED","FREE","TOLL"].includes(existing.defaultType)&&
           isRuleObject(existing.vehicleRules)){
            const overrides=existing.vehicleRules;
            const expected=existing.defaultType==="FREE"?"BLOCKED":"FREE";
            const keys=Object.keys(overrides);
            const allowed=keys.every(key=>key===expected&&Array.isArray(overrides[key]));
            // A legacy profile that carries data not present in vehicleRules
            // is an additional unknown effect; never silently ignore it.
            const legacyComparison=compareLegacyVehicleRules(
                overrides,existing.driveProfiles);
            const legacyOpaque=legacyComparison==="DIFFERENT"||
                legacyComparison==="UNKNOWN";
            if(allowed&&!legacyOpaque&&
               !(existing.defaultType!=="BLOCKED"&&!keys.length)){
                for(const type of types)native[type]=existing.defaultType;
                nativeKnown=true;
                const seenTypes=new Set();
                for(const row of overrides[expected]||[]){
                    if(!isRuleObject(row)||!Array.isArray(row.vehicleTypes)||
                       !row.vehicleTypes.length){
                        nativeKnown=false;break;
                    }
                    const raw=row.vehicleTypes;
                    if(raw.some(type=>typeof type!=="string"||!type.trim())){
                        nativeKnown=false;break;
                    }
                    if(raw.some(type=>!types.includes(type)))
                        unmodeledNativeTypes=true;
                    // Only independently recognizable, unconditional profile
                    // objects can be considered simple overrides. Permit,
                    // occupancy, plate and engine values remain conditional.
                    const condition=inspectNativeVehicleCondition(row);
                    for(const type of raw.filter(type=>types.includes(type))){
                        if(seenTypes.has(type)){
                            // Multiple rules for the same type may combine by
                            // precedence/OR/AND, which is not yet verified.
                            native[type]=native[type]==="UNKNOWN"||condition.status==="UNKNOWN"?
                                "UNKNOWN":"CONDITIONAL";
                            continue;
                        }
                        seenTypes.add(type);
                        native[type]=condition.status==="UNCONDITIONAL"?expected:
                            condition.status==="CONDITIONAL"?"CONDITIONAL":"UNKNOWN";
                    }
                }
            }
        }
        if(!nativeKnown||unmodeledNativeTypes){
            for(const type of types)native[type]="UNKNOWN";
        }
        const planned=unknown();
        const chosen=normalized.vehicleTypes||[];
        if(["BLOCKED","FREE","TOLL"].includes(normalized.defaultType)){
            for(const type of types)planned[type]=normalized.defaultType;
            if(normalized.restrictionIntent==="BLOCKED"){
                for(const type of chosen){
                    planned[type]=type==="MOTORCYCLE"&&proposal.motorDraft?.enabled?
                        "CONDITIONAL":"BLOCKED";
                }
            }else if(normalized.restrictionIntent==="TOLL"){
                for(const type of chosen)planned[type]="FREE";
            }else if(normalized.restrictionIntent==="ALLOWED"){
                for(const type of chosen){
                    const rule=proposal.vehicleRules?.[type];
                    if(!rule||typeof rule!=="object"){
                        planned[type]="UNKNOWN";
                    }else if(rule.requiresPass===true||rule.requiresOccupancy===true||rule.requiresPlate===true){
                        planned[type]="CONDITIONAL";
                    }else if(rule.requiresPass===false&&rule.requiresOccupancy===false&&rule.requiresPlate!==true){
                        planned[type]="FREE";
                    }else planned[type]="UNKNOWN";
                }
            }
        }
        const rows=types.map(type=>{
            const oldEffect=native[type],newEffect=planned[type];
            const relation=oldEffect==="UNKNOWN"||newEffect==="UNKNOWN"?"UNKNOWN":
                oldEffect==="CONDITIONAL"||newEffect==="CONDITIONAL"?"CONDITIONAL":
                oldEffect===newEffect?"SAME":"DIFFERENT";
            return {vehicleType:type,existingEffect:oldEffect,proposedEffect:newEffect,
                relation,verified:false};
        });
        return {
            status:rows.some(r=>r.relation==="DIFFERENT")?"POSSIBLE_DIFFERENCE":
                rows.some(r=>r.relation==="UNKNOWN")?"UNKNOWN":
                rows.some(r=>r.relation==="CONDITIONAL")?"CONDITIONAL":
                "SAME_EFFECT",
            rows,unmodeledNativeTypes,verified:false,saveAllowed:false
        };
    }
    function previewRestrictionConflicts(draft,segment,schedule,proposal={}) {
        if(proposal?.directionalSchedules?.enabled && draft?.direction==="BOTH"){
            const parts=normalizeDirectionalSchedules(draft,schedule,proposal.directionalSchedules);
            const subProposal={...proposal,directionalSchedules:null};
            const fwdReport=previewRestrictionConflicts({...draft,direction:"FWD"},segment,proposal.directionalSchedules.fwd,subProposal);
            const revReport=previewRestrictionConflicts({...draft,direction:"REV"},segment,proposal.directionalSchedules.rev,subProposal);
            const rank={POTENTIAL_CONFLICT:4,OVERLAP_REVIEW:3,UNKNOWN:2,SEPARATE:1,NONE:0};
            const combinedStatus=rank[fwdReport.status]>=rank[revReport.status]?fwdReport.status:revReport.status;
            const byIndex=new Map();
            for(const [dirTag,rep] of [["FWD",fwdReport],["REV",revReport]]){
                for(const item of (rep.items||[])){
                    const tagged={...item,directionCheck:dirTag};
                    const prev=byIndex.get(item.index);
                    if(!prev||rank[tagged.status]>rank[prev.status])byIndex.set(item.index,tagged);
                }
            }
            const items=[...byIndex.values()].sort((a,b)=>a.index-b.index);
            return {status:combinedStatus,items,directional:{FWD:fwdReport,REV:revReport},verified:false,saveAllowed:false};
        }
        const listed=listExistingRestrictions(segment);
        if(!listed.available)return {status:"UNKNOWN",items:[],verified:false,saveAllowed:false};
        const normalized=normalizeDraft(draft,segment);
        const proposed=Array.isArray(proposal?.savedCalendarFrames)&&proposal.savedCalendarFrames.length?
            proposal.savedCalendarFrames:normalizeRedSchedule(schedule).timeFrames;
        const targetScope=LANE_SCOPE_CANDIDATES[normalized.scope];
        const directionSet=value=>value==="BOTH"?["FWD","REV"]:
            value==="FWD"||value==="REV"?[value]:null;
        const windowOverlap=(existing,planned)=>{
            // Compare simple civil-time windows on this segment only. The
            // draft time zone and endpoint inclusivity still require WME review.
            // The morning portion can overlap even on another weekday/date.
            if(existing.reviewRequired||crossesMidnight(planned))return null;
            if((existing.endDate&&planned.startDate&&existing.endDate<planned.startDate)||
               (planned.endDate&&existing.startDate&&planned.endDate<existing.startDate))return false;
            if(!existing.weekdays.some(day=>planned.weekdays.includes(day)))return false;
            if(planned.fromTime===null||existing.fromTime===null)return true;
            if(existing.fromTime===planned.toTime||planned.fromTime===existing.toTime)return null;
            return existing.fromTime<planned.toTime&&planned.fromTime<existing.toTime;
        };
        const items=listed.entries.map(entry=>{
            const base={index:entry.index,status:"UNKNOWN",reason:"conflict_reason_unknown",
                verified:false};
            const left=directionSet(normalized.direction),right=directionSet(entry.direction);
            if(!left||!right)return base;
            if(!left.some(x=>right.includes(x)))
                return {...base,status:"SEPARATE",reason:"conflict_reason_direction"};
            const native=segment.restrictions[entry.index-1];
            if(native.laneScope!=null&&native.disposition!=null&&
               native.laneScope!==native.disposition)return base;
            if(!entry.laneScope||!targetScope)return base;
            const known=new Set(Object.values(LANE_SCOPE_CANDIDATES));
            if(!known.has(entry.laneScope))return base;
            if(entry.laneScope!=="WHOLE_SEGMENT"&&targetScope!=="WHOLE_SEGMENT"&&
                entry.laneScope!==targetScope)
                return {...base,status:"SEPARATE",reason:"conflict_reason_lane"};
            // A special lane may overlap, but cannot be declared physically
            // distinct merely because its type label differs.
            const vehicleReview=reviewVehicleConflictEffects(native,normalized,proposal);
            const withVehicles={...base,vehicleReview};
            if(!entry.framesKnown||!entry.frames.length)return withVehicles;
            let uncertain=false,hit=false;
            for(const previous of entry.frames){
                for(const next of proposed){
                    const result=windowOverlap(previous,next);
                    if(result===true)hit=true;
                    if(result===null)uncertain=true;
                }
            }
            if(!hit&&!uncertain)
                return {...base,status:"SEPARATE",reason:"conflict_reason_time"};
            if(!hit)return withVehicles;
            if(!["BLOCKED","FREE","TOLL"].includes(entry.defaultType))
                return withVehicles;
            const different=vehicleReview.status==="POSSIBLE_DIFFERENCE";
            // A mismatch for a specific class elevates risk even when the
            // top-level default restriction kinds happen to match.
            return {...withVehicles,
                status:different||entry.defaultType!==normalized.defaultType?
                    "POTENTIAL_CONFLICT":"OVERLAP_REVIEW",
                reason:different?"conflict_reason_vehicle":"conflict_reason_common"};
        });
        const status=!items.length?"NONE":
            items.some(x=>x.status==="POTENTIAL_CONFLICT")?"POTENTIAL_CONFLICT":
            items.some(x=>x.status==="OVERLAP_REVIEW")?"OVERLAP_REVIEW":
            items.some(x=>x.status==="UNKNOWN")?"UNKNOWN":"SEPARATE";
        return {status,items,verified:false,saveAllowed:false};
    }
    // Report paths only. These checks neither construct update objects nor
    // determine whether WME preserves native rules after an update.
    function inspectRestrictionUpdateShape(rule,failedFields) {
        const issues=[];
        const flag=(field,reason="preservation_field_shape")=>issues.push({field,reason});
        const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
        const outside=(value,allowed)=>Object.getOwnPropertyNames(value).some(key=>!allowed.includes(key));
        const check=(prefix,fields)=>{
            for(const [field,valid] of fields){
                if(!valid)flag(prefix+field);
            }
        };
        const isReadable=path=>![...failedFields].some(field=>field===path||
            field.startsWith(path+".")||field.startsWith(path+"[")||
            path.startsWith(field+".")||path.startsWith(field+"["));
        const checkAlias=(value,prefix,legacy,current)=>{
            if(!Object.hasOwn(value,legacy)||!isReadable(prefix+legacy)||!isReadable(prefix+current))return;
            const oldValue=legacy==="licensePlateNumber"&&value[legacy]===""?null:value[legacy];
            if(oldValue!==value[current])flag(prefix+legacy+" / "+current,"preservation_field_alias");
        };
        if(outside(rule,SDK_RESTRICTION_FIELDS))
            flag("SegmentRestriction","preservation_field_outside");
        if(rule.editable!==true)flag("editable","preservation_field_permission");
        check("",[
            ["defaultType",["BLOCKED","FREE","TOLL"].includes(rule.defaultType)],
            ["description",rule.description===null||typeof rule.description==="string"],
            ["direction",["FWD","REV","BOTH"].includes(rule.direction)],
            ["laneScope",Object.values(LANE_SCOPE_CANDIDATES).includes(rule.laneScope)],
            ["laneType",rule.laneType===null||["BUS","EXPRESS","FAST","HOT","HOV"].includes(rule.laneType)]
        ]);
        checkAlias(rule,"","disposition","laneScope");
        if(isReadable("driveProfiles")&&isReadable("vehicleRules")){
            const legacy=compareLegacyVehicleRules(rule.vehicleRules,rule.driveProfiles);
            if(legacy==="DIFFERENT")flag("driveProfiles / vehicleRules","preservation_field_alias");
            if(legacy==="UNKNOWN")flag("driveProfiles / vehicleRules","preservation_alias_unknown");
        }

        if(!record(rule.vehicleRules))flag("vehicleRules");
        else{
            const expected=rule.defaultType==="FREE"?"BLOCKED":"FREE";
            const group=rule.vehicleRules[expected];
            if(outside(rule.vehicleRules,[expected]))flag("vehicleRules");
            if(!Array.isArray(group)&&(group!==undefined||rule.defaultType!=="BLOCKED"))
                flag("vehicleRules."+expected);
            if(Array.isArray(group)){
                if(!group.length&&rule.defaultType!=="BLOCKED")flag("vehicleRules."+expected);
                for(const [index,row] of group.entries()){
                    const path="vehicleRules."+expected+"["+index+"]";
                    if(!record(row)){flag(path);continue;}
                    if(outside(row,SDK_VEHICLE_RULE_FIELDS))flag(path,"preservation_field_outside");
                    check(path+".",[
                        ["minPassengers",SDK_MIN_PASSENGERS.includes(row.minPassengers)],
                        ["licensePlateRule",row.licensePlateRule===null||isSdkPlateRule(row.licensePlateRule)],
                        ["subscriptions",Array.isArray(row.subscriptions)&&row.subscriptions.every(id=>typeof id==="string")],
                        ["vehicleTypes",Array.isArray(row.vehicleTypes)&&
                            row.vehicleTypes.every(type=>SDK_ADDABLE_VEHICLE_TYPES.includes(type))]
                    ]);
                    checkAlias(row,path+".","numPassengers","minPassengers");
                    checkAlias(row,path+".","licensePlateNumber","licensePlateRule");
                    if(Array.isArray(row.vehicleTypes)&&row.vehicleTypes.includes("MOTORCYCLE"))
                        flag(path,"native_engine_review");
                }
            }
        }
        if(!Array.isArray(rule.timeFrames))flag("timeFrames");
        else for(const [index,frame] of rule.timeFrames.entries()){
            const path="timeFrames["+index+"]";
            if(!record(frame)){flag(path);continue;}
            if(outside(frame,[...SDK_TIME_FRAME_FIELDS,"daysOfMonth"]))
                flag(path,"preservation_field_outside");
            check(path+".",[
                ["startDate",frame.startDate===null||isScheduleDate(frame.startDate)],
                ["endDate",frame.endDate===null||isScheduleDate(frame.endDate)],
                ["fromTime",frame.fromTime===null||isScheduleTime(frame.fromTime)],
                ["toTime",frame.toTime===null||isScheduleTime(frame.toTime)],
                ["weekdays",frame.weekdays===null||Array.isArray(frame.weekdays)&&
                    frame.weekdays.every(day=>WEEKDAYS.includes(day))],
                ["timeZone",frame.timeZone===null||typeof frame.timeZone==="string"],
                ["repeatYearly",frame.repeatYearly===null||typeof frame.repeatYearly==="boolean"],
                ["dayAlternation",[null,"EVEN_DAYS","ODD_DAYS"].includes(frame.dayAlternation)]
            ]);
            checkAlias(frame,path+".","daysOfMonth","dayAlternation");
        }
        return issues;
    }
    function auditRestrictionPreservation(segment) {
        const unknown={
            status:"UNKNOWN",count:null,frameCount:null,nonEditable:null,
            editabilityUnknown:null,opaqueVehicleRules:null,legacyFields:null,
            incomplete:null,entries:[],writeReady:false,verified:false
        };
        const rows=segment?.restrictions;
        if(!Array.isArray(rows))return unknown;
        const snapshotAvailable=restrictionSnapshot(segment)!==null;
        const entries=[];
        let frameCount=0,nonEditable=0,editabilityUnknown=0,
            opaqueVehicleRules=0,legacyFields=0,incomplete=0;
        for(let index=0;index<rows.length;index++){
            const native=Object.getOwnPropertyDescriptor(rows,index)?.value;
            const issues=[];
            const r=snapshotAvailable?native:copyNativeData(native,issue=>{
                if(!issues.some(other=>other.field===issue.field&&other.reason===issue.reason))issues.push(issue);
            });
            entries.push({index:index+1,issues});
            if(!r||typeof r!=="object"||Array.isArray(r)){
                if(!issues.length)issues.push({field:"SegmentRestriction",reason:"preservation_unknown"});
                incomplete++;continue;
            }
            const failedFields=new Set(issues.map(issue=>issue.field));
            issues.push(...inspectRestrictionUpdateShape(r,failedFields)
                .filter(issue=>!failedFields.has(issue.field)));
            if(r.editable===false)nonEditable++;
            else if(r.editable!==true)editabilityUnknown++;
            if(!Array.isArray(r.timeFrames)||!["BLOCKED","FREE","TOLL"].includes(r.defaultType)||
               !r.vehicleRules||typeof r.vehicleRules!=="object"||
               Array.isArray(r.vehicleRules)){
                incomplete++;
            }
            if(Array.isArray(r.timeFrames))frameCount+=r.timeFrames.length;
            if(r.vehicleRules&&typeof r.vehicleRules==="object"&&
               Object.keys(r.vehicleRules).length>0)opaqueVehicleRules++;
            if(r.disposition!=null||r.driveProfiles!=null)legacyFields++;
        }
        if(!snapshotAvailable||!Number.isSafeInteger(frameCount))return {...unknown,entries};
        return {
            status:incomplete?"UNKNOWN":rows.length?"REQUIRES_ROUNDTRIP":"NO_EXISTING",
            count:rows.length,frameCount,nonEditable,editabilityUnknown,
            opaqueVehicleRules,legacyFields,incomplete,entries,
            writeReady:false,verified:false
        };
    }
    // Official SDK Segments.isTollSegment returns true if the segment is a toll
    // road OR has a toll-free restriction. It cannot distinguish the underlying
    // road toll flag when TOLL restrictions exist or restrictions are incomplete.
    function inspectSegmentTollState(segment,sdkIsTollSegment=null) {
        const isTollSegment=typeof sdkIsTollSegment==="boolean"?sdkIsTollSegment:null;
        const rows=Array.isArray(segment?.restrictions)?segment.restrictions:null;
        let existingTollRestrictions=null;
        if(rows){
            let known=true,tollCount=0;
            for(let index=0;index<rows.length;index++){
                const desc=Object.getOwnPropertyDescriptor(rows,index);
                const row=desc&&"value" in desc?desc.value:null;
                let defaultType=null;
                try{
                    if(row&&typeof row==="object"&&!Array.isArray(row))defaultType=row.defaultType;
                }catch(_){known=false;break;}
                if(!["BLOCKED","FREE","TOLL"].includes(defaultType)){known=false;break;}
                if(defaultType==="TOLL")tollCount++;
            }
            if(known)existingTollRestrictions=tollCount;
        }
        let status="UNKNOWN";
        if(isTollSegment===false){
            if(existingTollRestrictions===0)status="NOT_TOLL";
        }else if(isTollSegment===true){
            if(existingTollRestrictions===null)status="AMBIGUOUS_UNKNOWN_RESTRICTIONS";
            else if(existingTollRestrictions>0)status="AMBIGUOUS_WITH_TOLL_RESTRICTION";
            else status="TOLL_WITHOUT_TOLL_RESTRICTION";
        }
        return {
            status,isTollSegment,existingTollRestrictions,
            rollbackVerified:false,writeReady:false,verified:false
        };
    }
    // Live-verified WME read-only helper: checks internal segment fwdToll/revToll
    // attributes without modifying WME. Returns null if unavailable.
    function readNativeSegmentTollFlags(pageWindow,segmentId) {
        if(segmentId===undefined||segmentId===null)return null;
        try{
            const attrs=pageWindow?.W?.model?.segments?.getObjectById?.(segmentId)?.attributes;
            if(!attrs||typeof attrs!=="object")return null;
            if(typeof attrs.fwdToll==="boolean"&&typeof attrs.revToll==="boolean"){
                return {fwdToll:attrs.fwdToll,revToll:attrs.revToll};
            }
        }catch(_){}
        return null;
    }
    // Live-verified WME rule (Phase 4C): native WME forbids adding defaultType:"TOLL"
    // ("toll-free") rules when the segment already has global "Toll road" (fwdToll/revToll)
    // enabled for all vehicles, whereas adding a TOLL rule on a non-toll road leaves
    // fwdToll=false and revToll=false (pure public SDK UpdateSegmentsRestrictions).
    function checkTollRoadCompatibility(segment,isTollSegment=null,roadTollFlags=null,options={}) {
        if(roadTollFlags&&typeof roadTollFlags==="object"){
            const fwd=roadTollFlags.fwdToll,rev=roadTollFlags.revToll;
            if(typeof fwd==="boolean"&&typeof rev==="boolean"){
                if(fwd||rev){
                    return {compatible:false,blocker:"toll_road_all_vehicles_blocked",source:"W_MODEL"};
                }
                return {compatible:true,blocker:null,source:"W_MODEL"};
            }
        }
        const tollState=inspectSegmentTollState(segment,isTollSegment);
        if(tollState.status==="NOT_TOLL"){
            return {compatible:true,blocker:null,source:"SDK"};
        }
        if(tollState.status==="TOLL_WITHOUT_TOLL_RESTRICTION"){
            return {compatible:false,blocker:"toll_road_all_vehicles_blocked",source:"SDK"};
        }
        if(tollState.status==="AMBIGUOUS_WITH_TOLL_RESTRICTION"&&options?.editingExistingToll===true){
            return {compatible:true,blocker:null,source:"SDK_EDIT_EXISTING_TOLL"};
        }
        return {compatible:false,blocker:"conversion_toll_state_unknown",source:"UNKNOWN"};
    }
    // Official SDK Segments.hasPermissions({segmentId}) without a specific
    // SegmentPermission checks only whether the editor has ANY permission.
    // true never proves restriction- or toll-editing rights; false blocks edits.
    function inspectSegmentEligibility(segment,access={}) {
        const hasAnyPermission=typeof access?.hasPermissions==="boolean"?access.hasPermissions:null;
        let segDrivable=null;
        try{
            if(typeof segment?.isDrivable==="boolean")segDrivable=segment.isDrivable;
        }catch(_){segDrivable=null;}
        const roadDrivable=typeof access?.isRoadTypeDrivable==="boolean"?access.isRoadTypeDrivable:null;
        const drivable=segDrivable!==null&&roadDrivable!==null&&segDrivable!==roadDrivable?
            null:(segDrivable??roadDrivable);
        let hasNonEditableRestrictions=null;
        if(Array.isArray(segment?.restrictions)){
            const rows=segment.restrictions;
            let hasFalse=false,hasUnknown=false;
            for(let index=0;index<rows.length;index++){
                const desc=Object.getOwnPropertyDescriptor(rows,index);
                const row=desc&&"value" in desc?desc.value:null;
                let editable;
                try{
                    if(row&&typeof row==="object"&&!Array.isArray(row))editable=row.editable;
                }catch(_){hasUnknown=true;continue;}
                if(editable===false)hasFalse=true;
                else if(editable!==true)hasUnknown=true;
            }
            hasNonEditableRestrictions=hasFalse?true:hasUnknown?null:false;
        }
        const status=hasAnyPermission===false?"BLOCKED_NO_PERMISSION":
            drivable===false?"BLOCKED_NON_DRIVABLE":
            hasAnyPermission===true&&drivable===true?"NEEDS_NATIVE_PERMISSION_CHECK":"UNKNOWN";
        return {
            status,hasAnyPermission,drivable,hasNonEditableRestrictions,
            writeReady:false,verified:false
        };
    }
    // Immediately flag segments that already have restrictions (or unreadable
    // restriction arrays) so editors are warned to edit/delete before adding.
    function inspectExistingRestrictionNotice(segment) {
        const listed=listExistingRestrictions(segment);
        if(!listed.available)return {present:true,unknown:true,count:null,verified:false};
        return {present:listed.entries.length>0,unknown:false,
            count:listed.entries.length,verified:false};
    }
    function launchButtonLabelKey(segment) {
        if(!segment)return "launch";
        return inspectExistingRestrictionNotice(segment).present?"launch_existing":"launch";
    }
    // Never allow creating an additional restriction when conflict screening
    // finds a potential conflict, overlap, or cannot prove separation.
    function evaluateConflictGate(report) {
        const status=report?.status;
        if(status==="NONE"||status==="SEPARATE"){
            return {blocked:false,status,reason:null,
                editExistingRecommended:false,verified:false};
        }
        const reason=status==="POTENTIAL_CONFLICT"?"conflict_gate_potential":
            status==="OVERLAP_REVIEW"?"conflict_gate_overlap":"conflict_gate_unknown";
        return {blocked:true,
            status:status==="POTENTIAL_CONFLICT"||status==="OVERLAP_REVIEW"?status:"UNKNOWN",
            reason,editExistingRecommended:true,verified:false};
    }
    // Deterministic conversion REVIEW, not SegmentRestrictionData and not a
    // Segments.updateSegment payload. Only the top-level rule pairing is
    // supported by the published SDK docs. Everything else fails closed.
    function reviewSdkConversion(draft,segment,schedule,vehicleRules,permits,motorDraft,country,segmentContext={}) {
        const normalized=normalizeDraft(draft,segment);
        const dateDraft=normalizeRedSchedule(schedule);
        let vehicleConditionRows=[];
        let motorMode=null;
        if(normalized.restrictionIntent==="ALLOWED"){
            const rows=normalizeVehicleRules(normalized.vehicleTypes,vehicleRules,permits);
            vehicleConditionRows=rows.vehicles.map(row=>({
                vehicleType:row.vehicleType,ruleType:"FREE",access:row.access,
                requiresPass:row.requiresPass,requiresOccupancy:row.requiresOccupancy,
                permitCount:row.permitIds.length,minPassengers:row.minPassengers
            }));
        }else if(normalized.restrictionIntent==="BLOCKED"){
            const motor=normalizeMotorDraft(motorDraft,
                normalized.vehicleTypes.includes("MOTORCYCLE"));
            motorMode=normalized.vehicleTypes.includes("MOTORCYCLE")?motor.mode:null;
            vehicleConditionRows=normalized.vehicleTypes.map(type=>({
                vehicleType:type,ruleType:"BLOCKED",
                access:"PROHIBITED",
                engineFilter:type==="MOTORCYCLE"?motor.mode:null
            }));
        }else{
            vehicleConditionRows=normalized.vehicleTypes.map(type=>({
                vehicleType:type,ruleType:"FREE",access:"TOLL_EXEMPT"
            }));
        }
        const budget=estimateSafe12Budget(segment?.restrictions,dateDraft.timeFrames);
        const preservation=auditRestrictionPreservation(segment);
        const eligibility=inspectSegmentEligibility(segment,segmentContext?.access);
        const tollState=inspectSegmentTollState(segment,segmentContext?.isTollSegment);
        const conflicts=previewRestrictionConflicts(draft,segment,schedule,{vehicleRules,motorDraft});
        const conflictGate=evaluateConflictGate(conflicts);
        const blockers=["conversion_sdk_contract","conversion_schedule",
            "conversion_lane","conversion_safe12","conversion_country"];
        if(eligibility.hasAnyPermission===false)
            blockers.push("conversion_no_permission");
        if(eligibility.drivable===false)
            blockers.push("conversion_non_drivable");
        if(conflictGate.blocked)
            blockers.push("conversion_conflict_blocked");
        if(preservation.status==="UNKNOWN")
            blockers.push("conversion_unknown");
        if(preservation.status==="REQUIRES_ROUNDTRIP")
            blockers.push("conversion_preserve");
        if(preservation.status!=="NO_EXISTING")
            blockers.push("conversion_preservation_gate");
        if(budget.status==="OVER")blockers.push("conversion_overbudget");
        if(normalized.restrictionIntent==="ALLOWED"&&
           vehicleConditionRows.some(row=>row.requiresPass||row.requiresOccupancy))
            blockers.push("conversion_conditions");
        if(motorMode==="MATCHING_ENGINES")
            blockers.push("conversion_engine");
        if(normalized.restrictionIntent==="TOLL"){
            blockers.push("conversion_toll_atomic");
            if(["UNKNOWN","AMBIGUOUS_WITH_TOLL_RESTRICTION","AMBIGUOUS_UNKNOWN_RESTRICTIONS"].includes(tollState.status))
                blockers.push("conversion_toll_state_unknown");
        }
        // Do not infer segment timezone from the user's browser or UI language.
        // Do not copy/write private or noneditable existing restrictions.
        return {
            status:"BLOCKED",saveAllowed:false,verified:false,sdkWritePayload:null,
            restrictionIntent:normalized.restrictionIntent,
            defaultType:normalized.defaultType,
            overrideType:vehicleConditionRows.length?normalized.overrideType:null,
            directionDesign:normalized.direction,
            laneScopeDesign:normalized.scope,laneTypeDesign:normalized.lane,
            vehicleConditionRows,
            proposedFrameCount:dateDraft.timeFrames.length,
            plannedHasToll:normalized.restrictionIntent==="TOLL"?true:null,
            existingRestrictionCount:Array.isArray(segment?.restrictions)?
                segment.restrictions.length:null,
            budgetStatus:budget.status,budget,preservation,eligibility,tollState,
            conflictStatus:conflicts.status,conflictGate,
            blockers:[...new Set(blockers)]
        };
    }
    // Fase 1 (read-only): lossless round-trip of a single existing SDK
    // SegmentRestriction into a candidate SegmentRestrictionData. Fails closed
    // on non-editable rules, unknown fields/getters, special lane types,
    // unverified/present motorcycle engine conditions, or malformed frames.
    function serializeExistingRestrictionForSdk(restriction,options={}) {
        const issues=[];
        const addIssue=(field,reason)=>{
            if(!issues.some(other=>other.field===field&&other.reason===reason))
                issues.push({field,reason});
        };
        const copiedWrapper=copyNativeData({restrictions:[restriction]},issue=>{
            const field=String(issue.field||"").replace(/^restrictions\[0\]\.?/,"")||"SegmentRestriction";
            addIssue(field,issue.reason);
        },true);
        const copied=copiedWrapper?.restrictions?.[0];
        const editable=typeof copied?.editable==="boolean"?copied.editable:null;
        if(!copied||typeof copied!=="object"||Array.isArray(copied)){
            if(!issues.length)addIssue("SegmentRestriction","preservation_unknown");
            return {
                status:"BLOCKED",editable,
                blockers:[...new Set(issues.map(issue=>issue.reason))],
                fields:[...new Set(issues.map(issue=>issue.field))],
                candidateData:null,hasSensitiveValues:false,
                saveAllowed:false,verified:false
            };
        }
        const failedFields=new Set(issues.map(issue=>issue.field));
        const engineCheck=options?.engineCheck??null;
        const verifiedZeroEngines=engineCheck?.status==="MATCH"&&engineCheck?.count===0;
        const verifiedPositiveEngines=engineCheck?.status==="MATCH"&&
            Number.isSafeInteger(engineCheck?.count)&&engineCheck.count>0;
        const canPreserveMotors=Boolean(
            options?.preserveMotorsWithInternal&&verifiedPositiveEngines&&
            engineCheck?.rawJson&&typeof engineCheck.rawJson==="object"&&!Array.isArray(engineCheck.rawJson)&&
            typeof engineCheck?.motorStamp==="string"&&engineCheck.motorStamp!=="[]"
        );
        for(const issue of inspectRestrictionUpdateShape(copied,failedFields)){
            if(failedFields.has(issue.field))continue;
            if(issue.reason==="native_engine_review"){
                if(verifiedZeroEngines||canPreserveMotors)continue;
                if(verifiedPositiveEngines){addIssue(issue.field,"serializer_engine_gap");continue;}
            }
            addIssue(issue.field,issue.reason);
        }
        if(verifiedPositiveEngines&&!canPreserveMotors)addIssue("vehicleRules","serializer_engine_gap");
        if(copied.laneType!==null&&!SDK_LANE_TYPES.includes(copied.laneType)&&!failedFields.has("laneType"))
            addIssue("laneType","serializer_special_lane");
        if(copied.isExpired!==undefined&&typeof copied.isExpired!=="boolean")
            addIssue("isExpired","preservation_field_shape");
        if(Array.isArray(copied.timeFrames)){
            if(!copied.timeFrames.length)addIssue("timeFrames","preservation_field_shape");
            for(const [index,frame] of copied.timeFrames.entries()){
                if(!frame||typeof frame!=="object"||Array.isArray(frame))continue;
                const prefix="timeFrames["+index+"].";
                if(frame.startDate&&frame.endDate&&frame.startDate>frame.endDate)
                    addIssue(prefix+"endDate","preservation_field_shape");
                if((frame.fromTime===null)!==(frame.toTime===null)||
                   (frame.fromTime!==null&&frame.fromTime===frame.toTime))
                    addIssue(prefix+"toTime","preservation_field_shape");
                if(frame.timeZone!==null&&!isRecordedTimeZone(frame.timeZone))
                    addIssue(prefix+"timeZone","serializer_timezone_invalid");
                if(Array.isArray(frame.weekdays)&&(!frame.weekdays.length||
                   new Set(frame.weekdays).size!==frame.weekdays.length))
                    addIssue(prefix+"weekdays","preservation_field_shape");
            }
        }
        const expectedGroup=copied.defaultType==="FREE"?"BLOCKED":"FREE";
        const sourceRules=copied.vehicleRules&&typeof copied.vehicleRules==="object"&&
            !Array.isArray(copied.vehicleRules)?copied.vehicleRules[expectedGroup]:null;
        let hasSensitiveValues=false;
        if(Array.isArray(sourceRules)){
            for(const [index,row] of sourceRules.entries()){
                if(!row||typeof row!=="object"||Array.isArray(row))continue;
                const prefix="vehicleRules."+expectedGroup+"["+index+"].";
                if(!Array.isArray(row.vehicleTypes)||!row.vehicleTypes.length||
                   new Set(row.vehicleTypes).size!==row.vehicleTypes.length)
                    addIssue(prefix+"vehicleTypes","preservation_field_shape");
                if(Array.isArray(row.subscriptions)&&
                   row.subscriptions.some(id=>typeof id!=="string"||!id.trim()))
                    addIssue(prefix+"subscriptions","preservation_field_shape");
                if((Array.isArray(row.subscriptions)&&row.subscriptions.length>0)||
                   row.licensePlateRule!==null)hasSensitiveValues=true;
            }
        }
        if(issues.length){
            return {
                status:"BLOCKED",editable,
                blockers:[...new Set(issues.map(issue=>issue.reason))],
                fields:[...new Set(issues.map(issue=>issue.field))],
                candidateData:null,hasSensitiveValues,
                requiresInternalMotorPreservation:false,internalMotorSpec:null,
                saveAllowed:false,verified:false
            };
        }
        const vehicleRules={};
        if(Array.isArray(sourceRules)&&sourceRules.length){
            vehicleRules[expectedGroup]=sourceRules.map(row=>({
                licensePlateRule:row.licensePlateRule,
                minPassengers:row.minPassengers,
                subscriptions:[...new Set(row.subscriptions)],
                vehicleTypes:[...row.vehicleTypes]
            }));
        }
        const timeFrames=copied.timeFrames.map(frame=>({
            dayAlternation:frame.dayAlternation,
            endDate:frame.endDate,
            fromTime:frame.fromTime,
            repeatYearly:frame.repeatYearly,
            startDate:frame.startDate,
            timeZone:frame.timeZone,
            toTime:frame.toTime,
            weekdays:Array.isArray(frame.weekdays)?[...frame.weekdays]:null
        }));
        const candidateData={
            defaultType:copied.defaultType,
            description:copied.description,
            direction:copied.direction,
            laneScope:copied.laneScope,
            laneType:copied.laneType??null,
            timeFrames,
            vehicleRules
        };
        return {
            status:"CANDIDATE_READY",editable:true,
            blockers:[],fields:[],candidateData,hasSensitiveValues,
            requiresInternalMotorPreservation:canPreserveMotors,
            internalMotorSpec:canPreserveMotors?{
                rawJson:JSON.parse(JSON.stringify(engineCheck.rawJson)),
                motorStamp:engineCheck.motorStamp,
                count:engineCheck.count
            }:null,
            saveAllowed:false,verified:false
        };
    }
    // Fase 1 (read-only): pure serializer from a Guided Creator draft into
    // candidate SegmentRestrictionData[] matching the published SDK contract.
    // Never invokes updateSegment or mutates WME state.
    function serializeDraftForSdk(draft,segment,schedule,vehicleRules,permits,motorDraft,options={}) {
        const normalized=normalizeDraft(draft,segment);
        const hasSavedFrames=Array.isArray(options?.savedCalendarFrames)&&options.savedCalendarFrames.length>0;
        const splitActive=Boolean(!hasSavedFrames && options?.directionalSchedules?.enabled && normalized.direction==="BOTH");
        const directionalEntries=hasSavedFrames?
            [{direction:normalized.direction,schedule:{timeFrames:options.savedCalendarFrames}}]:
            normalizeDirectionalSchedules(draft,schedule,splitActive?options.directionalSchedules:null);
        const allFrames=directionalEntries.flatMap(entry=>entry.schedule.timeFrames);
        const blockers=[];
        const warnings=[];
        const laneScope=LANE_SCOPE_CANDIDATES[normalized.scope]??null;
        if(!laneScope)blockers.push("conversion_lane");
        const laneType=Object.prototype.hasOwnProperty.call(LANE_TYPE_TO_SDK,normalized.lane)?
            LANE_TYPE_TO_SDK[normalized.lane]:undefined;
        if(laneType===undefined||(laneType!==null&&!SDK_LANE_TYPES.includes(laneType)))
            blockers.push("serializer_special_lane");
        if(allFrames.some(crossesMidnight))
            warnings.push("schedule_overnight");
        const timeZone=options?.timeZone??null;
        if(timeZone!==null&&!isRecordedTimeZone(timeZone))
            blockers.push("serializer_timezone_invalid");
        if(timeZone===null&&!hasSavedFrames)warnings.push("serializer_timezone_unset");
        let sdkVehicleRules={};
        let ruleCount=0;
        let hasSensitiveValues=false;
        if(normalized.restrictionIntent==="TOLL"){
            sdkVehicleRules={
                FREE:[{
                    licensePlateRule:null,
                    minPassengers:0,
                    subscriptions:[],
                    vehicleTypes:[...normalized.vehicleTypes]
                }]
            };
            ruleCount=1;
        }
        if(normalized.restrictionIntent==="ALLOWED"){
            const rows=normalizeVehicleRules(normalized.vehicleTypes,vehicleRules,permits);
            const plateAllowed=options?.plateAllowed===true||isLicensePlateCountry(options?.country);
            const freeRules=[];
            for(const row of rows.vehicles){
                const minPassengers=row.requiresOccupancy?row.minPassengers:0;
                if(!SDK_MIN_PASSENGERS.includes(minPassengers))
                    blockers.push("serializer_occupancy_out_of_range");
                if(row.requiresPass&&row.requiresOccupancy)
                    warnings.push("conversion_conditions");
                const subscriptions=row.requiresPass?[...row.permitIds]:[];
                if(subscriptions.length)hasSensitiveValues=true;
                const licensePlateRule=row.requiresPlate?row.licensePlateRule:null;
                if(row.requiresPlate){
                    hasSensitiveValues=true;
                    if(!plateAllowed)blockers.push("serializer_plate_country_blocked");
                }
                freeRules.push({
                    licensePlateRule,
                    minPassengers,
                    subscriptions,
                    vehicleTypes:[row.vehicleType]
                });
            }
            sdkVehicleRules={FREE:freeRules};
            ruleCount=freeRules.length;
        }
        let internalMotorSpec=null;
        if(normalized.restrictionIntent==="BLOCKED"){
            const motor=normalizeMotorDraft(motorDraft,
                normalized.vehicleTypes.includes("MOTORCYCLE"));
            if(motor.mode==="MATCHING_ENGINES"){
                if(options?.allowInternalMotorCreation){
                    internalMotorSpec=serializeMotorDraftForInternal(motorDraft,true);
                }else{
                    blockers.push("serializer_engine_gap");
                }
            }
            if(normalized.vehicleTypes.length){
                if(internalMotorSpec){
                    const others=normalized.vehicleTypes.filter(t=>t!=="MOTORCYCLE");
                    const blockedList=[];
                    if(others.length){
                        blockedList.push({
                            licensePlateRule:null,
                            minPassengers:0,
                            subscriptions:[],
                            vehicleTypes:others
                        });
                    }
                    blockedList.push({
                        licensePlateRule:null,
                        minPassengers:0,
                        subscriptions:[],
                        vehicleTypes:["MOTORCYCLE"]
                    });
                    sdkVehicleRules={BLOCKED:blockedList};
                    ruleCount=blockedList.length;
                }else{
                    sdkVehicleRules={
                        BLOCKED:[{
                            licensePlateRule:null,
                            minPassengers:0,
                            subscriptions:[],
                            vehicleTypes:[...normalized.vehicleTypes]
                        }]
                    };
                    ruleCount=1;
                }
            }
        }
        const uniqueBlockers=[...new Set(blockers)];
        const uniqueWarnings=[...new Set(warnings)];
        const summary={
            restrictionCount:allFrames.length,
            frameCount:allFrames.length,
            defaultType:normalized.defaultType,
            overrideType:ruleCount?normalized.overrideType:null,
            direction:splitActive?"BOTH_SPLIT":normalized.direction,
            laneScope,
            laneType:laneType??null,
            ruleCount,
            hasSensitiveValues
        };
        if(uniqueBlockers.length){
            return {
                status:"BLOCKED",
                blockers:uniqueBlockers,
                warnings:uniqueWarnings,
                timeZoneMode:timeZone===null?"UNSET_NULL":"EXPLICIT",
                candidateRestrictions:null,
                internalMotorSpec:null,
                summary,
                saveAllowed:false,verified:false
            };
        }
        const cloneVehicleRules=()=>Object.fromEntries(
            Object.entries(sdkVehicleRules).map(([group,list])=>[
                group,
                list.map(rule=>({
                    licensePlateRule:rule.licensePlateRule,
                    minPassengers:rule.minPassengers,
                    subscriptions:[...rule.subscriptions],
                    vehicleTypes:[...rule.vehicleTypes]
                }))
            ])
        );
        const candidateRestrictions=directionalEntries.flatMap(entry=>
            entry.schedule.timeFrames.map(frame=>({
                defaultType:normalized.defaultType,
                description:normalized.description??null,
                direction:entry.direction,
                laneScope,
                laneType:laneType??null,
                timeFrames:[{
                    dayAlternation:frame.dayAlternation??null,
                    endDate:frame.endDate??null,
                    fromTime:frame.fromTime??null,
                    repeatYearly:frame.repeatYearly??null,
                    startDate:frame.startDate??null,
                    timeZone:frame.timeZone??timeZone,
                    toTime:frame.toTime??null,
                    weekdays:Array.isArray(frame.weekdays)?[...frame.weekdays]:null
                }],
                vehicleRules:cloneVehicleRules()
            }))
        );
        return {
            status:"CANDIDATE_READY",
            blockers:[],
            warnings:uniqueWarnings,
            timeZoneMode:timeZone===null?"UNSET_NULL":"EXPLICIT",
            candidateRestrictions,
            internalMotorSpec:internalMotorSpec?JSON.parse(JSON.stringify(internalMotorSpec)):null,
            summary,
            saveAllowed:false,verified:false
        };
    }
    // Fase 1 (read-only): structured Before/After plan combining existing
    // lossless round-trip, new draft serialization, conflict gate, eligibility
    // and combined SAFE12 count. Always keeps saveAllowed:false, verified:false.
    function buildStructuredBeforeAfterPlan(draft,segment,schedule,vehicleRules,permits,motorDraft,options={}) {
        const addition=serializeDraftForSdk(draft,segment,schedule,vehicleRules,permits,motorDraft,options);
        const conflicts=previewRestrictionConflicts(draft,segment,schedule,{
            vehicleRules,motorDraft,
            directionalSchedules:options?.directionalSchedules??null,
            savedCalendarFrames:options?.savedCalendarFrames??null
        });
        const conflictGate=evaluateConflictGate(conflicts);
        const eligibility=inspectSegmentEligibility(segment,options?.access);
        const blockers=[...addition.blockers];
        if(eligibility.hasAnyPermission===false)blockers.push("conversion_no_permission");
        if(eligibility.drivable===false)blockers.push("conversion_non_drivable");
        if(conflictGate.blocked)blockers.push("conversion_conflict_blocked");
        if(addition.summary.defaultType==="TOLL"){
            const tollCompat=checkTollRoadCompatibility(
                segment,options?.isTollSegment??null,options?.roadTollFlags??null,
                {editingExistingToll:false}
            );
            if(!tollCompat.compatible&&tollCompat.blocker)blockers.push(tollCompat.blocker);
        }
        const rows=segment?.restrictions;
        let retained=null;
        if(!Array.isArray(rows)){
            blockers.push("preservation_unknown");
        }else{
            const lookupEngine=index=>{
                const map=options?.engineChecks;
                if(!map)return null;
                if(typeof map.get==="function")return map.get(index)??null;
                return map[index]??null;
            };
            retained=[];
            for(let index=0;index<rows.length;index++){
                const desc=Object.getOwnPropertyDescriptor(rows,index);
                const native=desc&&"value" in desc?desc.value:undefined;
                const roundTrip=serializeExistingRestrictionForSdk(native,{
                    engineCheck:lookupEngine(index+1),
                    preserveMotorsWithInternal:Boolean(options?.preserveMotorsWithInternal)
                });
                retained.push({index:index+1,action:"RETAIN",...roundTrip});
                if(roundTrip.status!=="CANDIDATE_READY")blockers.push(...roundTrip.blockers);
            }
        }
        const allRetainedReady=Array.isArray(retained)&&
            retained.every(row=>row.status==="CANDIDATE_READY");
        const combined=allRetainedReady&&addition.status==="CANDIDATE_READY"?
            [...retained.map(row=>row.candidateData),...addition.candidateRestrictions]:null;
        const cloneAddSpec=()=>addition.internalMotorSpec?
            JSON.parse(JSON.stringify(addition.internalMotorSpec)):null;
        const internalMotorSpecs=combined?[
            ...retained.map(row=>row.internalMotorSpec??null),
            ...addition.candidateRestrictions.map(()=>cloneAddSpec())
        ]:null;
        const safe12=combined?countSafe12Operation([combined]):null;
        if(combined&&(!safe12||safe12.overLimit))
            blockers.push(safe12?.overLimit?"conversion_overbudget":"budget_unknown");
        const uniqueBlockers=[...new Set(blockers)];
        const complete=uniqueBlockers.length===0&&combined!==null;
        return {
            status:complete?"CANDIDATE_COMPLETE":"BLOCKED",
            existingStatus:retained===null?"UNKNOWN":
                retained.length===0?"NONE":allRetainedReady?"ALL_READY":"BLOCKED",
            retained,
            addition,
            conflictGate,
            eligibility,
            safe12,
            candidateRestrictions:complete?combined:null,
            internalMotorSpecs:complete?internalMotorSpecs:null,
            usesInternalMotorPreservation:Boolean(complete&&internalMotorSpecs?.some(Boolean)),
            blockers:uniqueBlockers,
            saveAllowed:false,verified:false
        };
    }
    // Fase 2 (read-only): determine whether a single existing SDK restriction
    // can be targeted for guided deletion / delete-and-recreate. Never allows
    // touching editable:false or unknown-editability rows.
    function canDeleteExistingRestrictionInWizard(restriction) {
        if(!restriction||typeof restriction!=="object"||Array.isArray(restriction))return false;
        try{return restriction.editable===true;}catch(_){return false;}
    }
    // Fase 2 (read-only): losslessly preload a single editable SDK restriction
    // into Guided Creator wizard state. Fails closed if any field, category,
    // pass, schedule feature, description, or motorcycle engine detail cannot
    // be represented without data loss.
    function preloadExistingRestrictionToWizard(restriction,segment,permits,options={}) {
        const roundTrip=serializeExistingRestrictionForSdk(restriction,options);
        if(roundTrip.status!=="CANDIDATE_READY"||!roundTrip.candidateData){
            return {
                editableInWizard:false,
                blockers:roundTrip.blockers.length?[...roundTrip.blockers]:["preservation_unknown"],
                preloaded:null,saveAllowed:false,verified:false
            };
        }
        const data=roundTrip.candidateData;
        const blockers=[];
        const dirs=availableDirections(segment);
        if(!dirs.includes(data.direction))blockers.push("edit_preload_direction");
        const scopeEntry=Object.entries(LANE_SCOPE_CANDIDATES)
            .find(([,sdkScope])=>sdkScope===data.laneScope);
        const scope=scopeEntry?.[0]??null;
        if(!scope)blockers.push("conversion_lane");
        const preloadedDescription=typeof data.description==="string"?data.description.slice(0,200):"";
        let restrictionType=null;
        let vehicleTypes=[];
        const vehicleRules=Object.create(null);
        if(data.defaultType==="TOLL"){
            const freeRules=data.vehicleRules?.FREE;
            if(!Array.isArray(freeRules)||!freeRules.length){
                blockers.push("edit_preload_vehicle_rules");
            }else{
                restrictionType="TOLL";
                const seen=new Set();
                for(const rule of freeRules){
                    if(rule.licensePlateRule!==null||rule.minPassengers!==0||
                       rule.subscriptions.length>0||
                       !rule.vehicleTypes.every(type=>VEHICLE_TYPES.includes(type))){
                        blockers.push("edit_preload_vehicle_rules");continue;
                    }
                    for(const type of rule.vehicleTypes)seen.add(type);
                }
                vehicleTypes=VEHICLE_TYPES.filter(type=>seen.has(type));
                if(!vehicleTypes.length)blockers.push("edit_preload_vehicle_rules");
            }
        }else if(data.defaultType==="BLOCKED"){
            const freeRules=data.vehicleRules?.FREE;
            if(!freeRules||!freeRules.length){
                restrictionType="BLOCKED";
                vehicleTypes=[];
            }else{
                restrictionType="ALLOWED";
                const permitSet=Array.isArray(permits)?new Set(permits.map(p=>p.id)):null;
                const plateAllowed=options?.plateAllowed===true||isLicensePlateCountry(options?.country);
                const seen=new Set();
                for(const rule of freeRules){
                    if(rule.licensePlateRule!==null&&(!plateAllowed||!isSdkPlateRule(rule.licensePlateRule))){
                        blockers.push("edit_preload_vehicle_rules");continue;
                    }
                    if(!rule.vehicleTypes.every(type=>VEHICLE_TYPES.includes(type))){
                        blockers.push("edit_preload_vehicle_rules");continue;
                    }
                    if(rule.subscriptions.length&&(!permitSet||
                       rule.subscriptions.some(id=>!permitSet.has(id)))){
                        blockers.push("edit_preload_unknown_permit");continue;
                    }
                    for(const type of rule.vehicleTypes){
                        if(seen.has(type)){
                            blockers.push("edit_preload_vehicle_rules");continue;
                        }
                        seen.add(type);
                        vehicleRules[type]={
                            requiresPass:rule.subscriptions.length>0,
                            requiresOccupancy:rule.minPassengers>=2,
                            requiresPlate:rule.licensePlateRule!==null,
                            permitIds:[...rule.subscriptions],
                            minPassengers:rule.minPassengers>=2?rule.minPassengers:null,
                            licensePlateRule:rule.licensePlateRule??null
                        };
                    }
                }
                vehicleTypes=VEHICLE_TYPES.filter(type=>seen.has(type));
                if(!vehicleTypes.length)blockers.push("edit_preload_vehicle_rules");
            }
        }else if(data.defaultType==="FREE"){
            const blockedRules=data.vehicleRules?.BLOCKED;
            if(!Array.isArray(blockedRules)||!blockedRules.length){
                blockers.push("edit_preload_vehicle_rules");
            }else{
                restrictionType="BLOCKED";
                const seen=new Set();
                for(const rule of blockedRules){
                    if(rule.licensePlateRule!==null||rule.minPassengers!==0||
                       rule.subscriptions.length>0||
                       !rule.vehicleTypes.every(type=>VEHICLE_TYPES.includes(type))){
                        blockers.push("edit_preload_vehicle_rules");continue;
                    }
                    for(const type of rule.vehicleTypes)seen.add(type);
                }
                vehicleTypes=VEHICLE_TYPES.filter(type=>seen.has(type));
                if(!vehicleTypes.length)blockers.push("edit_preload_vehicle_rules");
            }
        }else{
            blockers.push("edit_preload_vehicle_rules");
        }
        const frames=data.timeFrames;
        let redSchedule=null;
        let recordedTimeZone=null;
        if(!Array.isArray(frames)||!frames.length||frames.length>MAX_DRAFT_TIME_FRAMES){
            blockers.push("edit_preload_schedule");
        }else{
            const first=frames[0];
            const sortDays=days=>Array.isArray(days)?WEEKDAYS.filter(d=>days.includes(d)):null;
            const baseDays=sortDays(first.weekdays);
            const allSameMeta=Boolean(baseDays&&baseDays.length)&&frames.every(frame=>{
                const days=sortDays(frame.weekdays);
                return (frame.repeatYearly===null||frame.repeatYearly===false)&&
                    frame.dayAlternation===null&&
                    frame.startDate===first.startDate&&
                    frame.endDate===first.endDate&&
                    days!==null&&days.length===baseDays.length&&
                    days.every((d,i)=>d===baseDays[i]);
            });
            if(!allSameMeta){
                blockers.push("edit_preload_schedule");
            }else{
                const allDayFrames=frames.every(f=>f.fromTime===null&&f.toTime===null);
                const timedFrames=frames.every(f=>f.fromTime!==null&&f.toTime!==null);
                if(allDayFrames&&frames.length===1){
                    redSchedule={
                        startDate:first.startDate||"",
                        endDate:first.endDate||"",
                        weekdays:[...baseDays],
                        allDay:true,
                        slots:[{fromTime:"08:00",toTime:"18:00"}]
                    };
                }else if(timedFrames){
                    redSchedule={
                        startDate:first.startDate||"",
                        endDate:first.endDate||"",
                        weekdays:[...baseDays],
                        allDay:false,
                        slots:frames.map(f=>({fromTime:f.fromTime,toTime:f.toTime}))
                    };
                }else{
                    blockers.push("edit_preload_schedule");
                }
                const zones=[...new Set(frames.map(f=>f.timeZone))];
                if(zones.length===1)recordedTimeZone=zones[0];
            }
        }
        if(roundTrip.requiresInternalMotorPreservation&&
           (restrictionType!=="BLOCKED"||!vehicleTypes.includes("MOTORCYCLE"))){
            blockers.push("serializer_engine_gap");
        }
        const lane=data.laneType===null?"lane_none":(LANE_TYPE_FROM_SDK[data.laneType]??null);
        if(!lane)blockers.push("serializer_special_lane");
        const uniqueBlockers=[...new Set(blockers)];
        if(uniqueBlockers.length||!redSchedule||!restrictionType){
            return {
                editableInWizard:false,
                blockers:uniqueBlockers.length?uniqueBlockers:["preservation_unknown"],
                preloaded:null,saveAllowed:false,verified:false
            };
        }
        const rawPreservedSpec=roundTrip.requiresInternalMotorPreservation&&roundTrip.internalMotorSpec?{
            rawJson:JSON.parse(JSON.stringify(roundTrip.internalMotorSpec.rawJson)),
            motorStamp:roundTrip.internalMotorSpec.motorStamp,
            count:roundTrip.internalMotorSpec.count
        }:null;
        const decodedMotors=rawPreservedSpec&&options?.decodeMotorsForEdit?
            decodeInternalEngineCapacitiesToMotorDraft(rawPreservedSpec.rawJson):
            {decodable:false,motorDraft:null};
        const preloadedMotorDraft=decodedMotors.decodable&&decodedMotors.motorDraft?
            {enabled:true,conditions:decodedMotors.motorDraft.conditions.map(c=>({...c}))}:
            {enabled:false,conditions:[]};
        const preservedMotorSpec=decodedMotors.decodable?null:rawPreservedSpec;
        return {
            editableInWizard:true,
            blockers:[],
            preloaded:{
                draft:{direction:data.direction,scope,lane,restrictionType,vehicleTypes,description:preloadedDescription},
                vehicleRules,
                motorDraft:preloadedMotorDraft,
                redSchedule,
                recordedTimeZone,
                preservedMotorSpec,
                preservedVehicleTypes:preservedMotorSpec?[...vehicleTypes]:[]
            },
            saveAllowed:false,verified:false
        };
    }
    // Fase 2 (read-only): structured Before/After planner for DELETE and
    // REPLACE (Guided Edit / Delete & Recreate) of a single editable existing
    // restriction. Verifies lossless retention of EVERY other restriction on
    // the segment and excludes only the targeted row from conflict screening.
    function buildExistingActionPlan(action,targetIndex,segment,draftState=null,options={}) {
        if(action!=="DELETE"&&action!=="REPLACE")throw Error("Invalid existing restriction action");
        const rows=segment?.restrictions;
        const eligibility=inspectSegmentEligibility(segment,options?.access);
        const blockers=[];
        if(eligibility.hasAnyPermission===false)blockers.push("conversion_no_permission");
        if(eligibility.drivable===false)blockers.push("conversion_non_drivable");
        if(!Array.isArray(rows)){
            blockers.push("preservation_unknown");
            return {
                action,mode:action==="REPLACE"?(options?.mode==="DELETE_AND_RECREATE"?"DELETE_AND_RECREATE":"EDIT"):"DELETE",
                targetIndex,status:"BLOCKED",removed:[],retained:null,addition:null,
                conflictGate:null,eligibility,safe12:null,candidateRestrictions:null,
                blockers:[...new Set(blockers)],saveAllowed:false,verified:false
            };
        }
        if(!Number.isSafeInteger(targetIndex)||targetIndex<1||targetIndex>rows.length){
            blockers.push("preservation_unknown");
            return {
                action,mode:action==="REPLACE"?(options?.mode==="DELETE_AND_RECREATE"?"DELETE_AND_RECREATE":"EDIT"):"DELETE",
                targetIndex,status:"BLOCKED",removed:[],retained:null,addition:null,
                conflictGate:null,eligibility,safe12:null,candidateRestrictions:null,
                blockers:[...new Set(blockers)],saveAllowed:false,verified:false
            };
        }
        const targetPos=targetIndex-1;
        const targetDesc=Object.getOwnPropertyDescriptor(rows,targetPos);
        const targetRow=targetDesc&&"value" in targetDesc?targetDesc.value:undefined;
        const targetEditable=canDeleteExistingRestrictionInWizard(targetRow);
        const targetWasToll=Boolean(targetRow&&typeof targetRow==="object"&&targetRow.defaultType==="TOLL");
        if(!targetEditable)blockers.push("edit_target_not_editable");
        const lookupEngine=index=>{
            const map=options?.engineChecks;
            if(!map)return null;
            if(typeof map.get==="function")return map.get(index)??null;
            return map[index]??null;
        };
        const retained=[];
        const remainingRaw=[];
        for(let index=0;index<rows.length;index++){
            if(index===targetPos)continue;
            const desc=Object.getOwnPropertyDescriptor(rows,index);
            const native=desc&&"value" in desc?desc.value:undefined;
            remainingRaw.push(native);
            const roundTrip=serializeExistingRestrictionForSdk(native,{
                engineCheck:lookupEngine(index+1),
                preserveMotorsWithInternal:Boolean(options?.preserveMotorsWithInternal)
            });
            retained.push({index:index+1,action:"RETAIN",...roundTrip});
            if(roundTrip.status!=="CANDIDATE_READY")blockers.push(...roundTrip.blockers);
        }
        const removed=[{index:targetIndex,action:"REMOVE",editable:targetEditable}];
        const allRetainedReady=retained.every(row=>row.status==="CANDIDATE_READY");
        if(action==="DELETE"){
            const combined=targetEditable&&allRetainedReady?
                retained.map(row=>row.candidateData):null;
            const internalMotorSpecs=combined?retained.map(row=>row.internalMotorSpec??null):null;
            const safe12=combined?(combined.length?countSafe12Operation([combined]):
                {restrictions:0,timeFrames:0,overLimit:false}):null;
            if(combined&&(!safe12||safe12.overLimit))
                blockers.push(safe12?.overLimit?"conversion_overbudget":"budget_unknown");
            const uniqueBlockers=[...new Set(blockers)];
            const complete=uniqueBlockers.length===0&&combined!==null;
            return {
                action:"DELETE",mode:"DELETE",targetIndex,targetWasToll,
                status:complete?"CANDIDATE_COMPLETE":"BLOCKED",
                removed,retained,addition:null,conflictGate:null,eligibility,safe12,
                candidateRestrictions:complete?combined:null,
                internalMotorSpecs:complete?internalMotorSpecs:null,
                usesInternalMotorPreservation:Boolean(complete&&internalMotorSpecs?.some(Boolean)),
                blockers:uniqueBlockers,saveAllowed:false,verified:false
            };
        }
        if(!draftState||typeof draftState!=="object")throw Error("Replacement draft required");
        const remainingSegment={...segment,restrictions:remainingRaw};
        const {draft,schedule,vehicleRules,permits,motorDraft}=draftState;
        const addition=serializeDraftForSdk(
            draft,remainingSegment,schedule,vehicleRules,permits,motorDraft,options
        );
        blockers.push(...addition.blockers);
        const conflicts=previewRestrictionConflicts(
            draft,remainingSegment,schedule,{
                vehicleRules,motorDraft,
                directionalSchedules:options?.directionalSchedules??null,
                savedCalendarFrames:options?.savedCalendarFrames??null
            }
        );
        const conflictGate=evaluateConflictGate(conflicts);
        if(conflictGate.blocked)blockers.push("conversion_conflict_blocked");
        if(addition.summary.defaultType==="TOLL"){
            const tollCompat=checkTollRoadCompatibility(
                segment,options?.isTollSegment??null,options?.roadTollFlags??null,
                {editingExistingToll:targetWasToll}
            );
            if(!tollCompat.compatible&&tollCompat.blocker)blockers.push(tollCompat.blocker);
        }
        let combined=null;
        let internalMotorSpecs=null;
        if(targetEditable&&allRetainedReady&&addition.status==="CANDIDATE_READY"){
            const beforeRows=retained.filter(row=>row.index<targetIndex);
            const afterRows=retained.filter(row=>row.index>targetIndex);
            const rawReplSpec=options?.replacementMotorSpec;
            const validReplSpec=Boolean(
                options?.preserveMotorsWithInternal&&
                rawReplSpec&&typeof rawReplSpec==="object"&&!Array.isArray(rawReplSpec)&&
                rawReplSpec.rawJson&&typeof rawReplSpec.rawJson==="object"&&!Array.isArray(rawReplSpec.rawJson)&&
                typeof rawReplSpec.motorStamp==="string"&&rawReplSpec.motorStamp!=="[]"&&
                Array.isArray(addition.candidateRestrictions)&&addition.candidateRestrictions.length>0&&
                addition.candidateRestrictions.every(row=>
                    row.defaultType==="FREE"&&
                    Array.isArray(row.vehicleRules?.BLOCKED)&&
                    row.vehicleRules.BLOCKED.some(r=>Array.isArray(r.vehicleTypes)&&r.vehicleTypes.includes("MOTORCYCLE"))
                )
            );
            const cloneAddedMotorSpec=()=>{
                if(addition.internalMotorSpec){
                    return JSON.parse(JSON.stringify(addition.internalMotorSpec));
                }
                return validReplSpec?{
                    rawJson:JSON.parse(JSON.stringify(rawReplSpec.rawJson)),
                    motorStamp:rawReplSpec.motorStamp,
                    count:rawReplSpec.count
                }:null;
            };
            combined=[
                ...beforeRows.map(row=>row.candidateData),
                ...addition.candidateRestrictions,
                ...afterRows.map(row=>row.candidateData)
            ];
            internalMotorSpecs=[
                ...beforeRows.map(row=>row.internalMotorSpec??null),
                ...addition.candidateRestrictions.map(()=>cloneAddedMotorSpec()),
                ...afterRows.map(row=>row.internalMotorSpec??null)
            ];
        }
        const safe12=combined?countSafe12Operation([combined]):null;
        if(combined&&(!safe12||safe12.overLimit))
            blockers.push(safe12?.overLimit?"conversion_overbudget":"budget_unknown");
        const uniqueBlockers=[...new Set(blockers)];
        const complete=uniqueBlockers.length===0&&combined!==null;
        return {
            action:"REPLACE",
            mode:options?.mode==="DELETE_AND_RECREATE"?"DELETE_AND_RECREATE":"EDIT",
            targetIndex,targetWasToll,
            status:complete?"CANDIDATE_COMPLETE":"BLOCKED",
            removed,retained,addition,conflictGate,eligibility,safe12,
            candidateRestrictions:complete?combined:null,
            internalMotorSpecs:complete?internalMotorSpecs:null,
            usesInternalMotorPreservation:Boolean(complete&&internalMotorSpecs?.some(Boolean)),
            blockers:uniqueBlockers,saveAllowed:false,verified:false
        };
    }
    // Fase 3 / 4A–4C: strict fail-closed gate before allowing a controlled pending
    // write on a single segment. Allows live-verified SDK cases (incl. 5 special lanes,
    // TOLL exemptions on non-global-toll roads, overnight frames) + verified internal
    // motorcycle engine rules.
    function evaluateControlledWriteGate(plan,segment,access,options={}) {
        const eligibility=inspectSegmentEligibility(segment,access);
        const blockers=[];
        if(eligibility.hasAnyPermission===false)blockers.push("conversion_no_permission");
        else if(eligibility.hasAnyPermission!==true)blockers.push("write_permission_unverified");
        if(eligibility.drivable===false)blockers.push("conversion_non_drivable");
        else if(eligibility.drivable!==true)blockers.push("write_drivable_unverified");
        if(!plan||typeof plan!=="object"){
            blockers.push("preservation_unknown");
            return {allowed:false,blockers:[...new Set(blockers)],eligibility,safe12:null,
                restrictionCount:null,frameCount:null,usesInternalMotorPreservation:false};
        }
        if(Array.isArray(plan.blockers))blockers.push(...plan.blockers);
        if(plan.conflictGate?.blocked)blockers.push("conversion_conflict_blocked");
        if((plan.status!=="CANDIDATE_COMPLETE"||!Array.isArray(plan.candidateRestrictions))&&!blockers.length){
            blockers.push("preservation_unknown");
        }
        const usesInternalMotors=Boolean(plan.usesInternalMotorPreservation);
        if(usesInternalMotors&&options?.pageWindow){
            const mgr=options.pageWindow?.W?.model?.actionManager;
            const segs=options.pageWindow?.W?.model?.segments;
            if(typeof mgr?.add!=="function"||typeof segs?.getObjectById!=="function"){
                blockers.push("motor_internal_unavailable");
            }
        }
        const rows=Array.isArray(plan.candidateRestrictions)?plan.candidateRestrictions:null;
        let safe12=null;
        if(rows!==null){
            safe12=rows.length?countSafe12Operation([rows]):
                {restrictions:0,timeFrames:0,overLimit:false};
            if(!safe12||safe12.overLimit){
                blockers.push(safe12?.overLimit?"conversion_overbudget":"budget_unknown");
            }
            const allowedDirs=availableDirections(segment);
            const allowedScopes=Object.values(LANE_SCOPE_CANDIDATES);
            for(const row of rows){
                if(!row||typeof row!=="object"||Array.isArray(row)){
                    blockers.push("preservation_field_shape");continue;
                }
                if(row.laneType!==null&&!SDK_LANE_TYPES.includes(row.laneType))blockers.push("serializer_special_lane");
                if(row.defaultType!=="BLOCKED"&&row.defaultType!=="FREE"&&row.defaultType!=="TOLL")
                    blockers.push("preservation_field_shape");
                if(!allowedScopes.includes(row.laneScope))blockers.push("conversion_lane");
                if(!allowedDirs.includes(row.direction))blockers.push("edit_preload_direction");
                if(!Array.isArray(row.timeFrames)||!row.timeFrames.length){
                    blockers.push("preservation_field_shape");
                }else{
                    for(const frame of row.timeFrames){
                        if(!frame||typeof frame!=="object"||Array.isArray(frame)||
                           (frame.fromTime===null)!==(frame.toTime===null)||
                           (frame.fromTime!==null&&frame.fromTime===frame.toTime)){
                            blockers.push("preservation_field_shape");
                        }
                    }
                }
                const vr=row.vehicleRules;
                if(!vr||typeof vr!=="object"||Array.isArray(vr)){
                    blockers.push("preservation_field_shape");
                }else{
                    if(row.defaultType==="TOLL"){
                        const keys=Object.keys(vr);
                        if(keys.length!==1||keys[0]!=="FREE"||!Array.isArray(vr.FREE)||!vr.FREE.length){
                            blockers.push("preservation_field_shape");
                        }
                    }
                    for(const [group,list] of Object.entries(vr)){
                        if(group!=="FREE"&&group!=="BLOCKED"){
                            blockers.push("preservation_field_shape");continue;
                        }
                        if(!Array.isArray(list)){
                            blockers.push("preservation_field_shape");continue;
                        }
                        for(const rule of list){
                            const mp=rule?.minPassengers??0;
                            if(!SDK_MIN_PASSENGERS.includes(mp))
                                blockers.push("serializer_occupancy_out_of_range");
                        }
                    }
                }
            }
            const addingToll=plan.addition?.summary?.defaultType==="TOLL"||
                (!plan.addition&&plan.action!=="DELETE"&&rows.some(r=>r?.defaultType==="TOLL"))||
                (Array.isArray(plan.addition?.candidateRestrictions)&&
                 plan.addition.candidateRestrictions.some(r=>r?.defaultType==="TOLL"));
            if(addingToll){
                const roadTollFlags=options?.roadTollFlags??
                    readNativeSegmentTollFlags(options?.pageWindow,segment?.id);
                const tollCompat=checkTollRoadCompatibility(
                    segment,options?.isTollSegment??null,roadTollFlags,
                    {editingExistingToll:Boolean(plan.targetWasToll)}
                );
                if(!tollCompat.compatible&&tollCompat.blocker)blockers.push(tollCompat.blocker);
            }
        }
        const uniqueBlockers=[...new Set(blockers)];
        return {
            allowed:uniqueBlockers.length===0&&rows!==null,
            blockers:uniqueBlockers,
            eligibility,
            safe12,
            restrictionCount:rows?rows.length:null,
            frameCount:safe12?.timeFrames??null,
            usesInternalMotorPreservation:usesInternalMotors
        };
    }
    // Fase 3: canonical post-write verification comparing the re-read SDK segment
    // against the exact expected SegmentRestrictionData[] payload.
    function verifyAppliedSegmentRestrictions(expectedRestrictions,actualSegment) {
        const mismatches=[];
        if(!Array.isArray(expectedRestrictions)){
            return {ok:false,mismatches:["expected_invalid"]};
        }
        if(!actualSegment||!Array.isArray(actualSegment.restrictions)){
            return {ok:false,mismatches:["actual_unavailable"]};
        }
        const actual=actualSegment.restrictions;
        if(actual.length){
            const budget=countSafe12Operation([actual]);
            if(!budget||budget.overLimit)mismatches.push("safe12_exceeded");
        }
        if(actual.length!==expectedRestrictions.length){
            mismatches.push("count_mismatch:"+actual.length+"!="+expectedRestrictions.length);
            return {ok:false,mismatches};
        }
        const canonRules=source=>{
            const raw=source?.vehicleRules??source?.driveProfiles??{};
            if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
            const groups={};
            for(const key of Object.keys(raw).sort()){
                const list=raw[key];
                if(!Array.isArray(list))return null;
                if(!list.length)continue;
                groups[key]=list.map(rule=>JSON.stringify({
                    licensePlateRule:((rule?.licensePlateRule??rule?.licensePlateNumber??"")||null),
                    minPassengers:rule?.minPassengers??rule?.numPassengers??0,
                    subscriptions:[...new Set(Array.isArray(rule?.subscriptions)?rule.subscriptions:[])].sort(),
                    vehicleTypes:[...new Set(Array.isArray(rule?.vehicleTypes)?rule.vehicleTypes:[])].sort()
                })).sort();
            }
            return JSON.stringify(groups);
        };
        for(let i=0;i<expectedRestrictions.length;i++){
            const exp=expectedRestrictions[i];
            const act=actual[i];
            const tag="row["+(i+1)+"]";
            if(!act||typeof act!=="object"){mismatches.push(tag+":missing");continue;}
            if(act.defaultType!==exp.defaultType)mismatches.push(tag+":defaultType");
            if(act.direction!==exp.direction)mismatches.push(tag+":direction");
            if((act.laneScope??act.disposition)!==exp.laneScope)mismatches.push(tag+":laneScope");
            if((act.laneType??null)!==(exp.laneType??null))mismatches.push(tag+":laneType");
            if((act.description??"")!==(exp.description??""))mismatches.push(tag+":description");
            if(canonRules(act)!==canonRules(exp))mismatches.push(tag+":vehicleRules");
            const expFrames=Array.isArray(exp.timeFrames)?exp.timeFrames:[];
            const actFrames=Array.isArray(act.timeFrames)?act.timeFrames:[];
            if(actFrames.length!==expFrames.length){
                mismatches.push(tag+":timeFrames_count");
                continue;
            }
            for(let j=0;j<expFrames.length;j++){
                const ef=expFrames[j],af=actFrames[j];
                const ftag=tag+".frame["+(j+1)+"]";
                if((af?.startDate??null)!==(ef?.startDate??null))mismatches.push(ftag+":startDate");
                if((af?.endDate??null)!==(ef?.endDate??null))mismatches.push(ftag+":endDate");
                if((af?.fromTime??null)!==(ef?.fromTime??null))mismatches.push(ftag+":fromTime");
                if((af?.toTime??null)!==(ef?.toTime??null))mismatches.push(ftag+":toTime");
                if(Boolean(af?.repeatYearly)!==Boolean(ef?.repeatYearly))mismatches.push(ftag+":repeatYearly");
                if((af?.dayAlternation??af?.daysOfMonth??null)!==(ef?.dayAlternation??null))
                    mismatches.push(ftag+":dayAlternation");
                const ew=Array.isArray(ef?.weekdays)?[...ef.weekdays].sort().join(","):null;
                const aw=Array.isArray(af?.weekdays)?[...af.weekdays].sort().join(","):null;
                if(aw!==ew)mismatches.push(ftag+":weekdays");
                const ez=ef?.timeZone??null;
                const az=af?.timeZone??null;
                if(ez!==null){
                    if(az!==ez)mismatches.push(ftag+":timeZone");
                }else if(az!==null&&!isRecordedTimeZone(az)){
                    mismatches.push(ftag+":timeZone");
                }
            }
        }
        return {ok:mismatches.length===0,mismatches};
    }
    // Fase 3: THE ONLY authorized entry point for sdk.DataModel.Segments.updateSegment.
    // Performs pre-write freshness recheck, gate re-evaluation, pending SDK write
    // (NEVER auto-Save), post-write verification, and surgical undo rollback on mismatch.
    async function executeControlledSegmentWrite(sdk,pageWindow,segmentId,expectedRestrictions,baselineSnapshot,options={}) {
        if(typeof sdk?.DataModel?.Segments?.getById!=="function"||
           typeof sdk?.DataModel?.Segments?.updateSegment!=="function"){
            return {status:"ABORTED",reason:"write_sdk_unavailable",verified:false,undone:false,mismatches:[]};
        }
        if(!Array.isArray(expectedRestrictions)){
            return {status:"ABORTED",reason:"preservation_unknown",verified:false,undone:false,mismatches:[]};
        }
        if(expectedRestrictions.length){
            const budget=countSafe12Operation([expectedRestrictions]);
            if(!budget||budget.overLimit){
                return {status:"ABORTED",reason:budget?.overLimit?"conversion_overbudget":"budget_unknown",
                    verified:false,undone:false,mismatches:[]};
            }
        }
        let fresh;
        try{fresh=await sdk.DataModel.Segments.getById({segmentId});}catch(_){fresh=null;}
        const freshSnapshot=restrictionSnapshot(fresh,true);
        if(!fresh||baselineSnapshot===null||freshSnapshot!==baselineSnapshot){
            return {status:"ABORTED",reason:"inspection_changed",verified:false,undone:false,mismatches:[]};
        }
        if(typeof options.checkFresh==="function"){
            const check=await options.checkFresh(fresh);
            if(check?.reason){
                return {status:"ABORTED",reason:check.reason,verified:false,undone:false,mismatches:[]};
            }
        }
        if(options.plan){
            let freshIsToll=typeof options.isTollSegment==="boolean"?options.isTollSegment:null;
            if(typeof sdk?.DataModel?.Segments?.isTollSegment==="function"){
                try{
                    const value=await sdk.DataModel.Segments.isTollSegment({segmentId});
                    if(typeof value==="boolean")freshIsToll=value;
                }catch(_){}
            }
            const freshRoadToll=options.roadTollFlags??readNativeSegmentTollFlags(pageWindow,segmentId);
            const gate=evaluateControlledWriteGate(options.plan,fresh,options.access,{
                pageWindow,isTollSegment:freshIsToll,roadTollFlags:freshRoadToll
            });
            if(!gate.allowed){
                return {status:"ABORTED",reason:gate.blockers[0]||"plan_blocked",
                    verified:false,undone:false,mismatches:[]};
            }
        }
        const cleanPayload=expectedRestrictions.map(row=>({
            defaultType:row.defaultType,
            description:row.description??null,
            direction:row.direction,
            laneScope:row.laneScope,
            laneType:row.laneType??null,
            timeFrames:(row.timeFrames||[]).map(f=>({
                dayAlternation:f.dayAlternation??null,
                endDate:f.endDate??null,
                fromTime:f.fromTime??null,
                repeatYearly:f.repeatYearly??null,
                startDate:f.startDate??null,
                timeZone:f.timeZone??null,
                toTime:f.toTime??null,
                weekdays:Array.isArray(f.weekdays)?[...f.weekdays]:null
            })),
            vehicleRules:Object.fromEntries(
                Object.entries(row.vehicleRules||{}).map(([group,list])=>[
                    group,
                    (list||[]).map(rule=>({
                        licensePlateRule:rule.licensePlateRule??null,
                        minPassengers:rule.minPassengers??0,
                        subscriptions:Array.isArray(rule.subscriptions)?[...rule.subscriptions]:[],
                        vehicleTypes:Array.isArray(rule.vehicleTypes)?[...rule.vehicleTypes]:[]
                    }))
                ])
            )
        }));
        const motorSpecs=Array.isArray(options.internalMotorSpecs)?options.internalMotorSpecs:
            (Array.isArray(options.plan?.internalMotorSpecs)?options.plan.internalMotorSpecs:null);
        const hasRichMotors=Boolean(motorSpecs&&motorSpecs.length===cleanPayload.length&&motorSpecs.some(Boolean));
        const manager=pageWindow?.W?.model?.actionManager;
        const segmentsModel=pageWindow?.W?.model?.segments;
        if(hasRichMotors&&(typeof manager?.add!=="function"||typeof segmentsModel?.getObjectById!=="function")){
            return {status:"ABORTED",reason:"motor_internal_unavailable",verified:false,undone:false,mismatches:[]};
        }
        const beforeActions=typeof manager?.getActions==="function"?manager.getActions().slice():null;
        const rollbackOwnAction=async()=>{
            if(typeof sdk?.Editing?.undo!=="function")return false;
            try{
                if(beforeActions!==null){
                    const now=manager.getActions()||[];
                    if(now.length!==beforeActions.length+1)return false;
                    const last=now[now.length-1];
                    if(last?.constructor?.name!=="UpdateSegmentsRestrictions")return false;
                    const subs=last.subActions||[];
                    if(!subs.some(s=>String(s?.object?.getID?.()??s?.object?.attributes?.id)===String(segmentId))){
                        return false;
                    }
                    await sdk.Editing.undo();
                }else{
                    const currentSeg=await sdk.DataModel.Segments.getById({segmentId});
                    if(restrictionSnapshot(currentSeg,true)===baselineSnapshot)return false;
                    await sdk.Editing.undo();
                }
                const afterUndo=await sdk.DataModel.Segments.getById({segmentId});
                return restrictionSnapshot(afterUndo,true)===baselineSnapshot;
            }catch(_){return false;}
        };
        let intercepted=false,patched=false;
        const ownAdd=hasRichMotors?Object.getOwnPropertyDescriptor(manager,"add"):null;
        const originalAdd=hasRichMotors?manager.add:null;
        try{
            if(hasRichMotors){
                manager.add=function(action,...args){
                    if(action?.constructor?.name!=="UpdateSegmentsRestrictions"){
                        return originalAdd.call(this,action,...args);
                    }
                    intercepted=true;
                    const subs=action.subActions||[];
                    const target=subs.find(sub=>
                        String(sub?.object?.getID?.()??sub?.object?.attributes?.id)===String(segmentId));
                    if(!target||!Array.isArray(target.newAttributes?.restrictions)){
                        throw Error("Missing restriction subAction");
                    }
                    const original=target.newAttributes.restrictions;
                    if(original.length!==cleanPayload.length){
                        throw Error("Restriction count mismatch in WME action");
                    }
                    target.newAttributes.restrictions=original.map((restriction,i)=>{
                        const spec=motorSpecs[i];
                        if(!spec)return restriction;
                        if(typeof restriction?.with!=="function"){
                            throw Error("SegmentRestriction.with unavailable");
                        }
                        const sdkGenerated=restriction.toJSON?.()||{};
                        let patchedJson;
                        if(spec.rawJson&&typeof spec.rawJson==="object"&&!Array.isArray(spec.rawJson)){
                            patchedJson={
                                ...JSON.parse(JSON.stringify(spec.rawJson)),
                                direction:sdkGenerated.direction??cleanPayload[i].direction,
                                timeFrames:sdkGenerated.timeFrames??JSON.parse(JSON.stringify(cleanPayload[i].timeFrames))
                            };
                            if("disposition" in sdkGenerated)patchedJson.disposition=sdkGenerated.disposition;
                            if("laneScope" in sdkGenerated)patchedJson.laneScope=sdkGenerated.laneScope;
                            if("laneType" in sdkGenerated)patchedJson.laneType=sdkGenerated.laneType;
                        }else if(Array.isArray(spec.engineCapacities)&&spec.engineCapacities.length){
                            patchedJson=JSON.parse(JSON.stringify(sdkGenerated));
                            const containerKey=patchedJson.driveProfiles?"driveProfiles":
                                (patchedJson.vehicleRules?"vehicleRules":null);
                            const blockedProfiles=containerKey&&Array.isArray(patchedJson[containerKey]?.BLOCKED)?
                                patchedJson[containerKey].BLOCKED:null;
                            if(!blockedProfiles||!blockedProfiles.length){
                                throw Error("Missing BLOCKED drive profile for motorcycle engine conditions");
                            }
                            const cleanBlocked=cleanPayload[i]?.vehicleRules?.BLOCKED||[];
                            const motoPayloadIdx=cleanBlocked.findIndex(r=>
                                Array.isArray(r.vehicleTypes)&&r.vehicleTypes.includes("MOTORCYCLE"));
                            let targetProfileIdx=-1;
                            if(blockedProfiles.length===1){
                                targetProfileIdx=0;
                            }else{
                                targetProfileIdx=blockedProfiles.findIndex(p=>
                                    Array.isArray(p?.vehicleTypes)&&
                                    (p.vehicleTypes.includes(1024)||p.vehicleTypes.includes("MOTORCYCLE")));
                                if(targetProfileIdx<0&&motoPayloadIdx>=0&&motoPayloadIdx<blockedProfiles.length){
                                    targetProfileIdx=motoPayloadIdx;
                                }
                            }
                            if(targetProfileIdx<0){
                                throw Error("Missing MOTORCYCLE drive profile for engine conditions");
                            }
                            blockedProfiles[targetProfileIdx]={
                                ...blockedProfiles[targetProfileIdx],
                                engineCapacities:JSON.parse(JSON.stringify(spec.engineCapacities))
                            };
                        }else{
                            throw Error("Invalid internal motor specification");
                        }
                        const next=restriction.with(patchedJson);
                        if(extractNormalizedMotorStamp(next)!==spec.motorStamp){
                            throw Error("Motor preservation verification failed");
                        }
                        return next;
                    });
                    patched=true;
                    return originalAdd.call(this,action,...args);
                };
                if(manager.add===originalAdd)throw Error("ActionManager interception failed");
            }
            await sdk.DataModel.Segments.updateSegment({segmentId,restrictions:cleanPayload});
        }catch(_){
            if(hasRichMotors){
                if(ownAdd)Object.defineProperty(manager,"add",ownAdd);
                else delete manager.add;
            }
            const undone=await rollbackOwnAction();
            return {status:undone?"ROLLED_BACK":"MISMATCH_MANUAL_UNDO",
                verified:false,undone,mismatches:["update_failed"]};
        }finally{
            if(hasRichMotors){
                if(ownAdd)Object.defineProperty(manager,"add",ownAdd);
                else delete manager.add;
            }
        }
        let after=null;
        try{after=await sdk.DataModel.Segments.getById({segmentId});}catch(_){after=null;}
        const verification=verifyAppliedSegmentRestrictions(cleanPayload,after);
        let motorsOk=true;
        if(hasRichMotors){
            try{
                const rawAfter=segmentsModel.getObjectById(segmentId)?.attributes?.restrictions;
                const nowActions=typeof manager?.getActions==="function"?manager.getActions():null;
                const actionAdded=beforeActions===null||(Array.isArray(nowActions)&&nowActions.length===beforeActions.length+1);
                motorsOk=intercepted&&patched&&actionAdded&&Array.isArray(rawAfter)&&
                    rawAfter.length===cleanPayload.length&&
                    motorSpecs.every((spec,i)=>!spec||extractNormalizedMotorStamp(rawAfter[i])===spec.motorStamp);
            }catch(_){motorsOk=false;}
        }
        if(verification.ok&&motorsOk){
            return {
                status:"APPLIED_PENDING",verified:true,undone:false,
                restrictionCount:after.restrictions.length,mismatches:[],
                preservedInternalMotors:hasRichMotors
            };
        }
        const undone=await rollbackOwnAction();
        return {
            status:undone?"ROLLED_BACK":"MISMATCH_MANUAL_UNDO",
            verified:false,undone,
            mismatches:[...verification.mismatches,...(motorsOk?[]:["motor_preservation_mismatch"])]
        };
    }
    async function readPermits(sdk,country) {
        if(!country||typeof sdk?.DataModel?.Countries?.getById!=="function")return null;
        const countryId=Number(country.id);
        if(!Number.isSafeInteger(countryId)||countryId<0)return null;
        try{
            const data=await sdk.DataModel.Countries.getById({countryId});
            if(!Array.isArray(data?.restrictionSubscriptions))return null;
            const list=data.restrictionSubscriptions.filter(p=>
                typeof p?.id==="string"&&p.id.trim()&&typeof p?.name==="string"&&p.name.trim());
            const unique=new Map();
            for(const p of list)if(!unique.has(p.id))unique.set(p.id,{id:p.id,name:p.name});
            return [...unique.values()];
        }catch(_){return null;}
    }
    // Observe existing SDK fields ONLY. Values are evidence that a segment uses
    // them, never evidence that WME allows creating that combination here.
    function inspectRestrictionCapabilities(segment) {
        const restrictions=Array.isArray(segment?.restrictions)?segment.restrictions:null;
        const rows=restrictions||[];
        const strings=list=>[...new Set(list.filter(x=>typeof x==="string"&&x.trim()))].sort();
        const lanes=strings(rows.map(r=>r?.laneType));
        const scopes=strings(rows.map(r=>r?.laneScope??r?.disposition));
        const defaults=strings(rows.map(r=>r?.defaultType));
        const timeZones=strings(rows.flatMap(r=>
            Array.isArray(r?.timeFrames)?r.timeFrames.map(t=>t?.timeZone):[]));
        const editable={yes:0,no:0,unknown:0};
        for(const r of rows){
            if(r?.editable===true)editable.yes++;
            else if(r?.editable===false)editable.no++;
            else editable.unknown++;
        }
        return {available:!!restrictions,count:restrictions?.length??null,
            laneScopes:scopes,laneTypes:lanes,defaultTypes:defaults,timeZones,
            editable,verified:false};
    }
    // Compare all SDK restriction fields, including unrecognized fields.
    function restrictionSnapshot(segment,forFreshness=false) {
        if(!segment||!Array.isArray(segment.restrictions))return null;
        try{
            return JSON.stringify(copyNativeData({
                id:segment.id??null,isAtoB:segment.isAtoB??null,
                isBtoA:segment.isBtoA??null,isTwoWay:segment.isTwoWay??null,
                restrictions:segment.restrictions
            },undefined,forFreshness));
        }catch(_){return null;}
    }
    // Phase 5A: deterministic snapshot across all selected segments (sorted by ID).
    function multiRestrictionSnapshot(segments,forFreshness=true) {
        if(!Array.isArray(segments)||!segments.length)return null;
        const entries=[];
        for(const seg of segments){
            const snap=restrictionSnapshot(seg,forFreshness);
            if(snap===null)return null;
            entries.push({id:String(seg?.id??""),snap});
        }
        entries.sort((a,b)=>a.id.localeCompare(b.id));
        return JSON.stringify(entries);
    }
    // Phase 5A: aggregate existing-restriction notice across multiple segments.
    function inspectMultiExistingRestrictionNotice(segments) {
        if(!Array.isArray(segments)||!segments.length){
            return {present:false,unknown:false,totalCount:0,affectedSegments:[],verified:false};
        }
        let present=false,unknown=false,totalCount=0;
        const affectedSegments=[];
        for(const seg of segments){
            const n=inspectExistingRestrictionNotice(seg);
            if(n.present){
                present=true;
                if(n.unknown)unknown=true;
                else totalCount+=n.count;
                affectedSegments.push({id:seg?.id??null,count:n.count,unknown:n.unknown});
            }
        }
        return {
            present,unknown,
            totalCount:unknown?null:totalCount,
            affectedSegments,
            verified:false
        };
    }
    // Phase 5A: run fail-closed conflict preflight on every selected segment.
    function previewMultiSegmentConflicts(draft,segments,schedule,proposal={}) {
        if(!Array.isArray(segments)||!segments.length){
            return {status:"UNKNOWN",segments:[],blockingSegments:[],verified:false};
        }
        const results=[];
        const blockingSegments=[];
        for(const seg of segments){
            let report;
            try{report=previewRestrictionConflicts(draft,seg,schedule,proposal);}
            catch(_){report={status:"UNKNOWN",items:[],verified:false};}
            const entry={segmentId:seg?.id??null,report};
            results.push(entry);
            if(report.status!=="NONE"&&report.status!=="SEPARATE")blockingSegments.push(entry);
        }
        const statuses=results.map(r=>r.report.status);
        const status=statuses.includes("POTENTIAL_CONFLICT")?"POTENTIAL_CONFLICT":
            statuses.includes("OVERLAP_REVIEW")?"OVERLAP_REVIEW":
            statuses.includes("UNKNOWN")?"UNKNOWN":
            statuses.includes("SEPARATE")?"SEPARATE":"NONE";
        return {status,segments:results,blockingSegments,verified:false};
    }
    function evaluateMultiConflictGate(multiReport) {
        const base=evaluateConflictGate(multiReport);
        const blockingSegmentIds=Array.isArray(multiReport?.blockingSegments)?
            multiReport.blockingSegments.map(entry=>entry.segmentId):[];
        return {...base,blockingSegmentIds};
    }
    // Phase 5A: verify road-level toll compatibility across every segment in the group.
    function checkMultiTollRoadCompatibility(segmentEntries) {
        if(!Array.isArray(segmentEntries)||!segmentEntries.length){
            return {compatible:false,blocker:"conversion_toll_state_unknown",
                blockers:["conversion_toll_state_unknown"],incompatibleSegments:[]};
        }
        const blockers=[];
        const incompatibleSegments=[];
        for(const entry of segmentEntries){
            const compat=checkTollRoadCompatibility(
                entry?.segment,entry?.isTollSegment??null,entry?.roadTollFlags??null,
                {editingExistingToll:false}
            );
            if(!compat.compatible){
                const b=compat.blocker||"conversion_toll_state_unknown";
                blockers.push(b);
                incompatibleSegments.push({segmentId:entry?.segment?.id??null,blocker:b});
            }
        }
        const unique=[...new Set(blockers)];
        const primary=unique.includes("toll_road_all_vehicles_blocked")?
            "toll_road_all_vehicles_blocked":(unique[0]||null);
        return {compatible:unique.length===0,blocker:primary,blockers:unique,incompatibleSegments};
    }
    // Phase 5A: build structured Before/After plan for a multi-segment group with
    // global SAFE12 enforcement across the entire operation (max 12 restrictions & frames).
    function buildMultiSegmentBeforeAfterPlan(draft,segmentEntries,schedule,vehicleRules,permits,motorDraft,options={}) {
        if(!Array.isArray(segmentEntries)||!segmentEntries.length){
            return {
                status:"BLOCKED",segmentPlans:[],safe12:null,
                usesInternalMotorPreservation:false,blockers:["preservation_unknown"],
                saveAllowed:false,verified:false
            };
        }
        const lookupChecks=segmentId=>{
            const map=options?.engineChecksBySegment;
            if(!map||segmentId===undefined||segmentId===null)return null;
            if(typeof map.get==="function")return map.get(segmentId)??map.get(String(segmentId))??null;
            return map[segmentId]??map[String(segmentId)]??null;
        };
        const segmentPlans=[];
        const blockers=[];
        for(const entry of segmentEntries){
            const seg=entry?.segment;
            const entryCountry=entry?.country??options?.country??null;
            const entryPlateAllowed=entry?.country!==undefined?
                isLicensePlateCountry(entry.country):
                (options?.plateAllowed===true||isLicensePlateCountry(entryCountry));
            const plan=buildStructuredBeforeAfterPlan(
                draft,seg,schedule,vehicleRules,permits,motorDraft,
                {
                    ...options,
                    country:entryCountry,
                    plateAllowed:entryPlateAllowed,
                    access:entry?.access??options?.access,
                    isTollSegment:entry?.isTollSegment??null,
                    roadTollFlags:entry?.roadTollFlags??null,
                    engineChecks:entry?.engineChecks??lookupChecks(seg?.id)
                }
            );
            segmentPlans.push({segmentId:seg?.id??null,segment:seg,plan});
            if(Array.isArray(plan.blockers))blockers.push(...plan.blockers);
        }
        const allCandidatesReady=segmentPlans.every(sp=>Array.isArray(sp.plan.candidateRestrictions));
        let safe12=null;
        if(allCandidatesReady){
            const nonEmpty=segmentPlans.map(sp=>sp.plan.candidateRestrictions).filter(arr=>arr.length>0);
            safe12=nonEmpty.length?countSafe12Operation(nonEmpty):
                {restrictions:0,timeFrames:0,overLimit:false};
            if(!safe12||safe12.overLimit){
                blockers.push(safe12?.overLimit?"conversion_overbudget":"budget_unknown");
            }
        }
        const uniqueBlockers=[...new Set(blockers)];
        const complete=uniqueBlockers.length===0&&allCandidatesReady&&
            segmentPlans.every(sp=>sp.plan.status==="CANDIDATE_COMPLETE")&&
            Boolean(safe12&&!safe12.overLimit);
        return {
            status:complete?"CANDIDATE_COMPLETE":"BLOCKED",
            segmentPlans,
            safe12,
            usesInternalMotorPreservation:Boolean(complete&&segmentPlans.some(sp=>sp.plan.usesInternalMotorPreservation)),
            blockers:uniqueBlockers,
            saveAllowed:false,verified:false
        };
    }
    // Phase 5A: strict all-or-nothing gate across every segment + global SAFE12 cap.
    function evaluateControlledBatchWriteGate(batchPlan,segmentEntries,options={}) {
        const blockers=[];
        if(!batchPlan||typeof batchPlan!=="object"||!Array.isArray(segmentEntries)||!segmentEntries.length){
            return {
                allowed:false,blockers:["preservation_unknown"],segmentGates:[],
                safe12:null,totalRestrictions:null,totalFrames:null,usesInternalMotorPreservation:false
            };
        }
        if(!Array.isArray(batchPlan.segmentPlans)||batchPlan.segmentPlans.length!==segmentEntries.length){
            return {
                allowed:false,blockers:["preservation_unknown"],segmentGates:[],
                safe12:null,totalRestrictions:null,totalFrames:null,usesInternalMotorPreservation:false
            };
        }
        const seenIds=new Set();
        const segmentGates=[];
        const allCandidateArrays=[];
        for(let i=0;i<segmentEntries.length;i++){
            const entry=segmentEntries[i];
            const sp=batchPlan.segmentPlans[i];
            const segId=entry?.segment?.id;
            const idKey=segId===undefined||segId===null?null:String(segId);
            if(!idKey||seenIds.has(idKey)||String(sp?.segmentId)!==idKey){
                blockers.push("preservation_unknown");
                segmentGates.push({segmentId:segId??null,gate:{allowed:false,blockers:["preservation_unknown"]}});
                continue;
            }
            seenIds.add(idKey);
            const gate=evaluateControlledWriteGate(sp.plan,entry.segment,entry.access,{
                pageWindow:options?.pageWindow,
                isTollSegment:entry.isTollSegment??null,
                roadTollFlags:entry.roadTollFlags??null
            });
            segmentGates.push({segmentId:segId,gate});
            if(!gate.allowed)blockers.push(...gate.blockers);
            if(Array.isArray(sp.plan?.candidateRestrictions))allCandidateArrays.push(sp.plan.candidateRestrictions);
        }
        if(Array.isArray(batchPlan.blockers))blockers.push(...batchPlan.blockers);
        let safe12=null;
        if(allCandidateArrays.length===segmentEntries.length){
            const nonEmpty=allCandidateArrays.filter(arr=>arr.length>0);
            safe12=nonEmpty.length?countSafe12Operation(nonEmpty):
                {restrictions:0,timeFrames:0,overLimit:false};
            if(!safe12||safe12.overLimit){
                blockers.push(safe12?.overLimit?"conversion_overbudget":"budget_unknown");
            }
        }else if(!blockers.length){
            blockers.push("preservation_unknown");
        }
        const uniqueBlockers=[...new Set(blockers)];
        const allowed=uniqueBlockers.length===0&&
            batchPlan.status==="CANDIDATE_COMPLETE"&&
            segmentGates.length===segmentEntries.length&&
            segmentGates.every(sg=>sg.gate.allowed)&&
            Boolean(safe12&&!safe12.overLimit);
        return {
            allowed,
            blockers:uniqueBlockers,
            segmentGates,
            safe12,
            totalRestrictions:safe12?.restrictions??null,
            totalFrames:safe12?.timeFrames??null,
            usesInternalMotorPreservation:Boolean(segmentGates.some(sg=>sg.gate.usesInternalMotorPreservation))
        };
    }
    // Phase 5A: controlled multi-segment pending write coordinator.
    // Delegates every write strictly to executeControlledSegmentWrite (the sole
    // updateSegment call site) and performs surgical inverse-order undo rollback
    // if any segment fails or post-write global SAFE12 verification fails.
    async function executeControlledBatchWrite(sdk,pageWindow,segmentTasks,options={}) {
        if(!Array.isArray(segmentTasks)||!segmentTasks.length){
            return {status:"ABORTED",reason:"preservation_unknown",verified:false,
                appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],failedSegmentId:null,mismatches:[]};
        }
        if(typeof sdk?.DataModel?.Segments?.getById!=="function"){
            return {status:"ABORTED",reason:"write_sdk_unavailable",verified:false,
                appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],failedSegmentId:null,mismatches:[]};
        }
        const seenIds=new Set();
        const payloadArrays=[];
        for(const task of segmentTasks){
            const idKey=task?.segmentId===undefined||task?.segmentId===null?null:String(task.segmentId);
            if(!idKey||seenIds.has(idKey)||!Array.isArray(task.expectedRestrictions)||task.baselineSnapshot===null){
                return {status:"ABORTED",reason:"preservation_unknown",verified:false,
                    appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],failedSegmentId:task?.segmentId??null,mismatches:[]};
            }
            seenIds.add(idKey);
            if(task.expectedRestrictions.length)payloadArrays.push(task.expectedRestrictions);
        }
        const preBudget=payloadArrays.length?countSafe12Operation(payloadArrays):
            {restrictions:0,timeFrames:0,overLimit:false};
        if(!preBudget||preBudget.overLimit){
            return {status:"ABORTED",reason:preBudget?.overLimit?"conversion_overbudget":"budget_unknown",
                verified:false,appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],failedSegmentId:null,mismatches:[]};
        }
        if(typeof options.checkFresh==="function"){
            const check=await options.checkFresh();
            if(check?.reason){
                return {status:"ABORTED",reason:check.reason,verified:false,
                    appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],failedSegmentId:null,mismatches:[]};
            }
        }
        // Phase 1: atomic pre-flight freshness & gate re-check across ALL segments before writing the first.
        const freshEntries=[];
        for(const task of segmentTasks){
            let fresh=null;
            try{fresh=await sdk.DataModel.Segments.getById({segmentId:task.segmentId});}catch(_){fresh=null;}
            const snap=restrictionSnapshot(fresh,true);
            if(!fresh||snap!==task.baselineSnapshot){
                return {status:"ABORTED",reason:"inspection_changed",verified:false,
                    appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],failedSegmentId:task.segmentId,mismatches:[]};
            }
            let freshIsToll=typeof task.isTollSegment==="boolean"?task.isTollSegment:null;
            if(typeof sdk?.DataModel?.Segments?.isTollSegment==="function"){
                try{
                    const v=await sdk.DataModel.Segments.isTollSegment({segmentId:task.segmentId});
                    if(typeof v==="boolean")freshIsToll=v;
                }catch(_){}
            }
            const freshRoadToll=task.roadTollFlags??readNativeSegmentTollFlags(pageWindow,task.segmentId);
            freshEntries.push({
                segment:fresh,access:task.access,
                isTollSegment:freshIsToll,roadTollFlags:freshRoadToll
            });
        }
        if(options.batchPlan){
            const gate=evaluateControlledBatchWriteGate(options.batchPlan,freshEntries,{pageWindow});
            if(!gate.allowed){
                return {status:"ABORTED",reason:gate.blockers[0]||"plan_blocked",verified:false,
                    appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],failedSegmentId:null,mismatches:[]};
            }
        }
        const manager=pageWindow?.W?.model?.actionManager;
        const applied=[];
        const rollbackAppliedInReverse=async()=>{
            if(!applied.length)return {allRolledBack:true,rolledBackCount:0,remainingAppliedIds:[]};
            if(typeof sdk?.Editing?.undo!=="function"){
                return {allRolledBack:false,rolledBackCount:0,remainingAppliedIds:applied.map(a=>a.segmentId)};
            }
            let rolledBackCount=0;
            for(let j=applied.length-1;j>=0;j--){
                const item=applied[j];
                try{
                    if(item.beforeActionCount!==null&&typeof manager?.getActions==="function"){
                        const now=manager.getActions()||[];
                        if(now.length!==item.beforeActionCount+1){
                            return {allRolledBack:false,rolledBackCount,
                                remainingAppliedIds:applied.slice(0,j+1).map(a=>a.segmentId)};
                        }
                        const last=now[now.length-1];
                        const subs=last?.subActions||[];
                        if(last?.constructor?.name!=="UpdateSegmentsRestrictions"||
                           !subs.some(s=>String(s?.object?.getID?.()??s?.object?.attributes?.id)===String(item.segmentId))){
                            return {allRolledBack:false,rolledBackCount,
                                remainingAppliedIds:applied.slice(0,j+1).map(a=>a.segmentId)};
                        }
                        await sdk.Editing.undo();
                    }else{
                        const cur=await sdk.DataModel.Segments.getById({segmentId:item.segmentId});
                        if(restrictionSnapshot(cur,true)===item.baselineSnapshot){
                            return {allRolledBack:false,rolledBackCount,
                                remainingAppliedIds:applied.slice(0,j+1).map(a=>a.segmentId)};
                        }
                        await sdk.Editing.undo();
                    }
                    const afterUndo=await sdk.DataModel.Segments.getById({segmentId:item.segmentId});
                    if(restrictionSnapshot(afterUndo,true)!==item.baselineSnapshot){
                        return {allRolledBack:false,rolledBackCount,
                            remainingAppliedIds:applied.slice(0,j+1).map(a=>a.segmentId)};
                    }
                    rolledBackCount++;
                }catch(_){
                    return {allRolledBack:false,rolledBackCount,
                        remainingAppliedIds:applied.slice(0,j+1).map(a=>a.segmentId)};
                }
            }
            return {allRolledBack:true,rolledBackCount,remainingAppliedIds:[]};
        };
        let preservedInternalMotors=false;
        for(let i=0;i<segmentTasks.length;i++){
            const task=segmentTasks[i];
            const entry=freshEntries[i];
            const beforeActionCount=typeof manager?.getActions==="function"?manager.getActions().length:null;
            const outcome=await executeControlledSegmentWrite(
                sdk,pageWindow,task.segmentId,task.expectedRestrictions,task.baselineSnapshot,
                {
                    plan:task.plan,access:task.access,
                    isTollSegment:entry.isTollSegment,roadTollFlags:entry.roadTollFlags,
                    internalMotorSpecs:task.internalMotorSpecs
                }
            );
            if(outcome.status==="APPLIED_PENDING"){
                applied.push({segmentId:task.segmentId,baselineSnapshot:task.baselineSnapshot,beforeActionCount});
                if(outcome.preservedInternalMotors)preservedInternalMotors=true;
                continue;
            }
            if(outcome.status==="MISMATCH_MANUAL_UNDO"){
                return {
                    status:"PARTIAL_MANUAL_UNDO",verified:false,
                    reason:outcome.reason||"write_manual_undo",
                    appliedCount:applied.length,rolledBackCount:0,
                    appliedSegmentIds:applied.map(a=>a.segmentId),
                    remainingAppliedIds:[...applied.map(a=>a.segmentId),task.segmentId],
                    failedSegmentId:task.segmentId,mismatches:outcome.mismatches||[]
                };
            }
            if(!applied.length){
                return {
                    status:outcome.status==="ABORTED"?"ABORTED":"ROLLED_BACK_ALL",
                    verified:false,reason:outcome.reason||"update_failed",
                    appliedCount:0,rolledBackCount:0,appliedSegmentIds:[],
                    remainingAppliedIds:[],failedSegmentId:task.segmentId,
                    mismatches:outcome.mismatches||[]
                };
            }
            const rb=await rollbackAppliedInReverse();
            return {
                status:rb.allRolledBack?"ROLLED_BACK_ALL":"PARTIAL_MANUAL_UNDO",
                verified:false,reason:outcome.reason||"update_failed",
                appliedCount:rb.allRolledBack?0:rb.remainingAppliedIds.length,
                rolledBackCount:rb.rolledBackCount,
                appliedSegmentIds:rb.remainingAppliedIds,
                remainingAppliedIds:rb.remainingAppliedIds,
                failedSegmentId:task.segmentId,
                mismatches:outcome.mismatches||[]
            };
        }
        // Final global SAFE12 post-write verification across all applied segments.
        const actualArrays=[];
        for(const task of segmentTasks){
            let afterSeg=null;
            try{afterSeg=await sdk.DataModel.Segments.getById({segmentId:task.segmentId});}catch(_){afterSeg=null;}
            if(!afterSeg||!Array.isArray(afterSeg.restrictions)){
                const rb=await rollbackAppliedInReverse();
                return {
                    status:rb.allRolledBack?"ROLLED_BACK_ALL":"PARTIAL_MANUAL_UNDO",
                    verified:false,reason:"actual_unavailable",
                    appliedCount:rb.allRolledBack?0:rb.remainingAppliedIds.length,
                    rolledBackCount:rb.rolledBackCount,
                    appliedSegmentIds:rb.remainingAppliedIds,
                    remainingAppliedIds:rb.remainingAppliedIds,
                    failedSegmentId:task.segmentId,mismatches:["actual_unavailable"]
                };
            }
            if(afterSeg.restrictions.length)actualArrays.push(afterSeg.restrictions);
        }
        const postBudget=actualArrays.length?countSafe12Operation(actualArrays):
            {restrictions:0,timeFrames:0,overLimit:false};
        if(!postBudget||postBudget.overLimit){
            const rb=await rollbackAppliedInReverse();
            return {
                status:rb.allRolledBack?"ROLLED_BACK_ALL":"PARTIAL_MANUAL_UNDO",
                verified:false,reason:"safe12_exceeded",
                appliedCount:rb.allRolledBack?0:rb.remainingAppliedIds.length,
                rolledBackCount:rb.rolledBackCount,
                appliedSegmentIds:rb.remainingAppliedIds,
                remainingAppliedIds:rb.remainingAppliedIds,
                failedSegmentId:null,mismatches:["safe12_exceeded"]
            };
        }
        return {
            status:"APPLIED_PENDING",verified:true,
            appliedCount:applied.length,rolledBackCount:0,
            appliedSegmentIds:applied.map(a=>a.segmentId),
            totalRestrictions:postBudget.restrictions,
            totalFrames:postBudget.timeFrames,
            preservedInternalMotors,
            mismatches:[]
        };
    }
    async function readSingleSegmentContext(sdk,pageWindow,segmentId) {
        const segment = await sdk.DataModel.Segments.getById({segmentId});
        if (!segment) return null;
        let address = null;
        try { address = await sdk.DataModel.Segments.getAddress({segmentId:segment.id}); } catch (_) {}
        const country=countryIdentity(address);
        const streetName=typeof address?.street?.name==="string"?address.street.name.trim():"";
        const cityName=typeof address?.city?.name==="string"?address.city.name.trim():"";
        const streetCity=[streetName,cityName].filter(Boolean).join(", ");
        let hasPermissions=null,isTollSegment=null,isRoadTypeDrivable=null;
        if(typeof sdk?.DataModel?.Segments?.hasPermissions==="function"){
            try{
                const value=await sdk.DataModel.Segments.hasPermissions({segmentId:segment.id});
                if(typeof value==="boolean")hasPermissions=value;
            }catch(_){}
        }
        if(typeof sdk?.DataModel?.Segments?.isTollSegment==="function"){
            try{
                const value=await sdk.DataModel.Segments.isTollSegment({segmentId:segment.id});
                if(typeof value==="boolean")isTollSegment=value;
            }catch(_){}
        }
        if(typeof sdk?.DataModel?.Segments?.isRoadTypeDrivable==="function"&&
           segment.roadType!==undefined&&segment.roadType!==null){
            try{
                const value=await sdk.DataModel.Segments.isRoadTypeDrivable({roadType:segment.roadType});
                if(typeof value==="boolean")isRoadTypeDrivable=value;
            }catch(_){}
        }
        const roadTollFlags=readNativeSegmentTollFlags(pageWindow,segment.id);
        return {segment,country,streetCity,access:{hasPermissions,isRoadTypeDrivable},isTollSegment,roadTollFlags};
    }
    async function readContext(sdk,pageWindow=null) {
        const sel = await sdk.Editing.getSelection();
        if (!Array.isArray(sel?.ids) || !sel.ids.length || !String(sel.objectType || "").toLowerCase().includes("segment")) return null;
        const ids = [...new Set(sel.ids)];
        if (ids.length > MAX_DRAFT_TIME_FRAMES) {
            return {
                overSafe12Selection:true,selectedCount:ids.length,selectedIds:ids,
                isMultiSegment:true,segment:null,segments:[],
                country:null,permits:null,access:null,isTollSegment:null,roadTollFlags:null,
                multiCountryMismatch:false
            };
        }
        const entries = await Promise.all(ids.map(id=>readSingleSegmentContext(sdk,pageWindow,id)));
        if (entries.some(e=>!e)) return null;
        const first = entries[0];
        let country = first.country;
        let multiCountryMismatch = false;
        if (entries.length > 1) {
            const firstId = first.country ? String(first.country.id) : null;
            for (let i = 1; i < entries.length; i++) {
                const c = entries[i].country;
                const cId = c ? String(c.id) : null;
                if (cId !== firstId) {
                    multiCountryMismatch = true;
                    country = null;
                    break;
                }
            }
        }
        const permits = multiCountryMismatch ? null : await readPermits(sdk,country);
        return {
            segment:first.segment,
            country,
            permits,
            access:first.access,
            isTollSegment:first.isTollSegment,
            roadTollFlags:first.roadTollFlags,
            segments:entries,
            selectedIds:ids,
            selectedCount:entries.length,
            isMultiSegment:entries.length>1,
            overSafe12Selection:false,
            multiCountryMismatch
        };
    }
    // Phase 5C: Local presets (rtmgr:, FORMAT=5) 100% compatible with stable v3.2.0.
    // All storage writes happen ONLY on explicit user gestures; never auto-save.
    function segmentSourceDirection(segment) {
        if (segment?.isTwoWay === true) return PRESET_DIR.TWO_WAY;
        if (segment?.isAtoB === true && segment?.isBtoA !== true) return PRESET_DIR.A_TO_B;
        if (segment?.isBtoA === true && segment?.isAtoB !== true) return PRESET_DIR.B_TO_A;
        return PRESET_DIR.UNKNOWN;
    }
    function invertRestrictionDirection(direction) {
        return direction === "FWD" ? "REV" : direction === "REV" ? "FWD" : direction;
    }
    function shouldInvertPresetDirection(originalDir, targetDir) {
        return (originalDir === PRESET_DIR.A_TO_B && targetDir === PRESET_DIR.B_TO_A) ||
            (originalDir === PRESET_DIR.B_TO_A && targetDir === PRESET_DIR.A_TO_B);
    }
    function restrictionHasMotorcycle(restriction) {
        const rules = restriction?.vehicleRules || restriction?.driveProfiles || {};
        return Object.values(rules).some(group =>
            Array.isArray(group) && group.some(rule =>
                Array.isArray(rule?.vehicleTypes) && rule.vehicleTypes.includes("MOTORCYCLE")));
    }
    function normalizePresetMotorItem(item) {
        const rawThreshold = item?.capacityThreshold;
        const threshold = rawThreshold === undefined || rawThreshold === null || Number.isNaN(Number(rawThreshold)) ?
            null : Number(rawThreshold);
        return {
            vehicleType: item?.vehicleType ?? "MOTORCYCLE",
            engineType: item?.engineType ?? null,
            operator: item?.operator ?? null,
            capacityThreshold: threshold
        };
    }
    function presetMotorConditionsFromRawJson(raw) {
        if (!raw || typeof raw !== "object") return [];
        const profiles = raw.driveProfiles ?? raw.vehicleRules ?? {};
        const blocked = Array.isArray(profiles.BLOCKED) ? profiles.BLOCKED : [];
        return blocked.flatMap(p => (Array.isArray(p?.engineCapacities) ? p.engineCapacities : []).map(normalizePresetMotorItem))
            .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    }
    function normalizePresetRestrictionData(source) {
        if (!source || typeof source !== "object" || Array.isArray(source)) {
            throw Error("preset_corrupt_error");
        }
        const direction = source.direction;
        const defaultType = source.defaultType;
        const laneScope = source.laneScope ?? source.disposition;
        if (!["FWD", "REV", "BOTH"].includes(direction)) throw Error("preset_corrupt_error");
        if (!["BLOCKED", "FREE", "TOLL"].includes(defaultType)) throw Error("preset_corrupt_error");
        if (!Object.values(LANE_SCOPE_CANDIDATES).includes(laneScope)) throw Error("preset_corrupt_error");
        const laneType = source.laneType ?? null;
        if (laneType !== null && !SDK_LANE_TYPES.includes(laneType)) throw Error("serializer_special_lane");
        const sourceRules = source.vehicleRules ?? source.driveProfiles ?? {};
        if (!sourceRules || typeof sourceRules !== "object" || Array.isArray(sourceRules)) {
            throw Error("preset_corrupt_error");
        }
        const vehicleRules = {};
        for (const [group, list] of Object.entries(sourceRules)) {
            if (!["FREE", "BLOCKED"].includes(group) || !Array.isArray(list)) {
                throw Error("preset_corrupt_error");
            }
            if (!list.length) continue;
            vehicleRules[group] = list.map(rule => {
                if (!rule || typeof rule !== "object" || Array.isArray(rule)) throw Error("preset_corrupt_error");
                const minPassengers = rule.minPassengers ?? rule.numPassengers ?? 0;
                if (!SDK_MIN_PASSENGERS.includes(minPassengers)) throw Error("serializer_occupancy_out_of_range");
                const subscriptions = Array.isArray(rule.subscriptions) ?
                    rule.subscriptions.filter(s => typeof s === "string" && s.trim()) : [];
                const vehicleTypes = Array.isArray(rule.vehicleTypes) ?
                    rule.vehicleTypes.filter(t => typeof t === "string" && t.trim()) : [];
                if (!vehicleTypes.length) throw Error("preset_corrupt_error");
                const plate = rule.licensePlateRule ?? rule.licensePlateNumber ?? null;
                return {
                    licensePlateRule: plate === "" ? null : plate,
                    minPassengers,
                    subscriptions: [...subscriptions],
                    vehicleTypes: [...vehicleTypes]
                };
            });
        }
        if (!Array.isArray(source.timeFrames) || !source.timeFrames.length) {
            throw Error("preset_corrupt_error");
        }
        const timeFrames = source.timeFrames.map(f => {
            if (!f || typeof f !== "object" || Array.isArray(f)) throw Error("preset_corrupt_error");
            const startDate = f.startDate ?? null;
            const endDate = f.endDate ?? null;
            if ((startDate && !isScheduleDate(startDate)) || (endDate && !isScheduleDate(endDate)) ||
                (startDate && endDate && startDate > endDate)) throw Error("preset_corrupt_error");
            const fromTime = f.fromTime ?? null;
            const toTime = f.toTime ?? null;
            if ((fromTime === null) !== (toTime === null)) throw Error("preset_corrupt_error");
            if (fromTime !== null && (!isScheduleTime(fromTime) || !isScheduleTime(toTime) || fromTime === toTime)) {
                throw Error("preset_corrupt_error");
            }
            const weekdays = Array.isArray(f.weekdays) ? [...f.weekdays] : null;
            if (weekdays && (!weekdays.length || weekdays.some(d => !WEEKDAYS.includes(d)))) {
                throw Error("preset_corrupt_error");
            }
            return {
                dayAlternation: f.dayAlternation ?? f.daysOfMonth ?? null,
                endDate,
                fromTime,
                repeatYearly: f.repeatYearly ?? null,
                startDate,
                timeZone: f.timeZone ?? null,
                toTime,
                weekdays
            };
        });
        return {
            defaultType,
            description: source.description ?? null,
            direction,
            laneScope,
            laneType,
            timeFrames,
            vehicleRules
        };
    }
    function normalizeStoredPreset(value) {
        const isOldArray = Array.isArray(value);
        if (!isOldArray && (!value || typeof value !== "object" || !Array.isArray(value.restrictions))) {
            throw Error("preset_corrupt_error");
        }
        const rs = isOldArray ? value : value.restrictions;
        if (!rs.length) throw Error("preset_corrupt_error");
        const restrictions = rs.map(normalizePresetRestrictionData);
        const budget = countSafe12Operation([restrictions]);
        if (!budget || budget.overLimit) throw Error("conversion_overbudget");
        const source = isOldArray ? PRESET_DIR.UNKNOWN : value.sourceDirection;
        const hasDirection = !isOldArray && Object.values(PRESET_DIR).includes(source) && !value.legacy;
        const raw = !isOldArray && Array.isArray(value.rawRestrictions) && value.rawRestrictions.length === restrictions.length ?
            JSON.parse(JSON.stringify(value.rawRestrictions)) : null;
        const captured = !isOldArray && value.motorcycleDataCaptured === true && raw !== null;
        let engines = captured ? raw.map(presetMotorConditionsFromRawJson) :
            (!isOldArray && Array.isArray(value.motorcycleConditions) && value.motorcycleConditions.length === restrictions.length ?
                value.motorcycleConditions.map(list => (Array.isArray(list) ? list.map(normalizePresetMotorItem) : [])) :
                restrictions.map(() => []));
        if (captured && Array.isArray(value.motorcycleConditions) && value.motorcycleConditions.length === restrictions.length) {
            for (let i = 0; i < engines.length; i++) {
                const supplied = (Array.isArray(value.motorcycleConditions[i]) ? value.motorcycleConditions[i] : [])
                    .map(normalizePresetMotorItem)
                    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
                if (JSON.stringify(supplied) !== JSON.stringify(engines[i])) {
                    throw Error("preset_moto_missing_data");
                }
            }
        }
        const hasMotorcycle = restrictions.some(restrictionHasMotorcycle);
        return {
            formatVersion: PRESET_FORMAT_VERSION,
            sourceDirection: hasDirection ? source : PRESET_DIR.UNKNOWN,
            sourceDirectionLabel: !isOldArray && typeof value.sourceDirectionLabel === "string" ? value.sourceDirectionLabel : "",
            legacy: !hasDirection,
            restrictions,
            rawRestrictions: raw,
            motorcycleDataCaptured: captured,
            motorcycleConditions: engines,
            calendarId: !isOldArray && typeof value.calendarId === "string" && value.calendarId.trim() ? value.calendarId : null,
            hasMotorcycle
        };
    }
    function isValidPresetName(name) {
        if (typeof name !== "string") return false;
        const trimmed = name.trim();
        return trimmed.length > 0 && trimmed !== "*Clipboard*";
    }
    function listLocalPresets(storage) {
        if (!storage || typeof storage.length !== "number" || typeof storage.key !== "function") {
            if (storage && typeof storage === "object") {
                return Object.keys(storage)
                    .filter(k => k.startsWith(PRESET_STORAGE_PREFIX))
                    .map(k => k.slice(PRESET_STORAGE_PREFIX.length))
                    .sort((a, b) => a.localeCompare(b));
            }
            return [];
        }
        const out = [];
        for (let i = 0; i < storage.length; i++) {
            const k = storage.key(i);
            if (typeof k === "string" && k.startsWith(PRESET_STORAGE_PREFIX)) {
                out.push(k.slice(PRESET_STORAGE_PREFIX.length));
            }
        }
        return out.sort((a, b) => a.localeCompare(b));
    }
    function readLocalPreset(storage, name) {
        if (!storage || typeof storage.getItem !== "function" || !isValidPresetName(name)) return null;
        try {
            const raw = storage.getItem(PRESET_STORAGE_PREFIX + name.trim());
            return raw === null ? null : JSON.parse(raw);
        } catch (_) {
            return null;
        }
    }
    function writeLocalPreset(storage, name, presetData) {
        if (!storage || typeof storage.setItem !== "function") throw Error("preset_storage_unavailable");
        if (!isValidPresetName(name)) throw Error("preset_invalid_name");
        const cleanName = name.trim();
        normalizeStoredPreset(presetData); // Validate before persisting.
        storage.setItem(PRESET_STORAGE_PREFIX + cleanName, JSON.stringify(presetData));
        return cleanName;
    }
    function deleteLocalPreset(storage, name) {
        if (!storage || typeof storage.removeItem !== "function") throw Error("preset_storage_unavailable");
        if (!isValidPresetName(name)) throw Error("preset_invalid_name");
        storage.removeItem(PRESET_STORAGE_PREFIX + name.trim());
    }
    function renameLocalPreset(storage, oldName, newName) {
        if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function" ||
            typeof storage.removeItem !== "function") throw Error("preset_storage_unavailable");
        if (!isValidPresetName(oldName) || !isValidPresetName(newName)) throw Error("preset_invalid_name");
        const from = oldName.trim(), to = newName.trim();
        const existing = readLocalPreset(storage, from);
        if (!existing) throw Error("preset_corrupt_error");
        normalizeStoredPreset(existing);
        if (from === to) return to;
        storage.setItem(PRESET_STORAGE_PREFIX + to, JSON.stringify(existing));
        storage.removeItem(PRESET_STORAGE_PREFIX + from);
        return to;
    }
    function buildPresetFromSegment(segment, pageWindow = null, options = {}) {
        const rows = segment?.restrictions;
        if (!Array.isArray(rows) || !rows.length) throw Error("preset_empty_segment");
        const engineChecks = options?.engineChecks ?? (pageWindow ? captureInternalMotorPreservation(pageWindow, segment) : null);
        const restrictions = [];
        const rawRestrictions = [];
        const motorcycleConditions = [];
        let allRawCaptured = true;
        const internalRows = pageWindow ? internalSegmentRestrictions(pageWindow, segment.id) : null;
        for (let i = 0; i < rows.length; i++) {
            const desc = Object.getOwnPropertyDescriptor(rows, i);
            const native = desc && "value" in desc ? desc.value : undefined;
            const check = engineChecks?.get ? engineChecks.get(i + 1) : (engineChecks?.[i + 1] ?? null);
            const rt = serializeExistingRestrictionForSdk(native, {
                engineCheck: check,
                preserveMotorsWithInternal: true
            });
            if (rt.status !== "CANDIDATE_READY" || !rt.candidateData) {
                throw Error(rt.blockers[0] || "preservation_unknown");
            }
            restrictions.push(rt.candidateData);
            let rawJson = rt.internalMotorSpec?.rawJson ? JSON.parse(JSON.stringify(rt.internalMotorSpec.rawJson)) : null;
            if (!rawJson && Array.isArray(internalRows) && internalRows.length === rows.length &&
                typeof internalRows[i]?.toJSON === "function") {
                try { rawJson = JSON.parse(JSON.stringify(internalRows[i].toJSON())); } catch (_) { rawJson = null; }
            }
            if (rawJson) {
                rawRestrictions.push(rawJson);
                motorcycleConditions.push(presetMotorConditionsFromRawJson(rawJson));
            } else {
                allRawCaptured = false;
                rawRestrictions.push(null);
                motorcycleConditions.push([]);
            }
        }
        const hasMoto = restrictions.some(restrictionHasMotorcycle);
        if (hasMoto && !allRawCaptured) {
            throw Error("preset_moto_missing_data");
        }
        const budget = countSafe12Operation([restrictions]);
        if (!budget || budget.overLimit) throw Error("conversion_overbudget");
        const srcDir = segmentSourceDirection(segment);
        const dirLabels = { A_TO_B:"A→B", B_TO_A:"B→A", TWO_WAY:"doppio senso", UNKNOWN:"direzione sconosciuta" };
        return {
            formatVersion: PRESET_FORMAT_VERSION,
            legacy: false,
            sourceDirection: srcDir,
            sourceDirectionLabel: dirLabels[srcDir] || dirLabels.UNKNOWN,
            motorcycleDataCaptured: allRawCaptured,
            restrictions,
            rawRestrictions: allRawCaptured ? rawRestrictions : null,
            motorcycleConditions,
            calendarId: typeof options?.preserveCalendarId === "string" ? options.preserveCalendarId : null
        };
    }
    function buildPresetFromSingleRestriction(segment, restrictionIndex, pageWindow = null, options = {}) {
        const rows = segment?.restrictions;
        if (!Array.isArray(rows) || restrictionIndex < 1 || restrictionIndex > rows.length) {
            throw Error("preset_empty_segment");
        }
        const i = restrictionIndex - 1;
        const desc = Object.getOwnPropertyDescriptor(rows, i);
        const native = desc && "value" in desc ? desc.value : undefined;
        const engineChecks = options?.engineChecks ?? (pageWindow ? captureInternalMotorPreservation(pageWindow, segment) : null);
        const check = engineChecks?.get ? engineChecks.get(restrictionIndex) : (engineChecks?.[restrictionIndex] ?? null);
        const rt = serializeExistingRestrictionForSdk(native, {
            engineCheck: check,
            preserveMotorsWithInternal: true
        });
        if (rt.status !== "CANDIDATE_READY" || !rt.candidateData) {
            throw Error(rt.blockers[0] || "preservation_unknown");
        }
        const internalRows = pageWindow ? internalSegmentRestrictions(pageWindow, segment.id) : null;
        let rawJson = rt.internalMotorSpec?.rawJson ? JSON.parse(JSON.stringify(rt.internalMotorSpec.rawJson)) : null;
        if (!rawJson && Array.isArray(internalRows) && internalRows.length === rows.length &&
            typeof internalRows[i]?.toJSON === "function") {
            try { rawJson = JSON.parse(JSON.stringify(internalRows[i].toJSON())); } catch (_) { rawJson = null; }
        }
        const restrictions = [rt.candidateData];
        const hasMoto = restrictionHasMotorcycle(rt.candidateData);
        if (hasMoto && !rawJson) throw Error("preset_moto_missing_data");
        const srcDir = segmentSourceDirection(segment);
        const dirLabels = { A_TO_B:"A→B", B_TO_A:"B→A", TWO_WAY:"doppio senso", UNKNOWN:"direzione sconosciuta" };
        return {
            formatVersion: PRESET_FORMAT_VERSION,
            legacy: false,
            sourceDirection: srcDir,
            sourceDirectionLabel: dirLabels[srcDir] || dirLabels.UNKNOWN,
            motorcycleDataCaptured: Boolean(rawJson),
            restrictions,
            rawRestrictions: rawJson ? [rawJson] : null,
            motorcycleConditions: [rawJson ? presetMotorConditionsFromRawJson(rawJson) : []],
            calendarId: null
        };
    }
    function buildPresetFromCandidateRestrictions(candidateRestrictions, internalMotorSpecs, sourceSegment, options = {}) {
        if (!Array.isArray(candidateRestrictions) || !candidateRestrictions.length) {
            throw Error("preset_corrupt_error");
        }
        const restrictions = candidateRestrictions.map(normalizePresetRestrictionData);
        const budget = countSafe12Operation([restrictions]);
        if (!budget || budget.overLimit) throw Error("conversion_overbudget");
        const specs = Array.isArray(internalMotorSpecs) && internalMotorSpecs.length === restrictions.length ?
            internalMotorSpecs : restrictions.map(() => null);
        const motorcycleConditions = specs.map(spec => {
            if (!spec) return [];
            if (Array.isArray(spec.engineCapacities)) return spec.engineCapacities.map(normalizePresetMotorItem);
            if (spec.rawJson) return presetMotorConditionsFromRawJson(spec.rawJson);
            return [];
        });
        const hasMoto = restrictions.some(restrictionHasMotorcycle);
        const allRaw = specs.every(spec => !spec || (spec.rawJson && typeof spec.rawJson === "object"));
        const rawRestrictions = specs.some(s => s?.rawJson) && allRaw ?
            specs.map(s => (s?.rawJson ? JSON.parse(JSON.stringify(s.rawJson)) : null)) : null;
        const srcDir = segmentSourceDirection(sourceSegment);
        const dirLabels = { A_TO_B:"A→B", B_TO_A:"B→A", TWO_WAY:"doppio senso", UNKNOWN:"direzione sconosciuta" };
        return {
            formatVersion: PRESET_FORMAT_VERSION,
            legacy: false,
            sourceDirection: srcDir,
            sourceDirectionLabel: dirLabels[srcDir] || dirLabels.UNKNOWN,
            motorcycleDataCaptured: Boolean(!hasMoto || rawRestrictions || motorcycleConditions.every(m => !m.length) || motorcycleConditions.some(m => m.length)),
            restrictions,
            rawRestrictions,
            motorcycleConditions,
            calendarId: typeof options?.preserveCalendarId === "string" ? options.preserveCalendarId : null
        };
    }
    function presetRowsConflictWithExisting(segment, proposedRows) {
        const listed = listExistingRestrictions(segment);
        if (!listed.available) return { blocked:true, reason:"conflict_gate_unknown" };
        if (!listed.entries.length) return { blocked:false, reason:null };
        const dirSet = v => v === "BOTH" ? ["FWD", "REV"] : (v === "FWD" || v === "REV" ? [v] : null);
        const framesOverlap = (a, b) => {
            if (a.reviewRequired || crossesMidnight(a) || crossesMidnight(b)) return true;
            if ((a.endDate && b.startDate && a.endDate < b.startDate) ||
                (b.endDate && a.startDate && b.endDate < a.startDate)) return false;
            const aDays = Array.isArray(a.weekdays) ? a.weekdays : null;
            const bDays = Array.isArray(b.weekdays) ? b.weekdays : null;
            if (!aDays || !bDays) return true;
            if (!aDays.some(d => bDays.includes(d))) return false;
            if (a.fromTime === null || b.fromTime === null) return true;
            if (a.fromTime === b.toTime || b.fromTime === a.toTime) return true;
            return a.fromTime < b.toTime && b.fromTime < a.toTime;
        };
        for (const entry of listed.entries) {
            const leftDir = dirSet(entry.direction);
            if (!leftDir || !entry.laneScope || !entry.framesKnown || !entry.frames.length) {
                return { blocked:true, reason:"preset_conflict_blocked" };
            }
            for (const prop of proposedRows) {
                const rightDir = dirSet(prop.direction);
                if (!rightDir) return { blocked:true, reason:"preset_conflict_blocked" };
                if (!leftDir.some(d => rightDir.includes(d))) continue;
                if (entry.laneScope !== "WHOLE_SEGMENT" && prop.laneScope !== "WHOLE_SEGMENT" &&
                    entry.laneScope !== prop.laneScope) continue;
                for (const ef of entry.frames) {
                    for (const pf of prop.timeFrames) {
                        if (framesOverlap(ef, pf)) return { blocked:true, reason:"preset_conflict_blocked" };
                    }
                }
            }
        }
        return { blocked:false, reason:null };
    }
    // Phase 5C: build a controlled single- or multi-segment Before/After plan for applying
    // a local rtmgr: preset without overwriting existing restrictions (fail-closed on conflicts,
    // missing permissions, incompatible TOLL road flag, or global SAFE12 overflow).
    function buildPresetApplyPlan(rawPreset, segmentEntries, options = {}) {
        if (!Array.isArray(segmentEntries) || !segmentEntries.length) {
            return {
                status:"BLOCKED",preset:null,segmentPlans:[],safe12:null,
                anyInverted:false,usesInternalMotorPreservation:false,
                blockers:["preservation_unknown"],saveAllowed:false,verified:false
            };
        }
        let preset;
        try { preset = normalizeStoredPreset(rawPreset); } catch (err) {
            return {
                status:"BLOCKED",preset:null,segmentPlans:[],safe12:null,
                anyInverted:false,usesInternalMotorPreservation:false,
                blockers:[err?.message || "preset_corrupt_error"],saveAllowed:false,verified:false
            };
        }
        const lookupChecks = segmentId => {
            const map = options?.engineChecksBySegment;
            if (!map || segmentId === undefined || segmentId === null) return null;
            if (typeof map.get === "function") return map.get(segmentId) ?? map.get(String(segmentId)) ?? null;
            return map[segmentId] ?? map[String(segmentId)] ?? null;
        };
        const globalBlockers = [];
        let expandedCalendarFrames = null;
        if (options?.calendar) {
            try {
                expandedCalendarFrames = expandCalendarFrames(options.calendar);
            } catch (err) {
                globalBlockers.push(err?.message === "conversion_overbudget" ? "conversion_overbudget" : "cal_invalid_error");
            }
        }
        const hasPresetMotoConds = preset.motorcycleConditions.some(list => Array.isArray(list) && list.length > 0);
        if (preset.hasMotorcycle && !preset.motorcycleDataCaptured && !hasPresetMotoConds) {
            globalBlockers.push("preset_moto_missing_data");
        }
        const segmentPlans = [];
        let anyInverted = false;
        for (const entry of segmentEntries) {
            const seg = entry?.segment;
            const segBlockers = [...globalBlockers];
            const eligibility = inspectSegmentEligibility(seg, entry?.access);
            if (eligibility.hasAnyPermission === false) segBlockers.push("conversion_no_permission");
            if (eligibility.drivable === false) segBlockers.push("conversion_non_drivable");
            const targetDir = segmentSourceDirection(seg);
            const invert = shouldInvertPresetDirection(preset.sourceDirection, targetDir);
            if (invert) anyInverted = true;
            const allowedDirs = availableDirections(seg);
            const baseItems = preset.restrictions.map((r, idx) => {
                const clone = JSON.parse(JSON.stringify(r));
                if (invert) clone.direction = invertRestrictionDirection(clone.direction);
                const conds = preset.motorcycleConditions[idx] || [];
                const rawJson = preset.rawRestrictions?.[idx] ? JSON.parse(JSON.stringify(preset.rawRestrictions[idx])) : null;
                if (rawJson && invert) rawJson.direction = clone.direction;
                let motorSpec = null;
                if (conds.length) {
                    const capacities = conds.map(c => {
                        const out = {
                            vehicleType: c.vehicleType || "MOTORCYCLE",
                            engineType: c.engineType,
                            operator: c.operator
                        };
                        if (c.operator !== "ANY" && c.capacityThreshold !== null) {
                            out.capacityThreshold = c.capacityThreshold;
                        }
                        return out;
                    });
                    const stamp = motorStampFromCapacities(capacities);
                    motorSpec = rawJson ? { rawJson, motorStamp: stamp, count: conds.length } :
                        { engineCapacities: capacities, motorStamp: stamp, count: conds.length };
                }
                return { row: clone, motorSpec };
            });
            let finalItems = baseItems;
            if (expandedCalendarFrames) {
                const seenTpl = new Set();
                const templates = baseItems.filter(item => {
                    const copyRow = JSON.parse(JSON.stringify(item.row));
                    delete copyRow.timeFrames;
                    const key = JSON.stringify({ copyRow, stamp: item.motorSpec?.motorStamp || null });
                    if (seenTpl.has(key)) return false;
                    seenTpl.add(key);
                    return true;
                });
                if (templates.length * expandedCalendarFrames.length > MAX_DRAFT_TIME_FRAMES) {
                    segBlockers.push("conversion_overbudget");
                    finalItems = [];
                } else {
                    finalItems = templates.flatMap(tpl => expandedCalendarFrames.map(frame => ({
                        row: { ...JSON.parse(JSON.stringify(tpl.row)), timeFrames: [JSON.parse(JSON.stringify(frame))] },
                        motorSpec: tpl.motorSpec ? JSON.parse(JSON.stringify(tpl.motorSpec)) : null
                    })));
                }
            }
            const proposedRows = finalItems.map(i => i.row);
            const proposedMotorSpecs = finalItems.map(i => i.motorSpec);
            if (proposedRows.some(r => !allowedDirs.includes(r.direction))) {
                segBlockers.push("preset_direction_unavailable");
            }
            const conflict = presetRowsConflictWithExisting(seg, proposedRows);
            if (conflict.blocked) segBlockers.push(conflict.reason || "preset_conflict_blocked");
            if (proposedRows.some(r => r.defaultType === "TOLL")) {
                const tollCompat = checkTollRoadCompatibility(
                    seg, entry?.isTollSegment ?? null, entry?.roadTollFlags ?? null,
                    { editingExistingToll:false }
                );
                if (!tollCompat.compatible && tollCompat.blocker) segBlockers.push(tollCompat.blocker);
            }
            const rows = seg?.restrictions;
            let retained = null;
            if (!Array.isArray(rows)) {
                segBlockers.push("preservation_unknown");
            } else {
                const segEngineChecks = entry?.engineChecks ?? lookupChecks(seg?.id);
                retained = [];
                for (let idx = 0; idx < rows.length; idx++) {
                    const desc = Object.getOwnPropertyDescriptor(rows, idx);
                    const native = desc && "value" in desc ? desc.value : undefined;
                    const check = segEngineChecks?.get ? segEngineChecks.get(idx + 1) : (segEngineChecks?.[idx + 1] ?? null);
                    const rt = serializeExistingRestrictionForSdk(native, {
                        engineCheck: check,
                        preserveMotorsWithInternal: true
                    });
                    retained.push({ index: idx + 1, action: "RETAIN", ...rt });
                    if (rt.status !== "CANDIDATE_READY") segBlockers.push(...rt.blockers);
                }
            }
            const allRetainedReady = Array.isArray(retained) && retained.every(r => r.status === "CANDIDATE_READY");
            const combined = allRetainedReady ? [...retained.map(r => r.candidateData), ...proposedRows] : null;
            const internalMotorSpecs = combined ? [
                ...retained.map(r => r.internalMotorSpec ?? null),
                ...proposedMotorSpecs
            ] : null;
            const segSafe12 = combined ? countSafe12Operation([combined]) : null;
            if (combined && (!segSafe12 || segSafe12.overLimit)) {
                segBlockers.push(segSafe12?.overLimit ? "conversion_overbudget" : "budget_unknown");
            }
            const uniqSegBlockers = [...new Set(segBlockers)];
            const segComplete = uniqSegBlockers.length === 0 && combined !== null;
            segmentPlans.push({
                segmentId: seg?.id ?? null,
                segment: seg,
                invert,
                plan: {
                    status: segComplete ? "CANDIDATE_COMPLETE" : "BLOCKED",
                    retained,
                    addition: {
                        status: "CANDIDATE_READY",
                        candidateRestrictions: proposedRows,
                        summary: {
                            restrictionCount: proposedRows.length,
                            defaultType: proposedRows.some(r => r.defaultType === "TOLL") ? "TOLL" : proposedRows[0]?.defaultType
                        },
                        blockers: [],
                        warnings: []
                    },
                    conflictGate: { blocked: conflict.blocked, reason: conflict.reason },
                    eligibility,
                    safe12: segSafe12,
                    candidateRestrictions: segComplete ? combined : null,
                    internalMotorSpecs: segComplete ? internalMotorSpecs : null,
                    usesInternalMotorPreservation: Boolean(segComplete && internalMotorSpecs?.some(Boolean)),
                    blockers: uniqSegBlockers,
                    saveAllowed: false,
                    verified: false
                }
            });
        }
        const allBlockers = segmentPlans.flatMap(sp => sp.plan.blockers);
        const allCandidates = segmentPlans.every(sp => Array.isArray(sp.plan.candidateRestrictions));
        let safe12 = null;
        if (allCandidates) {
            const nonEmpty = segmentPlans.map(sp => sp.plan.candidateRestrictions).filter(arr => arr.length > 0);
            safe12 = nonEmpty.length ? countSafe12Operation(nonEmpty) : { restrictions:0, timeFrames:0, overLimit:false };
            if (!safe12 || safe12.overLimit) {
                allBlockers.push(safe12?.overLimit ? "conversion_overbudget" : "budget_unknown");
            }
        }
        const uniqueBlockers = [...new Set(allBlockers)];
        const complete = uniqueBlockers.length === 0 && allCandidates &&
            segmentPlans.every(sp => sp.plan.status === "CANDIDATE_COMPLETE") &&
            Boolean(safe12 && !safe12.overLimit);
        return {
            status: complete ? "CANDIDATE_COMPLETE" : "BLOCKED",
            preset,
            segmentPlans,
            safe12,
            anyInverted,
            usesInternalMotorPreservation: Boolean(complete && segmentPlans.some(sp => sp.plan.usesInternalMotorPreservation)),
            blockers: uniqueBlockers,
            saveAllowed: false,
            verified: false
        };
    }
    // Phase 5D: Advanced calendars (rmcal:) 100% compatible with stable v3.2.0,
    // including Nager.Holidays public/regional holidays, custom exclusions, local
    // annual holidays, monthly/yearly/Easter recurrences, and assisted renewal.
    function calYmdUTC(year, month, day) {
        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    function calDateUTC(ymd) {
        const [y, m, d] = ymd.split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d));
    }
    function calAddDays(ymd, count) {
        const date = calDateUTC(ymd);
        date.setUTCDate(date.getUTCDate() + count);
        return calYmdUTC(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }
    function calDaysBetween(first, last) {
        return Math.round((calDateUTC(last) - calDateUTC(first)) / 86400000);
    }
    function calWeekdayAt(date) {
        return WEEKDAYS[(date.getUTCDay() + 6) % 7];
    }
    function calMinutes(time) {
        if (!isScheduleTime(time)) throw Error("cal_invalid_error");
        const [h, m] = time.split(":").map(Number);
        return h * 60 + m;
    }
    function calNthWeekdayDate(year, month, weekday, ordinal) {
        const target = WEEKDAYS.indexOf(weekday);
        const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const matches = [];
        for (let day = 1; day <= daysInMonth; day++) {
            const d = new Date(Date.UTC(year, month - 1, day));
            if ((d.getUTCDay() + 6) % 7 === target) matches.push(day);
        }
        const chosen = ordinal === -1 ? matches[matches.length - 1] : matches[ordinal - 1];
        return chosen ? calYmdUTC(year, month, chosen) : null;
    }
    function calShiftMonth(monthKey, amount) {
        const [year, month] = monthKey.split("-").map(Number);
        const total = year * 12 + (month - 1) + amount;
        return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
    }
    function calIsMonthlyRule(rule) {
        return rule?.kind === "monthly_nth_weekday" || rule?.kind === "monthly_day";
    }
    function calMonthlyRuleDate(rule, monthKey) {
        const [year, month] = monthKey.split("-").map(Number);
        if (rule.kind === "monthly_nth_weekday") {
            return calNthWeekdayDate(year, month, rule.weekday, rule.ordinal);
        }
        const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
        return rule.dayOfMonth <= daysInMonth ? calYmdUTC(year, month, rule.dayOfMonth) : null;
    }
    function calGregorianEaster(year) {
        const a = year % 19, b = Math.floor(year / 100), c = year % 100;
        const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4), k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const month = Math.floor((h + l - 7 * m + 114) / 31);
        const day = ((h + l - 7 * m + 114) % 31) + 1;
        return calYmdUTC(year, month, day);
    }
    function calSpecialDate(rule, year) {
        if (rule.kind === "nth_weekday") {
            return calNthWeekdayDate(year, rule.month, rule.weekday, rule.ordinal);
        }
        const easter = calGregorianEaster(year);
        return calAddDays(easter, rule.offsetDays || 0);
    }
    function calItalianHolidays(year) {
        const fixed = [[1,1],[1,6],[4,25],[5,1],[6,2],[8,15],[11,1],[12,8],[12,25],[12,26]];
        if (year >= 2026) fixed.push([10,4]);
        const dates = fixed.map(([m, d]) => calYmdUTC(year, m, d));
        const easter = calGregorianEaster(year);
        dates.push(easter, calAddDays(easter, 1));
        return dates;
    }
    function normalizeStoredCalendar(value) {
        if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("cal_invalid_error");
        const name = String(value.name || "").trim();
        if (!name || name.length > 90) throw Error("cal_invalid_error");
        const timeZone = String(value.timeZone || "").trim();
        try { new Intl.DateTimeFormat("en-US", { timeZone }); } catch (_) { throw Error("cal_invalid_error"); }
        const startDate = value.startDate || null;
        const endDate = value.endDate || null;
        if (Boolean(startDate) !== Boolean(endDate)) throw Error("cal_invalid_error");
        if (startDate && (!isScheduleDate(startDate) || !isScheduleDate(endDate) || startDate > endDate)) {
            throw Error("cal_invalid_error");
        }
        const repeatYearly = Boolean(value.repeatYearly);
        if (repeatYearly && !startDate) throw Error("cal_invalid_error");
        const legacyHolidayEnabled = Boolean(value.excludeNationalHolidays || value.holidaySnapshot);
        const holidaySelectionEnabled = typeof value.holidaySelectionEnabled === "boolean" ?
            value.holidaySelectionEnabled : legacyHolidayEnabled;
        const holidayCountry = holidaySelectionEnabled ? String(value.holidayCountry || "IT").trim().toUpperCase() : "";
        const holidayRegion = holidaySelectionEnabled ? String(value.holidayRegion || "").trim().toUpperCase() : "";
        const holidayLocality = String(value.holidayLocality || "").trim().slice(0, 90);
        if (holidayCountry && !/^[A-Z]{2}$/.test(holidayCountry)) throw Error("cal_invalid_error");
        if (holidayRegion && (!/^[A-Z]{2}-[A-Z0-9-]{1,12}$/.test(holidayRegion) || !holidayRegion.startsWith(holidayCountry + "-"))) {
            throw Error("cal_invalid_error");
        }
        const localAnnualInput = value.localAnnualHolidays ?? [];
        if (!Array.isArray(localAnnualInput) || localAnnualInput.length > MAX_LOCAL_ANNUAL_HOLIDAYS) throw Error("cal_invalid_error");
        const localAnnualHolidays = localAnnualInput.map(h => {
            const month = Number(h?.month), day = Number(h?.day);
            const hName = String(h?.name || "").trim().slice(0, 90);
            if (!hName || !Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 ||
                day < 1 || day > new Date(Date.UTC(2024, month, 0)).getUTCDate()) throw Error("cal_invalid_error");
            return { name: hName, month, day };
        });
        let holidaySnapshot = null;
        if (value.holidaySnapshot) {
            const rs = value.holidaySnapshot;
            if (typeof rs !== "object" || Array.isArray(rs) || !/^[A-Z]{2}$/.test(rs.country) ||
                typeof rs.region !== "string" || !Number.isInteger(rs.firstYear) || !Number.isInteger(rs.lastYear) ||
                rs.firstYear > rs.lastYear || !Array.isArray(rs.dates) || rs.dates.length > 1000) {
                throw Error("cal_invalid_error");
            }
            const dates = [...new Set(rs.dates)];
            if (dates.some(d => !isScheduleDate(d) || Number(d.slice(0,4)) < rs.firstYear || Number(d.slice(0,4)) > rs.lastYear)) {
                throw Error("cal_invalid_error");
            }
            holidaySnapshot = {
                country: rs.country, region: rs.region, firstYear: rs.firstYear, lastYear: rs.lastYear,
                dates: dates.sort(), fetchedAt: String(rs.fetchedAt || "").slice(0, 40),
                periodStart: isScheduleDate(rs.periodStart) ? rs.periodStart : null,
                periodEnd: isScheduleDate(rs.periodEnd) ? rs.periodEnd : null
            };
        }
        const rawExclusions = value.excludedRanges ?? [];
        if (!Array.isArray(rawExclusions) || rawExclusions.length > MAX_CUSTOM_EXCLUSIONS) throw Error("cal_invalid_error");
        const excludedRanges = rawExclusions.map(item => {
            const start = String(item?.startDate || "").trim();
            const end = String(item?.endDate || start).trim();
            if (!isScheduleDate(start) || !isScheduleDate(end) || end < start) throw Error("cal_invalid_error");
            return { startDate: start, endDate: end, label: String(item?.label || "").trim().slice(0, 90) };
        });
        const hasExclusions = Boolean(holidayCountry) || excludedRanges.length > 0 || localAnnualHolidays.length > 0;
        // 4.0.1: "exclude" (default, 3.2.0 behaviour) or "only" (restriction active only on holidays).
        // An "only" calendar without a holiday source is rejected, never silently turned into "exclude".
        const rawHolidayMode = value.holidayMode === undefined || value.holidayMode === null || value.holidayMode === "" ? "exclude" : value.holidayMode;
        if (rawHolidayMode !== "exclude" && rawHolidayMode !== "only") throw Error("cal_invalid_error");
        const holidayMode = rawHolidayMode;
        if (holidayMode === "only" && !holidayCountry && !localAnnualHolidays.length) throw Error("cal_invalid_error");
        if (holidayCountry) {
            const firstYear = startDate ? Number(startDate.slice(0,4)) : 0;
            const lastYear = endDate ? Number(endDate.slice(0,4)) : 0;
            const legacyIT = !holidaySnapshot && value.excludeNationalHolidays === true &&
                holidayCountry === "IT" && !holidayRegion && startDate && endDate &&
                typeof value.holidaySelectionEnabled !== "boolean";
            if (legacyIT) {
                const dates = [];
                for (let y = firstYear; y <= lastYear; y++) dates.push(...calItalianHolidays(y));
                holidaySnapshot = {
                    country: "IT", region: "", firstYear, lastYear,
                    dates: [...new Set(dates)].filter(d => d >= startDate && d <= endDate).sort(),
                    fetchedAt: "legacy-it", periodStart: startDate, periodEnd: endDate
                };
            }
            if (!holidaySnapshot || holidaySnapshot.country !== holidayCountry ||
                holidaySnapshot.region !== holidayRegion ||
                holidaySnapshot.firstYear > firstYear || holidaySnapshot.lastYear < lastYear ||
                (holidaySnapshot.periodStart && holidaySnapshot.periodStart !== startDate) ||
                (holidaySnapshot.periodEnd && holidaySnapshot.periodEnd !== endDate)) {
                throw Error("cal_invalid_error");
            }
        }
        if (hasExclusions) {
            if (!startDate || !endDate || repeatYearly || calDaysBetween(startDate, endDate) + 1 > MAX_EXCLUSION_DAYS) {
                throw Error("cal_invalid_error");
            }
        }
        const rawSlots = value.slots ?? [];
        if (!Array.isArray(rawSlots) || rawSlots.length > 20) throw Error("cal_invalid_error");
        const slots = rawSlots.map(slot => {
            const days = WEEKDAYS.filter(d => Array.isArray(slot?.weekdays) && slot.weekdays.includes(d));
            if (!days.length) throw Error("cal_invalid_error");
            const allDay = Boolean(slot?.allDay);
            const fromTime = allDay ? null : slot.fromTime;
            const toTime = allDay ? null : slot.toTime;
            if (!allDay && calMinutes(fromTime) === calMinutes(toTime)) throw Error("cal_invalid_error");
            if (hasExclusions && !allDay && calMinutes(toTime) < calMinutes(fromTime)) throw Error("cal_invalid_error");
            return { weekdays: days, allDay, fromTime, toTime };
        });
        // Check overlapping weekly slots (including overnight).
        const week = 7 * 1440;
        const intervals = [];
        for (const slot of slots) {
            const a = slot.allDay ? 0 : calMinutes(slot.fromTime);
            const b = slot.allDay ? 1440 : calMinutes(slot.toTime);
            for (const day of slot.weekdays) {
                const d = WEEKDAYS.indexOf(day);
                intervals.push([d * 1440 + a, d * 1440 + b + (!slot.allDay && b < a ? 1440 : 0)]);
            }
        }
        for (let i = 0; i < intervals.length; i++) {
            for (let j = 0; j < intervals.length; j++) {
                for (const shift of [-week, 0, week]) {
                    if (i === j && shift === 0) continue;
                    if (intervals[i][0] < intervals[j][1] + shift && intervals[j][0] + shift < intervals[i][1]) {
                        throw Error("cal_invalid_error");
                    }
                }
            }
        }
        const specialRules = Array.isArray(value.specialRules) ? value.specialRules : [];
        if (specialRules.length > 8 || (!slots.length && !specialRules.length)) throw Error("cal_invalid_error");
        const currentYear = new Date().getFullYear();
        const specialStartYear = Number(value.specialStartYear ?? currentYear);
        const specialEndYear = Number(value.specialEndYear ?? currentYear + 4);
        if (!Number.isInteger(specialStartYear) || !Number.isInteger(specialEndYear) ||
            specialStartYear < 2000 || specialEndYear > 2099 ||
            specialEndYear < specialStartYear || specialEndYear - specialStartYear + 1 > MAX_SPECIAL_YEARS) {
            throw Error("cal_invalid_error");
        }
        const hasMonthly = specialRules.some(calIsMonthlyRule);
        const monthlyWindowStart = hasMonthly ? String(value.monthlyWindowStart || "").trim() : null;
        const monthlyWindowMonths = hasMonthly ? Number(value.monthlyWindowMonths ?? MAX_MONTHLY_MONTHS) : null;
        if (hasMonthly && (!Number.isInteger(monthlyWindowMonths) || monthlyWindowMonths < 1 ||
            monthlyWindowMonths > MAX_MONTHLY_MONTHS || !/^\d{4}-(0[1-9]|1[0-2])$/.test(monthlyWindowStart) ||
            Number(monthlyWindowStart.slice(0,4)) < 2000 || Number(monthlyWindowStart.slice(0,4)) > 2099 ||
            Number(monthlyWindowStart.slice(0,4)) * 12 + Number(monthlyWindowStart.slice(5,7)) - 1 + monthlyWindowMonths - 1 > 2099 * 12 + 11)) {
            throw Error("cal_invalid_error");
        }
        const normalizedSpecial = specialRules.map(rule => {
            const kind = rule?.kind;
            if (!["nth_weekday", "easter", "monthly_nth_weekday", "monthly_day"].includes(kind)) throw Error("cal_invalid_error");
            const allDay = Boolean(rule.allDay);
            const fromTime = allDay ? null : rule.fromTime;
            const toTime = allDay ? null : rule.toTime;
            if (!allDay && calMinutes(fromTime) >= calMinutes(toTime)) throw Error("cal_invalid_error");
            const ordinal = ["nth_weekday", "monthly_nth_weekday"].includes(kind) ? Number(rule.ordinal) : 2;
            const month = kind === "nth_weekday" ? Number(rule.month) : 3;
            const dayOfMonth = kind === "monthly_day" ? Number(rule.dayOfMonth) : 1;
            const weekday = ["nth_weekday", "monthly_nth_weekday"].includes(kind) ? rule.weekday : "SUNDAY";
            const offsetDays = kind === "easter" ? Number(rule.offsetDays ?? 0) : 0;
            if (["nth_weekday", "monthly_nth_weekday"].includes(kind) &&
                (![-1, 1, 2, 3, 4, 5].includes(ordinal) ||
                 (kind === "nth_weekday" && (!Number.isInteger(month) || month < 1 || month > 12)) ||
                 !WEEKDAYS.includes(weekday))) throw Error("cal_invalid_error");
            if (kind === "monthly_day" && (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31)) {
                throw Error("cal_invalid_error");
            }
            if (!Number.isInteger(offsetDays) || Math.abs(offsetDays) > 60) throw Error("cal_invalid_error");
            return { kind, ordinal, month, weekday, dayOfMonth, offsetDays, allDay, fromTime, toTime };
        });
        return {
            id: (typeof value.id === "string" && /^cal-[\w-]{6,100}$/.test(value.id)) ? value.id : null,
            name, timeZone, startDate, endDate, repeatYearly, slots,
            holidaySelectionEnabled: Boolean(holidayCountry), holidayMode, excludedRanges,
            holidayCountry, holidayRegion, holidayLocality, holidaySnapshot, localAnnualHolidays,
            specialRules: normalizedSpecial, specialStartYear, specialEndYear, monthlyWindowStart, monthlyWindowMonths
        };
    }
    // Public (snapshot) + local annual holidays inside the calendar period.
    function calendarHolidayDateSet(calendar) {
        const c = calendar;
        const result = new Set();
        if (!c?.startDate || !c?.endDate) return result;
        if (c.holidayCountry && c.holidaySnapshot) {
            for (const day of c.holidaySnapshot.dates) {
                if (day >= c.startDate && day <= c.endDate) result.add(day);
            }
        }
        for (const h of (c.localAnnualHolidays || [])) {
            for (let year = Number(c.startDate.slice(0,4)); year <= Number(c.endDate.slice(0,4)); year++) {
                const date = calYmdUTC(year, h.month, h.day);
                if (isScheduleDate(date) && date >= c.startDate && date <= c.endDate) result.add(date);
            }
        }
        return result;
    }
    // Days on which the calendar is NOT active. In "only" mode holidays are the active days,
    // so only the custom excluded periods remain exclusions.
    function calendarExclusionSet(calendar) {
        const c = calendar;
        const result = new Set();
        if (!c.holidayCountry && !c.excludedRanges?.length && !c.localAnnualHolidays?.length) return result;
        if (c.holidayMode !== "only") {
            for (const day of calendarHolidayDateSet(c)) result.add(day);
        }
        for (const period of (c.excludedRanges || [])) {
            const begin = period.startDate > c.startDate ? period.startDate : c.startDate;
            const end = period.endDate < c.endDate ? period.endDate : c.endDate;
            for (let day = begin; day <= end; day = calAddDays(day, 1)) result.add(day);
        }
        return result;
    }
    function calRangeContainsWeekday(start, end, weekdays) {
        for (let i = 0, day = start; i < 7 && day <= end; i++, day = calAddDays(day, 1)) {
            if (weekdays.includes(calWeekdayAt(calDateUTC(day)))) return true;
        }
        return false;
    }
    function expandCalendarFrames(calendar) {
        const cal = normalizeStoredCalendar(calendar);
        if (cal.repeatYearly && cal.specialRules.length) throw Error("cal_invalid_error");
        const excluded = calendarExclusionSet(cal);
        const hasExclusions = Boolean(cal.holidayCountry) || cal.excludedRanges.length > 0 || cal.localAnnualHolidays.length > 0;
        const frames = [];
        const holidaysOnly = cal.holidayMode === "only";
        // "only": one frame per run of consecutive holidays (e.g. 25–26 Dec) on the slot's weekdays.
        const activeHolidays = holidaysOnly ? [...calendarHolidayDateSet(cal)].filter(d => !excluded.has(d)).sort() : [];
        for (const slot of cal.slots) {
            if (holidaysOnly) {
                const days = activeHolidays.filter(d => slot.weekdays.includes(calWeekdayAt(calDateUTC(d))));
                let run = [];
                const flush = () => {
                    if (!run.length) return;
                    const wd = new Set(run.map(d => calWeekdayAt(calDateUTC(d))));
                    frames.push({
                        dayAlternation: null, endDate: run[run.length - 1],
                        fromTime: slot.allDay ? null : slot.fromTime,
                        repeatYearly: null, startDate: run[0], timeZone: cal.timeZone,
                        toTime: slot.allDay ? null : slot.toTime, weekdays: WEEKDAYS.filter(x => wd.has(x))
                    });
                    run = [];
                };
                for (const d of days) {
                    if (run.length && calAddDays(run[run.length - 1], 1) !== d) flush();
                    run.push(d);
                }
                flush();
            } else if (hasExclusions) {
                const cuts = [...excluded].filter(d => slot.weekdays.includes(calWeekdayAt(calDateUTC(d)))).sort();
                let start = cal.startDate;
                for (const cut of cuts) {
                    if (cut < start) continue;
                    const end = calAddDays(cut, -1);
                    if (start <= end && calRangeContainsWeekday(start, end, slot.weekdays)) {
                        frames.push({
                            dayAlternation: null, endDate: end,
                            fromTime: slot.allDay ? null : slot.fromTime,
                            repeatYearly: null, startDate: start, timeZone: cal.timeZone,
                            toTime: slot.allDay ? null : slot.toTime, weekdays: [...slot.weekdays]
                        });
                    }
                    start = calAddDays(cut, 1);
                }
                if (start <= cal.endDate && calRangeContainsWeekday(start, cal.endDate, slot.weekdays)) {
                    frames.push({
                        dayAlternation: null, endDate: cal.endDate,
                        fromTime: slot.allDay ? null : slot.fromTime,
                        repeatYearly: null, startDate: start, timeZone: cal.timeZone,
                        toTime: slot.allDay ? null : slot.toTime, weekdays: [...slot.weekdays]
                    });
                }
            } else {
                frames.push({
                    dayAlternation: null, endDate: cal.endDate,
                    fromTime: slot.allDay ? null : slot.fromTime,
                    repeatYearly: cal.repeatYearly ? true : null,
                    startDate: cal.startDate, timeZone: cal.timeZone,
                    toTime: slot.allDay ? null : slot.toTime, weekdays: [...slot.weekdays]
                });
            }
        }
        let totalSpecial = 0;
        for (const rule of cal.specialRules) {
            const dates = [];
            if (calIsMonthlyRule(rule)) {
                for (let m = 0; m < cal.monthlyWindowMonths; m++) {
                    const d = calMonthlyRuleDate(rule, calShiftMonth(cal.monthlyWindowStart, m));
                    if (d) dates.push(d);
                }
            } else {
                for (let y = cal.specialStartYear; y <= cal.specialEndYear; y++) {
                    const d = calSpecialDate(rule, y);
                    if (d) dates.push(d);
                }
            }
            for (const date of dates) {
                if (!date || excluded.has(date)) continue;
                if (calIsMonthlyRule(rule) && cal.startDate && !cal.repeatYearly && (date < cal.startDate || date > cal.endDate)) continue;
                totalSpecial++;
                if (totalSpecial > MAX_SPECIAL_OCCURRENCES) throw Error("conversion_overbudget");
                frames.push({
                    dayAlternation: null, endDate: date,
                    fromTime: rule.allDay ? null : rule.fromTime,
                    repeatYearly: null, startDate: date, timeZone: cal.timeZone,
                    toTime: rule.allDay ? null : rule.toTime,
                    weekdays: [calWeekdayAt(calDateUTC(date))]
                });
            }
        }
        if (!frames.length) throw Error(holidaysOnly ? "cal_holiday_only_empty" : "cal_invalid_error");
        if (frames.length > MAX_DRAFT_TIME_FRAMES) throw Error("conversion_overbudget");
        return frames;
    }
    // 4.0.2: Advanced Calendar step-by-step wizard (pure helpers).
    const CAL_WIZARD_TYPES = ["weekly", "holidays", "special"];
    function calendarWizardSteps(type) {
        if (type === "holidays") return ["type", "period", "holidays", "slots", "extras", "summary"];
        if (type === "special") return ["type", "period", "rules", "holidays", "extras", "summary"];
        return ["type", "period", "slots", "holidays", "extras", "summary"];
    }
    function deriveCalendarWizardType(cal) {
        if (cal?.holidayMode === "only") return "holidays";
        if (Array.isArray(cal?.specialRules) && cal.specialRules.length && !(Array.isArray(cal?.slots) && cal.slots.length)) return "special";
        return "weekly";
    }
    // Returns a label key describing why the editor cannot leave `step`, or "" when it can.
    function calendarWizardStepError(step, type, c) {
        if (!c) return "cal_invalid_error";
        if (step === "period") {
            if (!String(c.name || "").trim()) return "cal_wiz_err_name";
            if (type === "holidays" && !c.startDate) return "cal_wiz_period_required";
            if (c.startDate || c.endDate) {
                if (!isScheduleDate(c.startDate) || !isScheduleDate(c.endDate) || c.startDate > c.endDate) return "cal_wiz_err_dates";
            }
            return "";
        }
        if (step === "slots") {
            const slots = Array.isArray(c.slots) ? c.slots : [];
            if (!slots.length) return "cal_wiz_err_slots_empty";
            if (slots.some(sl => !Array.isArray(sl.weekdays) || !sl.weekdays.length)) return "cal_wiz_err_slot_days";
            if (slots.some(sl => !sl.allDay && sl.fromTime === sl.toTime)) return "cal_wiz_err_slot_time";
            return "";
        }
        if (step === "rules") {
            return Array.isArray(c.specialRules) && c.specialRules.length ? "" : "cal_wiz_err_rules_empty";
        }
        if (step === "holidays") {
            if (type === "holidays" && !c.holidayCountry) return "cal_wiz_err_holidays";
            if (!c.holidayCountry) return "";
            const snap = c.holidaySnapshot;
            if (!snap || snap.country !== c.holidayCountry || (snap.region || "") !== (c.holidayRegion || "") ||
                (snap.periodStart && snap.periodStart !== c.startDate) || (snap.periodEnd && snap.periodEnd !== c.endDate)) {
                return "cal_wiz_err_holidays";
            }
            return "";
        }
        if (step === "summary") {
            try { expandCalendarFrames(c); return ""; } catch (err) { return err?.message || "cal_invalid_error"; }
        }
        return "";
    }
    function activeMonthlyOccurrenceDates(calendar) {
        const excluded = calendarExclusionSet(calendar);
        const dates = [];
        for (const rule of (calendar.specialRules || []).filter(calIsMonthlyRule)) {
            for (let i = 0; i < calendar.monthlyWindowMonths; i++) {
                const date = calMonthlyRuleDate(rule, calShiftMonth(calendar.monthlyWindowStart, i));
                if (!date || excluded.has(date)) continue;
                if (calendar.startDate && !calendar.repeatYearly && (date < calendar.startDate || date > calendar.endDate)) continue;
                dates.push(date);
            }
        }
        return dates.sort();
    }
    function latestMonthlyOccurrence(calendar) {
        return activeMonthlyOccurrenceDates(calendar).at(-1) || null;
    }
    function calendarExpirationDate(calendar) {
        if (calendar.endDate && !calendar.repeatYearly) return calendar.endDate;
        if (calendar.specialRules?.some(calIsMonthlyRule) && !calendar.slots?.length) return null;
        if (calendar.specialRules?.length && !calendar.slots?.length) return calYmdUTC(calendar.specialEndYear, 12, 31);
        return null;
    }
    function collectCalendarExpiryAlerts(calendars, todayYmd = null) {
        const alerts = [];
        for (const cal of (calendars || [])) {
            let today = todayYmd;
            if (!today) {
                try {
                    today = new Intl.DateTimeFormat("sv-SE", {
                        timeZone: cal.timeZone, year: "numeric", month: "2-digit", day: "2-digit"
                    }).format(new Date());
                } catch (_) {
                    const now = new Date();
                    today = calYmdUTC(now.getFullYear(), now.getMonth() + 1, now.getDate());
                }
            }
            if (cal.specialRules?.some(calIsMonthlyRule)) {
                const last = latestMonthlyOccurrence(cal);
                if (last) {
                    const delta = calDaysBetween(today, last);
                    if (delta <= EXPIRY_WARNING_DAYS) {
                        alerts.push({ id: cal.id, name: cal.name, date: last, expired: delta < 0, monthly: true });
                    }
                }
            }
            const exp = calendarExpirationDate(cal);
            if (exp) {
                const delta = calDaysBetween(today, exp);
                if (delta <= EXPIRY_WARNING_DAYS) {
                    alerts.push({ id: cal.id, name: cal.name, date: exp, expired: delta < 0, monthly: false });
                }
            }
        }
        return alerts;
    }
    function buildRenewedMonthlyCalendar(calendar) {
        const cal = normalizeStoredCalendar(calendar);
        if (!cal.specialRules.some(calIsMonthlyRule) || !cal.monthlyWindowStart) return cal;
        const nextStart = calShiftMonth(cal.monthlyWindowStart, cal.monthlyWindowMonths || MAX_MONTHLY_MONTHS);
        return { ...JSON.parse(JSON.stringify(cal)), monthlyWindowStart: nextStart };
    }
    function newCalendarId() {
        const rnd = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ?
            crypto.randomUUID() : (Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10));
        return "cal-" + rnd;
    }
    function listLocalCalendars(storage) {
        const ids = [];
        if (!storage) return [];
        if (typeof storage.length === "number" && typeof storage.key === "function") {
            for (let i = 0; i < storage.length; i++) {
                const k = storage.key(i);
                if (typeof k === "string" && k.startsWith(CAL_STORAGE_PREFIX)) ids.push(k.slice(CAL_STORAGE_PREFIX.length));
            }
        } else if (typeof storage === "object") {
            for (const k of Object.keys(storage)) {
                if (k.startsWith(CAL_STORAGE_PREFIX)) ids.push(k.slice(CAL_STORAGE_PREFIX.length));
            }
        }
        const result = [];
        for (const id of ids) {
            try {
                const cal = readLocalCalendar(storage, id);
                if (cal && cal.id === id) result.push(cal);
            } catch (_) {}
        }
        return result.sort((a, b) => a.name.localeCompare(b.name));
    }
    function readLocalCalendar(storage, id) {
        if (!storage || typeof storage.getItem !== "function" || typeof id !== "string" || !id.trim()) return null;
        try {
            const raw = storage.getItem(CAL_STORAGE_PREFIX + id.trim());
            return raw === null ? null : normalizeStoredCalendar(JSON.parse(raw));
        } catch (_) {
            return null;
        }
    }
    function writeLocalCalendar(storage, calendar) {
        if (!storage || typeof storage.setItem !== "function") throw Error("preset_storage_unavailable");
        const normalized = normalizeStoredCalendar(calendar);
        expandCalendarFrames(normalized); // Enforce SAFE12 before persisting.
        if (!normalized.id) normalized.id = newCalendarId();
        storage.setItem(CAL_STORAGE_PREFIX + normalized.id, JSON.stringify(normalized));
        return normalized;
    }
    function deleteLocalCalendar(storage, id) {
        if (!storage || typeof storage.removeItem !== "function") throw Error("preset_storage_unavailable");
        if (typeof id !== "string" || !id.trim()) throw Error("cal_invalid_error");
        const cleanId = id.trim();
        storage.removeItem(CAL_STORAGE_PREFIX + cleanId);
        // Unlink any preset referencing the deleted calendar without altering other fields.
        for (const presetName of listLocalPresets(storage)) {
            const raw = readLocalPreset(storage, presetName);
            if (raw && !Array.isArray(raw) && raw.calendarId === cleanId) {
                raw.calendarId = null;
                try { writeLocalPreset(storage, presetName, raw); } catch (_) {}
            }
        }
    }
    // Single network entry point: strictly restricted to hard-coded Nager.Holidays API.
    function fetchPublicHolidays(country, year, gmRequestFn = null) {
        const reqFn = gmRequestFn || (typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null);
        if (typeof reqFn !== "function") return Promise.reject(Error("cal_network_denied"));
        if (!/^[A-Z]{2}$/.test(country) || !Number.isInteger(year) || year < 1900 || year > 2200) {
            return Promise.reject(Error("cal_invalid_error"));
        }
        return new Promise((resolve, reject) => {
            let settled = false;
            const finish = (err, val) => {
                if (settled) return;
                settled = true;
                if (err) reject(err);
                else resolve(val);
            };
            try {
                reqFn({
                    method: "GET",
                    url: `${HOLIDAY_API}/${country}/${year}`,
                    headers: { Accept: "application/json" },
                    timeout: 20000,
                    onload(response) {
                        if (Number(response?.status) !== 200) { finish(Error("cal_network_error")); return; }
                        try {
                            const parsed = JSON.parse(response.responseText);
                            if (!Array.isArray(parsed)) { finish(Error("cal_network_error")); return; }
                            finish(null, parsed);
                        } catch (_) { finish(Error("cal_network_error")); }
                    },
                    onerror() { finish(Error("cal_network_error")); },
                    ontimeout() { finish(Error("cal_network_error")); },
                    onabort() { finish(Error("cal_network_error")); }
                });
            } catch (_) { finish(Error("cal_network_error")); }
        });
    }
    async function buildHolidaySnapshotFromApi(country, region, startDate, endDate, fetchYearFn = fetchPublicHolidays) {
        const cc = String(country || "").trim().toUpperCase();
        const reg = String(region || "").trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(cc) || !isScheduleDate(startDate) || !isScheduleDate(endDate) ||
            startDate > endDate || calDaysBetween(startDate, endDate) + 1 > MAX_EXCLUSION_DAYS) {
            throw Error("cal_invalid_error");
        }
        if (reg && (!reg.startsWith(cc + "-") || !/^[A-Z]{2}-[A-Z0-9-]{1,12}$/.test(reg))) {
            throw Error("cal_invalid_error");
        }
        const y1 = Number(startDate.slice(0,4)), y2 = Number(endDate.slice(0,4));
        const collected = [];
        for (let year = y1; year <= y2; year++) {
            const list = await fetchYearFn(cc, year);
            if (!Array.isArray(list)) throw Error("cal_network_error");
            for (const h of list) {
                if (!isScheduleDate(h?.date)) continue;
                if (Array.isArray(h.holidayTypes) && !h.holidayTypes.includes("Public")) continue;
                const national = h.nationalHoliday === true;
                const regional = Boolean(reg) && Array.isArray(h.subdivisionCodes) && h.subdivisionCodes.includes(reg);
                if (national || regional) collected.push(h.date);
            }
        }
        if (cc === "IT") {
            for (let year = y1; year <= y2; year++) collected.push(...calItalianHolidays(year));
        }
        const dates = [...new Set(collected)].filter(d => d >= startDate && d <= endDate).sort();
        return {
            country: cc, region: reg, firstYear: y1, lastYear: y2, dates,
            fetchedAt: new Date().toISOString(), periodStart: startDate, periodEnd: endDate
        };
    }
    // Phase 5D: safe Calendar-only apply planner on 1..12 segments.
    // Replaces timeFrames ONLY on editable:true restrictions (deduplicating identical
    // templates for clean monthly/school renewals), never alters editable:false rows,
    // preserves motorcycle engine rules, and enforces global SAFE12 <= 12.
    function buildCalendarOnlyApplyPlan(rawCalendar, segmentEntries, options = {}) {
        if (!Array.isArray(segmentEntries) || !segmentEntries.length) {
            return {
                status:"BLOCKED",calendar:null,frames:null,segmentPlans:[],safe12:null,
                usesInternalMotorPreservation:false,blockers:["preservation_unknown"],
                saveAllowed:false,verified:false
            };
        }
        let calendar, frames;
        try {
            calendar = normalizeStoredCalendar(rawCalendar);
            frames = expandCalendarFrames(calendar);
        } catch (err) {
            return {
                status:"BLOCKED",calendar:null,frames:null,segmentPlans:[],safe12:null,
                usesInternalMotorPreservation:false,
                blockers:[err?.message === "conversion_overbudget" ? "conversion_overbudget" : "cal_invalid_error"],
                saveAllowed:false,verified:false
            };
        }
        const lookupChecks = segmentId => {
            const map = options?.engineChecksBySegment;
            if (!map || segmentId === undefined || segmentId === null) return null;
            if (typeof map.get === "function") return map.get(segmentId) ?? map.get(String(segmentId)) ?? null;
            return map[segmentId] ?? map[String(segmentId)] ?? null;
        };
        const segmentPlans = [];
        for (const entry of segmentEntries) {
            const seg = entry?.segment;
            const segBlockers = [];
            const eligibility = inspectSegmentEligibility(seg, entry?.access);
            if (eligibility.hasAnyPermission === false) segBlockers.push("conversion_no_permission");
            if (eligibility.drivable === false) segBlockers.push("conversion_non_drivable");
            const rows = seg?.restrictions;
            if (!Array.isArray(rows)) {
                segBlockers.push("preservation_unknown");
            }
            const editableTemplates = [];
            const seenTpl = new Set();
            const retainedLocked = [];
            if (Array.isArray(rows)) {
                const segEngineChecks = entry?.engineChecks ?? lookupChecks(seg?.id);
                for (let idx = 0; idx < rows.length; idx++) {
                    const desc = Object.getOwnPropertyDescriptor(rows, idx);
                    const native = desc && "value" in desc ? desc.value : undefined;
                    const check = segEngineChecks?.get ? segEngineChecks.get(idx + 1) : (segEngineChecks?.[idx + 1] ?? null);
                    const rt = serializeExistingRestrictionForSdk(native, {
                        engineCheck: check,
                        preserveMotorsWithInternal: true
                    });
                    if (rt.status !== "CANDIDATE_READY" || !rt.candidateData) {
                        segBlockers.push(...(rt.blockers.length ? rt.blockers : ["preservation_unknown"]));
                        continue;
                    }
                    if (!canDeleteExistingRestrictionInWizard(native)) {
                        retainedLocked.push({ data: rt.candidateData, motorSpec: rt.internalMotorSpec ?? null });
                        continue;
                    }
                    const copyRow = JSON.parse(JSON.stringify(rt.candidateData));
                    delete copyRow.timeFrames;
                    const key = JSON.stringify({ copyRow, stamp: rt.internalMotorSpec?.motorStamp || null });
                    if (!seenTpl.has(key)) {
                        seenTpl.add(key);
                        editableTemplates.push({ data: rt.candidateData, motorSpec: rt.internalMotorSpec ?? null });
                    }
                }
                if (!editableTemplates.length && !segBlockers.length) {
                    segBlockers.push("cal_empty_segment_error");
                }
            }
            let combined = null, internalMotorSpecs = null;
            if (!segBlockers.length && editableTemplates.length) {
                if (retainedLocked.length + editableTemplates.length * frames.length > MAX_DRAFT_TIME_FRAMES) {
                    segBlockers.push("conversion_overbudget");
                } else {
                    const expanded = editableTemplates.flatMap(tpl => frames.map(frame => ({
                        data: { ...JSON.parse(JSON.stringify(tpl.data)), timeFrames: [JSON.parse(JSON.stringify(frame))] },
                        motorSpec: tpl.motorSpec ? JSON.parse(JSON.stringify(tpl.motorSpec)) : null
                    })));
                    combined = [...retainedLocked.map(r => r.data), ...expanded.map(e => e.data)];
                    internalMotorSpecs = [...retainedLocked.map(r => r.motorSpec), ...expanded.map(e => e.motorSpec)];
                }
            }
            const segSafe12 = combined ? countSafe12Operation([combined]) : null;
            if (combined && (!segSafe12 || segSafe12.overLimit)) {
                segBlockers.push(segSafe12?.overLimit ? "conversion_overbudget" : "budget_unknown");
            }
            const uniqSegBlockers = [...new Set(segBlockers)];
            const segComplete = uniqSegBlockers.length === 0 && combined !== null;
            segmentPlans.push({
                segmentId: seg?.id ?? null,
                segment: seg,
                plan: {
                    status: segComplete ? "CANDIDATE_COMPLETE" : "BLOCKED",
                    targetWasToll: Boolean(Array.isArray(rows) && rows.some(r => r?.defaultType === "TOLL")),
                    retained: retainedLocked.map((r, i) => ({ index: i + 1, action: "RETAIN", status: "CANDIDATE_READY" })),
                    addition: {
                        status: "CANDIDATE_READY",
                        candidateRestrictions: segComplete ? combined.slice(retainedLocked.length) : [],
                        summary: { restrictionCount: segComplete ? combined.length - retainedLocked.length : 0 },
                        blockers: [],
                        warnings: []
                    },
                    conflictGate: { blocked: false, reason: null },
                    eligibility,
                    safe12: segSafe12,
                    candidateRestrictions: segComplete ? combined : null,
                    internalMotorSpecs: segComplete ? internalMotorSpecs : null,
                    usesInternalMotorPreservation: Boolean(segComplete && internalMotorSpecs?.some(Boolean)),
                    blockers: uniqSegBlockers,
                    saveAllowed: false,
                    verified: false
                }
            });
        }
        const allBlockers = segmentPlans.flatMap(sp => sp.plan.blockers);
        const allCandidates = segmentPlans.every(sp => Array.isArray(sp.plan.candidateRestrictions));
        let safe12 = null;
        if (allCandidates) {
            const nonEmpty = segmentPlans.map(sp => sp.plan.candidateRestrictions).filter(arr => arr.length > 0);
            safe12 = nonEmpty.length ? countSafe12Operation(nonEmpty) : { restrictions: 0, timeFrames: 0, overLimit: false };
            if (!safe12 || safe12.overLimit) {
                allBlockers.push(safe12?.overLimit ? "conversion_overbudget" : "budget_unknown");
            }
        }
        const uniqueBlockers = [...new Set(allBlockers)];
        const complete = uniqueBlockers.length === 0 && allCandidates &&
            segmentPlans.every(sp => sp.plan.status === "CANDIDATE_COMPLETE") &&
            Boolean(safe12 && !safe12.overLimit);
        return {
            status: complete ? "CANDIDATE_COMPLETE" : "BLOCKED",
            calendar,
            frames,
            segmentPlans,
            safe12,
            usesInternalMotorPreservation: Boolean(complete && segmentPlans.some(sp => sp.plan.usesInternalMotorPreservation)),
            blockers: uniqueBlockers,
            saveAllowed: false,
            verified: false
        };
    }
    // Phase 5E: 100% v3.2.0-compatible JSON backup (rmBackupVersion=1 bundle + legacy preset map).
    function buildBackupPayload(storage) {
        if (!storage || typeof storage.getItem !== "function") throw Error("preset_storage_unavailable");
        const presets = {};
        for (const name of listLocalPresets(storage)) {
            const raw = readLocalPreset(storage, name);
            if (raw !== null) presets[name] = raw;
        }
        const calendars = listLocalCalendars(storage);
        return {
            rmBackupVersion: BACKUP_VERSION,
            presets,
            calendars
        };
    }
    function parseBackupPayload(rawInput) {
        let data = rawInput;
        if (typeof rawInput === "string") {
            try { data = JSON.parse(rawInput); } catch (_) { throw Error("backup_invalid_json"); }
        }
        if (!data || Array.isArray(data) || typeof data !== "object") {
            throw Error("backup_invalid_json");
        }
        const isBundle = data.rmBackupVersion === BACKUP_VERSION &&
            Boolean(data.presets) && typeof data.presets === "object" &&
            !Array.isArray(data.presets) && Array.isArray(data.calendars);
        const presetEntries = Object.entries(isBundle ? data.presets : data);
        const validatedPresets = [];
        for (const [name, value] of presetEntries) {
            if (!isValidPresetName(name)) throw Error("backup_invalid_preset");
            let norm;
            try { norm = normalizeStoredPreset(value); } catch (_) { throw Error("backup_invalid_preset"); }
            const payload = {
                formatVersion: PRESET_FORMAT_VERSION,
                legacy: Boolean(norm.legacy),
                sourceDirection: norm.sourceDirection,
                sourceDirectionLabel: norm.sourceDirectionLabel,
                motorcycleDataCaptured: norm.motorcycleDataCaptured,
                restrictions: norm.restrictions,
                rawRestrictions: norm.rawRestrictions,
                motorcycleConditions: norm.motorcycleConditions,
                calendarId: norm.calendarId
            };
            validatedPresets.push([name, payload]);
        }
        const validatedCalendars = [];
        const seenCalIds = new Set();
        if (isBundle) {
            for (const rawCal of data.calendars) {
                let cal;
                try {
                    cal = normalizeStoredCalendar(rawCal);
                    expandCalendarFrames(cal); // Enforce SAFE12 before any write.
                } catch (_) {
                    throw Error("backup_invalid_calendar");
                }
                if (!cal.id) throw Error("backup_invalid_calendar");
                if (seenCalIds.has(cal.id)) throw Error("backup_duplicate_calendar_id");
                seenCalIds.add(cal.id);
                validatedCalendars.push(cal);
            }
        }
        if (!validatedPresets.length && !validatedCalendars.length) {
            throw Error("backup_empty_error");
        }
        return {
            format: isBundle ? "bundle" : "legacy",
            presets: validatedPresets,
            calendars: validatedCalendars
        };
    }
    function inspectBackupConflicts(storage, parsed) {
        let presetOverwrites = 0;
        let calendarOverwrites = 0;
        if (storage && typeof storage.getItem === "function" && parsed) {
            for (const [name] of (parsed.presets || [])) {
                if (readLocalPreset(storage, name) !== null) presetOverwrites++;
            }
            for (const cal of (parsed.calendars || [])) {
                if (readLocalCalendar(storage, cal.id) !== null) calendarOverwrites++;
            }
        }
        return {
            presetOverwrites,
            calendarOverwrites,
            totalPresets: parsed?.presets?.length || 0,
            totalCalendars: parsed?.calendars?.length || 0
        };
    }
    function applyParsedBackup(storage, parsed) {
        if (!storage || typeof storage.setItem !== "function") throw Error("preset_storage_unavailable");
        if (!parsed || (!parsed.presets?.length && !parsed.calendars?.length)) throw Error("backup_empty_error");
        for (const cal of parsed.calendars) {
            storage.setItem(CAL_STORAGE_PREFIX + cal.id, JSON.stringify(cal));
        }
        for (const [name, payload] of parsed.presets) {
            writeLocalPreset(storage, name, payload);
        }
        return {
            presets: parsed.presets.length,
            calendars: parsed.calendars.length
        };
    }
    // Phase 6C: Restriction expiration tracker (localStorage rmexp:*) + opt-in Google Sheets sync
    // via personal Google Apps Script Web App. Never stores permit IDs, license plates or engine details.
    function isValidExpirySheetUrl(url) {
        if (typeof url !== "string") return false;
        const trimmed = url.trim();
        return /^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+\/)?macros\/s\/[A-Za-z0-9_-]{10,}\/exec$/.test(trimmed);
    }
    function isValidWmePermalink(url) {
        if (typeof url !== "string" || !url.trim()) return false;
        return /^https:\/\/(?:www|beta)\.waze\.com\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?editor\?[^\s#]{1,500}$/.test(url.trim());
    }
    function generateExpiryToken() {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
        let out = "rm-";
        for (let i = 0; i < 20; i++) {
            out += chars[Math.floor(Math.random() * chars.length)];
        }
        return out;
    }
    function normalizeExpiryConfig(raw) {
        const src = raw && typeof raw === "object" ? raw : {};
        const rawUrl = typeof src.sheetUrl === "string" ? src.sheetUrl.trim() : "";
        const sheetUrl = rawUrl && isValidExpirySheetUrl(rawUrl) ? rawUrl : "";
        const syncToken = typeof src.syncToken === "string" ? src.syncToken.trim().slice(0, 64) : "";
        const parsedDays = Number(src.warnDays);
        const warnDays = Number.isFinite(parsedDays)
            ? Math.max(1, Math.min(180, Math.round(parsedDays)))
            : EXPIRY_WARNING_DAYS;
        const lastSyncAt = typeof src.lastSyncAt === "string" && src.lastSyncAt.trim()
            ? src.lastSyncAt.trim().slice(0, 40)
            : null;
        const presetSync = src.presetSync === true;
        const presetLastSyncAt = typeof src.presetLastSyncAt === "string" && src.presetLastSyncAt.trim()
            ? src.presetLastSyncAt.trim().slice(0, 40)
            : null;
        return { sheetUrl, syncToken, warnDays, lastSyncAt, presetSync, presetLastSyncAt };
    }
    function normalizeExpiryEntry(raw) {
        if (!raw || typeof raw !== "object") return null;
        const expirationDate = typeof raw.expirationDate === "string" ? raw.expirationDate.trim() : "";
        if (!isScheduleDate(expirationDate)) return null;
        const segId = raw.segmentId === null || raw.segmentId === undefined ? "" : String(raw.segmentId).trim();
        if (!segId) return null;
        const entryId = typeof raw.entryId === "string" && raw.entryId.trim()
            ? raw.entryId.trim().slice(0, 80)
            : ("exp-" + segId + "-" + expirationDate);
        const rawLink = typeof raw.permalink === "string" ? raw.permalink.trim() : "";
        const permalink = isValidWmePermalink(rawLink) ? rawLink : "";
        const streetCity = typeof raw.streetCity === "string" ? raw.streetCity.trim().slice(0, 120) : "";
        const country = typeof raw.country === "string" ? raw.country.trim().slice(0, 80) : "";
        const summary = typeof raw.summary === "string" ? raw.summary.trim().slice(0, 200) : "";
        const calendarName = typeof raw.calendarName === "string" ? raw.calendarName.trim().slice(0, 80) : "";
        const status = EXPIRY_STATUSES.includes(raw.status) ? raw.status : "ACTIVE";
        const updatedAt = typeof raw.updatedAt === "string" && raw.updatedAt.trim()
            ? raw.updatedAt.trim().slice(0, 40)
            : new Date().toISOString();
        const note = typeof raw.note === "string" ? raw.note.trim().slice(0, 200) : "";
        return {
            entryId, segmentId: segId, permalink, streetCity, country,
            summary, calendarName, expirationDate, status, updatedAt, note
        };
    }
    function extractExpirationDateFromRestrictions(restrictions) {
        if (!Array.isArray(restrictions) || !restrictions.length) return null;
        let latest = null;
        for (const r of restrictions) {
            const frames = Array.isArray(r?.timeFrames) ? r.timeFrames : [];
            for (const f of frames) {
                if (f?.repeatYearly === true) continue;
                const end = typeof f?.endDate === "string" ? f.endDate.trim() : "";
                if (isScheduleDate(end) && (!latest || end > latest)) {
                    latest = end;
                }
            }
        }
        return latest;
    }
    function buildSegmentPermalink(segment, pageHref = "") {
        const segId = segment?.id;
        if (segId === null || segId === undefined) return "";
        const isBeta = typeof pageHref === "string" && /beta\.waze\.com/i.test(pageHref);
        const host = isBeta ? "https://beta.waze.com/editor" : "https://www.waze.com/editor";
        const params = [];
        const envMatch = typeof pageHref === "string" ? /[?&]env=([a-z0-9_-]+)/i.exec(pageHref) : null;
        if (envMatch) params.push("env=" + encodeURIComponent(envMatch[1]));
        const coords = segment?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length) {
            const mid = coords[Math.floor(coords.length / 2)];
            if (Array.isArray(mid) && mid.length >= 2 && Number.isFinite(Number(mid[0])) && Number.isFinite(Number(mid[1]))) {
                params.push("lon=" + Number(mid[0]).toFixed(5));
                params.push("lat=" + Number(mid[1]).toFixed(5));
                params.push("zoomLevel=18");
            }
        }
        params.push("segments=" + encodeURIComponent(String(segId)));
        return host + "?" + params.join("&");
    }
    function buildSafeRestrictionSummary(restrictions) {
        if (!Array.isArray(restrictions) || !restrictions.length) return "";
        const first = restrictions[0];
        const parts = [];
        if (first?.defaultType) parts.push(String(first.defaultType));
        if (first?.direction) parts.push(String(first.direction));
        if (first?.laneType) parts.push(String(first.laneType));
        if (typeof first?.description === "string" && first.description.trim()) {
            parts.push(first.description.trim().slice(0, 80));
        }
        if (restrictions.length > 1) parts.push("+" + (restrictions.length - 1));
        return parts.join(" · ").slice(0, 200);
    }
    function readExpiryConfig(storage) {
        if (!storage || typeof storage.getItem !== "function") return normalizeExpiryConfig({});
        try {
            const raw = storage.getItem(EXPIRY_CONFIG_KEY);
            if (!raw) return normalizeExpiryConfig({});
            return normalizeExpiryConfig(JSON.parse(raw));
        } catch (_) {
            return normalizeExpiryConfig({});
        }
    }
    function writeExpiryConfig(storage, cfg) {
        if (!storage || typeof storage.setItem !== "function") throw Error("preset_storage_unavailable");
        const normalized = normalizeExpiryConfig(cfg);
        storage.setItem(EXPIRY_CONFIG_KEY, JSON.stringify(normalized));
        return normalized;
    }
    function readExpiryEntries(storage) {
        if (!storage || typeof storage.getItem !== "function") return [];
        try {
            const raw = storage.getItem(EXPIRY_STORAGE_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];
            return parsed.map(normalizeExpiryEntry).filter(Boolean);
        } catch (_) {
            return [];
        }
    }
    function writeExpiryEntries(storage, entries) {
        if (!storage || typeof storage.setItem !== "function") throw Error("preset_storage_unavailable");
        const clean = (Array.isArray(entries) ? entries : []).map(normalizeExpiryEntry).filter(Boolean);
        storage.setItem(EXPIRY_STORAGE_KEY, JSON.stringify(clean));
        return clean;
    }
    function upsertExpiryEntry(storage, rawEntry) {
        const entry = normalizeExpiryEntry(rawEntry);
        if (!entry) return null;
        const list = readExpiryEntries(storage);
        const idx = list.findIndex(e => e.entryId === entry.entryId);
        if (idx >= 0) list[idx] = entry;
        else list.push(entry);
        writeExpiryEntries(storage, list);
        return entry;
    }
    function deleteExpiryEntry(storage, entryId) {
        const id = String(entryId || "");
        const list = readExpiryEntries(storage).filter(e => e.entryId !== id);
        return writeExpiryEntries(storage, list);
    }
    function markExpiryEntryDone(storage, entryId, nowIso = null) {
        const id = String(entryId || "");
        const ts = nowIso || new Date().toISOString();
        const list = readExpiryEntries(storage);
        let updated = null;
        for (let i = 0; i < list.length; i++) {
            if (list[i].entryId === id) {
                list[i] = { ...list[i], status: "DONE", updatedAt: ts };
                updated = list[i];
                break;
            }
        }
        if (updated) writeExpiryEntries(storage, list);
        return updated;
    }
    function promotePendingExpiryEntries(storage, nowIso = null) {
        const ts = nowIso || new Date().toISOString();
        const list = readExpiryEntries(storage);
        let promoted = 0;
        const promotedEntries = [];
        for (let i = 0; i < list.length; i++) {
            if (list[i].status === "PENDING_SAVE") {
                list[i] = { ...list[i], status: "ACTIVE", updatedAt: ts };
                promotedEntries.push(list[i]);
                promoted++;
            }
        }
        if (promoted > 0) writeExpiryEntries(storage, list);
        return { promoted, promotedEntries, entries: list };
    }
    function mergeRemoteExpiryEntries(localEntries, remoteEntries) {
        const byId = new Map();
        for (const item of (Array.isArray(localEntries) ? localEntries : [])) {
            const norm = normalizeExpiryEntry(item);
            if (norm) byId.set(norm.entryId, norm);
        }
        for (const item of (Array.isArray(remoteEntries) ? remoteEntries : [])) {
            const norm = normalizeExpiryEntry(item);
            if (!norm || norm.status === "PENDING_SAVE") continue;
            const prev = byId.get(norm.entryId);
            if (!prev) {
                byId.set(norm.entryId, norm);
            } else if (prev.status !== "PENDING_SAVE") {
                if (String(norm.updatedAt || "") >= String(prev.updatedAt || "")) {
                    byId.set(norm.entryId, norm);
                }
            }
        }
        return Array.from(byId.values()).sort((a, b) =>
            a.expirationDate.localeCompare(b.expirationDate) || a.entryId.localeCompare(b.entryId)
        );
    }
    function collectRestrictionExpiryAlerts(entries, warnDays = EXPIRY_WARNING_DAYS, todayYmd = null) {
        const now = new Date();
        const today = isScheduleDate(todayYmd) ? todayYmd : calYmdUTC(now.getFullYear(), now.getMonth() + 1, now.getDate());
        const limitDays = Math.max(1, Math.min(180, Math.round(Number(warnDays) || EXPIRY_WARNING_DAYS)));
        const alerts = [];
        for (const raw of (Array.isArray(entries) ? entries : [])) {
            const entry = normalizeExpiryEntry(raw);
            if (!entry || entry.status !== "ACTIVE") continue;
            const daysLeft = calDaysBetween(today, entry.expirationDate);
            if (daysLeft <= limitDays) {
                alerts.push({
                    entry,
                    date: entry.expirationDate,
                    daysLeft,
                    expired: daysLeft < 0
                });
            }
        }
        alerts.sort((a, b) => a.daysLeft - b.daysLeft || a.entry.entryId.localeCompare(b.entry.entryId));
        return alerts;
    }
    function generateAppsScriptTemplate(syncToken = "") {
        const safeToken = String(syncToken || "").replace(/["\\\r\n]/g, "").slice(0, 64);
        return [
            "// Restriction Manager 4.0 — Personal Google Sheet Expiry Sync",
            "// Paste into Extensions -> Apps Script, then Deploy -> New deployment -> Web app -> Anyone.",
            'const SHEET_NAME = "RM_Scadenze";',
            'const SYNC_TOKEN = "' + safeToken + '";',
            'const COLUMNS = ["entryId","segmentId","permalink","streetCity","country","summary","calendarName","expirationDate","status","updatedAt","note"];',
            "// Restriction Manager 4.0.3+: optional automatic preset backup in a separate sheet.",
            'const PRESET_SHEET_NAME = "Preset";',
            'const PRESET_COLUMNS = ["name","updatedAt","deleted","presetJson"];',
            "",
            "function getSheet_() {",
            "  const ss = SpreadsheetApp.getActiveSpreadsheet();",
            "  let sh = ss.getSheetByName(SHEET_NAME);",
            "  if (!sh) {",
            "    sh = ss.insertSheet(SHEET_NAME);",
            "    sh.appendRow(COLUMNS);",
            "    sh.setFrozenRows(1);",
            "  } else if (sh.getLastRow() === 0) {",
            "    sh.appendRow(COLUMNS);",
            "    sh.setFrozenRows(1);",
            "  }",
            "  return sh;",
            "}",
            "function readRows_(sh) {",
            "  const last = sh.getLastRow();",
            "  if (last < 2) return [];",
            "  const vals = sh.getRange(2, 1, last - 1, COLUMNS.length).getValues();",
            "  return vals.filter(r => r[0]).map(r => {",
            "    const o = {};",
            "    COLUMNS.forEach((c, i) => { o[c] = r[i] == null ? \"\" : String(r[i]); });",
            "    return o;",
            "  });",
            "}",
            "function writeRows_(sh, entries) {",
            "  const last = sh.getLastRow();",
            "  if (last >= 2) sh.getRange(2, 1, last - 1, COLUMNS.length).clearContent();",
            "  if (!entries.length) return;",
            "  const rows = entries.map(e => COLUMNS.map(c => e[c] == null ? \"\" : String(e[c])));",
            "  sh.getRange(2, 1, rows.length, COLUMNS.length).setValues(rows);",
            "}",
            "function getPresetSheet_() {",
            "  const ss = SpreadsheetApp.getActiveSpreadsheet();",
            "  let sh = ss.getSheetByName(PRESET_SHEET_NAME);",
            "  if (!sh) sh = ss.insertSheet(PRESET_SHEET_NAME);",
            "  if (sh.getLastRow() === 0) {",
            "    sh.appendRow(PRESET_COLUMNS);",
            "    sh.setFrozenRows(1);",
            "  }",
            "  return sh;",
            "}",
            "function readPresetRows_(sh) {",
            "  const last = sh.getLastRow();",
            "  if (last < 2) return [];",
            "  const vals = sh.getRange(2, 1, last - 1, PRESET_COLUMNS.length).getValues();",
            "  return vals.filter(r => r[0] !== \"\" && r[0] != null).map(r => ({",
            "    name: String(r[0]),",
            "    updatedAt: r[1] == null ? \"\" : String(r[1]),",
            "    deleted: String(r[2]) === \"true\",",
            "    presetJson: r[3] == null ? \"\" : String(r[3])",
            "  }));",
            "}",
            "function asText_(v) {",
            "  const t = v == null ? \"\" : String(v);",
            "  return /^[=+\\-@]/.test(t) ? \"'\" + t : t;",
            "}",
            "function writePresetRows_(sh, rows) {",
            "  const last = sh.getLastRow();",
            "  if (last >= 2) sh.getRange(2, 1, last - 1, PRESET_COLUMNS.length).clearContent();",
            "  if (!rows.length) return;",
            "  const range = sh.getRange(2, 1, rows.length, PRESET_COLUMNS.length);",
            "  range.setNumberFormat(\"@\");",
            "  range.setValues(rows.map(r => [asText_(r.name), asText_(r.updatedAt), r.deleted ? \"true\" : \"\", r.deleted ? \"\" : String(r.presetJson || \"\")]));",
            "}",
            "function syncPresets_(incoming) {",
            "  const sh = getPresetSheet_();",
            "  const byName = {};",
            "  readPresetRows_(sh).forEach(r => { byName[r.name] = r; });",
            "  (Array.isArray(incoming) ? incoming : []).forEach(p => {",
            "    if (!p || typeof p.name !== \"string\" || !p.name) return;",
            "    const row = { name: p.name, updatedAt: String(p.updatedAt || \"\"), deleted: p.deleted === true, presetJson: p.deleted === true ? \"\" : String(p.presetJson || \"\") };",
            "    const prev = byName[p.name];",
            "    if (!prev || row.updatedAt > prev.updatedAt) byName[p.name] = row;",
            "  });",
            "  const rows = Object.keys(byName).sort().map(k => byName[k]);",
            "  writePresetRows_(sh, rows);",
            "  return rows;",
            "}",
            "function jsonOut_(obj) {",
            "  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);",
            "}",
            "function doPost(e) {",
            "  try {",
            "    const req = JSON.parse((e && e.postData && e.postData.contents) || \"{}\");",
            "    if (SYNC_TOKEN && String(req.token || \"\") !== SYNC_TOKEN) {",
            "      return jsonOut_({ ok: false, error: \"unauthorized\" });",
            "    }",
            "    if (req.action === \"presets_sync\") {",
            "      return jsonOut_({ ok: true, presetsSupported: true, presets: syncPresets_(req.presets) });",
            "    }",
            "    const sh = getSheet_();",
            "    const existing = readRows_(sh);",
            "    if (req.action === \"ping\" || req.action === \"list\") {",
            "      return jsonOut_({ ok: true, presetsSupported: true, entries: existing });",
            "    }",
            "    const byId = {};",
            "    existing.forEach(item => { byId[item.entryId] = item; });",
            "    const incoming = Array.isArray(req.entries) ? req.entries : [];",
            "    incoming.forEach(item => {",
            "      if (!item || !item.entryId) return;",
            "      const prev = byId[item.entryId];",
            "      if (!prev || String(item.updatedAt || \"\") >= String(prev.updatedAt || \"\")) {",
            "        byId[item.entryId] = item;",
            "      }",
            "    });",
            "    const merged = Object.keys(byId).map(k => byId[k]).sort((a, b) => String(a.expirationDate).localeCompare(String(b.expirationDate)));",
            "    writeRows_(sh, merged);",
            "    return jsonOut_({ ok: true, entries: merged });",
            "  } catch (err) {",
            "    return jsonOut_({ ok: false, error: String(err && err.message || err) });",
            "  }",
            "}",
            "function doGet() {",
            "  return jsonOut_({ ok: true, service: \"Restriction Manager 4.0 Expiry Sync\" });",
            "}"
        ].join("\n");
    }
    // Phase 6D: Pure helpers for in-WME notification center, geographic zone clustering & direct update matching.
    function parsePermalinkCoords(permalink) {
        if (typeof permalink !== "string" || !permalink) return null;
        const lonM = /[?&]lon=([-0-9.]+)/.exec(permalink);
        const latM = /[?&]lat=([-0-9.]+)/.exec(permalink);
        if (!lonM || !latM) return null;
        const lon = Number(lonM[1]);
        const lat = Number(latM[1]);
        if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) return null;
        return { lon, lat };
    }
    function haversineMeters(a, b) {
        if (!a || !b) return Infinity;
        const R = 6371000;
        const toRad = d => (d * Math.PI) / 180;
        const dLat = toRad(b.lat - a.lat);
        const dLon = toRad(b.lon - a.lon);
        const lat1 = toRad(a.lat);
        const lat2 = toRad(b.lat);
        const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * (Math.sin(dLon / 2) ** 2);
        return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    }
    function computeSegmentsViewport(entries) {
        const coords = [];
        for (const e of (Array.isArray(entries) ? entries : [])) {
            const c = parsePermalinkCoords(e?.permalink);
            if (c) coords.push(c);
        }
        if (!coords.length) return null;
        let minLon = coords[0].lon, maxLon = coords[0].lon;
        let minLat = coords[0].lat, maxLat = coords[0].lat;
        for (const c of coords) {
            if (c.lon < minLon) minLon = c.lon;
            if (c.lon > maxLon) maxLon = c.lon;
            if (c.lat < minLat) minLat = c.lat;
            if (c.lat > maxLat) maxLat = c.lat;
        }
        const lon = Number(((minLon + maxLon) / 2).toFixed(5));
        const lat = Number(((minLat + maxLat) / 2).toFixed(5));
        const spanMeters = Math.round(haversineMeters({ lon: minLon, lat: minLat }, { lon: maxLon, lat: maxLat }));
        const zoomLevel = spanMeters <= 150 ? 18 : (spanMeters <= 500 ? 17 : (spanMeters <= 1500 ? 16 : 15));
        return { lon, lat, zoomLevel, spanMeters, singleViewport: spanMeters <= 1500 };
    }
    function clusterEntriesByProximity(entries, maxSpanMeters = 1500, maxPerCluster = MAX_DRAFT_TIME_FRAMES) {
        const list = (Array.isArray(entries) ? entries : []).map(normalizeExpiryEntry).filter(Boolean);
        const limit = Math.max(1, Math.min(MAX_DRAFT_TIME_FRAMES, Number(maxPerCluster) || MAX_DRAFT_TIME_FRAMES));
        const clusters = [];
        for (const entry of list) {
            const coord = parsePermalinkCoords(entry.permalink);
            let placed = false;
            if (coord) {
                for (const cl of clusters) {
                    if (!cl.anchor || cl.entries.length >= limit) continue;
                    const dist = haversineMeters(cl.anchor, coord);
                    if (dist <= maxSpanMeters) {
                        cl.entries.push(entry);
                        placed = true;
                        break;
                    }
                }
            }
            if (!placed) {
                clusters.push({ anchor: coord, entries: [entry] });
            }
        }
        const totalZones = clusters.length;
        return clusters.map((cl, idx) => {
            const seen = new Set();
            const segmentIds = [];
            for (const e of cl.entries) {
                if (!seen.has(e.segmentId)) { seen.add(e.segmentId); segmentIds.push(e.segmentId); }
            }
            return {
                zoneIndex: idx + 1,
                totalZones,
                entries: cl.entries,
                segmentIds,
                viewport: computeSegmentsViewport(cl.entries)
            };
        });
    }
    function buildNotificationItems(expiryEntries, calendars, warnDays = EXPIRY_WARNING_DAYS, todayYmd = null) {
        const now = new Date();
        const today = isScheduleDate(todayYmd) ? todayYmd : calYmdUTC(now.getFullYear(), now.getMonth() + 1, now.getDate());
        const normEntries = (Array.isArray(expiryEntries) ? expiryEntries : []).map(normalizeExpiryEntry).filter(Boolean);
        const activeEntries = normEntries.filter(e => e.status === "ACTIVE");
        const calAlerts = collectCalendarExpiryAlerts(calendars, today);
        const resAlerts = collectRestrictionExpiryAlerts(activeEntries, warnDays, today);
        const coveredEntryIds = new Set();
        const items = [];

        for (const cal of calAlerts) {
            const calDaysLeft = Number.isFinite(cal.daysLeft) ? cal.daysLeft : calDaysBetween(today, cal.date);
            const nameKey = String(cal.name || "").trim().toLowerCase();
            const linked = nameKey
                ? activeEntries.filter(e => e.calendarName.trim().toLowerCase() === nameKey)
                : [];
            for (const le of linked) coveredEntryIds.add(le.entryId);
            const clusters = linked.length ? clusterEntriesByProximity(linked) : [];
            if (clusters.length) {
                const first = clusters[0];
                items.push({
                    id: "cal:" + cal.id,
                    kind: "CALENDAR",
                    calendarId: cal.id,
                    calendarName: cal.name,
                    monthly: Boolean(cal.monthly),
                    title: cal.name,
                    subtitle: first.entries[0]?.streetCity || "",
                    date: cal.date,
                    daysLeft: calDaysLeft,
                    expired: Boolean(cal.expired),
                    zoneIndex: 1,
                    totalZones: clusters.length,
                    allClusters: clusters,
                    entries: first.entries,
                    segmentIds: first.segmentIds,
                    totalSegments: linked.length,
                    viewport: first.viewport
                });
            } else {
                items.push({
                    id: "cal:" + cal.id,
                    kind: "CALENDAR",
                    calendarId: cal.id,
                    calendarName: cal.name,
                    monthly: Boolean(cal.monthly),
                    title: cal.name,
                    subtitle: "",
                    date: cal.date,
                    daysLeft: calDaysLeft,
                    expired: Boolean(cal.expired),
                    zoneIndex: 0,
                    totalZones: 0,
                    allClusters: [],
                    entries: [],
                    segmentIds: [],
                    totalSegments: 0,
                    viewport: null
                });
            }
        }

        // Group remaining restriction alerts by expirationDate + note + calendarName, then cluster by zone.
        const remaining = resAlerts.filter(a => !coveredEntryIds.has(a.entry.entryId));
        const groups = new Map();
        for (const al of remaining) {
            const key = [
                al.entry.expirationDate,
                al.entry.calendarName.trim().toLowerCase(),
                al.entry.note.trim().toLowerCase()
            ].join("|");
            if (!groups.has(key)) groups.set(key, { alert: al, entries: [] });
            groups.get(key).entries.push(al.entry);
        }
        for (const [, grp] of groups) {
            const clusters = clusterEntriesByProximity(grp.entries);
            const first = clusters[0];
            if (!first) continue;
            const lead = first.entries[0];
            const calName = lead.calendarName || "";
            const title = lead.note || lead.streetCity || ("#" + lead.segmentId);
            const subtitle = lead.note && lead.streetCity ? lead.streetCity : "";
            items.push({
                id: "res:" + lead.entryId,
                kind: "RESTRICTION",
                calendarId: null,
                calendarName: calName,
                monthly: false,
                title,
                subtitle,
                date: grp.alert.date,
                daysLeft: grp.alert.daysLeft,
                expired: Boolean(grp.alert.expired),
                zoneIndex: 1,
                totalZones: clusters.length,
                allClusters: clusters,
                entries: first.entries,
                segmentIds: first.segmentIds,
                totalSegments: grp.entries.length,
                viewport: first.viewport
            });
        }

        items.sort((a, b) => a.daysLeft - b.daysLeft || a.id.localeCompare(b.id));
        return items;
    }
    function findMatchingRestrictionIndexForExpiry(segment, targetExpirationDate) {
        const rows = segment?.restrictions;
        if (!Array.isArray(rows) || !rows.length) return null;
        const editable = [];
        for (let i = 0; i < rows.length; i++) {
            if (canDeleteExistingRestrictionInWizard(rows[i])) {
                editable.push({ index: i + 1, row: rows[i] });
            }
        }
        if (!editable.length) return null;
        if (isScheduleDate(targetExpirationDate)) {
            const exact = editable.filter(item => {
                const frames = Array.isArray(item.row?.timeFrames) ? item.row.timeFrames : [];
                return frames.some(f => f?.repeatYearly !== true && String(f?.endDate || "").trim() === targetExpirationDate);
            });
            if (exact.length === 1) return exact[0].index;
        }
        const withAnyEnd = editable.filter(item => Boolean(extractExpirationDateFromRestrictions([item.row])));
        if (withAnyEnd.length === 1) return withAnyEnd[0].index;
        if (editable.length === 1) return editable[0].index;
        return null;
    }
    function resolveSupersededExpiryEntries(storage, segmentIds, keepEntryIds = [], nowIso = null) {
        if (!storage || typeof storage.getItem !== "function") return 0;
        const segSet = new Set((Array.isArray(segmentIds) ? segmentIds : []).map(id => String(id)));
        if (!segSet.size) return 0;
        const keepSet = new Set((Array.isArray(keepEntryIds) ? keepEntryIds : []).map(id => String(id)));
        const ts = nowIso || new Date().toISOString();
        const list = readExpiryEntries(storage);
        let resolved = 0;
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (item.status === "ACTIVE" && segSet.has(item.segmentId) && !keepSet.has(item.entryId)) {
                list[i] = { ...item, status: "DONE", updatedAt: ts };
                resolved++;
            }
        }
        if (resolved > 0) writeExpiryEntries(storage, list);
        return resolved;
    }
    // ISO 3166-1 / ISO 3166-2: static first-level territory names, embedded to
    // avoid network/library dependencies for the choice of country or subdivision.
    // Generated from the pycountry iso-codes catalog (source: Debian iso-codes).
    // Holiday coverage comes from Nager.Date separately; these lists are not a
    // guarantee that a particular region has a separately listed holiday.
    const ISO_COUNTRIES = {"AF":"Afghanistan","AL":"Albania","DZ":"Algeria","AS":"American Samoa","AD":"Andorra","AO":"Angola","AI":"Anguilla","AQ":"Antarctica","AG":"Antigua and Barbuda","AR":"Argentina","AM":"Armenia","AW":"Aruba","AU":"Australia","AT":"Austria","AZ":"Azerbaijan","BS":"Bahamas","BH":"Bahrain","BD":"Bangladesh","BB":"Barbados","BY":"Belarus","BE":"Belgium","BZ":"Belize","BJ":"Benin","BM":"Bermuda","BT":"Bhutan","BO":"Bolivia, Plurinational State of","BQ":"Bonaire, Sint Eustatius and Saba","BA":"Bosnia and Herzegovina","BW":"Botswana","BV":"Bouvet Island","BR":"Brazil","IO":"British Indian Ocean Territory","BN":"Brunei Darussalam","BG":"Bulgaria","BF":"Burkina Faso","BI":"Burundi","CV":"Cabo Verde","KH":"Cambodia","CM":"Cameroon","CA":"Canada","KY":"Cayman Islands","CF":"Central African Republic","TD":"Chad","CL":"Chile","CN":"China","CX":"Christmas Island","CC":"Cocos (Keeling) Islands","CO":"Colombia","KM":"Comoros","CG":"Congo","CD":"Congo, The Democratic Republic of the","CK":"Cook Islands","CR":"Costa Rica","HR":"Croatia","CU":"Cuba","CW":"Curaçao","CY":"Cyprus","CZ":"Czechia","CI":"Côte d'Ivoire","DK":"Denmark","DJ":"Djibouti","DM":"Dominica","DO":"Dominican Republic","EC":"Ecuador","EG":"Egypt","SV":"El Salvador","GQ":"Equatorial Guinea","ER":"Eritrea","EE":"Estonia","SZ":"Eswatini","ET":"Ethiopia","FK":"Falkland Islands (Malvinas)","FO":"Faroe Islands","FJ":"Fiji","FI":"Finland","FR":"France","GF":"French Guiana","PF":"French Polynesia","TF":"French Southern Territories","GA":"Gabon","GM":"Gambia","GE":"Georgia","DE":"Germany","GH":"Ghana","GI":"Gibraltar","GR":"Greece","GL":"Greenland","GD":"Grenada","GP":"Guadeloupe","GU":"Guam","GT":"Guatemala","GG":"Guernsey","GN":"Guinea","GW":"Guinea-Bissau","GY":"Guyana","HT":"Haiti","HM":"Heard Island and McDonald Islands","VA":"Holy See (Vatican City State)","HN":"Honduras","HK":"Hong Kong","HU":"Hungary","IS":"Iceland","IN":"India","ID":"Indonesia","IR":"Iran, Islamic Republic of","IQ":"Iraq","IE":"Ireland","IM":"Isle of Man","IL":"Israel","IT":"Italy","JM":"Jamaica","JP":"Japan","JE":"Jersey","JO":"Jordan","KZ":"Kazakhstan","KE":"Kenya","KI":"Kiribati","KP":"Korea, Democratic People's Republic of","KR":"Korea, Republic of","KW":"Kuwait","KG":"Kyrgyzstan","LA":"Lao People's Democratic Republic","LV":"Latvia","LB":"Lebanon","LS":"Lesotho","LR":"Liberia","LY":"Libya","LI":"Liechtenstein","LT":"Lithuania","LU":"Luxembourg","MO":"Macao","MG":"Madagascar","MW":"Malawi","MY":"Malaysia","MV":"Maldives","ML":"Mali","MT":"Malta","MH":"Marshall Islands","MQ":"Martinique","MR":"Mauritania","MU":"Mauritius","YT":"Mayotte","MX":"Mexico","FM":"Micronesia, Federated States of","MD":"Moldova, Republic of","MC":"Monaco","MN":"Mongolia","ME":"Montenegro","MS":"Montserrat","MA":"Morocco","MZ":"Mozambique","MM":"Myanmar","NA":"Namibia","NR":"Nauru","NP":"Nepal","NL":"Netherlands","NC":"New Caledonia","NZ":"New Zealand","NI":"Nicaragua","NE":"Niger","NG":"Nigeria","NU":"Niue","NF":"Norfolk Island","MK":"North Macedonia","MP":"Northern Mariana Islands","NO":"Norway","OM":"Oman","PK":"Pakistan","PW":"Palau","PS":"Palestine, State of","PA":"Panama","PG":"Papua New Guinea","PY":"Paraguay","PE":"Peru","PH":"Philippines","PN":"Pitcairn","PL":"Poland","PT":"Portugal","PR":"Puerto Rico","QA":"Qatar","RO":"Romania","RU":"Russian Federation","RW":"Rwanda","RE":"Réunion","BL":"Saint Barthélemy","SH":"Saint Helena, Ascension and Tristan da Cunha","KN":"Saint Kitts and Nevis","LC":"Saint Lucia","MF":"Saint Martin (French part)","PM":"Saint Pierre and Miquelon","VC":"Saint Vincent and the Grenadines","WS":"Samoa","SM":"San Marino","ST":"Sao Tome and Principe","SA":"Saudi Arabia","SN":"Senegal","RS":"Serbia","SC":"Seychelles","SL":"Sierra Leone","SG":"Singapore","SX":"Sint Maarten (Dutch part)","SK":"Slovakia","SI":"Slovenia","SB":"Solomon Islands","SO":"Somalia","ZA":"South Africa","GS":"South Georgia and the South Sandwich Islands","SS":"South Sudan","ES":"Spain","LK":"Sri Lanka","SD":"Sudan","SR":"Suriname","SJ":"Svalbard and Jan Mayen","SE":"Sweden","CH":"Switzerland","SY":"Syrian Arab Republic","TW":"Taiwan, Province of China","TJ":"Tajikistan","TZ":"Tanzania, United Republic of","TH":"Thailand","TL":"Timor-Leste","TG":"Togo","TK":"Tokelau","TO":"Tonga","TT":"Trinidad and Tobago","TN":"Tunisia","TM":"Turkmenistan","TC":"Turks and Caicos Islands","TV":"Tuvalu","TR":"Türkiye","UG":"Uganda","UA":"Ukraine","AE":"United Arab Emirates","GB":"United Kingdom","US":"United States","UM":"United States Minor Outlying Islands","UY":"Uruguay","UZ":"Uzbekistan","VU":"Vanuatu","VE":"Venezuela, Bolivarian Republic of","VN":"Viet Nam","VG":"Virgin Islands, British","VI":"Virgin Islands, U.S.","WF":"Wallis and Futuna","EH":"Western Sahara","YE":"Yemen","ZM":"Zambia","ZW":"Zimbabwe","AX":"Åland Islands"};
    const ISO_SUBDIVISIONS = {"AD":[["07","Andorra la Vella"],["02","Canillo"],["03","Encamp"],["08","Escaldes-Engordany"],["04","La Massana"],["05","Ordino"],["06","Sant Julià de Lòria"]],"AE":[["AZ","Abū Z̧aby"],["FU","Al Fujayrah"],["SH","Ash Shāriqah"],["DU","Dubayy"],["RK","Ra’s al Khaymah"],["UQ","Umm al Qaywayn"],["AJ","‘Ajmān"]],"AF":[["BDS","Badakhshān"],["BGL","Baghlān"],["BAL","Balkh"],["BDG","Bādghīs"],["BAM","Bāmyān"],["DAY","Dāykundī"],["FRA","Farāh"],["FYB","Fāryāb"],["GHA","Ghaznī"],["GHO","Ghōr"],["HEL","Helmand"],["HER","Herāt"],["JOW","Jowzjān"],["KAN","Kandahār"],["KHO","Khōst"],["KNR","Kunaṟ"],["KDZ","Kunduz"],["KAB","Kābul"],["KAP","Kāpīsā"],["LAG","Laghmān"],["LOG","Lōgar"],["NAN","Nangarhār"],["NIM","Nīmrōz"],["NUR","Nūristān"],["PIA","Paktiyā"],["PKA","Paktīkā"],["PAN","Panjshayr"],["PAR","Parwān"],["SAM","Samangān"],["SAR","Sar-e Pul"],["TAK","Takhār"],["URU","Uruzgān"],["WAR","Wardak"],["ZAB","Zābul"]],"AG":[["10","Barbuda"],["11","Redonda"],["03","Saint George"],["04","Saint John"],["05","Saint Mary"],["06","Saint Paul"],["07","Saint Peter"],["08","Saint Philip"]],"AL":[["01","Berat"],["09","Dibër"],["02","Durrës"],["03","Elbasan"],["04","Fier"],["05","Gjirokastër"],["06","Korçë"],["07","Kukës"],["08","Lezhë"],["10","Shkodër"],["11","Tiranë"],["12","Vlorë"]],"AM":[["AG","Aragac̣otn"],["AR","Ararat"],["AV","Armavir"],["ER","Erevan"],["GR","Geġark'unik'"],["KT","Kotayk'"],["LO","Loṙi"],["SU","Syunik'"],["TV","Tavuš"],["VD","Vayoć Jor"],["SH","Širak"]],"AO":[["BGO","Bengo"],["BGU","Benguela"],["BIE","Bié"],["CAB","Cabinda"],["CCU","Cuando Cubango"],["CNO","Cuanza-Norte"],["CUS","Cuanza-Sul"],["CNN","Cunene"],["HUA","Huambo"],["HUI","Huíla"],["LUA","Luanda"],["LNO","Lunda-Norte"],["LSU","Lunda-Sul"],["MAL","Malange"],["MOX","Moxico"],["NAM","Namibe"],["UIG","Uíge"],["ZAI","Zaire"]],"AR":[["B","Buenos Aires"],["K","Catamarca"],["H","Chaco"],["U","Chubut"],["C","Ciudad Autónoma de Buenos Aires"],["W","Corrientes"],["X","Córdoba"],["E","Entre Ríos"],["P","Formosa"],["Y","Jujuy"],["L","La Pampa"],["F","La Rioja"],["M","Mendoza"],["N","Misiones"],["Q","Neuquén"],["R","Río Negro"],["A","Salta"],["J","San Juan"],["D","San Luis"],["Z","Santa Cruz"],["S","Santa Fe"],["G","Santiago del Estero"],["V","Tierra del Fuego"],["T","Tucumán"]],"AT":[["1","Burgenland"],["2","Kärnten"],["3","Niederösterreich"],["4","Oberösterreich"],["5","Salzburg"],["6","Steiermark"],["7","Tirol"],["8","Vorarlberg"],["9","Wien"]],"AU":[["ACT","Australian Capital Territory"],["NSW","New South Wales"],["NT","Northern Territory"],["QLD","Queensland"],["SA","South Australia"],["TAS","Tasmania"],["VIC","Victoria"],["WA","Western Australia"]],"AZ":[["ABS","Abşeron"],["AST","Astara"],["AGC","Ağcabədi"],["AGM","Ağdam"],["AGS","Ağdaş"],["AGA","Ağstafa"],["AGU","Ağsu"],["BA","Bakı"],["BAL","Balakən"],["BEY","Beyləqan"],["BIL","Biləsuvar"],["BAR","Bərdə"],["CAB","Cəbrayıl"],["CAL","Cəlilabad"],["DAS","Daşkəsən"],["FUZ","Füzuli"],["GOR","Goranboy"],["GYG","Göygöl"],["GOY","Göyçay"],["GAD","Gədəbəy"],["GA","Gəncə"],["HAC","Hacıqabul"],["IMI","İmişli"],["ISM","İsmayıllı"],["KUR","Kürdəmir"],["KAL","Kəlbəcər"],["LAC","Laçın"],["LER","Lerik"],["LA","Lənkəran"],["LAN","Lənkəran"],["MAS","Masallı"],["MI","Mingəçevir"],["NA","Naftalan"],["NX","Naxçıvan"],["NEF","Neftçala"],["OGU","Oğuz"],["QAX","Qax"],["QAZ","Qazax"],["QOB","Qobustan"],["QBA","Quba"],["QBI","Qubadlı"],["QUS","Qusar"],["QAB","Qəbələ"],["SAT","Saatlı"],["SAB","Sabirabad"],["SAL","Salyan"],["SMX","Samux"],["SIY","Siyəzən"],["SM","Sumqayıt"],["TOV","Tovuz"],["TAR","Tərtər"],["UCA","Ucar"],["XA","Xankəndi"],["XAC","Xaçmaz"],["XCI","Xocalı"],["XVD","Xocavənd"],["XIZ","Xızı"],["YAR","Yardımlı"],["YE","Yevlax"],["YEV","Yevlax"],["ZAQ","Zaqatala"],["ZAN","Zəngilan"],["ZAR","Zərdab"],["SBN","Şabran"],["SMI","Şamaxı"],["SR","Şirvan"],["SUS","Şuşa"],["SA","Şəki"],["SAK","Şəki"],["SKR","Şəmkir"]],"BA":[["BRC","Brčko distrikt"],["BIH","Federacija Bosne i Hercegovine"],["SRP","Republika Srpska"]],"BB":[["01","Christ Church"],["02","Saint Andrew"],["03","Saint George"],["04","Saint James"],["05","Saint John"],["06","Saint Joseph"],["07","Saint Lucy"],["08","Saint Michael"],["09","Saint Peter"],["10","Saint Philip"],["11","Saint Thomas"]],"BD":[["A","Barishal"],["B","Chattogram"],["C","Dhaka"],["D","Khulna"],["H","Mymensingh"],["E","Rajshahi"],["F","Rangpur"],["G","Sylhet"]],"BE":[["BRU","Bruxelles-Capitale, Région de"],["VLG","Vlaams Gewest"],["WAL","wallonne, Région"]],"BF":[["01","Boucle du Mouhoun"],["02","Cascades"],["03","Centre"],["04","Centre-Est"],["05","Centre-Nord"],["06","Centre-Ouest"],["07","Centre-Sud"],["08","Est"],["09","Hauts-Bassins"],["10","Nord"],["11","Plateau-Central"],["12","Sahel"],["13","Sud-Ouest"]],"BG":[["01","Blagoevgrad"],["02","Burgas"],["08","Dobrich"],["07","Gabrovo"],["26","Haskovo"],["09","Kardzhali"],["10","Kyustendil"],["11","Lovech"],["12","Montana"],["13","Pazardzhik"],["14","Pernik"],["15","Pleven"],["16","Plovdiv"],["17","Razgrad"],["18","Ruse"],["27","Shumen"],["19","Silistra"],["20","Sliven"],["21","Smolyan"],["23","Sofia"],["22","Sofia (stolitsa)"],["24","Stara Zagora"],["25","Targovishte"],["03","Varna"],["04","Veliko Tarnovo"],["05","Vidin"],["06","Vratsa"],["28","Yambol"]],"BH":[["14","Al Janūbīyah"],["15","Al Muḩarraq"],["13","Al ‘Āşimah"],["17","Ash Shamālīyah"]],"BI":[["BB","Bubanza"],["BM","Bujumbura Mairie"],["BL","Bujumbura Rural"],["BR","Bururi"],["CA","Cankuzo"],["CI","Cibitoke"],["GI","Gitega"],["KR","Karuzi"],["KY","Kayanza"],["KI","Kirundo"],["MA","Makamba"],["MU","Muramvya"],["MY","Muyinga"],["MW","Mwaro"],["NG","Ngozi"],["RM","Rumonge"],["RT","Rutana"],["RY","Ruyigi"]],"BJ":[["AL","Alibori"],["AK","Atacora"],["AQ","Atlantique"],["BO","Borgou"],["CO","Collines"],["KO","Couffo"],["DO","Donga"],["LI","Littoral"],["MO","Mono"],["OU","Ouémé"],["PL","Plateau"],["ZO","Zou"]],"BN":[["BE","Belait"],["BM","Brunei-Muara"],["TE","Temburong"],["TU","Tutong"]],"BO":[["H","Chuquisaca"],["C","Cochabamba"],["B","El Beni"],["L","La Paz"],["O","Oruro"],["N","Pando"],["P","Potosí"],["S","Santa Cruz"],["T","Tarija"]],"BQ":[["BO","Bonaire"],["SA","Saba"],["SE","Sint Eustatius"]],"BR":[["AC","Acre"],["AL","Alagoas"],["AP","Amapá"],["AM","Amazonas"],["BA","Bahia"],["CE","Ceará"],["DF","Distrito Federal"],["ES","Espírito Santo"],["GO","Goiás"],["MA","Maranhão"],["MT","Mato Grosso"],["MS","Mato Grosso do Sul"],["MG","Minas Gerais"],["PR","Paraná"],["PB","Paraíba"],["PA","Pará"],["PE","Pernambuco"],["PI","Piauí"],["RJ","Rio de Janeiro"],["RN","Rio Grande do Norte"],["RS","Rio Grande do Sul"],["RO","Rondônia"],["RR","Roraima"],["SC","Santa Catarina"],["SE","Sergipe"],["SP","São Paulo"],["TO","Tocantins"]],"BS":[["AK","Acklins"],["BY","Berry Islands"],["BI","Bimini"],["BP","Black Point"],["CI","Cat Island"],["CO","Central Abaco"],["CS","Central Andros"],["CE","Central Eleuthera"],["FP","City of Freeport"],["CK","Crooked Island and Long Cay"],["EG","East Grand Bahama"],["EX","Exuma"],["GC","Grand Cay"],["HI","Harbour Island"],["HT","Hope Town"],["IN","Inagua"],["LI","Long Island"],["MC","Mangrove Cay"],["MG","Mayaguana"],["MI","Moore's Island"],["NP","New Providence"],["NO","North Abaco"],["NS","North Andros"],["NE","North Eleuthera"],["RI","Ragged Island"],["RC","Rum Cay"],["SS","San Salvador"],["SO","South Abaco"],["SA","South Andros"],["SE","South Eleuthera"],["SW","Spanish Wells"],["WG","West Grand Bahama"]],"BT":[["33","Bumthang"],["12","Chhukha"],["22","Dagana"],["GA","Gasa"],["13","Haa"],["44","Lhuentse"],["42","Monggar"],["11","Paro"],["43","Pema Gatshel"],["23","Punakha"],["45","Samdrup Jongkhar"],["14","Samtse"],["31","Sarpang"],["15","Thimphu"],["TY","Trashi Yangtse"],["41","Trashigang"],["32","Trongsa"],["21","Tsirang"],["24","Wangdue Phodrang"],["34","Zhemgang"]],"BW":[["CE","Central"],["CH","Chobe"],["FR","Francistown"],["GA","Gaborone"],["GH","Ghanzi"],["JW","Jwaneng"],["KG","Kgalagadi"],["KL","Kgatleng"],["KW","Kweneng"],["LO","Lobatse"],["NE","North East"],["NW","North West"],["SP","Selibe Phikwe"],["SE","South East"],["SO","Southern"],["ST","Sowa Town"]],"BY":[["BR","Bresckaja voblasć"],["HO","Gomel'skaja oblast'"],["HM","Gorod Minsk"],["HR","Grodnenskaja oblast'"],["MA","Mahilioŭskaja voblasć"],["MI","Minskaja oblast'"],["VI","Viciebskaja voblasć"]],"BZ":[["BZ","Belize"],["CY","Cayo"],["CZL","Corozal"],["OW","Orange Walk"],["SC","Stann Creek"],["TOL","Toledo"]],"CA":[["AB","Alberta"],["BC","British Columbia"],["MB","Manitoba"],["NB","New Brunswick"],["NL","Newfoundland and Labrador"],["NT","Northwest Territories"],["NS","Nova Scotia"],["NU","Nunavut"],["ON","Ontario"],["PE","Prince Edward Island"],["QC","Quebec"],["SK","Saskatchewan"],["YT","Yukon"]],"CD":[["BU","Bas-Uélé"],["HK","Haut-Katanga"],["HL","Haut-Lomami"],["HU","Haut-Uélé"],["IT","Ituri"],["KS","Kasaï"],["KC","Kasaï Central"],["KE","Kasaï Oriental"],["KN","Kinshasa"],["BC","Kongo Central"],["KG","Kwango"],["KL","Kwilu"],["LO","Lomami"],["LU","Lualaba"],["MN","Mai-Ndombe"],["MA","Maniema"],["MO","Mongala"],["NK","Nord-Kivu"],["NU","Nord-Ubangi"],["SA","Sankuru"],["SK","Sud-Kivu"],["SU","Sud-Ubangi"],["TA","Tanganyika"],["TO","Tshopo"],["TU","Tshuapa"],["EQ","Équateur"]],"CF":[["BB","Bamingui-Bangoran"],["BGF","Bangui"],["BK","Basse-Kotto"],["KB","Gribingui"],["HM","Haut-Mbomou"],["HK","Haute-Kotto"],["HS","Haute-Sangha / Mambéré-Kadéï"],["KG","Kémo-Gribingui"],["LB","Lobaye"],["MB","Mbomou"],["NM","Nana-Mambéré"],["MP","Ombella-Mpoko"],["UK","Ouaka"],["AC","Ouham"],["OP","Ouham-Pendé"],["SE","Sangha"],["VK","Vakaga"]],"CG":[["11","Bouenza"],["BZV","Brazzaville"],["8","Cuvette"],["15","Cuvette-Ouest"],["5","Kouilou"],["7","Likouala"],["2","Lékoumou"],["9","Niari"],["14","Plateaux"],["16","Pointe-Noire"],["12","Pool"],["13","Sangha"]],"CH":[["AG","Aargau"],["AR","Appenzell Ausserrhoden"],["AI","Appenzell Innerrhoden"],["BL","Basel-Landschaft"],["BS","Basel-Stadt"],["BE","Berne"],["FR","Fribourg"],["GE","Genève"],["GL","Glarus"],["GR","Graubünden"],["JU","Jura"],["LU","Luzern"],["NE","Neuchâtel"],["NW","Nidwalden"],["OW","Obwalden"],["SG","Sankt Gallen"],["SH","Schaffhausen"],["SZ","Schwyz"],["SO","Solothurn"],["TG","Thurgau"],["TI","Ticino"],["UR","Uri"],["VS","Valais"],["VD","Vaud"],["ZG","Zug"],["ZH","Zürich"]],"CI":[["AB","Abidjan"],["BS","Bas-Sassandra"],["CM","Comoé"],["DN","Denguélé"],["GD","Gôh-Djiboua"],["LC","Lacs"],["LG","Lagunes"],["MG","Montagnes"],["SM","Sassandra-Marahoué"],["SV","Savanes"],["VB","Vallée du Bandama"],["WR","Woroba"],["YM","Yamoussoukro"],["ZZ","Zanzan"]],"CL":[["AI","Aisén del General Carlos Ibañez del Campo"],["AN","Antofagasta"],["AP","Arica y Parinacota"],["AT","Atacama"],["BI","Biobío"],["CO","Coquimbo"],["AR","La Araucanía"],["LI","Libertador General Bernardo O'Higgins"],["LL","Los Lagos"],["LR","Los Ríos"],["MA","Magallanes"],["ML","Maule"],["RM","Región Metropolitana de Santiago"],["TA","Tarapacá"],["VS","Valparaíso"],["NB","Ñuble"]],"CM":[["AD","Adamaoua"],["CE","Centre"],["ES","East"],["EN","Far North"],["LT","Littoral"],["NO","North"],["NW","North-West"],["SU","South"],["SW","South-West"],["OU","West"]],"CN":[["AH","Anhui Sheng"],["BJ","Beijing Shi"],["CQ","Chongqing Shi"],["FJ","Fujian Sheng"],["GS","Gansu Sheng"],["GD","Guangdong Sheng"],["GX","Guangxi Zhuangzu Zizhiqu"],["GZ","Guizhou Sheng"],["HI","Hainan Sheng"],["HE","Hebei Sheng"],["HL","Heilongjiang Sheng"],["HA","Henan Sheng"],["HK","Hong Kong SAR"],["HB","Hubei Sheng"],["HN","Hunan Sheng"],["JS","Jiangsu Sheng"],["JX","Jiangxi Sheng"],["JL","Jilin Sheng"],["LN","Liaoning Sheng"],["MO","Macao SAR"],["NM","Nei Mongol Zizhiqu"],["NX","Ningxia Huizu Zizhiqu"],["QH","Qinghai Sheng"],["SN","Shaanxi Sheng"],["SD","Shandong Sheng"],["SH","Shanghai Shi"],["SX","Shanxi Sheng"],["SC","Sichuan Sheng"],["TW","Taiwan Sheng"],["TJ","Tianjin Shi"],["XJ","Xinjiang Uygur Zizhiqu"],["XZ","Xizang Zizhiqu"],["YN","Yunnan Sheng"],["ZJ","Zhejiang Sheng"]],"CO":[["AMA","Amazonas"],["ANT","Antioquia"],["ARA","Arauca"],["ATL","Atlántico"],["BOL","Bolívar"],["BOY","Boyacá"],["CAL","Caldas"],["CAQ","Caquetá"],["CAS","Casanare"],["CAU","Cauca"],["CES","Cesar"],["CHO","Chocó"],["CUN","Cundinamarca"],["COR","Córdoba"],["DC","Distrito Capital de Bogotá"],["GUA","Guainía"],["GUV","Guaviare"],["HUI","Huila"],["LAG","La Guajira"],["MAG","Magdalena"],["MET","Meta"],["NAR","Nariño"],["NSA","Norte de Santander"],["PUT","Putumayo"],["QUI","Quindío"],["RIS","Risaralda"],["SAP","San Andrés, Providencia y Santa Catalina"],["SAN","Santander"],["SUC","Sucre"],["TOL","Tolima"],["VAC","Valle del Cauca"],["VAU","Vaupés"],["VID","Vichada"]],"CR":[["A","Alajuela"],["C","Cartago"],["G","Guanacaste"],["H","Heredia"],["L","Limón"],["P","Puntarenas"],["SJ","San José"]],"CU":[["15","Artemisa"],["09","Camagüey"],["08","Ciego de Ávila"],["06","Cienfuegos"],["12","Granma"],["14","Guantánamo"],["11","Holguín"],["99","Isla de la Juventud"],["03","La Habana"],["10","Las Tunas"],["04","Matanzas"],["16","Mayabeque"],["01","Pinar del Río"],["07","Sancti Spíritus"],["13","Santiago de Cuba"],["05","Villa Clara"]],"CV":[["B","Ilhas de Barlavento"],["S","Ilhas de Sotavento"]],"CY":[["04","Ammochostos"],["05","Baf"],["06","Girne"],["03","Larnaka"],["01","Lefkosia"],["02","Lemesos"]],"CZ":[["64","Jihomoravský kraj"],["31","Jihočeský kraj"],["41","Karlovarský kraj"],["63","Kraj Vysočina"],["52","Královéhradecký kraj"],["51","Liberecký kraj"],["80","Moravskoslezský kraj"],["71","Olomoucký kraj"],["53","Pardubický kraj"],["32","Plzeňský kraj"],["10","Praha, Hlavní město"],["20","Středočeský kraj"],["72","Zlínský kraj"],["42","Ústecký kraj"]],"DE":[["BW","Baden-Württemberg"],["BY","Bayern"],["BE","Berlin"],["BB","Brandenburg"],["HB","Bremen"],["HH","Hamburg"],["HE","Hessen"],["MV","Mecklenburg-Vorpommern"],["NI","Niedersachsen"],["NW","Nordrhein-Westfalen"],["RP","Rheinland-Pfalz"],["SL","Saarland"],["SN","Sachsen"],["ST","Sachsen-Anhalt"],["SH","Schleswig-Holstein"],["TH","Thüringen"]],"DJ":[["AS","Ali Sabieh"],["AR","Arta"],["DI","Dikhil"],["DJ","Djibouti"],["OB","Obock"],["TA","Tadjourah"]],"DK":[["84","Hovedstaden"],["82","Midtjylland"],["81","Nordjylland"],["85","Sjælland"],["83","Syddanmark"]],"DM":[["02","Saint Andrew"],["03","Saint David"],["04","Saint George"],["05","Saint John"],["06","Saint Joseph"],["07","Saint Luke"],["08","Saint Mark"],["09","Saint Patrick"],["10","Saint Paul"],["11","Saint Peter"]],"DO":[["33","Cibao Nordeste"],["34","Cibao Noroeste"],["35","Cibao Norte"],["36","Cibao Sur"],["37","El Valle"],["38","Enriquillo"],["39","Higuamo"],["40","Ozama"],["41","Valdesia"],["42","Yuma"]],"DZ":[["01","Adrar"],["16","Alger"],["23","Annaba"],["44","Aïn Defla"],["46","Aïn Témouchent"],["05","Batna"],["07","Biskra"],["09","Blida"],["50","Bordj Badji Mokhtar"],["34","Bordj Bou Arréridj"],["10","Bouira"],["35","Boumerdès"],["08","Béchar"],["06","Béjaïa"],["52","Béni Abbès"],["02","Chlef"],["25","Constantine"],["56","Djanet"],["17","Djelfa"],["32","El Bayadh"],["57","El Meghaier"],["58","El Meniaa"],["39","El Oued"],["36","El Tarf"],["47","Ghardaïa"],["24","Guelma"],["33","Illizi"],["54","In Guezzam"],["53","In Salah"],["18","Jijel"],["40","Khenchela"],["03","Laghouat"],["28","M'sila"],["29","Mascara"],["43","Mila"],["27","Mostaganem"],["26","Médéa"],["45","Naama"],["31","Oran"],["30","Ouargla"],["51","Ouled Djellal"],["04","Oum el Bouaghi"],["48","Relizane"],["20","Saïda"],["22","Sidi Bel Abbès"],["21","Skikda"],["41","Souk Ahras"],["19","Sétif"],["11","Tamanrasset"],["14","Tiaret"],["49","Timimoun"],["37","Tindouf"],["42","Tipaza"],["38","Tissemsilt"],["15","Tizi Ouzou"],["13","Tlemcen"],["55","Touggourt"],["12","Tébessa"]],"EC":[["A","Azuay"],["B","Bolívar"],["C","Carchi"],["F","Cañar"],["H","Chimborazo"],["X","Cotopaxi"],["O","El Oro"],["E","Esmeraldas"],["W","Galápagos"],["G","Guayas"],["I","Imbabura"],["L","Loja"],["R","Los Ríos"],["M","Manabí"],["S","Morona Santiago"],["N","Napo"],["D","Orellana"],["Y","Pastaza"],["P","Pichincha"],["SE","Santa Elena"],["SD","Santo Domingo de los Tsáchilas"],["U","Sucumbíos"],["T","Tungurahua"],["Z","Zamora Chinchipe"]],"EE":[["37","Harjumaa"],["39","Hiiumaa"],["45","Ida-Virumaa"],["52","Järvamaa"],["50","Jõgevamaa"],["60","Lääne-Virumaa"],["56","Läänemaa"],["68","Pärnumaa"],["64","Põlvamaa"],["71","Raplamaa"],["74","Saaremaa"],["79","Tartumaa"],["81","Valgamaa"],["84","Viljandimaa"],["87","Võrumaa"]],"EG":[["DK","Ad Daqahlīyah"],["BA","Al Baḩr al Aḩmar"],["BH","Al Buḩayrah"],["FYM","Al Fayyūm"],["GH","Al Gharbīyah"],["ALX","Al Iskandarīyah"],["IS","Al Ismā'īlīyah"],["GZ","Al Jīzah"],["MN","Al Minyā"],["MNF","Al Minūfīyah"],["KB","Al Qalyūbīyah"],["C","Al Qāhirah"],["LX","Al Uqşur"],["WAD","Al Wādī al Jadīd"],["SUZ","As Suways"],["SHR","Ash Sharqīyah"],["ASN","Aswān"],["AST","Asyūţ"],["BNS","Banī Suwayf"],["PTS","Būr Sa‘īd"],["DT","Dumyāţ"],["JS","Janūb Sīnā'"],["KFS","Kafr ash Shaykh"],["MT","Maţrūḩ"],["KN","Qinā"],["SIN","Shamāl Sīnā'"],["SHG","Sūhāj"]],"ER":[["MA","Al Awsaţ"],["DU","Al Janūbī"],["AN","Ansabā"],["DK","Debubawi K’eyyĭḥ Baḥri"],["GB","Gash-Barka"],["SK","Semienawi K’eyyĭḥ Baḥri"]],"ES":[["AN","Andalucía"],["AR","Aragón"],["AS","Asturias, Principado de"],["CN","Canarias"],["CB","Cantabria"],["CL","Castilla y León"],["CM","Castilla-La Mancha"],["CT","Catalunya [Cataluña]"],["CE","Ceuta"],["PV","Euskal Herria"],["EX","Extremadura"],["GA","Galicia [Galicia]"],["IB","Illes Balears [Islas Baleares]"],["RI","La Rioja"],["MD","Madrid, Comunidad de"],["ML","Melilla"],["MC","Murcia, Región de"],["NC","Nafarroako Foru Komunitatea*"],["VC","Valenciana, Comunidad"]],"ET":[["AA","Addis Ababa"],["AF","Afar"],["AM","Amara"],["BE","Benshangul-Gumaz"],["DD","Dire Dawa"],["GA","Gambela Peoples"],["HA","Harari People"],["OR","Oromia"],["SI","Sidama"],["SO","Somali"],["SN","Southern Nations, Nationalities and Peoples"],["SW","Southwest Ethiopia Peoples"],["TI","Tigrai"]],"FI":[["02","Etelä-Karjala"],["03","Etelä-Pohjanmaa"],["04","Etelä-Savo"],["05","Kainuu"],["06","Kanta-Häme"],["07","Keski-Pohjanmaa"],["08","Keski-Suomi"],["09","Kymenlaakso"],["01","Landskapet Åland"],["10","Lappi"],["11","Pirkanmaa"],["12","Pohjanmaa"],["13","Pohjois-Karjala"],["14","Pohjois-Pohjanmaa"],["15","Pohjois-Savo"],["16","Päijät-Häme"],["17","Satakunta"],["18","Uusimaa"],["19","Varsinais-Suomi"]],"FJ":[["C","Central"],["E","Eastern"],["N","Northern"],["R","Rotuma"],["W","Western"]],"FM":[["TRK","Chuuk"],["KSA","Kosrae"],["PNI","Pohnpei"],["YAP","Yap"]],"FR":[["ARA","Auvergne-Rhône-Alpes"],["BFC","Bourgogne-Franche-Comté"],["BRE","Bretagne"],["CVL","Centre-Val de Loire"],["CP","Clipperton"],["20R","Corse"],["GES","Grand-Est"],["971","Guadeloupe"],["973","Guyane (française)"],["HDF","Hauts-de-France"],["974","La Réunion"],["972","Martinique"],["976","Mayotte"],["NOR","Normandie"],["NAQ","Nouvelle-Aquitaine"],["NC","Nouvelle-Calédonie"],["OCC","Occitanie"],["PDL","Pays-de-la-Loire"],["PF","Polynésie française"],["PAC","Provence-Alpes-Côte-d’Azur"],["BL","Saint-Barthélemy"],["MF","Saint-Martin"],["PM","Saint-Pierre-et-Miquelon"],["TF","Terres australes françaises"],["WF","Wallis-et-Futuna"],["IDF","Île-de-France"]],"GA":[["1","Estuaire"],["2","Haut-Ogooué"],["3","Moyen-Ogooué"],["4","Ngounié"],["5","Nyanga"],["6","Ogooué-Ivindo"],["7","Ogooué-Lolo"],["8","Ogooué-Maritime"],["9","Woleu-Ntem"]],"GB":[["ENG","England"],["NIR","Northern Ireland"],["SCT","Scotland"],["WLS","Wales [Cymru GB-CYM]"]],"GD":[["01","Saint Andrew"],["02","Saint David"],["03","Saint George"],["04","Saint John"],["05","Saint Mark"],["06","Saint Patrick"],["10","Southern Grenadine Islands"]],"GE":[["AB","Abkhazia"],["AJ","Ajaria"],["GU","Guria"],["IM","Imereti"],["KA","K'akheti"],["KK","Kvemo Kartli"],["MM","Mtskheta-Mtianeti"],["RL","Rach'a-Lechkhumi-Kvemo Svaneti"],["SZ","Samegrelo-Zemo Svaneti"],["SJ","Samtskhe-Javakheti"],["SK","Shida Kartli"],["TB","Tbilisi"]],"GH":[["AF","Ahafo"],["AH","Ashanti"],["BO","Bono"],["BE","Bono East"],["CP","Central"],["EP","Eastern"],["AA","Greater Accra"],["NE","North East"],["NP","Northern"],["OT","Oti"],["SV","Savannah"],["UE","Upper East"],["UW","Upper West"],["TV","Volta"],["WP","Western"],["WN","Western North"]],"GL":[["AV","Avannaata Kommunia"],["KU","Kommune Kujalleq"],["QT","Kommune Qeqertalik"],["SM","Kommuneqarfik Sermersooq"],["QE","Qeqqata Kommunia"]],"GM":[["B","Banjul"],["M","Central River"],["L","Lower River"],["N","North Bank"],["U","Upper River"],["W","Western"]],"GN":[["B","Boké"],["C","Conakry"],["F","Faranah"],["K","Kankan"],["D","Kindia"],["L","Labé"],["M","Mamou"],["N","Nzérékoré"]],"GQ":[["C","Région Continentale"],["I","Région Insulaire"]],"GR":[["A","Anatolikí Makedonía kai Thráki"],["I","Attikí"],["G","Dytikí Elláda"],["C","Dytikí Makedonía"],["F","Ionía Nísia"],["B","Kentrikí Makedonía"],["M","Kríti"],["L","Nótio Aigaío"],["J","Pelopónnisos"],["H","Stereá Elláda"],["E","Thessalía"],["K","Vóreio Aigaío"],["69","Ágion Óros"],["D","Ípeiros"]],"GT":[["16","Alta Verapaz"],["15","Baja Verapaz"],["04","Chimaltenango"],["20","Chiquimula"],["02","El Progreso"],["05","Escuintla"],["01","Guatemala"],["13","Huehuetenango"],["18","Izabal"],["21","Jalapa"],["22","Jutiapa"],["17","Petén"],["09","Quetzaltenango"],["14","Quiché"],["11","Retalhuleu"],["03","Sacatepéquez"],["12","San Marcos"],["06","Santa Rosa"],["07","Sololá"],["10","Suchitepéquez"],["08","Totonicapán"],["19","Zacapa"]],"GW":[["BS","Bissau"],["L","Leste"],["N","Norte"],["S","Sul"]],"GY":[["BA","Barima-Waini"],["CU","Cuyuni-Mazaruni"],["DE","Demerara-Mahaica"],["EB","East Berbice-Corentyne"],["ES","Essequibo Islands-West Demerara"],["MA","Mahaica-Berbice"],["PM","Pomeroon-Supenaam"],["PT","Potaro-Siparuni"],["UD","Upper Demerara-Berbice"],["UT","Upper Takutu-Upper Essequibo"]],"HN":[["AT","Atlántida"],["CH","Choluteca"],["CL","Colón"],["CM","Comayagua"],["CP","Copán"],["CR","Cortés"],["EP","El Paraíso"],["FM","Francisco Morazán"],["GD","Gracias a Dios"],["IN","Intibucá"],["IB","Islas de la Bahía"],["LP","La Paz"],["LE","Lempira"],["OC","Ocotepeque"],["OL","Olancho"],["SB","Santa Bárbara"],["VA","Valle"],["YO","Yoro"]],"HR":[["07","Bjelovarsko-bilogorska županija"],["12","Brodsko-posavska županija"],["19","Dubrovačko-neretvanska županija"],["21","Grad Zagreb"],["18","Istarska županija"],["04","Karlovačka županija"],["06","Koprivničko-križevačka županija"],["02","Krapinsko-zagorska županija"],["09","Ličko-senjska županija"],["20","Međimurska županija"],["14","Osječko-baranjska županija"],["11","Požeško-slavonska županija"],["08","Primorsko-goranska županija"],["03","Sisačko-moslavačka županija"],["17","Splitsko-dalmatinska županija"],["05","Varaždinska županija"],["10","Virovitičko-podravska županija"],["16","Vukovarsko-srijemska županija"],["13","Zadarska županija"],["01","Zagrebačka županija"],["15","Šibensko-kninska županija"]],"HT":[["AR","Artibonite"],["CE","Centre"],["GA","Grande’Anse"],["NI","Nippes"],["ND","Nord"],["NE","Nord-Est"],["NO","Nord-Ouest"],["OU","Ouest"],["SD","Sud"],["SE","Sud-Est"]],"HU":[["BA","Baranya"],["BZ","Borsod-Abaúj-Zemplén"],["BU","Budapest"],["BK","Bács-Kiskun"],["BE","Békés"],["BC","Békéscsaba"],["CS","Csongrád-Csanád"],["DE","Debrecen"],["DU","Dunaújváros"],["EG","Eger"],["FE","Fejér"],["GY","Győr"],["GS","Győr-Moson-Sopron"],["HB","Hajdú-Bihar"],["HE","Heves"],["HV","Hódmezővásárhely"],["JN","Jász-Nagykun-Szolnok"],["KV","Kaposvár"],["KM","Kecskemét"],["KE","Komárom-Esztergom"],["MI","Miskolc"],["NK","Nagykanizsa"],["NY","Nyíregyháza"],["NO","Nógrád"],["PE","Pest"],["PS","Pécs"],["ST","Salgótarján"],["SO","Somogy"],["SN","Sopron"],["SZ","Szabolcs-Szatmár-Bereg"],["SD","Szeged"],["SS","Szekszárd"],["SK","Szolnok"],["SH","Szombathely"],["SF","Székesfehérvár"],["TB","Tatabánya"],["TO","Tolna"],["VA","Vas"],["VE","Veszprém"],["VM","Veszprém"],["ZA","Zala"],["ZE","Zalaegerszeg"],["ER","Érd"]],"ID":[["JW","Jawa"],["KA","Kalimantan"],["ML","Maluku"],["NU","Nusa Tenggara"],["PP","Papua"],["SL","Sulawesi"],["SM","Sumatera"]],"IE":[["C","Connaught"],["L","Leinster"],["M","Munster"],["U","Ulster"]],"IL":[["M","Al Awsaţ"],["D","Al Janūbī"],["JM","Al Quds"],["Z","Ash Shamālī"],["HA","H̱efa"],["TA","Tall Abīb"]],"IN":[["AN","Andaman and Nicobar Islands"],["AP","Andhra Pradesh"],["AR","Arunāchal Pradesh"],["AS","Assam"],["BR","Bihār"],["CH","Chandīgarh"],["CG","Chhattīsgarh"],["DL","Delhi"],["DH","Dādra and Nagar Haveli and Damān and Diu"],["GA","Goa"],["GJ","Gujarāt"],["HR","Haryāna"],["HP","Himāchal Pradesh"],["JK","Jammu and Kashmīr"],["JH","Jhārkhand"],["KA","Karnātaka"],["KL","Kerala"],["LA","Ladākh"],["LD","Lakshadweep"],["MP","Madhya Pradesh"],["MH","Mahārāshtra"],["MN","Manipur"],["ML","Meghālaya"],["MZ","Mizoram"],["NL","Nāgāland"],["OD","Odisha"],["PY","Puducherry"],["PB","Punjab"],["RJ","Rājasthān"],["SK","Sikkim"],["TN","Tamil Nādu"],["TS","Telangāna"],["TR","Tripura"],["UP","Uttar Pradesh"],["UK","Uttarākhand"],["WB","West Bengal"]],"IQ":[["AN","Al Anbār"],["BA","Al Başrah"],["MU","Al Muthanná"],["QA","Al Qādisīyah"],["NA","An Najaf"],["BG","Baghdād"],["BB","Bābil"],["DQ","Dhī Qār"],["DI","Diyālá"],["KR","Herêm-î Kurdistan"],["KA","Karbalā’"],["KI","Kirkūk"],["MA","Maysān"],["NI","Nīnawá"],["WA","Wāsiţ"],["SD","Şalāḩ ad Dīn"]],"IR":[["30","Alborz"],["24","Ardabīl"],["18","Būshehr"],["14","Chahār Maḩāl va Bakhtīārī"],["10","Eşfahān"],["07","Fārs"],["27","Golestān"],["01","Gīlān"],["13","Hamadān"],["22","Hormozgān"],["08","Kermān"],["05","Kermānshāh"],["29","Khorāsān-e Jonūbī"],["09","Khorāsān-e Raẕavī"],["28","Khorāsān-e Shomālī"],["06","Khūzestān"],["17","Kohgīlūyeh va Bowyer Aḩmad"],["12","Kordestān"],["15","Lorestān"],["00","Markazī"],["02","Māzandarān"],["26","Qazvīn"],["25","Qom"],["20","Semnān"],["11","Sīstān va Balūchestān"],["23","Tehrān"],["21","Yazd"],["19","Zanjān"],["04","Āz̄ārbāyjān-e Ghārbī"],["03","Āz̄ārbāyjān-e Shārqī"],["16","Īlām"]],"IS":[["7","Austurland"],["1","Höfuðborgarsvæði"],["6","Norðurland eystra"],["5","Norðurland vestra"],["8","Suðurland"],["2","Suðurnes"],["4","Vestfirðir"],["3","Vesturland"]],"IT":[["65","Abruzzo"],["77","Basilicata"],["78","Calabria"],["72","Campania"],["45","Emilia-Romagna"],["36","Friuli Venezia Giulia"],["62","Lazio"],["42","Liguria"],["25","Lombardia"],["57","Marche"],["67","Molise"],["21","Piemonte"],["75","Puglia"],["88","Sardegna"],["82","Sicilia"],["52","Toscana"],["32","Trentino-Alto Adige"],["55","Umbria"],["23","Val d'Aoste"],["34","Veneto"]],"JM":[["13","Clarendon"],["09","Hanover"],["01","Kingston"],["12","Manchester"],["04","Portland"],["02","Saint Andrew"],["06","Saint Ann"],["14","Saint Catherine"],["11","Saint Elizabeth"],["08","Saint James"],["05","Saint Mary"],["03","Saint Thomas"],["07","Trelawny"],["10","Westmoreland"]],"JO":[["BA","Al Balqā’"],["KA","Al Karak"],["MA","Al Mafraq"],["AQ","Al ‘Aqabah"],["AM","Al ‘A̅şimah"],["AZ","Az Zarqā’"],["AT","Aţ Ţafīlah"],["IR","Irbid"],["JA","Jarash"],["MN","Ma‘ān"],["MD","Mādabā"],["AJ","‘Ajlūn"]],"JP":[["23","Aichi"],["05","Akita"],["02","Aomori"],["12","Chiba"],["38","Ehime"],["18","Fukui"],["40","Fukuoka"],["07","Fukushima"],["21","Gifu"],["10","Gunma"],["34","Hiroshima"],["01","Hokkaido"],["28","Hyogo"],["08","Ibaraki"],["17","Ishikawa"],["03","Iwate"],["37","Kagawa"],["46","Kagoshima"],["14","Kanagawa"],["39","Kochi"],["43","Kumamoto"],["26","Kyoto"],["24","Mie"],["04","Miyagi"],["45","Miyazaki"],["20","Nagano"],["42","Nagasaki"],["29","Nara"],["15","Niigata"],["44","Oita"],["33","Okayama"],["47","Okinawa"],["27","Osaka"],["41","Saga"],["11","Saitama"],["25","Shiga"],["32","Shimane"],["22","Shizuoka"],["09","Tochigi"],["36","Tokushima"],["13","Tokyo"],["31","Tottori"],["16","Toyama"],["30","Wakayama"],["06","Yamagata"],["35","Yamaguchi"],["19","Yamanashi"]],"KE":[["01","Baringo"],["02","Bomet"],["03","Bungoma"],["04","Busia"],["05","Elgeyo/Marakwet"],["06","Embu"],["07","Garissa"],["08","Homa Bay"],["09","Isiolo"],["10","Kajiado"],["11","Kakamega"],["12","Kericho"],["13","Kiambu"],["14","Kilifi"],["15","Kirinyaga"],["16","Kisii"],["17","Kisumu"],["18","Kitui"],["19","Kwale"],["20","Laikipia"],["21","Lamu"],["22","Machakos"],["23","Makueni"],["24","Mandera"],["25","Marsabit"],["26","Meru"],["27","Migori"],["28","Mombasa"],["29","Murang'a"],["30","Nairobi City"],["31","Nakuru"],["32","Nandi"],["33","Narok"],["34","Nyamira"],["35","Nyandarua"],["36","Nyeri"],["37","Samburu"],["38","Siaya"],["39","Taita/Taveta"],["40","Tana River"],["41","Tharaka-Nithi"],["42","Trans Nzoia"],["43","Turkana"],["44","Uasin Gishu"],["45","Vihiga"],["46","Wajir"],["47","West Pokot"]],"KG":[["B","Batken"],["GB","Bishkek Shaary"],["C","Chuyskaya oblast'"],["J","Dzhalal-Abadskaya oblast'"],["GO","Gorod Osh"],["Y","Issyk-Kul'skaja oblast'"],["N","Naryn"],["O","Osh"],["T","Talas"]],"KH":[["2","Baat Dambang"],["1","Banteay Mean Choăy"],["23","Kaeb"],["3","Kampong Chaam"],["4","Kampong Chhnang"],["5","Kampong Spueu"],["6","Kampong Thum"],["7","Kampot"],["8","Kandaal"],["9","Kaoh Kong"],["10","Kracheh"],["11","Mondol Kiri"],["22","Otdar Mean Chey"],["24","Pailin"],["12","Phnom Penh"],["15","Pousaat"],["18","Preah Sihanouk"],["13","Preah Vihear"],["14","Prey Veaeng"],["16","Rotanak Kiri"],["17","Siem Reab"],["19","Stoĕng Trêng"],["20","Svaay Rieng"],["21","Taakaev"],["25","Tbong Khmum"]],"KI":[["G","Gilbert Islands"],["L","Line Islands"],["P","Phoenix Islands"]],"KM":[["A","Anjouan"],["G","Grande Comore"],["M","Mohéli"]],"KN":[["N","Nevis"],["K","Saint Kitts"]],"KP":[["04","Chagang-do"],["09","Hamgyǒng-bukto"],["08","Hamgyǒng-namdo"],["06","Hwanghae-bukto"],["05","Hwanghae-namdo"],["15","Kaeseong"],["07","Kangweonto"],["14","Nampho"],["03","P'yǒngan-bukto"],["02","P'yǒngan-namdo"],["01","P'yǒngyang"],["13","Raseon"],["10","Ryanggang-do"]],"KR":[["26","Busan-gwangyeoksi"],["43","Chungcheongbuk-do"],["44","Chungcheongnam-do"],["27","Daegu-gwangyeoksi"],["30","Daejeon-gwangyeoksi"],["42","Gangwon-teukbyeoljachido"],["29","Gwangju-gwangyeoksi"],["41","Gyeonggi-do"],["47","Gyeongsangbuk-do"],["48","Gyeongsangnam-do"],["28","Incheon-gwangyeoksi"],["49","Jeju-teukbyeoljachido"],["45","Jeollabuk-do"],["46","Jeollanam-do"],["50","Sejong"],["11","Seoul-teukbyeolsi"],["31","Ulsan-gwangyeoksi"]],"KW":[["AH","Al Aḩmadī"],["FA","Al Farwānīyah"],["JA","Al Jahrā’"],["KU","Al ‘Āşimah"],["MU","Mubārak al Kabīr"],["HA","Ḩawallī"]],"KZ":[["10","Abajskaja oblast’"],["11","Akmolinskaja oblast'"],["15","Aktjubinskaja oblast'"],["19","Almatinskaja oblast'"],["75","Almaty"],["71","Astana"],["23","Atyrauskaja oblast'"],["27","Batys Qazaqstan oblysy"],["35","Karagandinskaja oblast'"],["39","Kostanajskaja oblast'"],["43","Kyzylordinskaja oblast'"],["47","Mangghystaū oblysy"],["55","Pavlodar oblysy"],["59","Severo-Kazahstanskaja oblast'"],["63","Shyghys Qazaqstan oblysy"],["79","Shymkent"],["61","Turkestankaya oblast'"],["62","Ulytauskaja oblast’"],["31","Zhambyl oblysy"],["33","Zhetisū oblysy"]],"LA":[["AT","Attapu"],["BK","Bokèo"],["BL","Bolikhamxai"],["CH","Champasak"],["HO","Houaphan"],["KH","Khammouan"],["LM","Louang Namtha"],["LP","Louangphabang"],["OU","Oudômxai"],["PH","Phôngsali"],["SL","Salavan"],["SV","Savannakhét"],["VI","Viangchan"],["VT","Viangchan"],["XA","Xaignabouli"],["XS","Xaisômboun"],["XI","Xiangkhouang"],["XE","Xékong"]],"LB":[["AK","Aakkâr"],["BI","Al Biqā‘"],["JA","Al Janūb"],["NA","An Nabaţīyah"],["AS","Ash Shimāl"],["BH","Baalbek-Hermel"],["BA","Bayrūt"],["JL","Jabal Lubnān"]],"LC":[["01","Anse la Raye"],["12","Canaries"],["02","Castries"],["03","Choiseul"],["05","Dennery"],["06","Gros Islet"],["07","Laborie"],["08","Micoud"],["10","Soufrière"],["11","Vieux Fort"]],"LI":[["01","Balzers"],["02","Eschen"],["03","Gamprin"],["04","Mauren"],["05","Planken"],["06","Ruggell"],["07","Schaan"],["08","Schellenberg"],["09","Triesen"],["10","Triesenberg"],["11","Vaduz"]],"LK":[["2","Central Province"],["5","Eastern Province"],["7","North Central Province"],["6","North Western Province"],["4","Northern Province"],["9","Sabaragamuwa Province"],["3","Southern Province"],["8","Uva Province"],["1","Western Province"]],"LR":[["BM","Bomi"],["BG","Bong"],["GP","Gbarpolu"],["GB","Grand Bassa"],["CM","Grand Cape Mount"],["GG","Grand Gedeh"],["GK","Grand Kru"],["LO","Lofa"],["MG","Margibi"],["MY","Maryland"],["MO","Montserrado"],["NI","Nimba"],["RI","River Cess"],["RG","River Gee"],["SI","Sinoe"]],"LS":[["D","Berea"],["B","Botha-Bothe"],["C","Leribe"],["E","Mafeteng"],["A","Maseru"],["F","Mohale's Hoek"],["J","Mokhotlong"],["H","Qacha's Nek"],["G","Quthing"],["K","Thaba-Tseka"]],"LT":[["AL","Alytaus apskritis"],["KU","Kauno apskritis"],["KL","Klaipėdos apskritis"],["MR","Marijampolės apskritis"],["PN","Panevėžio apskritis"],["TA","Tauragės apskritis"],["TE","Telšių apskritis"],["UT","Utenos apskritis"],["VL","Vilniaus apskritis"],["SA","Šiaulių apskritis"]],"LU":[["CA","Capellen"],["CL","Clervaux"],["DI","Diekirch"],["EC","Echternach"],["ES","Esch-sur-Alzette"],["GR","Grevenmacher"],["LU","Luxembourg"],["ME","Mersch"],["RD","Redange"],["RM","Remich"],["VD","Vianden"],["WI","Wiltz"]],"LV":[["002","Aizkraukles novads"],["007","Alūksnes novads"],["111","Augšdaugavas novads"],["015","Balvu novads"],["016","Bauskas novads"],["022","Cēsu novads"],["DGV","Daugavpils"],["112","Dienvidkurzemes Novads"],["026","Dobeles novads"],["033","Gulbenes novads"],["JEL","Jelgava"],["041","Jelgavas novads"],["042","Jēkabpils novads"],["JUR","Jūrmala"],["047","Krāslavas novads"],["050","Kuldīgas novads"],["LPX","Liepāja"],["054","Limbažu novads"],["058","Ludzas novads"],["056","Līvānu novads"],["059","Madonas novads"],["062","Mārupes novads"],["067","Ogres novads"],["068","Olaines novads"],["073","Preiļu novads"],["080","Ropažu novads"],["REZ","Rēzekne"],["077","Rēzeknes novads"],["RIX","Rīga"],["087","Salaspils novads"],["088","Saldus novads"],["089","Saulkrastu novads"],["091","Siguldas novads"],["094","Smiltenes novads"],["097","Talsu novads"],["099","Tukuma novads"],["101","Valkas novads"],["113","Valmieras Novads"],["102","Varakļānu novads"],["VEN","Ventspils"],["106","Ventspils novads"],["011","Ādažu novads"],["052","Ķekavas novads"]],"LY":[["BU","Al Buţnān"],["JA","Al Jabal al Akhḑar"],["JG","Al Jabal al Gharbī"],["JI","Al Jafārah"],["JU","Al Jufrah"],["KF","Al Kufrah"],["MJ","Al Marj"],["MB","Al Marqab"],["WA","Al Wāḩāt"],["NQ","An Nuqāţ al Khams"],["ZA","Az Zāwiyah"],["BA","Banghāzī"],["DR","Darnah"],["GT","Ghāt"],["MI","Mişrātah"],["MQ","Murzuq"],["NL","Nālūt"],["SB","Sabhā"],["SR","Surt"],["WD","Wādī al Ḩayāt"],["WS","Wādī ash Shāţi’"],["TB","Ţarābulus"]],"MA":[["05","Béni Mellal-Khénifra"],["06","Casablanca-Settat"],["12","Dakhla-Oued Ed-Dahab (EH)"],["08","Drâa-Tafilalet"],["03","Fès-Meknès"],["10","Guelmim-Oued Noun (EH-partial)"],["02","L'Oriental"],["11","Laâyoune-Sakia El Hamra (EH-partial)"],["07","Marrakech-Safi"],["04","Rabat-Salé-Kénitra"],["09","Souss-Massa"],["01","Tanger-Tétouan-Al Hoceïma"]],"MC":[["FO","Fontvieille"],["JE","Jardin Exotique"],["CL","La Colle"],["CO","La Condamine"],["GA","La Gare"],["SO","La Source"],["LA","Larvotto"],["MA","Malbousquet"],["MO","Monaco-Ville"],["MG","Moneghetti"],["MC","Monte-Carlo"],["MU","Moulins"],["PH","Port-Hercule"],["SR","Saint-Roman"],["SD","Sainte-Dévote"],["SP","Spélugues"],["VR","Vallon de la Rousse"]],"MD":[["AN","Anenii Noi"],["BS","Basarabeasca"],["BD","Bender [Tighina]"],["BR","Briceni"],["BA","Bălți"],["CA","Cahul"],["CT","Cantemir"],["CU","Chișinău"],["CM","Cimișlia"],["CR","Criuleni"],["CL","Călărași"],["CS","Căușeni"],["DO","Dondușeni"],["DR","Drochia"],["DU","Dubăsari"],["ED","Edineț"],["FL","Florești"],["FA","Fălești"],["GL","Glodeni"],["GA","Găgăuzia, Unitatea teritorială autonomă (UTAG)"],["HI","Hîncești"],["IA","Ialoveni"],["LE","Leova"],["NI","Nisporeni"],["OC","Ocnița"],["OR","Orhei"],["RE","Rezina"],["RI","Rîșcani"],["SO","Soroca"],["ST","Strășeni"],["SN","Stînga Nistrului, unitatea teritorială din"],["SI","Sîngerei"],["TA","Taraclia"],["TE","Telenești"],["UN","Ungheni"],["SD","Șoldănești"],["SV","Ștefan Vodă"]],"ME":[["01","Andrijevica"],["02","Bar"],["03","Berane"],["04","Bijelo Polje"],["05","Budva"],["06","Cetinje"],["07","Danilovgrad"],["22","Gusinje"],["08","Herceg-Novi"],["09","Kolašin"],["10","Kotor"],["11","Mojkovac"],["12","Nikšić"],["23","Petnjica"],["13","Plav"],["14","Pljevlja"],["15","Plužine"],["16","Podgorica"],["17","Rožaje"],["19","Tivat"],["24","Tuzi"],["20","Ulcinj"],["25","Zeta"],["18","Šavnik"],["21","Žabljak"]],"MG":[["T","Antananarivo"],["D","Antsiranana"],["F","Fianarantsoa"],["M","Mahajanga"],["A","Toamasina"],["U","Toliara"]],"MH":[["L","Ralik chain"],["T","Ratak chain"]],"MK":[["801","Aerodrom †"],["802","Aračinovo"],["201","Berovo"],["501","Bitola"],["401","Bogdanci"],["601","Bogovinje"],["402","Bosilovo"],["602","Brvenica"],["803","Butel †"],["313","Centar Župa"],["814","Centar †"],["303","Debar"],["304","Debrca"],["203","Delčevo"],["502","Demir Hisar"],["103","Demir Kapija"],["406","Dojran"],["503","Dolneni"],["804","Gazi Baba †"],["405","Gevgelija"],["805","Gjorče Petrov †"],["604","Gostivar"],["102","Gradsko"],["807","Ilinden"],["606","Jegunovce"],["205","Karbinci"],["808","Karpoš †"],["104","Kavadarci"],["809","Kisela Voda †"],["307","Kičevo"],["407","Konče"],["206","Kočani"],["701","Kratovo"],["702","Kriva Palanka"],["504","Krivogaštani"],["505","Kruševo"],["703","Kumanovo"],["704","Lipkovo"],["105","Lozovo"],["207","Makedonska Kamenica"],["308","Makedonski Brod"],["607","Mavrovo i Rostuše"],["506","Mogila"],["106","Negotino"],["507","Novaci"],["408","Novo Selo"],["310","Ohrid"],["208","Pehčevo"],["810","Petrovec"],["311","Plasnica"],["508","Prilep"],["209","Probištip"],["409","Radoviš"],["705","Rankovce"],["509","Resen"],["107","Rosoman"],["811","Saraj †"],["812","Sopište"],["706","Staro Nagoričane"],["312","Struga"],["410","Strumica"],["813","Studeničani"],["108","Sveti Nikole"],["608","Tearce"],["609","Tetovo"],["403","Valandovo"],["404","Vasilevo"],["101","Veles"],["301","Vevčani"],["202","Vinica"],["603","Vrapčište"],["806","Zelenikovo"],["204","Zrnovci"],["815","Čair †"],["109","Čaška"],["210","Češinovo-Obleševo"],["816","Čučer-Sandevo"],["211","Štip"],["817","Šuto Orizari †"],["605","Želino"]],"ML":[["BKO","Bamako"],["7","Gao"],["1","Kayes"],["8","Kidal"],["2","Koulikoro"],["5","Mopti"],["9","Ménaka"],["3","Sikasso"],["4","Ségou"],["10","Taoudénit"],["6","Tombouctou"]],"MM":[["07","Ayeyarwady"],["02","Bago"],["14","Chin"],["11","Kachin"],["12","Kayah"],["13","Kayin"],["03","Magway"],["04","Mandalay"],["15","Mon"],["18","Nay Pyi Taw"],["16","Rakhine"],["01","Sagaing"],["17","Shan"],["05","Tanintharyi"],["06","Yangon"]],"MN":[["073","Arhangay"],["071","Bayan-Ölgiy"],["069","Bayanhongor"],["067","Bulgan"],["037","Darhan uul"],["061","Dornod"],["063","Dornogovĭ"],["059","Dundgovĭ"],["057","Dzavhan"],["065","Govĭ-Altay"],["064","Govĭ-Sümber"],["039","Hentiy"],["043","Hovd"],["041","Hövsgöl"],["035","Orhon"],["049","Selenge"],["051","Sühbaatar"],["047","Töv"],["1","Ulaanbaatar"],["046","Uvs"],["053","Ömnögovĭ"],["055","Övörhangay"]],"MR":[["07","Adrar"],["03","Assaba"],["05","Brakna"],["08","Dakhlet Nouâdhibou"],["04","Gorgol"],["10","Guidimaka"],["01","Hodh ech Chargui"],["02","Hodh el Gharbi"],["12","Inchiri"],["14","Nouakchott Nord"],["13","Nouakchott Ouest"],["15","Nouakchott Sud"],["09","Tagant"],["11","Tiris Zemmour"],["06","Trarza"]],"MT":[["01","Attard"],["02","Balzan"],["03","Birgu"],["04","Birkirkara"],["05","Birżebbuġa"],["06","Bormla"],["07","Dingli"],["08","Fgura"],["09","Floriana"],["10","Fontana"],["11","Gudja"],["13","Għajnsielem"],["14","Għarb"],["15","Għargħur"],["16","Għasri"],["17","Għaxaq"],["12","Gżira"],["19","Iklin"],["20","Isla"],["21","Kalkara"],["22","Kerċem"],["23","Kirkop"],["24","Lija"],["25","Luqa"],["26","Marsa"],["27","Marsaskala"],["28","Marsaxlokk"],["29","Mdina"],["30","Mellieħa"],["32","Mosta"],["33","Mqabba"],["34","Msida"],["35","Mtarfa"],["36","Munxar"],["31","Mġarr"],["37","Nadur"],["38","Naxxar"],["39","Paola"],["40","Pembroke"],["41","Pietà"],["42","Qala"],["43","Qormi"],["44","Qrendi"],["45","Rabat Gozo"],["46","Rabat Malta"],["47","Safi"],["49","Saint John"],["48","Saint Julian's"],["50","Saint Lawrence"],["53","Saint Lucia's"],["51","Saint Paul's Bay"],["52","Sannat"],["54","Santa Venera"],["55","Siġġiewi"],["56","Sliema"],["57","Swieqi"],["58","Ta' Xbiex"],["59","Tarxien"],["60","Valletta"],["61","Xagħra"],["62","Xewkija"],["63","Xgħajra"],["18","Ħamrun"],["64","Żabbar"],["65","Żebbuġ Gozo"],["66","Żebbuġ Malta"],["67","Żejtun"],["68","Żurrieq"]],"MU":[["AG","Agalega Islands"],["BL","Black River"],["CC","Cargados Carajos Shoals"],["FL","Flacq"],["GP","Grand Port"],["MO","Moka"],["PA","Pamplemousses"],["PW","Plaines Wilhems"],["PL","Port Louis"],["RR","Rivière du Rempart"],["RO","Rodrigues Island"],["SA","Savanne"]],"MV":[["01","Addu City"],["03","Faadhippolhu"],["04","Felidhu Atoll"],["29","Fuvammulah"],["05","Hahdhunmathi"],["08","Kolhumadulu"],["MLE","Male"],["26","Male Atoll"],["12","Mulaku Atoll"],["02","North Ari Atoll"],["27","North Huvadhu Atoll"],["13","North Maalhosmadulu"],["24","North Miladhunmadulu"],["14","North Nilandhe Atoll"],["07","North Thiladhunmathi"],["00","South Ari Atoll"],["28","South Huvadhu Atoll"],["20","South Maalhosmadulu"],["25","South Miladhunmadulu"],["17","South Nilandhe Atoll"],["23","South Thiladhunmathi"]],"MW":[["C","Central Region"],["N","Northern Region"],["S","Southern Region"]],"MX":[["AGU","Aguascalientes"],["BCN","Baja California"],["BCS","Baja California Sur"],["CAM","Campeche"],["CHP","Chiapas"],["CHH","Chihuahua"],["CMX","Ciudad de México"],["COA","Coahuila de Zaragoza"],["COL","Colima"],["DUR","Durango"],["GUA","Guanajuato"],["GRO","Guerrero"],["HID","Hidalgo"],["JAL","Jalisco"],["MIC","Michoacán de Ocampo"],["MOR","Morelos"],["MEX","México"],["NAY","Nayarit"],["NLE","Nuevo León"],["OAX","Oaxaca"],["PUE","Puebla"],["QUE","Querétaro"],["ROO","Quintana Roo"],["SLP","San Luis Potosí"],["SIN","Sinaloa"],["SON","Sonora"],["TAB","Tabasco"],["TAM","Tamaulipas"],["TLA","Tlaxcala"],["VER","Veracruz de Ignacio de la Llave"],["YUC","Yucatán"],["ZAC","Zacatecas"]],"MY":[["01","Johor"],["02","Kedah"],["03","Kelantan"],["04","Melaka"],["05","Negeri Sembilan"],["06","Pahang"],["08","Perak"],["09","Perlis"],["07","Pulau Pinang"],["12","Sabah"],["13","Sarawak"],["10","Selangor"],["11","Terengganu"],["14","Wilayah Persekutuan Kuala Lumpur"],["15","Wilayah Persekutuan Labuan"],["16","Wilayah Persekutuan Putrajaya"]],"MZ":[["P","Cabo Delgado"],["G","Gaza"],["I","Inhambane"],["B","Manica"],["L","Maputo"],["MPM","Maputo"],["N","Nampula"],["A","Niassa"],["S","Sofala"],["T","Tete"],["Q","Zambézia"]],"NA":[["KA","//Karas"],["ER","Erongo"],["HA","Hardap"],["KE","Kavango East"],["KW","Kavango West"],["KH","Khomas"],["KU","Kunene"],["OW","Ohangwena"],["OH","Omaheke"],["OS","Omusati"],["ON","Oshana"],["OT","Oshikoto"],["OD","Otjozondjupa"],["CA","Zambezi"]],"NE":[["1","Agadez"],["2","Diffa"],["3","Dosso"],["4","Maradi"],["8","Niamey"],["5","Tahoua"],["6","Tillabéri"],["7","Zinder"]],"NG":[["AB","Abia"],["FC","Abuja Federal Capital Territory"],["AD","Adamawa"],["AK","Akwa Ibom"],["AN","Anambra"],["BA","Bauchi"],["BY","Bayelsa"],["BE","Benue"],["BO","Borno"],["CR","Cross River"],["DE","Delta"],["EB","Ebonyi"],["ED","Edo"],["EK","Ekiti"],["EN","Enugu"],["GO","Gombe"],["IM","Imo"],["JI","Jigawa"],["KD","Kaduna"],["KN","Kano"],["KT","Katsina"],["KE","Kebbi"],["KO","Kogi"],["KW","Kwara"],["LA","Lagos"],["NA","Nasarawa"],["NI","Niger"],["OG","Ogun"],["ON","Ondo"],["OS","Osun"],["OY","Oyo"],["PL","Plateau"],["RI","Rivers"],["SO","Sokoto"],["TA","Taraba"],["YO","Yobe"],["ZA","Zamfara"]],"NI":[["BO","Boaco"],["CA","Carazo"],["CI","Chinandega"],["CO","Chontales"],["AN","Costa Caribe Norte"],["AS","Costa Caribe Sur"],["ES","Estelí"],["GR","Granada"],["JI","Jinotega"],["LE","León"],["MD","Madriz"],["MN","Managua"],["MS","Masaya"],["MT","Matagalpa"],["NS","Nueva Segovia"],["RI","Rivas"],["SJ","Río San Juan"]],"NL":[["AW","Aruba"],["BQ1","Bonaire"],["CW","Curaçao"],["DR","Drenthe"],["FL","Flevoland"],["FR","Fryslân"],["GE","Gelderland"],["GR","Groningen"],["LI","Limburg"],["NB","Noord-Brabant"],["NH","Noord-Holland"],["OV","Overijssel"],["BQ2","Saba"],["BQ3","Sint Eustatius"],["SX","Sint Maarten"],["UT","Utrecht"],["ZE","Zeeland"],["ZH","Zuid-Holland"]],"NO":[["42","Agder"],["34","Innlandet"],["22","Jan Mayen (Arctic Region)"],["15","Møre og Romsdal"],["18","Nordland"],["03","Oslo"],["11","Rogaland"],["54","Romssa ja Finnmárkku"],["21","Svalbard (Arctic Region)"],["50","Trööndelage"],["38","Vestfold og Telemark"],["46","Vestland"],["30","Viken"]],"NP":[["P3","Bagmati"],["P4","Gandaki"],["P6","Karnali"],["P1","Koshi"],["P5","Lumbini"],["P2","Madhesh"],["P7","Sudurpashchim"]],"NR":[["01","Aiwo"],["02","Anabar"],["03","Anetan"],["04","Anibare"],["05","Baitsi"],["06","Boe"],["07","Buada"],["08","Denigomodu"],["09","Ewa"],["10","Ijuw"],["11","Meneng"],["12","Nibok"],["13","Uaboe"],["14","Yaren"]],"NZ":[["AUK","Auckland"],["BOP","Bay of Plenty"],["CAN","Canterbury"],["CIT","Chatham Islands Territory"],["GIS","Gisborne"],["WGN","Greater Wellington"],["HKB","Hawke's Bay"],["MWT","Manawatū-Whanganui"],["MBH","Marlborough"],["NSN","Nelson"],["NTL","Northland"],["OTA","Otago"],["STL","Southland"],["TKI","Taranaki"],["TAS","Tasman"],["WKO","Waikato"],["WTC","West Coast"]],"OM":[["DA","Ad Dākhilīyah"],["BU","Al Buraymī"],["WU","Al Wusţá"],["ZA","Az̧ Z̧āhirah"],["BJ","Janūb al Bāţinah"],["SJ","Janūb ash Sharqīyah"],["MA","Masqaţ"],["MU","Musandam"],["BS","Shamāl al Bāţinah"],["SS","Shamāl ash Sharqīyah"],["ZU","Z̧ufār"]],"PA":[["1","Bocas del Toro"],["4","Chiriquí"],["2","Coclé"],["3","Colón"],["5","Darién"],["EM","Emberá"],["KY","Guna Yala"],["6","Herrera"],["7","Los Santos"],["NT","Naso Tjër Di"],["NB","Ngäbe-Buglé"],["8","Panamá"],["10","Panamá Oeste"],["9","Veraguas"]],"PE":[["AMA","Amarumayu"],["ANC","Ancash"],["APU","Apurimaq"],["ARE","Arequipa"],["AYA","Ayacucho"],["CAJ","Cajamarca"],["CUS","Cusco"],["CAL","El Callao"],["HUV","Huancavelica"],["JUN","Hunin"],["HUC","Huánuco"],["ICA","Ica"],["LAL","La Libertad"],["LAM","Lambayeque"],["LIM","Lima"],["LMA","Lima hatun llaqta"],["LOR","Loreto"],["MDD","Madre de Dios"],["MOQ","Moquegua"],["PAS","Pasco"],["PIU","Piura"],["PUN","Puno"],["SAM","San Martin"],["TAC","Tacna"],["TUM","Tumbes"],["UCA","Ucayali"]],"PG":[["NSB","Bougainville"],["CPM","Central"],["CPK","Chimbu"],["EBR","East New Britain"],["ESW","East Sepik"],["EHG","Eastern Highlands"],["EPW","Enga"],["GPK","Gulf"],["HLA","Hela"],["JWK","Jiwaka"],["MPM","Madang"],["MRL","Manus"],["MBA","Milne Bay"],["MPL","Morobe"],["NCD","National Capital District (Port Moresby)"],["NIK","New Ireland"],["NPP","Northern"],["SHM","Southern Highlands"],["WBK","West New Britain"],["SAN","West Sepik"],["WPD","Western"],["WHM","Western Highlands"]],"PH":[["14","Autonomous Region in Muslim Mindanao (ARMM)"],["05","Bicol (Region V)"],["02","Cagayan Valley (Region II)"],["40","Calabarzon (Region IV-A)"],["13","Caraga (Region XIII)"],["03","Central Luzon (Region III)"],["07","Central Visayas (Region VII)"],["15","Cordillera Administrative Region (CAR)"],["11","Davao (Region XI)"],["08","Eastern Visayas (Region VIII)"],["01","Ilocos (Region I)"],["41","Mimaropa (Region IV-B)"],["00","National Capital Region"],["10","Northern Mindanao (Region X)"],["12","Soccsksargen (Region XII)"],["06","Western Visayas (Region VI)"],["09","Zamboanga Peninsula (Region IX)"]],"PK":[["JK","Azad Jammu and Kashmir"],["BA","Balochistan"],["GB","Gilgit-Baltistan"],["IS","Islamabad"],["KP","Khyber Pakhtunkhwa"],["PB","Punjab"],["SD","Sindh"]],"PL":[["02","Dolnośląskie"],["04","Kujawsko-Pomorskie"],["06","Lubelskie"],["08","Lubuskie"],["14","Mazowieckie"],["12","Małopolskie"],["16","Opolskie"],["18","Podkarpackie"],["20","Podlaskie"],["22","Pomorskie"],["28","Warmińsko-Mazurskie"],["30","Wielkopolskie"],["32","Zachodniopomorskie"],["10","Łódzkie"],["24","Śląskie"],["26","Świętokrzyskie"]],"PS":[["BTH","Bethlehem"],["DEB","Deir El Balah"],["GZA","Gaza"],["HBN","Hebron"],["JEN","Jenin"],["JRH","Jericho and Al Aghwar"],["JEM","Jerusalem"],["KYS","Khan Yunis"],["NBS","Nablus"],["NGZ","North Gaza"],["QQA","Qalqilya"],["RFH","Rafah"],["RBH","Ramallah"],["SLT","Salfit"],["TBS","Tubas"],["TKM","Tulkarm"]],"PT":[["01","Aveiro"],["02","Beja"],["03","Braga"],["04","Bragança"],["05","Castelo Branco"],["06","Coimbra"],["08","Faro"],["09","Guarda"],["10","Leiria"],["11","Lisboa"],["12","Portalegre"],["13","Porto"],["30","Região Autónoma da Madeira"],["20","Região Autónoma dos Açores"],["14","Santarém"],["15","Setúbal"],["16","Viana do Castelo"],["17","Vila Real"],["18","Viseu"],["07","Évora"]],"PW":[["002","Aimeliik"],["004","Airai"],["010","Angaur"],["050","Hatohobei"],["100","Kayangel"],["150","Koror"],["212","Melekeok"],["214","Ngaraard"],["218","Ngarchelong"],["222","Ngardmau"],["224","Ngatpang"],["226","Ngchesar"],["227","Ngeremlengui"],["228","Ngiwal"],["350","Peleliu"],["370","Sonsorol"]],"PY":[["16","Alto Paraguay"],["10","Alto Paraná"],["13","Amambay"],["ASU","Asunción"],["19","Boquerón"],["5","Caaguazú"],["6","Caazapá"],["14","Canindeyú"],["11","Central"],["1","Concepción"],["3","Cordillera"],["4","Guairá"],["7","Itapúa"],["8","Misiones"],["9","Paraguarí"],["15","Presidente Hayes"],["2","San Pedro"],["12","Ñeembucú"]],"QA":[["DA","Ad Dawḩah"],["KH","Al Khawr wa adh Dhakhīrah"],["WA","Al Wakrah"],["RA","Ar Rayyān"],["MS","Ash Shamāl"],["SH","Ash Shīḩānīyah"],["ZA","Az̧ Z̧a‘āyin"],["US","Umm Şalāl"]],"RO":[["AB","Alba"],["AR","Arad"],["AG","Argeș"],["BC","Bacău"],["BH","Bihor"],["BN","Bistrița-Năsăud"],["BT","Botoșani"],["BV","Brașov"],["BR","Brăila"],["B","București"],["BZ","Buzău"],["CS","Caraș-Severin"],["CJ","Cluj"],["CT","Constanța"],["CV","Covasna"],["CL","Călărași"],["DJ","Dolj"],["DB","Dâmbovița"],["GL","Galați"],["GR","Giurgiu"],["GJ","Gorj"],["HR","Harghita"],["HD","Hunedoara"],["IL","Ialomița"],["IS","Iași"],["IF","Ilfov"],["MM","Maramureș"],["MH","Mehedinți"],["MS","Mureș"],["NT","Neamț"],["OT","Olt"],["PH","Prahova"],["SM","Satu Mare"],["SB","Sibiu"],["SV","Suceava"],["SJ","Sălaj"],["TR","Teleorman"],["TM","Timiș"],["TL","Tulcea"],["VS","Vaslui"],["VN","Vrancea"],["VL","Vâlcea"]],"RS":[["00","Beograd"],["14","Borski okrug"],["11","Braničevski okrug"],["23","Jablanički okrug"],["09","Kolubarski okrug"],["KM","Kosovo-Metohija"],["08","Mačvanski okrug"],["17","Moravički okrug"],["20","Nišavski okrug"],["22","Pirotski okrug"],["10","Podunavski okrug"],["13","Pomoravski okrug"],["24","Pčinjski okrug"],["19","Rasinski okrug"],["18","Raški okrug"],["21","Toplički okrug"],["VO","Vojvodina"],["15","Zaječarski okrug"],["16","Zlatiborski okrug"],["12","Šumadijski okrug"]],"RU":[["AD","Adygeja, Respublika"],["AL","Altaj, Respublika"],["ALT","Altajskij kraj"],["AMU","Amurskaja oblast'"],["ARK","Arhangel'skaja oblast'"],["AST","Astrahanskaja oblast'"],["BA","Bashkortostan, Respublika"],["BEL","Belgorodskaja oblast'"],["BRY","Brjanskaja oblast'"],["BU","Burjatija, Respublika"],["CE","Chechenskaya Respublika"],["CHE","Chelyabinskaya oblast'"],["CHU","Chukotskiy avtonomnyy okrug"],["CU","Chuvashskaya Respublika"],["DA","Dagestan, Respublika"],["YEV","Evrejskaja avtonomnaja oblast'"],["KHA","Habarovskij kraj"],["KK","Hakasija, Respublika"],["KHM","Hanty-Mansijskij avtonomnyj okrug"],["IN","Ingushetiya, Respublika"],["IRK","Irkutskaja oblast'"],["IVA","Ivanovskaja oblast'"],["YAN","Jamalo-Neneckij avtonomnyj okrug"],["YAR","Jaroslavskaja oblast'"],["KB","Kabardino-Balkarskaja Respublika"],["KGD","Kaliningradskaja oblast'"],["KL","Kalmykija, Respublika"],["KLU","Kaluzhskaya oblast'"],["KAM","Kamchatskiy kray"],["KC","Karachayevo-Cherkesskaya Respublika"],["KR","Karelija, Respublika"],["KEM","Kemerovskaja oblast'"],["KIR","Kirovskaja oblast'"],["KO","Komi, Respublika"],["KOS","Kostromskaja oblast'"],["KDA","Krasnodarskij kraj"],["KYA","Krasnojarskij kraj"],["KGN","Kurganskaja oblast'"],["KRS","Kurskaja oblast'"],["LEN","Leningradskaja oblast'"],["LIP","Lipeckaja oblast'"],["MAG","Magadanskaja oblast'"],["ME","Marij Èl, Respublika"],["MO","Mordovija, Respublika"],["MOS","Moskovskaja oblast'"],["MOW","Moskva"],["MUR","Murmanskaja oblast'"],["NEN","Neneckij avtonomnyj okrug"],["NIZ","Nizhegorodskaya oblast'"],["NGR","Novgorodskaja oblast'"],["NVS","Novosibirskaja oblast'"],["OMS","Omskaja oblast'"],["ORE","Orenburgskaja oblast'"],["ORL","Orlovskaja oblast'"],["PNZ","Penzenskaja oblast'"],["PER","Permskij kraj"],["PRI","Primorskij kraj"],["PSK","Pskovskaja oblast'"],["RYA","Rjazanskaja oblast'"],["ROS","Rostovskaja oblast'"],["SA","Saha, Respublika"],["SAK","Sahalinskaja oblast'"],["SAM","Samarskaja oblast'"],["SPE","Sankt-Peterburg"],["SAR","Saratovskaja oblast'"],["SE","Severnaja Osetija, Respublika"],["SMO","Smolenskaja oblast'"],["STA","Stavropol'skij kraj"],["SVE","Sverdlovskaja oblast'"],["TAM","Tambovskaja oblast'"],["TA","Tatarstan, Respublika"],["TYU","Tjumenskaja oblast'"],["TOM","Tomskaja oblast'"],["TUL","Tul'skaja oblast'"],["TVE","Tverskaja oblast'"],["TY","Tyva, Respublika"],["UD","Udmurtskaja Respublika"],["ULY","Ul'janovskaja oblast'"],["VLA","Vladimirskaja oblast'"],["VGG","Volgogradskaja oblast'"],["VLG","Vologodskaja oblast'"],["VOR","Voronezhskaya oblast'"],["ZAB","Zabajkal'skij kraj"]],"RW":[["01","City of Kigali"],["02","Eastern"],["03","Northern"],["05","Southern"],["04","Western"]],"SA":[["14","'Asīr"],["11","Al Bāḩah"],["12","Al Jawf"],["03","Al Madīnah al Munawwarah"],["05","Al Qaşīm"],["08","Al Ḩudūd ash Shamālīyah"],["01","Ar Riyāḑ"],["04","Ash Sharqīyah"],["09","Jāzān"],["02","Makkah al Mukarramah"],["10","Najrān"],["07","Tabūk"],["06","Ḩā'il"]],"SB":[["CT","Capital Territory (Honiara)"],["CE","Central"],["CH","Choiseul"],["GU","Guadalcanal"],["IS","Isabel"],["MK","Makira-Ulawa"],["ML","Malaita"],["RB","Rennell and Bellona"],["TE","Temotu"],["WE","Western"]],"SC":[["01","Anse aux Pins"],["02","Anse Boileau"],["03","Anse Etoile"],["05","Anse Royale"],["04","Au Cap"],["06","Baie Lazare"],["07","Baie Sainte Anne"],["08","Beau Vallon"],["09","Bel Air"],["10","Bel Ombre"],["11","Cascade"],["16","English River"],["12","Glacis"],["13","Grand Anse Mahe"],["14","Grand Anse Praslin"],["26","Ile Perseverance I"],["27","Ile Perseverance II"],["15","La Digue"],["24","Les Mamelles"],["17","Mont Buxton"],["18","Mont Fleuri"],["19","Plaisance"],["20","Pointe Larue"],["21","Port Glaud"],["25","Roche Caiman"],["22","Saint Louis"],["23","Takamaka"]],"SD":[["NB","Blue Nile"],["DC","Central Darfur"],["DE","East Darfur"],["GD","Gedaref"],["GZ","Gezira"],["KA","Kassala"],["KH","Khartoum"],["DN","North Darfur"],["KN","North Kordofan"],["NO","Northern"],["RS","Red Sea"],["NR","River Nile"],["SI","Sennar"],["DS","South Darfur"],["KS","South Kordofan"],["DW","West Darfur"],["GK","West Kordofan"],["NW","White Nile"]],"SE":[["K","Blekinge län [SE-10]"],["W","Dalarnas län [SE-20]"],["I","Gotlands län [SE-09]"],["X","Gävleborgs län [SE-21]"],["N","Hallands län [SE-13]"],["Z","Jämtlands län [SE-23]"],["F","Jönköpings län [SE-06]"],["H","Kalmar län [SE-08]"],["G","Kronobergs län [SE-07]"],["BD","Norrbottens län [SE-25]"],["M","Skåne län [SE-12]"],["AB","Stockholms län [SE-01]"],["D","Södermanlands län [SE-04]"],["C","Uppsala län [SE-03]"],["S","Värmlands län [SE-17]"],["AC","Västerbottens län [SE-24]"],["Y","Västernorrlands län [SE-22]"],["U","Västmanlands län [SE-19]"],["O","Västra Götalands län [SE-14]"],["T","Örebro län [SE-18]"],["E","Östergötlands län [SE-05]"]],"SG":[["01","Central Singapore"],["02","North East"],["03","North West"],["04","South East"],["05","South West"]],"SH":[["AC","Ascension"],["HL","Saint Helena"],["TA","Tristan da Cunha"]],"SI":[["001","Ajdovščina"],["213","Ankaran"],["195","Apače"],["002","Beltinci"],["148","Benedikt"],["149","Bistrica ob Sotli"],["003","Bled"],["150","Bloke"],["004","Bohinj"],["005","Borovnica"],["006","Bovec"],["151","Braslovče"],["007","Brda"],["008","Brezovica"],["009","Brežice"],["152","Cankova"],["011","Celje"],["012","Cerklje na Gorenjskem"],["013","Cerknica"],["014","Cerkno"],["153","Cerkvenjak"],["196","Cirkulane"],["018","Destrnik"],["019","Divača"],["154","Dobje"],["020","Dobrepolje"],["155","Dobrna"],["021","Dobrova-Polhov Gradec"],["156","Dobrovnik"],["022","Dol pri Ljubljani"],["157","Dolenjske Toplice"],["023","Domžale"],["024","Dornava"],["025","Dravograd"],["026","Duplek"],["027","Gorenja vas-Poljane"],["028","Gorišnica"],["207","Gorje"],["029","Gornja Radgona"],["030","Gornji Grad"],["031","Gornji Petrovci"],["158","Grad"],["032","Grosuplje"],["159","Hajdina"],["161","Hodoš"],["162","Horjul"],["160","Hoče-Slivnica"],["034","Hrastnik"],["035","Hrpelje-Kozina"],["036","Idrija"],["037","Ig"],["038","Ilirska Bistrica"],["039","Ivančna Gorica"],["040","Izola"],["041","Jesenice"],["163","Jezersko"],["042","Juršinci"],["043","Kamnik"],["044","Kanal ob Soči"],["045","Kidričevo"],["046","Kobarid"],["047","Kobilje"],["049","Komen"],["164","Komenda"],["050","Koper"],["197","Kostanjevica na Krki"],["165","Kostel"],["051","Kozje"],["048","Kočevje"],["052","Kranj"],["053","Kranjska Gora"],["166","Križevci"],["054","Krško"],["055","Kungota"],["056","Kuzma"],["057","Laško"],["058","Lenart"],["059","Lendava"],["060","Litija"],["061","Ljubljana"],["062","Ljubno"],["063","Ljutomer"],["208","Log-Dragomer"],["064","Logatec"],["167","Lovrenc na Pohorju"],["065","Loška dolina"],["066","Loški Potok"],["068","Lukovica"],["067","Luče"],["069","Majšperk"],["198","Makole"],["070","Maribor"],["168","Markovci"],["071","Medvode"],["072","Mengeš"],["073","Metlika"],["074","Mežica"],["169","Miklavž na Dravskem polju"],["075","Miren-Kostanjevica"],["212","Mirna"],["170","Mirna Peč"],["076","Mislinja"],["199","Mokronog-Trebelno"],["078","Moravske Toplice"],["077","Moravče"],["079","Mozirje"],["080","Murska Sobota"],["081","Muta"],["082","Naklo"],["083","Nazarje"],["084","Nova Gorica"],["085","Novo Mesto"],["086","Odranci"],["171","Oplotnica"],["087","Ormož"],["088","Osilnica"],["089","Pesnica"],["090","Piran"],["091","Pivka"],["172","Podlehnik"],["093","Podvelka"],["092","Podčetrtek"],["200","Poljčane"],["173","Polzela"],["094","Postojna"],["174","Prebold"],["095","Preddvor"],["175","Prevalje"],["096","Ptuj"],["097","Puconci"],["100","Radenci"],["099","Radeče"],["101","Radlje ob Dravi"],["102","Radovljica"],["103","Ravne na Koroškem"],["176","Razkrižje"],["098","Rače-Fram"],["201","Renče-Vogrsko"],["209","Rečica ob Savinji"],["104","Ribnica"],["177","Ribnica na Pohorju"],["107","Rogatec"],["106","Rogaška Slatina"],["105","Rogašovci"],["108","Ruše"],["178","Selnica ob Dravi"],["109","Semič"],["110","Sevnica"],["111","Sežana"],["112","Slovenj Gradec"],["113","Slovenska Bistrica"],["114","Slovenske Konjice"],["179","Sodražica"],["180","Solčava"],["202","Središče ob Dravi"],["115","Starše"],["203","Straža"],["181","Sveta Ana"],["204","Sveta Trojica v Slovenskih goricah"],["182","Sveti Andraž v Slovenskih goricah"],["116","Sveti Jurij ob Ščavnici"],["210","Sveti Jurij v Slovenskih goricah"],["205","Sveti Tomaž"],["184","Tabor"],["010","Tišina"],["128","Tolmin"],["129","Trbovlje"],["130","Trebnje"],["185","Trnovska Vas"],["186","Trzin"],["131","Tržič"],["132","Turnišče"],["133","Velenje"],["187","Velika Polana"],["134","Velike Lašče"],["188","Veržej"],["135","Videm"],["136","Vipava"],["137","Vitanje"],["138","Vodice"],["139","Vojnik"],["189","Vransko"],["140","Vrhnika"],["141","Vuzenica"],["142","Zagorje ob Savi"],["143","Zavrč"],["144","Zreče"],["015","Črenšovci"],["016","Črna na Koroškem"],["017","Črnomelj"],["033","Šalovci"],["183","Šempeter-Vrtojba"],["118","Šentilj"],["119","Šentjernej"],["120","Šentjur"],["211","Šentrupert"],["117","Šenčur"],["121","Škocjan"],["122","Škofja Loka"],["123","Škofljica"],["124","Šmarje pri Jelšah"],["206","Šmarješke Toplice"],["125","Šmartno ob Paki"],["194","Šmartno pri Litiji"],["126","Šoštanj"],["127","Štore"],["190","Žalec"],["146","Železniki"],["191","Žetale"],["147","Žiri"],["192","Žirovnica"],["193","Žužemberk"]],"SK":[["BC","Banskobystrický kraj"],["BL","Bratislavský kraj"],["KI","Košický kraj"],["NI","Nitriansky kraj"],["PV","Prešovský kraj"],["TC","Trenčiansky kraj"],["TA","Trnavský kraj"],["ZI","Žilinský kraj"]],"SL":[["E","Eastern"],["NW","North Western"],["N","Northern"],["S","Southern"],["W","Western Area (Freetown)"]],"SM":[["01","Acquaviva"],["06","Borgo Maggiore"],["02","Chiesanuova"],["07","Città di San Marino"],["03","Domagnano"],["04","Faetano"],["05","Fiorentino"],["08","Montegiardino"],["09","Serravalle"]],"SN":[["DK","Dakar"],["DB","Diourbel"],["FK","Fatick"],["KA","Kaffrine"],["KL","Kaolack"],["KD","Kolda"],["KE","Kédougou"],["LG","Louga"],["MT","Matam"],["SL","Saint-Louis"],["SE","Sédhiou"],["TC","Tambacounda"],["TH","Thiès"],["ZG","Ziguinchor"]],"SO":[["AW","Awdal"],["BK","Bakool"],["BN","Banaadir"],["BR","Bari"],["BY","Bay"],["GA","Galguduud"],["GE","Gedo"],["HI","Hiiraan"],["JD","Jubbada Dhexe"],["JH","Jubbada Hoose"],["MU","Mudug"],["NU","Nugaal"],["SA","Sanaag"],["SD","Shabeellaha Dhexe"],["SH","Shabeellaha Hoose"],["SO","Sool"],["TO","Togdheer"],["WO","Woqooyi Galbeed"]],"SR":[["BR","Brokopondo"],["CM","Commewijne"],["CR","Coronie"],["MA","Marowijne"],["NI","Nickerie"],["PR","Para"],["PM","Paramaribo"],["SA","Saramacca"],["SI","Sipaliwini"],["WA","Wanica"]],"SS":[["EC","Central Equatoria"],["EE","Eastern Equatoria"],["JG","Jonglei"],["LK","Lakes"],["BN","Northern Bahr el Ghazal"],["UY","Unity"],["NU","Upper Nile"],["WR","Warrap"],["BW","Western Bahr el Ghazal"],["EW","Western Equatoria"]],"ST":[["02","Cantagalo"],["03","Caué"],["04","Lembá"],["05","Lobata"],["06","Mé-Zóchi"],["P","Príncipe"],["01","Água Grande"]],"SV":[["AH","Ahuachapán"],["CA","Cabañas"],["CH","Chalatenango"],["CU","Cuscatlán"],["LI","La Libertad"],["PA","La Paz"],["UN","La Unión"],["MO","Morazán"],["SM","San Miguel"],["SS","San Salvador"],["SV","San Vicente"],["SA","Santa Ana"],["SO","Sonsonate"],["US","Usulután"]],"SY":[["LA","Al Lādhiqīyah"],["QU","Al Qunayţirah"],["HA","Al Ḩasakah"],["RA","Ar Raqqah"],["SU","As Suwaydā'"],["DR","Dar'ā"],["DY","Dayr az Zawr"],["DI","Dimashq"],["ID","Idlib"],["RD","Rīf Dimashq"],["TA","Ţarţūs"],["HL","Ḩalab"],["HM","Ḩamāh"],["HI","Ḩimş"]],"SZ":[["HH","Hhohho"],["LU","Lubombo"],["MA","Manzini"],["SH","Shiselweni"]],"TD":[["BG","Bahr el Ghazal"],["BA","Batha"],["BO","Borkou"],["CB","Chari-Baguirmi"],["EE","Ennedi-Est"],["EO","Ennedi-Ouest"],["GR","Guéra"],["HL","Hadjer Lamis"],["KA","Kanem"],["LC","Lac"],["LO","Logone-Occidental"],["LR","Logone-Oriental"],["MA","Mandoul"],["ME","Mayo-Kebbi-Est"],["MO","Mayo-Kebbi-Ouest"],["MC","Moyen-Chari"],["OD","Ouaddaï"],["SA","Salamat"],["SI","Sila"],["TA","Tandjilé"],["TI","Tibesti"],["ND","Ville de Ndjamena"],["WF","Wadi Fira"]],"TG":[["C","Centrale"],["K","Kara"],["M","Maritime (Région)"],["P","Plateaux"],["S","Savanes"]],"TH":[["37","Amnat Charoen"],["15","Ang Thong"],["38","Bueng Kan"],["31","Buri Ram"],["24","Chachoengsao"],["18","Chai Nat"],["36","Chaiyaphum"],["22","Chanthaburi"],["50","Chiang Mai"],["57","Chiang Rai"],["20","Chon Buri"],["86","Chumphon"],["46","Kalasin"],["62","Kamphaeng Phet"],["71","Kanchanaburi"],["40","Khon Kaen"],["81","Krabi"],["10","Krung Thep Maha Nakhon"],["52","Lampang"],["51","Lamphun"],["42","Loei"],["16","Lop Buri"],["58","Mae Hong Son"],["44","Maha Sarakham"],["49","Mukdahan"],["26","Nakhon Nayok"],["73","Nakhon Pathom"],["48","Nakhon Phanom"],["30","Nakhon Ratchasima"],["60","Nakhon Sawan"],["80","Nakhon Si Thammarat"],["55","Nan"],["96","Narathiwat"],["39","Nong Bua Lam Phu"],["43","Nong Khai"],["12","Nonthaburi"],["13","Pathum Thani"],["94","Pattani"],["82","Phangnga"],["93","Phatthalung"],["S","Phatthaya"],["56","Phayao"],["67","Phetchabun"],["76","Phetchaburi"],["66","Phichit"],["65","Phitsanulok"],["14","Phra Nakhon Si Ayutthaya"],["54","Phrae"],["83","Phuket"],["25","Prachin Buri"],["77","Prachuap Khiri Khan"],["85","Ranong"],["70","Ratchaburi"],["21","Rayong"],["45","Roi Et"],["27","Sa Kaeo"],["47","Sakon Nakhon"],["11","Samut Prakan"],["74","Samut Sakhon"],["75","Samut Songkhram"],["19","Saraburi"],["91","Satun"],["33","Si Sa Ket"],["17","Sing Buri"],["90","Songkhla"],["64","Sukhothai"],["72","Suphan Buri"],["84","Surat Thani"],["32","Surin"],["63","Tak"],["92","Trang"],["23","Trat"],["34","Ubon Ratchathani"],["41","Udon Thani"],["61","Uthai Thani"],["53","Uttaradit"],["95","Yala"],["35","Yasothon"]],"TJ":[["DU","Dushanbe"],["KT","Khatlon"],["GB","Kŭhistoni Badakhshon"],["RA","nohiyahoi tobei jumhurí"],["SU","Sughd"]],"TL":[["AL","Aileu"],["AN","Ainaro"],["BA","Baucau"],["BO","Bobonaro"],["CO","Cova Lima"],["DI","Díli"],["ER","Ermera"],["LA","Lautein"],["LI","Likisá"],["MT","Manatuto"],["MF","Manufahi"],["OE","Oekusi-Ambenu"],["VI","Vikeke"]],"TM":[["A","Ahal"],["S","Aşgabat"],["B","Balkan"],["D","Daşoguz"],["L","Lebap"],["M","Mary"]],"TN":[["13","Ben Arous"],["23","Bizerte"],["31","Béja"],["81","Gabès"],["71","Gafsa"],["32","Jendouba"],["41","Kairouan"],["42","Kasserine"],["73","Kébili"],["12","L'Ariana"],["14","La Manouba"],["33","Le Kef"],["53","Mahdia"],["52","Monastir"],["82","Médenine"],["21","Nabeul"],["61","Sfax"],["43","Sidi Bouzid"],["34","Siliana"],["51","Sousse"],["83","Tataouine"],["72","Tozeur"],["11","Tunis"],["22","Zaghouan"]],"TO":[["01","'Eua"],["02","Ha'apai"],["03","Niuas"],["04","Tongatapu"],["05","Vava'u"]],"TR":[["01","Adana"],["02","Adıyaman"],["03","Afyonkarahisar"],["68","Aksaray"],["05","Amasya"],["06","Ankara"],["07","Antalya"],["75","Ardahan"],["08","Artvin"],["09","Aydın"],["04","Ağrı"],["10","Balıkesir"],["74","Bartın"],["72","Batman"],["69","Bayburt"],["11","Bilecik"],["12","Bingöl"],["13","Bitlis"],["14","Bolu"],["15","Burdur"],["16","Bursa"],["20","Denizli"],["21","Diyarbakır"],["81","Düzce"],["22","Edirne"],["23","Elazığ"],["24","Erzincan"],["25","Erzurum"],["26","Eskişehir"],["27","Gaziantep"],["28","Giresun"],["29","Gümüşhane"],["30","Hakkâri"],["31","Hatay"],["32","Isparta"],["76","Iğdır"],["34","İstanbul"],["35","İzmir"],["46","Kahramanmaraş"],["78","Karabük"],["70","Karaman"],["36","Kars"],["37","Kastamonu"],["38","Kayseri"],["79","Kilis"],["41","Kocaeli"],["42","Konya"],["43","Kütahya"],["39","Kırklareli"],["71","Kırıkkale"],["40","Kırşehir"],["44","Malatya"],["45","Manisa"],["47","Mardin"],["33","Mersin"],["48","Muğla"],["49","Muş"],["50","Nevşehir"],["51","Niğde"],["52","Ordu"],["80","Osmaniye"],["53","Rize"],["54","Sakarya"],["55","Samsun"],["56","Siirt"],["57","Sinop"],["58","Sivas"],["59","Tekirdağ"],["60","Tokat"],["61","Trabzon"],["62","Tunceli"],["64","Uşak"],["65","Van"],["77","Yalova"],["66","Yozgat"],["67","Zonguldak"],["17","Çanakkale"],["18","Çankırı"],["19","Çorum"],["63","Şanlıurfa"],["73","Şırnak"]],"TT":[["ARI","Arima"],["CHA","Chaguanas"],["CTT","Couva-Tabaquite-Talparo"],["DMN","Diego Martin"],["MRC","Mayaro-Rio Claro"],["PED","Penal-Debe"],["PTF","Point Fortin"],["POS","Port of Spain"],["PRT","Princes Town"],["SFO","San Fernando"],["SJL","San Juan-Laventille"],["SGE","Sangre Grande"],["SIP","Siparia"],["TOB","Tobago"],["TUP","Tunapuna-Piarco"]],"TV":[["FUN","Funafuti"],["NMG","Nanumaga"],["NMA","Nanumea"],["NIT","Niutao"],["NUI","Nui"],["NKF","Nukufetau"],["NKL","Nukulaelae"],["VAI","Vaitupu"]],"TW":[["CHA","Changhua"],["CYI","Chiayi"],["CYQ","Chiayi"],["HSQ","Hsinchu"],["HSZ","Hsinchu"],["HUA","Hualien"],["KHH","Kaohsiung"],["KEE","Keelung"],["KIN","Kinmen"],["LIE","Lienchiang"],["MIA","Miaoli"],["NAN","Nantou"],["NWT","New Taipei"],["PEN","Penghu"],["PIF","Pingtung"],["TXG","Taichung"],["TNN","Tainan"],["TPE","Taipei"],["TTT","Taitung"],["TAO","Taoyuan"],["ILA","Yilan"],["YUN","Yunlin"]],"TZ":[["01","Arusha"],["19","Coast"],["02","Dar es Salaam"],["03","Dodoma"],["27","Geita"],["04","Iringa"],["05","Kagera"],["28","Katavi"],["08","Kigoma"],["09","Kilimanjaro"],["12","Lindi"],["26","Manyara"],["13","Mara"],["14","Mbeya"],["16","Morogoro"],["17","Mtwara"],["18","Mwanza"],["29","Njombe"],["06","Pemba North"],["10","Pemba South"],["20","Rukwa"],["21","Ruvuma"],["22","Shinyanga"],["30","Simiyu"],["23","Singida"],["31","Songwe"],["24","Tabora"],["25","Tanga"],["07","Zanzibar North"],["11","Zanzibar South"],["15","Zanzibar West"]],"UA":[["43","Avtonomna Respublika Krym"],["71","Cherkaska oblast"],["74","Chernihivska oblast"],["77","Chernivetska oblast"],["12","Dnipropetrovska oblast"],["14","Donetska oblast"],["26","Ivano-Frankivska oblast"],["63","Kharkivska oblast"],["65","Khersonska oblast"],["68","Khmelnytska oblast"],["35","Kirovohradska oblast"],["30","Kyiv"],["32","Kyivska oblast"],["09","Luhanska oblast"],["46","Lvivska oblast"],["48","Mykolaivska oblast"],["51","Odeska oblast"],["53","Poltavska oblast"],["56","Rivnenska oblast"],["40","Sevastopol"],["59","Sumska oblast"],["61","Ternopilska oblast"],["05","Vinnytska oblast"],["07","Volynska oblast"],["21","Zakarpatska oblast"],["23","Zaporizka oblast"],["18","Zhytomyrska oblast"]],"UG":[["C","Central"],["E","Eastern"],["N","Northern"],["W","Western"]],"UM":[["81","Baker Island"],["84","Howland Island"],["86","Jarvis Island"],["67","Johnston Atoll"],["89","Kingman Reef"],["71","Midway Islands"],["76","Navassa Island"],["95","Palmyra Atoll"],["79","Wake Island"]],"US":[["AL","Alabama"],["AK","Alaska"],["AS","American Samoa"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],["FL","Florida"],["GA","Georgia"],["GU","Guam"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],["NC","North Carolina"],["ND","North Dakota"],["MP","Northern Mariana Islands"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],["PA","Pennsylvania"],["PR","Puerto Rico"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UM","United States Minor Outlying Islands"],["UT","Utah"],["VT","Vermont"],["VI","Virgin Islands, U.S."],["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"]],"UY":[["AR","Artigas"],["CA","Canelones"],["CL","Cerro Largo"],["CO","Colonia"],["DU","Durazno"],["FS","Flores"],["FD","Florida"],["LA","Lavalleja"],["MA","Maldonado"],["MO","Montevideo"],["PA","Paysandú"],["RV","Rivera"],["RO","Rocha"],["RN","Río Negro"],["SA","Salto"],["SJ","San José"],["SO","Soriano"],["TA","Tacuarembó"],["TT","Treinta y Tres"]],"UZ":[["AN","Andijon"],["BU","Buxoro"],["FA","Farg‘ona"],["JI","Jizzax"],["NG","Namangan"],["NW","Navoiy"],["QA","Qashqadaryo"],["QR","Qoraqalpog‘iston Respublikasi"],["SA","Samarqand"],["SI","Sirdaryo"],["SU","Surxondaryo"],["TK","Toshkent"],["TO","Toshkent"],["XO","Xorazm"]],"VC":[["01","Charlotte"],["06","Grenadines"],["02","Saint Andrew"],["03","Saint David"],["04","Saint George"],["05","Saint Patrick"]],"VE":[["Z","Amazonas"],["B","Anzoátegui"],["C","Apure"],["D","Aragua"],["E","Barinas"],["F","Bolívar"],["G","Carabobo"],["H","Cojedes"],["Y","Delta Amacuro"],["W","Dependencias Federales"],["A","Distrito Capital"],["I","Falcón"],["J","Guárico"],["X","La Guaira"],["K","Lara"],["M","Miranda"],["N","Monagas"],["L","Mérida"],["O","Nueva Esparta"],["P","Portuguesa"],["R","Sucre"],["T","Trujillo"],["S","Táchira"],["U","Yaracuy"],["V","Zulia"]],"VN":[["44","An Giang"],["43","Bà Rịa - Vũng Tàu"],["57","Bình Dương"],["58","Bình Phước"],["40","Bình Thuận"],["31","Bình Định"],["55","Bạc Liêu"],["54","Bắc Giang"],["53","Bắc Kạn"],["56","Bắc Ninh"],["50","Bến Tre"],["04","Cao Bằng"],["59","Cà Mau"],["CT","Cần Thơ"],["30","Gia Lai"],["03","Hà Giang"],["63","Hà Nam"],["HN","Hà Nội"],["23","Hà Tĩnh"],["14","Hòa Bình"],["66","Hưng Yên"],["61","Hải Dương"],["HP","Hải Phòng"],["73","Hậu Giang"],["SG","Hồ Chí Minh"],["34","Khánh Hòa"],["47","Kiến Giang"],["28","Kon Tum"],["01","Lai Châu"],["41","Long An"],["02","Lào Cai"],["35","Lâm Đồng"],["09","Lạng Sơn"],["67","Nam Định"],["22","Nghệ An"],["18","Ninh Bình"],["36","Ninh Thuận"],["68","Phú Thọ"],["32","Phú Yên"],["24","Quảng Bình"],["27","Quảng Nam"],["29","Quảng Ngãi"],["13","Quảng Ninh"],["25","Quảng Trị"],["52","Sóc Trăng"],["05","Sơn La"],["21","Thanh Hóa"],["20","Thái Bình"],["69","Thái Nguyên"],["26","Thừa Thiên-Huế"],["46","Tiền Giang"],["51","Trà Vinh"],["07","Tuyên Quang"],["37","Tây Ninh"],["49","Vĩnh Long"],["70","Vĩnh Phúc"],["06","Yên Bái"],["71","Điện Biên"],["DN","Đà Nẵng"],["33","Đắk Lắk"],["72","Đắk Nông"],["39","Đồng Nai"],["45","Đồng Tháp"]],"VU":[["MAP","Malampa"],["PAM","Pénama"],["SAM","Sanma"],["SEE","Shéfa"],["TAE","Taféa"],["TOB","Torba"]],"WF":[["AL","Alo"],["SG","Sigave"],["UV","Uvea"]],"WS":[["AA","A'ana"],["AL","Aiga-i-le-Tai"],["AT","Atua"],["FA","Fa'asaleleaga"],["GE","Gaga'emauga"],["GI","Gagaifomauga"],["PA","Palauli"],["SA","Satupa'itea"],["TU","Tuamasaga"],["VF","Va'a-o-Fonoti"],["VS","Vaisigano"]],"YE":[["AB","Abyan"],["BA","Al Bayḑā’"],["JA","Al Jawf"],["MR","Al Mahrah"],["MW","Al Maḩwīt"],["HU","Al Ḩudaydah"],["SA","Amānat al ‘Āşimah [city]"],["SU","Arkhabīl Suquţrá"],["DA","Aḑ Ḑāli‘"],["DH","Dhamār"],["IB","Ibb"],["LA","Laḩij"],["MA","Ma’rib"],["RA","Raymah"],["SH","Shabwah"],["TA","Tāʻizz"],["SN","Şanʻā’"],["SD","Şāʻdah"],["HJ","Ḩajjah"],["HD","Ḩaḑramawt"],["AD","‘Adan"],["AM","‘Amrān"]],"ZA":[["EC","Eastern Cape"],["FS","Free State"],["GP","Gauteng"],["KZN","Kwazulu-Natal"],["LP","Limpopo"],["MP","Mpumalanga"],["NW","North-West"],["NC","Northern Cape"],["WC","Western Cape"]],"ZM":[["02","Central"],["08","Copperbelt"],["03","Eastern"],["04","Luapula"],["09","Lusaka"],["10","Muchinga"],["06","North-Western"],["05","Northern"],["07","Southern"],["01","Western"]],"ZW":[["BU","Bulawayo"],["HA","Harare"],["MA","Manicaland"],["MC","Mashonaland Central"],["ME","Mashonaland East"],["MW","Mashonaland West"],["MV","Masvingo"],["MN","Matabeleland North"],["MS","Matabeleland South"],["MI","Midlands"]]};
    function holidayCountryOptions(locale = "en") {
        let displayNames = null;
        try { displayNames = new Intl.DisplayNames([String(locale || "en")], { type: "region" }); } catch (_) {}
        return Object.entries(ISO_COUNTRIES)
            .map(([code, fallback]) => ({ code, name: displayNames?.of(code) || fallback }))
            .sort((a, b) => a.code.localeCompare(b.code));
    }
    function holidayRegionOptions(countryCode) {
        const cc = String(countryCode || "").trim().toUpperCase();
        const rows = ISO_SUBDIVISIONS[cc] || [];
        return rows.map(([suffix, name]) => ({ code: cc + "-" + suffix, name }));
    }
    function sanitizeHolidayRegionForCountry(countryCode, currentRegion) {
        const cc = String(countryCode || "").trim().toUpperCase();
        const reg = String(currentRegion || "").trim().toUpperCase();
        if (!cc || !reg) return "";
        return reg.startsWith(cc + "-") ? reg : "";
    }
    // Phase 6E: Pure formatting & idempotent reconciliation for WME Alert System native bell notifications.
    function buildBellNotificationPayload(item, formatters = {}) {
        if (!item || !item.id) return null;
        const fmt = typeof formatters.tr === "function" ? formatters.tr : (k => labels[k]?.[0] || k);
        const typeTag = fmt(item.kind === "CALENDAR" ? "notif_type_calendar" : "notif_type_restriction");
        const dueText = item.expired
            ? fmt("exp_expired_badge")
            : (item.daysLeft === 0 ? fmt("exp_due_today") : fmt("exp_due_days").replace("{n}", String(item.daysLeft)));
        const title = (typeTag + " · " + String(item.title || "")).trim().slice(0, 140);
        const parts = [dueText + " (" + String(item.date || "") + ")"];
        if (item.subtitle) parts.push(String(item.subtitle).slice(0, 80));
        if (item.totalSegments > 0) {
            const segLabel = item.totalSegments === 1
                ? fmt("notif_segment_single")
                : (item.totalSegments + " " + fmt("notif_segments_count"));
            const zoneSuffix = item.totalZones > 1
                ? (" (" + item.totalZones + " " + fmt("notif_zone_label").toLowerCase() + ")")
                : "";
            parts.push(segLabel + zoneSuffix);
        }
        return {
            id: String(item.id),
            title,
            message: parts.join(" · ").slice(0, 260),
            buttonText: fmt("notif_update_btn"),
            action: WAS_UPDATE_ACTION,
            data: { itemId: String(item.id) }
        };
    }
    function syncBellNotifications(client, items, formatters = {}, pushedFingerprints = null) {
        if (!client?.notification || typeof client.notification.add !== "function") {
            return { synced: 0, added: 0, removed: 0 };
        }
        const capped = (Array.isArray(items) ? items : []).slice(0, WAS_MAX_NOTIFICATIONS);
        const payloads = capped.map(it => buildBellNotificationPayload(it, formatters)).filter(Boolean);
        const wantedIds = new Set(payloads.map(p => p.id));
        const existingList = typeof client.notification.list === "function"
            ? (client.notification.list() || [])
            : [];
        const existingById = new Map();
        for (const ex of existingList) {
            if (ex && ex.id) existingById.set(String(ex.id), ex);
        }
        let removed = 0;
        if (typeof client.notification.remove === "function") {
            for (const exId of existingById.keys()) {
                if (!wantedIds.has(exId) && !exId.startsWith(RELEASE_NOTICE_ID_PREFIX)) {
                    try { client.notification.remove(exId); removed++; } catch (_) {}
                    if (pushedFingerprints) pushedFingerprints.delete(exId);
                }
            }
            if (pushedFingerprints) {
                for (const prevId of Array.from(pushedFingerprints.keys())) {
                    if (!wantedIds.has(prevId)) pushedFingerprints.delete(prevId);
                }
            }
        }
        let added = 0;
        for (const payload of payloads) {
            const fp = payload.title + "|" + payload.message + "|" + payload.buttonText + "|" + payload.action;
            if (pushedFingerprints && pushedFingerprints.get(payload.id) === fp) {
                continue;
            }
            const ex = existingById.get(payload.id);
            if (!pushedFingerprints && ex && ex.title === payload.title && ex.message === payload.message && ex.action === payload.action) {
                continue;
            }
            try {
                client.notification.add(payload);
                if (pushedFingerprints) pushedFingerprints.set(payload.id, fp);
                added++;
            } catch (_) {}
        }
        return { synced: payloads.length, added, removed };
    }
    // 4.0.1: Pure helpers for the one-time "Restriction Manager updated" notice (no network: local version memory only).
    function parseVersionParts(v) {
        const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(v || "").trim());
        if (!m) return null;
        return { nums: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split(".") : [] };
    }
    // SemVer precedence: <0, 0, >0; null when either side is not a valid version.
    function compareVersions(a, b) {
        const x = parseVersionParts(a), y = parseVersionParts(b);
        if (!x || !y) return null;
        for (let i = 0; i < 3; i++) if (x.nums[i] !== y.nums[i]) return x.nums[i] < y.nums[i] ? -1 : 1;
        if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : (x.pre.length ? -1 : 1);
        for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
            const p = x.pre[i], q = y.pre[i];
            if (p === undefined) return -1;
            if (q === undefined) return 1;
            if (p === q) continue;
            const pn = /^\d+$/.test(p), qn = /^\d+$/.test(q);
            if (pn && qn) return Number(p) < Number(q) ? -1 : 1;
            if (pn !== qn) return pn ? -1 : 1;
            return p < q ? -1 : 1;
        }
        return 0;
    }
    // Decide whether to show the update notice. Fresh installs stay silent; installs that already hold
    // Restriction Manager data but no remembered version (e.g. 4.0.0, which did not record it) count as updates.
    function evaluateUpdateNotice(lastSeen, current, hasExistingData) {
        const seen = typeof lastSeen === "string" ? lastSeen.trim() : "";
        if (!parseVersionParts(current)) return { show: false, previous: null, store: false };
        if (!parseVersionParts(seen)) return { show: Boolean(hasExistingData), previous: null, store: true };
        const cmp = compareVersions(current, seen);
        if (cmp === 0) return { show: false, previous: seen, store: false };
        return { show: cmp > 0, previous: seen, store: true };
    }
    function hasExistingRmData(storage) {
        try {
            const n = Number(storage?.length) || 0;
            for (let i = 0; i < n; i++) {
                const k = String(storage.key(i) || "");
                if (k.startsWith(PRESET_STORAGE_PREFIX) || k.startsWith(CAL_STORAGE_PREFIX) || k.startsWith("rmexp:")) return true;
            }
        } catch (_) {}
        return false;
    }
    function releaseNotesUrl(version) {
        const v = String(version || "").trim();
        const parts = parseVersionParts(v);
        if (parts && !parts.pre.length) return REPO_URL + "/releases/tag/v" + v;
        return REPO_URL + "/blob/develop/v4-guided-restrictions/CHANGELOG.md";
    }
    function buildUpdateNoticePayload(current, previous, formatters = {}) {
        const fmt = typeof formatters.tr === "function" ? formatters.tr : (k => labels[k]?.[0] || k);
        const v = String(current || "").trim();
        if (!parseVersionParts(v)) return null;
        let title = fmt("update_title").replace("{v}", v);
        if (previous && parseVersionParts(previous)) title += " " + fmt("update_from").replace("{prev}", String(previous).trim());
        return {
            id: RELEASE_NOTICE_ID_PREFIX + v,
            title: title.slice(0, 140),
            message: fmt("update_highlights").slice(0, 260),
            buttonText: fmt("update_notes_btn"),
            action: WAS_RELEASE_ACTION,
            data: { url: releaseNotesUrl(v), version: v }
        };
    }
    // Phase 6C: Sole authorized network point for optional personal Google Sheet sync.
    function callExpirySheetApi(sheetUrl, action = "ping", entries = [], syncToken = "", gmRequestFn = null) {
        const cleanUrl = String(sheetUrl || "").trim();
        if (!isValidExpirySheetUrl(cleanUrl)) return Promise.reject(Error("exp_invalid_sheet_url"));
        const reqFn = gmRequestFn || (typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null);
        if (typeof reqFn !== "function") return Promise.reject(Error("exp_network_denied"));
        const safeEntries = (Array.isArray(entries) ? entries : [])
            .map(normalizeExpiryEntry)
            .filter(e => e && e.status !== "PENDING_SAVE");
        const body = JSON.stringify({
            action: String(action || "ping"),
            token: String(syncToken || ""),
            entries: safeEntries
        });
        return new Promise((resolve, reject) => {
            try {
                reqFn({
                    method: "POST",
                    url: cleanUrl,
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    data: body,
                    timeout: 20000,
                    onload(res) {
                        if (res.status < 200 || res.status >= 300) {
                            reject(Error("exp_network_error"));
                            return;
                        }
                        try {
                            const data = JSON.parse(res.responseText || "{}");
                            if (!data || data.ok !== true) {
                                reject(Error(data?.error === "unauthorized" ? "exp_sheet_auth_error" : "exp_network_error"));
                                return;
                            }
                            const remote = Array.isArray(data.entries)
                                ? data.entries.map(normalizeExpiryEntry).filter(Boolean)
                                : [];
                            resolve({ ok: true, entries: remote });
                        } catch (_) {
                            reject(Error("exp_network_error"));
                        }
                    },
                    onerror() { reject(Error("exp_network_error")); },
                    ontimeout() { reject(Error("exp_network_error")); }
                });
            } catch (_) {
                reject(Error("exp_network_error"));
            }
        });
    }
    // 4.0.3: Optional automatic preset backup on the personal Google Sheet ("Preset" sheet).
    // The rtmgr: preset format is never changed: sync metadata lives in a separate key.
    function presetContentHash(text) {
        let h = 0x811c9dc5;
        const str = String(text == null ? "" : text);
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
        }
        return h.toString(16).padStart(8, "0");
    }
    function normalizePresetSyncMeta(raw) {
        const src = raw && typeof raw === "object" ? raw : {};
        const presets = {};
        const list = src.presets && typeof src.presets === "object" ? src.presets : {};
        for (const name of Object.keys(list)) {
            const m = list[name];
            if (!isValidPresetName(name) || !m || typeof m !== "object") continue;
            presets[name.trim()] = {
                hash: typeof m.hash === "string" ? m.hash.slice(0, 16) : "",
                updatedAt: typeof m.updatedAt === "string" ? m.updatedAt.slice(0, 40) : "",
                deleted: m.deleted === true
            };
        }
        return { v: 1, synced: src.synced === true, presets };
    }
    function readPresetSyncMeta(storage) {
        if (!storage || typeof storage.getItem !== "function") return normalizePresetSyncMeta({});
        try {
            const raw = storage.getItem(PRESET_SYNC_META_KEY);
            return normalizePresetSyncMeta(raw ? JSON.parse(raw) : {});
        } catch (_) {
            return normalizePresetSyncMeta({});
        }
    }
    function writePresetSyncMeta(storage, meta) {
        if (!storage || typeof storage.setItem !== "function") throw Error("preset_storage_unavailable");
        const normalized = normalizePresetSyncMeta(meta);
        storage.setItem(PRESET_SYNC_META_KEY, JSON.stringify(normalized));
        return normalized;
    }
    function localPresetsFingerprint(storage) {
        if (!storage || typeof storage.getItem !== "function") return "";
        return presetContentHash(listLocalPresets(storage)
            .map(name => name + "\u0000" + String(storage.getItem(PRESET_STORAGE_PREFIX + name)))
            .join("\u0001"));
    }
    // Rows to upload: every valid local preset (with its last-change time) plus tombstones for deleted ones.
    // A preset never synced from this browser gets an empty time, so on first activation the Sheet copy wins.
    function collectPresetSyncRows(storage, nowIso) {
        const meta = readPresetSyncMeta(storage);
        const now = String(nowIso || new Date().toISOString());
        const names = listLocalPresets(storage);
        const rows = [];
        const next = {};
        let tooLarge = 0;
        let invalid = 0;
        for (const name of names) {
            const raw = storage.getItem(PRESET_STORAGE_PREFIX + name);
            if (raw === null || raw === undefined) continue;
            try {
                normalizeStoredPreset(JSON.parse(raw));
            } catch (_) {
                invalid++;
                continue;
            }
            const hash = presetContentHash(raw);
            const m = meta.presets[name];
            const updatedAt = m && !m.deleted && m.hash === hash ? m.updatedAt : (m || meta.synced ? now : "");
            next[name] = { hash, updatedAt, deleted: false };
            if (raw.length > PRESET_SHEET_CELL_LIMIT) {
                tooLarge++;
                continue;
            }
            rows.push({ name, updatedAt, deleted: false, presetJson: raw });
        }
        for (const name of Object.keys(meta.presets)) {
            if (next[name]) continue;
            const m = meta.presets[name];
            const updatedAt = m.deleted ? m.updatedAt : now;
            next[name] = { hash: "", updatedAt, deleted: true };
            rows.push({ name, updatedAt, deleted: true, presetJson: "" });
        }
        return { rows, meta: { v: 1, synced: meta.synced, presets: next }, tooLarge, invalid };
    }
    // Applies the merged Sheet rows locally: newer remote changes win; invalid rows are ignored, never written.
    function applyRemotePresetRows(storage, remoteRows, meta) {
        const base = normalizePresetSyncMeta(meta);
        const presets = { ...base.presets };
        let imported = 0, removed = 0, invalid = 0;
        for (const r of Array.isArray(remoteRows) ? remoteRows : []) {
            const name = typeof r?.name === "string" ? r.name.trim() : "";
            if (!isValidPresetName(name)) { invalid++; continue; }
            const ts = typeof r.updatedAt === "string" ? r.updatedAt.slice(0, 40) : "";
            const deleted = r.deleted === true;
            const local = presets[name];
            const remoteWins = !local || ts > local.updatedAt || (!base.synced && local.updatedAt === "" && !deleted);
            if (!remoteWins) continue;
            if (deleted) {
                if (storage.getItem(PRESET_STORAGE_PREFIX + name) !== null) {
                    storage.removeItem(PRESET_STORAGE_PREFIX + name);
                    removed++;
                }
                presets[name] = { hash: "", updatedAt: ts, deleted: true };
                continue;
            }
            const json = typeof r.presetJson === "string" ? r.presetJson : "";
            try {
                normalizeStoredPreset(JSON.parse(json));
            } catch (_) {
                invalid++;
                continue;
            }
            const hash = presetContentHash(json);
            if (storage.getItem(PRESET_STORAGE_PREFIX + name) !== json) {
                storage.setItem(PRESET_STORAGE_PREFIX + name, json);
                imported++;
            }
            presets[name] = { hash, updatedAt: ts, deleted: false };
        }
        return { meta: { v: 1, synced: true, presets }, imported, removed, invalid };
    }
    function callPresetSheetApi(sheetUrl, rows = [], syncToken = "", gmRequestFn = null) {
        const cleanUrl = String(sheetUrl || "").trim();
        if (!isValidExpirySheetUrl(cleanUrl)) return Promise.reject(Error("exp_invalid_sheet_url"));
        const reqFn = gmRequestFn || (typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null);
        if (typeof reqFn !== "function") return Promise.reject(Error("exp_network_denied"));
        const body = JSON.stringify({
            action: "presets_sync",
            token: String(syncToken || ""),
            presets: (Array.isArray(rows) ? rows : []).map(r => ({
                name: String(r.name), updatedAt: String(r.updatedAt || ""), deleted: r.deleted === true,
                presetJson: r.deleted === true ? "" : String(r.presetJson || "")
            }))
        });
        return new Promise((resolve, reject) => {
            try {
                reqFn({
                    method: "POST",
                    url: cleanUrl,
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    data: body,
                    timeout: 30000,
                    onload(res) {
                        if (res.status < 200 || res.status >= 300) { reject(Error("exp_network_error")); return; }
                        try {
                            const data = JSON.parse(res.responseText || "{}");
                            if (!data || data.ok !== true) {
                                reject(Error(data?.error === "unauthorized" ? "exp_sheet_auth_error" : "exp_network_error"));
                                return;
                            }
                            if (data.presetsSupported !== true || !Array.isArray(data.presets)) {
                                reject(Error("preset_sync_script_outdated"));
                                return;
                            }
                            resolve({ ok: true, presets: data.presets });
                        } catch (_) {
                            reject(Error("exp_network_error"));
                        }
                    },
                    onerror() { reject(Error("exp_network_error")); },
                    ontimeout() { reject(Error("exp_network_error")); }
                });
            } catch (_) {
                reject(Error("exp_network_error"));
            }
        });
    }
    // Phase 6G: Pure multi-segment bulk delete plan (removes ONLY editable:true rows; preserves editable:false lossless).
    function buildMultiSegmentDeletePlan(segmentEntries, options = {}) {
        const entries = Array.isArray(segmentEntries) ? segmentEntries : [];
        const pageWindow = options?.pageWindow ?? null;
        const segmentPlans = [];
        const globalBlockers = [];
        let totalRemoved = 0;
        let totalKept = 0;
        for (const entry of entries) {
            const seg = entry?.segment;
            const segId = seg?.id ?? null;
            const rows = seg?.restrictions;
            const elig = inspectSegmentEligibility(seg, entry?.access);
            const segBlockers = [];
            if (elig.hasAnyPermission === false) segBlockers.push("conversion_no_permission");
            else if (elig.hasAnyPermission !== true) segBlockers.push("write_permission_unverified");
            if (elig.drivable === false) segBlockers.push("conversion_non_drivable");
            else if (elig.drivable !== true) segBlockers.push("write_drivable_unverified");
            const removedIndices = [];
            const keptIndices = [];
            const keptRestrictions = [];
            const keptMotorSpecs = [];
            let usesInternalMotorPreservation = false;
            if (!Array.isArray(rows)) {
                segBlockers.push("preservation_unknown");
            } else {
                const engineChecks = entry?.engineChecks ?? (pageWindow ? captureInternalMotorPreservation(pageWindow, seg) : null);
                for (let i = 0; i < rows.length; i++) {
                    const idx1 = i + 1;
                    const desc = Object.getOwnPropertyDescriptor(rows, i);
                    const native = desc && "value" in desc ? desc.value : undefined;
                    if (canDeleteExistingRestrictionInWizard(native)) {
                        removedIndices.push(idx1);
                    } else {
                        keptIndices.push(idx1);
                        const check = engineChecks?.get ? engineChecks.get(idx1) : (engineChecks?.[idx1] ?? null);
                        const rt = serializeExistingRestrictionForSdk(native, {
                            engineCheck: check,
                            preserveMotorsWithInternal: true
                        });
                        if (rt.status !== "CANDIDATE_READY" || !rt.candidateData) {
                            segBlockers.push(...(rt.blockers?.length ? rt.blockers : ["preservation_unknown"]));
                        } else {
                            keptRestrictions.push(rt.candidateData);
                            keptMotorSpecs.push(rt.internalMotorSpec ?? null);
                            if (rt.internalMotorSpec) usesInternalMotorPreservation = true;
                        }
                    }
                }
            }
            totalRemoved += removedIndices.length;
            totalKept += keptIndices.length;
            const uniqueSegBlockers = [...new Set(segBlockers)];
            const segReady = uniqueSegBlockers.length === 0;
            const plan = {
                action: "DELETE",
                status: segReady ? "CANDIDATE_COMPLETE" : "BLOCKED",
                blockers: uniqueSegBlockers,
                candidateRestrictions: segReady ? keptRestrictions : null,
                internalMotorSpecs: segReady ? keptMotorSpecs : [],
                usesInternalMotorPreservation,
                conflictGate: { blocked: false, reason: null },
                saveAllowed: false,
                verified: false
            };
            if (uniqueSegBlockers.length) globalBlockers.push(...uniqueSegBlockers);
            segmentPlans.push({
                segmentId: segId,
                segment: seg,
                entry,
                removedCount: removedIndices.length,
                keptCount: keptIndices.length,
                removedIndices,
                keptIndices,
                plan
            });
        }
        if (totalRemoved === 0) globalBlockers.push("multi_delete_none_editable");
        const affectedPlans = segmentPlans.filter(sp => sp.removedCount > 0);
        const affectedEntries = affectedPlans.map(sp => sp.entry);
        const uniqueGlobal = [...new Set(globalBlockers)];
        return {
            status: uniqueGlobal.length === 0 && affectedPlans.length > 0 ? "CANDIDATE_COMPLETE" : "BLOCKED",
            blockers: uniqueGlobal,
            totalRemoved,
            totalKept,
            allSegmentPlans: segmentPlans,
            segmentPlans: affectedPlans,
            affectedEntries,
            saveAllowed: false,
            verified: false
        };
    }
    function readDomAttr(el, attrName, datasetKey = "") {
        if (!el) return "";
        const viaAttr = typeof el.getAttribute === "function" ? el.getAttribute(attrName) : null;
        if (viaAttr !== null && viaAttr !== undefined) return String(viaAttr);
        if (datasetKey && el.dataset && el.dataset[datasetKey] !== undefined && el.dataset[datasetKey] !== null) {
            return String(el.dataset[datasetKey]);
        }
        return "";
    }
    // Official WME Studio state detector (html[data-wme-studio="on"]).
    // When data-wme-studio is missing (not installed or paused), treat Studio as inactive.
    function detectWmeStudioState(doc) {
        const off = { on: false, theme: null, floating: false, corners: null, motion: null, addons: false };
        try {
            const root = doc?.documentElement;
            if (!root) return off;
            const on = readDomAttr(root, "data-wme-studio", "wmeStudio").trim().toLowerCase() === "on";
            if (!on) return off;
            const rawTheme = readDomAttr(root, "data-wme-studio-theme", "wmeStudioTheme").trim().toLowerCase();
            const theme = (rawTheme === "light" || rawTheme === "dark" || rawTheme === "black") ? rawTheme : null;
            const floating = readDomAttr(root, "data-wme-studio-compact", "wmeStudioCompact").trim().toLowerCase() === "on";
            const rawCorners = readDomAttr(root, "data-wme-studio-corners", "wmeStudioCorners").trim().toLowerCase();
            const corners = (rawCorners === "soft" || rawCorners === "flat") ? rawCorners : null;
            const rawMotion = readDomAttr(root, "data-wme-studio-motion", "wmeStudioMotion").trim().toLowerCase();
            const motion = (rawMotion === "normal" || rawMotion === "reduced") ? rawMotion : null;
            const addons = readDomAttr(root, "data-wme-studio-addons", "wmeStudioAddons").trim().toLowerCase() === "on";
            return { on: true, theme, floating, corners, motion, addons };
        } catch (_) {
            return off;
        }
    }
    function parseCssRgbLuminance(cssColor) {
        if (typeof cssColor !== "string") return null;
        const m = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([0-9.]+))?\s*\)$/i.exec(cssColor.trim());
        if (!m) return null;
        const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
        const a = m[4] === undefined ? 1 : Number(m[4]);
        if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || !Number.isFinite(a)) return null;
        if (r > 255 || g > 255 || b > 255 || a < 0.5) return null;
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }
    // Resolve active WME visual theme ('light' | 'dark' | 'black').
    // WME has NO native OS dark mode: never fall back to prefers-color-scheme: dark when WME itself is light,
    // otherwise OS dark mode without WME Studio / WME Dark Mode produces unreadable dark/white UI on WME's white sidebar.
    function resolveWmeThemeMode(doc, win) {
        try {
            const studio = detectWmeStudioState(doc);
            if (studio.on && studio.theme) return studio.theme;
            const roots = [doc?.documentElement, doc?.body].filter(Boolean);
            for (const el of roots) {
                const attrs = [
                    readDomAttr(el, "wz-theme", "wzTheme"),
                    readDomAttr(el, "data-theme", "theme"),
                    readDomAttr(el, "theme")
                ].map(v => v.trim().toLowerCase()).filter(Boolean);
                for (const val of attrs) {
                    if (val === "black" || val === "full-black" || val === "theme-black") return "black";
                    if (val === "dark" || val === "dark-mode" || val === "wz-dark" || val === "theme-dark") return "dark";
                    if (val === "light" || val === "light-mode" || val === "wz-light" || val === "theme-light") return "light";
                }
                const cls = new Set(String(el.className || "").toLowerCase().split(/\s+/).filter(Boolean));
                if (["full-black", "theme-black", "wz-black"].some(c => cls.has(c))) return "black";
                if (["dark", "dark-mode", "wz-dark", "theme-dark"].some(c => cls.has(c))) return "dark";
                if (["light", "light-mode", "wz-light", "theme-light"].some(c => cls.has(c))) return "light";
            }
            if (typeof win?.getComputedStyle === "function") {
                const probes = [];
                if (typeof doc?.querySelector === "function") {
                    const sb = doc.querySelector("#sidebar, #edit-panel");
                    if (sb) probes.push(sb);
                }
                if (doc?.body) probes.push(doc.body);
                if (doc?.documentElement) probes.push(doc.documentElement);
                for (const probe of probes) {
                    const bg = win.getComputedStyle(probe)?.backgroundColor;
                    const lum = parseCssRgbLuminance(bg);
                    if (lum !== null) {
                        if (lum < 0.06) return "black";
                        if (lum < 0.35) return "dark";
                        return "light";
                    }
                }
            }
        } catch (_) {}
        return "light";
    }
    function detectWmeDarkMode(doc, win) {
        const mode = resolveWmeThemeMode(doc, win);
        return mode === "dark" || mode === "black";
    }
    // Floating notifier placement (WME Studio developer guidance): measure #app-head, never assume
    // it sits at the top. Returns a top offset in px, or null to keep the previous position.
    function computeNotifierTop(headRect, floating, viewportHeight) {
        const hasHead = headRect && Number.isFinite(Number(headRect.bottom)) && Number(headRect.width) > 0;
        if (!hasHead) return floating ? null : 64;
        const vh = Math.max(240, Number(viewportHeight) || 768);
        const candidate = Math.round(Number(headRect.bottom) + (floating ? 8 : 6));
        return candidate >= 8 && candidate < vh - 100 ? candidate : 16;
    }
    // RC 4.0.0: Pure human-readable formatters for Step 6 Summary & Calendar previews (no "Nessuna -> Nessuna" or trailing "Nessuno").
    function formatReadableDateSpan(startDate, endDate, trFn) {
        const fmt = typeof trFn === "function" ? trFn : (k => labels[k]?.[0] || k);
        const s = typeof startDate === "string" && startDate.trim() ? startDate.trim() : "";
        const e = typeof endDate === "string" && endDate.trim() ? endDate.trim() : "";
        if (!s && !e) return fmt("date_always_active");
        if (s && !e) return fmt("date_from_open").replace("{start}", s);
        if (!s && e) return fmt("date_until").replace("{end}", e);
        if (s === e) return fmt("date_single_day").replace("{date}", s);
        return fmt("date_range").replace("{start}", s).replace("{end}", e);
    }
    function formatReadableWeekdays(weekdays, trFn) {
        const fmt = typeof trFn === "function" ? trFn : (k => labels[k]?.[0] || k);
        const list = Array.isArray(weekdays) ? WEEKDAYS.filter(d => weekdays.includes(d)) : [];
        if (!list.length) return "";
        if (list.length === 7) return fmt("days_every_day");
        const wk = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
        if (list.length === 5 && wk.every(d => list.includes(d))) return fmt("days_weekdays");
        if (list.length === 2 && list.includes("SATURDAY") && list.includes("SUNDAY")) return fmt("days_weekend");
        return list.map(d => fmt(d)).join(", ");
    }
    function formatWhereLine(direction, scope, lane, trFn) {
        const fmt = typeof trFn === "function" ? trFn : (k => labels[k]?.[0] || k);
        const parts = [];
        if (direction) parts.push(fmt(direction));
        if (scope) parts.push(fmt(scope));
        if (lane && lane !== "lane_none") parts.push(fmt(lane));
        return parts.join(" · ");
    }
    // Expose pure functions only in Node, not in the WME page.
    if (typeof module === "object" && module.exports && typeof document === "undefined") {
        module.exports = {VERSION,STUDIO_ICON_URL,LANGS,labels,vehicleLabels,MAX_DRAFT_TIME_FRAMES,LICENSE_PLATE_RULES,LICENSE_PLATE_COUNTRIES,isLicensePlateCountry,isLicensePlateAllowedForEntries,EXPIRY_STORAGE_KEY,EXPIRY_CONFIG_KEY,EXPIRY_STATUSES,EXPIRY_SHEET_COLUMNS,WAS_MAX_NOTIFICATIONS,WAS_UPDATE_ACTION,isValidExpirySheetUrl,isValidWmePermalink,generateExpiryToken,normalizeExpiryConfig,normalizeExpiryEntry,extractExpirationDateFromRestrictions,buildSegmentPermalink,buildSafeRestrictionSummary,readExpiryConfig,writeExpiryConfig,readExpiryEntries,writeExpiryEntries,upsertExpiryEntry,deleteExpiryEntry,markExpiryEntryDone,promotePendingExpiryEntries,mergeRemoteExpiryEntries,collectRestrictionExpiryAlerts,generateAppsScriptTemplate,parsePermalinkCoords,haversineMeters,computeSegmentsViewport,clusterEntriesByProximity,buildNotificationItems,findMatchingRestrictionIndexForExpiry,resolveSupersededExpiryEntries,ISO_COUNTRIES,ISO_SUBDIVISIONS,holidayCountryOptions,holidayRegionOptions,sanitizeHolidayRegionForCountry,buildBellNotificationPayload,syncBellNotifications,callExpirySheetApi,PRESET_SYNC_META_KEY,PRESET_SHEET_CELL_LIMIT,presetContentHash,normalizePresetSyncMeta,readPresetSyncMeta,writePresetSyncMeta,localPresetsFingerprint,collectPresetSyncRows,applyRemotePresetRows,callPresetSheetApi,WAS_RELEASE_ACTION,RELEASE_NOTICE_ID_PREFIX,UPDATE_HIGHLIGHTS_VERSION,LAST_SEEN_VERSION_KEY,parseVersionParts,compareVersions,evaluateUpdateNotice,hasExistingRmData,releaseNotesUrl,buildUpdateNoticePayload,PRESET_STORAGE_PREFIX,PRESET_FORMAT_VERSION,PRESET_DIR,CAL_STORAGE_PREFIX,BACKUP_VERSION,BACKUP_FILENAME,HOLIDAY_API,segmentSourceDirection,invertRestrictionDirection,shouldInvertPresetDirection,normalizeStoredPreset,isValidPresetName,listLocalPresets,readLocalPreset,writeLocalPreset,deleteLocalPreset,renameLocalPreset,buildPresetFromSegment,buildPresetFromSingleRestriction,buildPresetFromCandidateRestrictions,presetRowsConflictWithExisting,buildPresetApplyPlan,calYmdUTC,calWeekdayAt,calNthWeekdayDate,calShiftMonth,calMonthlyRuleDate,calGregorianEaster,calSpecialDate,calDaysBetween,calItalianHolidays,normalizeStoredCalendar,CAL_WIZARD_TYPES,calendarWizardSteps,deriveCalendarWizardType,calendarWizardStepError,calendarHolidayDateSet,calendarExclusionSet,expandCalendarFrames,activeMonthlyOccurrenceDates,latestMonthlyOccurrence,calendarExpirationDate,collectCalendarExpiryAlerts,buildRenewedMonthlyCalendar,newCalendarId,listLocalCalendars,readLocalCalendar,writeLocalCalendar,deleteLocalCalendar,fetchPublicHolidays,buildHolidaySnapshotFromApi,buildCalendarOnlyApplyPlan,buildBackupPayload,parseBackupPayload,inspectBackupConflicts,applyParsedBackup,availableDirections,availableDirectionsForSegments,countryIdentity,inspectRestrictionCapabilities,restrictionSnapshot,multiRestrictionSnapshot,countSafe12Operation,estimateSafe12Budget,estimateGuidedOperationBudget,previewDraftBeforeAfter,inspectLaneDraft,inspectSegmentTollState,readNativeSegmentTollFlags,checkTollRoadCompatibility,checkMultiTollRoadCompatibility,inspectSegmentEligibility,inspectExistingRestrictionNotice,inspectMultiExistingRestrictionNotice,launchButtonLabelKey,evaluateConflictGate,evaluateMultiConflictGate,reviewSdkConversion,serializeExistingRestrictionForSdk,serializeDraftForSdk,buildStructuredBeforeAfterPlan,buildMultiSegmentBeforeAfterPlan,buildMultiSegmentDeletePlan,detectWmeStudioState,parseCssRgbLuminance,resolveWmeThemeMode,detectWmeDarkMode,computeNotifierTop,formatReadableDateSpan,formatReadableWeekdays,formatWhereLine,canDeleteExistingRestrictionInWizard,preloadExistingRestrictionToWizard,buildExistingActionPlan,evaluateControlledWriteGate,evaluateControlledBatchWriteGate,verifyAppliedSegmentRestrictions,executeControlledSegmentWrite,executeControlledBatchWrite,extractNormalizedMotorStamp,serializeMotorDraftForInternal,decodeInternalEngineCapacitiesToMotorDraft,captureInternalMotorPreservation,auditRestrictionPreservation,listExistingRestrictions,previewRestrictionConflicts,previewMultiSegmentConflicts,reviewVehicleConflictEffects,inspectNativeVehicleCondition,inspectNativeVehicleRules,compareLegacyVehicleRules,LANE_SCOPE_CANDIDATES,LANE_TYPE_TO_SDK,LANE_TYPE_FROM_SDK,SDK_LANE_TYPES,normalizeTollActivationDraft,normalizeDraft,normalizeAdvanced,readPermits,normalizeLabel,nativeRestrictionAction,readContext,selectedVehicleTypes,hasAllowedCriteria,normalizeVehicleRules,wizardStepSequence,nextWizardStep,previousWizardStep,normalizeMotorDraft,normalizeRedSchedule,normalizeDirectionalSchedules,observedMotorTypes,countInternalEngineConditions,inspectInternalEnginePreservation,trackInternalEnginePreservation,findEnginePreservationGaps,inspectInternalCalendarPreservation,WEEKDAYS,sortPermits,normalizePermitSearch,filterPermits,SCOPES,LANES,RESTRICTION_TYPES,DEFAULT_TYPES,VEHICLE_TYPES,OVERRIDE_TYPES,RESTRICTION_COLORS};
        return;
    }
    const page = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
    if (document.getElementById(ID+"-root")) return;
    let sdk, pane, tabLabelNode, context, nativeButton, dialog, lang = "en", refreshing = false;
    const tr = key => labels[key]?.[LANGS.indexOf(lang)] || labels[key]?.[1] || key;
    const node = (tag, text) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; };
    function button(text, handler, variant = "secondary") {
        const b = node("button", text);
        b.type = "button";
        b.addEventListener("click", handler);
        const variants = {
            primary: "padding:8px 14px;border:1px solid var(--rmg-accent,#1d4ed8);border-radius:var(--rmg-btn-radius,7px);background:var(--rmg-accent,#1d4ed8);color:var(--rmg-on-accent,#fff);cursor:pointer;font:inherit;font-weight:700;",
            secondary: "padding:8px 12px;border:1px solid var(--rmg-border,#9ca3af);border-radius:var(--rmg-btn-radius,7px);background:var(--rmg-btn-bg,#f1f5f9);color:var(--rmg-text,#1e293b);cursor:pointer;font:inherit;font-weight:600;",
            success: "padding:8px 14px;border:1px solid #15803d;border-radius:var(--rmg-btn-radius,7px);background:#16a34a;color:#fff;cursor:pointer;font:inherit;font-weight:700;",
            danger: "padding:8px 14px;border:1px solid #dc2626;border-radius:var(--rmg-btn-radius,7px);background:#dc2626;color:#fff;cursor:pointer;font:inherit;font-weight:700;"
        };
        b.className = "rmg-btn rmg-btn-" + (variants[variant] ? variant : "secondary");
        b.style.cssText = variants[variant] || variants.secondary;
        return b;
    }
    function syncGuidedTheme(el, state) {
        if (!el || typeof el.setAttribute !== "function") return;
        const studio = state?.studio || detectWmeStudioState(document);
        const mode = state?.mode || resolveWmeThemeMode(document, page);
        const theme = (mode === "dark" || mode === "black") ? "dark" : "light";
        const studioFlag = studio.on ? "on" : "off";
        const motion = (studio.on && studio.motion === "reduced") ? "reduced" : "normal";
        el.setAttribute("data-rmg-theme", theme);
        el.setAttribute("data-rmg-mode", mode);
        el.setAttribute("data-rmg-studio", studioFlag);
        el.setAttribute("data-rmg-motion", motion);
        if (el.dataset) {
            el.dataset.rmgTheme = theme;
            el.dataset.rmgMode = mode;
            el.dataset.rmgStudio = studioFlag;
            el.dataset.rmgMotion = motion;
        }
    }
    function positionNotifier(box) {
        if (!box?.style) return;
        const studio = detectWmeStudioState(document);
        const headEl = typeof document?.querySelector === "function" ? document.querySelector("#app-head") : null;
        const head = typeof headEl?.getBoundingClientRect === "function" ? headEl.getBoundingClientRect() : null;
        const vh = Number(page?.innerHeight || (typeof window !== "undefined" ? window.innerHeight : 768)) || 768;
        const top = computeNotifierTop(head, studio.floating, vh);
        // Header missing (Waze renamed/moved it) in Floating mode: keep the previous position.
        if (top === null) return;
        box.style.top = top + "px";
        box.style.right = "18px";
        box.style.left = "";
    }
    function syncAllGuidedThemes() {
        const targets = [
            typeof document?.getElementById === "function" ? document.getElementById(ID + "-root") : null,
            dialog,
            typeof document?.getElementById === "function" ? document.getElementById(ID + "-dialog") : null,
            typeof document?.getElementById === "function" ? document.getElementById(ID + "-cal-dialog") : null,
            typeof notifierEl !== "undefined" ? notifierEl : null,
            nativeButton,
            floatTipEl
        ];
        // Resolve the theme once per sync (one getComputedStyle pass), then stamp every target.
        const state = { studio: detectWmeStudioState(document), mode: resolveWmeThemeMode(document, page) };
        const seen = new Set();
        for (const el of targets) {
            if (el && !seen.has(el)) {
                seen.add(el);
                syncGuidedTheme(el, state);
            }
        }
        if (typeof notifierEl !== "undefined" && notifierEl) {
            positionNotifier(notifierEl);
        }
    }
    function weekdayQuickBar(onSelect) {
        const bar = node("div");
        bar.dataset.guidedWeekdayQuick = "true";
        bar.style.cssText = "display:flex;gap:5px;flex-wrap:wrap;margin:4px 0 6px;";
        const presets = [
            ["all", "days_all", [...WEEKDAYS]],
            ["weekdays", "days_weekdays", ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]],
            ["weekend", "days_weekend", ["SATURDAY", "SUNDAY"]]
        ];
        for (const [id, key, daysList] of presets) {
            const btn = button(tr(key), () => onSelect([...daysList]));
            btn.dataset.guidedDaysQuick = id;
            btn.className = "rmg-day-quick";
            btn.style.cssText = "padding:3px 8px;border:1px solid var(--rmg-border,#94a3b8);border-radius:999px;background:var(--rmg-surface-alt,#f8fafc);color:var(--rmg-text,#1e293b);cursor:pointer;font-size:11.5px;font-weight:600;";
            bar.append(btn);
        }
        return bar;
    }
    const panelSectionOpen = { presets: false, calendars: false, backup: false, expiry: false };
    let floatTipEl = null;
    let floatTipBound = false;
    let themeObserverBound = false;
    function hideFloatingTooltip() {
        if (!floatTipEl) return;
        floatTipEl.dataset.visible = "false";
        floatTipEl.style.left = "-9999px";
        floatTipEl.style.top = "-9999px";
    }
    function showFloatingTooltip(target) {
        const text = target?.getAttribute?.("data-rm-tip") || target?.dataset?.rmTip;
        if (!text || typeof target?.getBoundingClientRect !== "function") return;
        ensureGuidedStyles();
        if (!floatTipEl) {
            floatTipEl = node("div");
            floatTipEl.id = ID + "-tooltip";
            floatTipEl.className = "rmg-float-tip";
            floatTipEl.setAttribute("role", "tooltip");
        }
        syncGuidedTheme(floatTipEl);
        const host = target.closest?.("dialog") || document.body;
        if (host && floatTipEl.parentElement !== host) host.append(floatTipEl);
        floatTipEl.textContent = text;
        floatTipEl.dataset.pos = "bottom";
        floatTipEl.style.left = "8px";
        floatTipEl.style.top = "8px";
        floatTipEl.dataset.visible = "true";
        const rect = target.getBoundingClientRect();
        const tipRect = typeof floatTipEl.getBoundingClientRect === "function"
            ? floatTipEl.getBoundingClientRect()
            : { width: 220, height: 48 };
        const vw = Math.max(240, Number(page?.innerWidth || (typeof window !== "undefined" ? window.innerWidth : 1024)) || 1024);
        const vh = Math.max(240, Number(page?.innerHeight || (typeof window !== "undefined" ? window.innerHeight : 768)) || 768);
        const tipW = Math.min(260, Math.max(120, tipRect.width || 220));
        const tipH = Math.max(28, tipRect.height || 44);
        const centerX = rect.left + (rect.width || 0) / 2;
        const left = Math.max(8, Math.min(vw - tipW - 8, centerX - tipW / 2));
        let pos = "bottom";
        let top = rect.bottom + 9;
        if (top + tipH > vh - 8 && rect.top - tipH - 9 >= 8) {
            pos = "top";
            top = rect.top - tipH - 9;
        } else if (top + tipH > vh - 8) {
            top = Math.max(8, vh - tipH - 8);
        }
        const arrowX = Math.max(12, Math.min(tipW - 12, centerX - left));
        floatTipEl.dataset.pos = pos;
        floatTipEl.style.left = Math.round(left) + "px";
        floatTipEl.style.top = Math.round(top) + "px";
        if (typeof floatTipEl.style?.setProperty === "function") {
            floatTipEl.style.setProperty("--rmg-arrow-x", Math.round(arrowX) + "px");
        }
    }
    function ensureGuidedStyles() {
        if (!document.getElementById(ID + "-styles")) {
            const st = node("style");
            st.id = ID + "-styles";
            st.textContent =
                `:root,[data-rmg-theme="light"]{`+
                `--rmg-bg:#ffffff;--rmg-surface:#f8fafc;--rmg-surface-alt:#f1f5f9;--rmg-hover:#e2e8f0;`+
                `--rmg-text:#1e293b;--rmg-text-secondary:#334155;--rmg-muted:#475569;`+
                `--rmg-border:#cbd5e1;--rmg-border-strong:#94a3b8;`+
                `--rmg-btn-bg:#f1f5f9;--rmg-input-bg:#ffffff;--rmg-input-text:#0f172a;`+
                `--rmg-accent:#1d4ed8;--rmg-on-accent:#ffffff;`+
                `--rmg-panel-radius:8px;--rmg-btn-radius:7px;--rmg-sm-radius:6px;--rmg-font:system-ui,sans-serif;`+
                `--rmg-info-bg:#eff6ff;--rmg-info-border:#60a5fa;--rmg-info-text:#1e3a8a;--rmg-link:#1d4ed8;`+
                `--rmg-ok-bg:#f0fdf4;--rmg-ok-bg-strong:#dcfce7;--rmg-ok-border:#22c55e;--rmg-ok-text:#166534;`+
                `--rmg-warn-bg:#fffbeb;--rmg-warn-border:#d97706;--rmg-warn-text:#92400e;`+
                `--rmg-err-bg:#fef2f2;--rmg-err-bg-strong:#fee2e2;--rmg-err-border:#ef4444;--rmg-err-text:#991b1b;`+
                `--rmg-purple-bg:#f5f3ff;--rmg-purple-border:#7c3aed;--rmg-purple-text:#5b21b6;`+
                `--rmg-teal-bg:#f0fdfa;--rmg-teal-border:#0f766e;--rmg-teal-text:#115e59;`+
                `--rmg-kind-red-bg:#FDE8E7;--rmg-kind-red-active:#F8CBC7;--rmg-kind-red-border:#D93933;--rmg-kind-red-text:#450a0a;`+
                `--rmg-kind-green-bg:#E5F4E8;--rmg-kind-green-active:#C6E9CE;--rmg-kind-green-border:#258B4C;--rmg-kind-green-text:#052e16;`+
                `--rmg-kind-blue-bg:#E5F2FF;--rmg-kind-blue-active:#C9E2FC;--rmg-kind-blue-border:#1E7ACD;--rmg-kind-blue-text:#0c4a6e;`+
                `color-scheme:light;}`+
                `[data-rmg-theme="dark"]{`+
                `--rmg-bg:#1e2430;--rmg-surface:#262f3f;--rmg-surface-alt:#303b4f;--rmg-hover:#3b4963;`+
                `--rmg-text:#f1f5f9;--rmg-text-secondary:#e2e8f0;--rmg-muted:#cbd5e1;`+
                `--rmg-border:#475569;--rmg-border-strong:#64748b;`+
                `--rmg-btn-bg:#334155;--rmg-input-bg:#161b24;--rmg-input-text:#f8fafc;`+
                `--rmg-accent:#2563eb;--rmg-on-accent:#ffffff;`+
                `--rmg-info-bg:#172554;--rmg-info-border:#3b82f6;--rmg-info-text:#dbeafe;--rmg-link:#93c5fd;`+
                `--rmg-ok-bg:#052e16;--rmg-ok-bg-strong:#14532d;--rmg-ok-border:#22c55e;--rmg-ok-text:#bbf7d0;`+
                `--rmg-warn-bg:#451a03;--rmg-warn-border:#f59e0b;--rmg-warn-text:#fde68a;`+
                `--rmg-err-bg:#450a0a;--rmg-err-bg-strong:#5c1111;--rmg-err-border:#f87171;--rmg-err-text:#fecaca;`+
                `--rmg-purple-bg:#2e1065;--rmg-purple-border:#a78bfa;--rmg-purple-text:#ddd6fe;`+
                `--rmg-teal-bg:#042f2e;--rmg-teal-border:#2dd4bf;--rmg-teal-text:#99f6e4;`+
                `--rmg-kind-red-bg:#3b1219;--rmg-kind-red-active:#5c1620;--rmg-kind-red-border:#f87171;--rmg-kind-red-text:#fee2e2;`+
                `--rmg-kind-green-bg:#0d3321;--rmg-kind-green-active:#14492f;--rmg-kind-green-border:#4ade80;--rmg-kind-green-text:#dcfce7;`+
                `--rmg-kind-blue-bg:#0f294a;--rmg-kind-blue-active:#173b6c;--rmg-kind-blue-border:#60a5fa;--rmg-kind-blue-text:#dbeafe;`+
                `color:var(--rmg-text);color-scheme:dark;}`+
                `[data-rmg-mode="black"]{`+
                `--rmg-bg:#0a0a0c;--rmg-surface:#121318;--rmg-surface-alt:#1a1c24;--rmg-hover:#242834;`+
                `--rmg-btn-bg:#1e222d;--rmg-input-bg:#0f1117;--rmg-border:#2e3440;--rmg-border-strong:#434c5e;}`+
                // Official WME Studio variable mapping (write each fallback once; applies only while data-wme-studio="on").
                `html[data-wme-studio="on"] [data-rmg-theme="light"]{`+
                `--rmg-bg:var(--wme-studio-surface,#ffffff);--rmg-surface:var(--wme-studio-bg,#f8fafc);`+
                `--rmg-surface-alt:var(--wme-studio-input,#f1f5f9);--rmg-hover:var(--wme-studio-hover,#e2e8f0);`+
                `--rmg-text:var(--wme-studio-text,#1e293b);--rmg-text-secondary:var(--wme-studio-text-secondary,#334155);`+
                `--rmg-muted:var(--wme-studio-text-muted,#475569);`+
                `--rmg-border:var(--wme-studio-border,#cbd5e1);--rmg-border-strong:var(--wme-studio-border-strong,#94a3b8);`+
                `--rmg-btn-bg:var(--wme-studio-input,#f1f5f9);--rmg-input-bg:var(--wme-studio-input,#ffffff);`+
                `--rmg-input-text:var(--wme-studio-text,#0f172a);`+
                `--rmg-accent:var(--wme-studio-accent,#1d4ed8);--rmg-on-accent:var(--wme-studio-on-accent,#ffffff);`+
                `--rmg-panel-radius:var(--wme-studio-panel-radius,8px);--rmg-btn-radius:var(--wme-studio-button-radius,7px);`+
                `--rmg-sm-radius:var(--wme-studio-radius,6px);--rmg-font:var(--ws-font,system-ui,sans-serif);}`+
                `html[data-wme-studio="on"] [data-rmg-theme="dark"]{`+
                `--rmg-bg:var(--wme-studio-surface,#1e2430);--rmg-surface:var(--wme-studio-bg,#262f3f);`+
                `--rmg-surface-alt:var(--wme-studio-input,#303b4f);--rmg-hover:var(--wme-studio-hover,#3b4963);`+
                `--rmg-text:var(--wme-studio-text,#f1f5f9);--rmg-text-secondary:var(--wme-studio-text-secondary,#e2e8f0);`+
                `--rmg-muted:var(--wme-studio-text-muted,#cbd5e1);`+
                `--rmg-border:var(--wme-studio-border,#475569);--rmg-border-strong:var(--wme-studio-border-strong,#64748b);`+
                `--rmg-btn-bg:var(--wme-studio-input,#334155);--rmg-input-bg:var(--wme-studio-input,#161b24);`+
                `--rmg-input-text:var(--wme-studio-text,#f8fafc);`+
                `--rmg-accent:var(--wme-studio-accent,#2563eb);--rmg-on-accent:var(--wme-studio-on-accent,#ffffff);`+
                `--rmg-panel-radius:var(--wme-studio-panel-radius,8px);--rmg-btn-radius:var(--wme-studio-button-radius,7px);`+
                `--rmg-sm-radius:var(--wme-studio-radius,6px);--rmg-font:var(--ws-font,system-ui,sans-serif);}`+
                `html[data-wme-studio="on"] [data-rmg-mode="black"]{`+
                `--rmg-bg:var(--wme-studio-surface,#0a0a0c);--rmg-surface:var(--wme-studio-bg,#121318);`+
                `--rmg-surface-alt:var(--wme-studio-input,#1a1c24);--rmg-btn-bg:var(--wme-studio-input,#1e222d);`+
                `--rmg-input-bg:var(--wme-studio-input,#0f1117);--rmg-border:var(--wme-studio-border,#2e3440);`+
                `--rmg-border-strong:var(--wme-studio-border-strong,#434c5e);}`+
                `#${ID}-root{color:var(--rmg-text,#1e293b);font-family:var(--rmg-font,inherit);}`+
                `.rmg-dialog{background:var(--rmg-bg,#fff)!important;color:var(--rmg-text,#202938)!important;border-color:var(--rmg-border,#9ca3af)!important;border-radius:var(--rmg-panel-radius,14px)!important;font-family:var(--rmg-font,system-ui,sans-serif);box-shadow:0 16px 40px rgba(15,23,42,.38);}`+
                `.rmg-dialog::backdrop{background:rgba(15,23,42,.52);}`+
                `[data-rmg-theme] input:not([type="checkbox"]):not([type="radio"]):not([type="file"]),[data-rmg-theme] select,[data-rmg-theme] textarea{background:var(--rmg-input-bg,#fff)!important;color:var(--rmg-input-text,#0f172a)!important;border-color:var(--rmg-border-strong,#9ca3af)!important;border-radius:var(--rmg-sm-radius,6px);}`+
                `[data-rmg-theme="dark"] .rmg-accordion{background:var(--rmg-surface)!important;border-color:var(--rmg-border)!important;}`+
                `[data-rmg-theme="dark"] .rmg-accordion>summary{color:var(--rmg-text)!important;}`+
                `[data-rmg-theme="dark"] .rmg-help{background:#475569;color:#f1f5f9;}`+
                `[data-rmg-theme="dark"] .rmg-notifier-card{background:var(--rmg-bg)!important;color:var(--rmg-text)!important;}`+
                `[data-rmg-theme="dark"] .rmg-notifier-row{background:var(--rmg-surface)!important;border-color:var(--rmg-border)!important;color:var(--rmg-text)!important;}`+
                `.rmg-btn:disabled{opacity:.48;cursor:not-allowed!important;}`+
                `.rmg-btn-primary:hover:not(:disabled){filter:brightness(0.92);}`+
                `.rmg-btn-success:hover:not(:disabled){background:#15803d!important;}`+
                `.rmg-btn-danger:hover:not(:disabled){background:#b91c1c!important;}`+
                `.rmg-day-quick:hover{border-color:var(--rmg-accent,#2563eb)!important;color:var(--rmg-link,#1d4ed8)!important;}`+
                `.rmg-progress{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:6px 0 12px;padding:7px 9px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);}`+
                `.rmg-progress-label{font-size:11.5px;font-weight:700;color:var(--rmg-muted,#475569);margin-right:4px;}`+
                `.rmg-step-pill{padding:3px 8px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:999px;font-size:11.5px;font-weight:600;background:var(--rmg-bg,#fff);color:var(--rmg-muted,#475569);cursor:default;}`+
                `.rmg-step-pill[data-state="active"]{border-color:var(--rmg-accent,#1d4ed8);background:var(--rmg-accent,#1d4ed8);color:var(--rmg-on-accent,#fff);}`+
                `.rmg-step-pill[data-state="done"]{border-color:var(--rmg-info-border,#93c5fd);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;}`+
                `.rmg-float-tip{position:fixed;z-index:2147483647;min-width:150px;max-width:260px;padding:8px 10px;border-radius:var(--rmg-panel-radius,8px);`+
                `background:#1e293b;color:#f8fafc;font:500 12px/1.4 var(--rmg-font,system-ui,sans-serif);white-space:normal;text-align:left;`+
                `box-shadow:0 8px 20px rgba(15,23,42,.34);pointer-events:none;opacity:0;visibility:hidden;transition:opacity .1s ease;}`+
                `.rmg-float-tip[data-visible="true"]{opacity:1;visibility:visible;}`+
                `.rmg-float-tip::before{content:"";position:absolute;left:var(--rmg-arrow-x,16px);transform:translateX(-50%);`+
                `border:6px solid transparent;pointer-events:none;}`+
                `.rmg-float-tip[data-pos="bottom"]::before{bottom:100%;border-bottom-color:#1e293b;}`+
                `.rmg-float-tip[data-pos="top"]::before{top:100%;border-top-color:#1e293b;}`+
                `.rmg-help{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;margin-left:6px;`+
                `border-radius:50%;background:var(--rmg-hover,#e2e8f0);color:var(--rmg-text-secondary,#334155);font:700 11px/1 system-ui,sans-serif;cursor:help;vertical-align:middle;}`+
                `.rmg-help:hover,.rmg-help:focus-visible{background:var(--rmg-accent,#2563eb);color:var(--rmg-on-accent,#fff);outline:none;}`+
                `.rmg-accordion{margin-top:10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);}`+
                `.rmg-accordion>summary{padding:8px 10px;font-weight:700;font-size:13px;color:var(--rmg-text,#1e293b);cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;}`+
                `.rmg-accordion>summary::-webkit-details-marker{display:none;}`+
                `.rmg-accordion-body{padding:0 10px 10px;}`+
                `.rmg-notifier{position:fixed;top:64px;right:18px;z-index:999990;font:13px/1.4 var(--rmg-font,system-ui,sans-serif);color:var(--rmg-text,#1e293b);max-width:min(360px,92vw);}`+
                `.rmg-notifier-card{background:var(--rmg-bg,#fff);border:2px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-panel-radius,12px);box-shadow:0 10px 28px rgba(15,23,42,.28);overflow:hidden;}`+
                `.rmg-notifier-card[data-urgent="true"]{border-color:var(--rmg-err-border,#dc2626);}`+
                `.rmg-notifier-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;background:var(--rmg-warn-bg,#fffbeb);border-bottom:1px solid var(--rmg-warn-border,#fde68a);color:var(--rmg-warn-text,#78350f);}`+
                `.rmg-notifier-card[data-urgent="true"] .rmg-notifier-head{background:var(--rmg-err-bg,#fef2f2);border-bottom-color:var(--rmg-err-border,#fecaca);color:var(--rmg-err-text,#991b1b);}`+
                `.rmg-notifier-list{max-height:55vh;overflow-y:auto;padding:8px 10px;display:flex;flex-direction:column;gap:8px;}`+
                `.rmg-notifier-row{padding:8px 9px;border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,8px);background:var(--rmg-surface,#f8fafc);}`+
                `.rmg-notifier-pill{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:2px solid var(--rmg-warn-border,#d97706);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#92400e);font-weight:700;cursor:pointer;box-shadow:0 6px 18px rgba(15,23,42,.24);}`+
                `.rmg-notifier-pill[data-urgent="true"]{border-color:var(--rmg-err-border,#dc2626);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);}`+
                `html[data-wme-studio-motion="reduced"] .rmg-float-tip,html[data-wme-studio-motion="reduced"] .rmg-dialog,html[data-wme-studio-motion="reduced"] .rmg-btn,[data-rmg-motion="reduced"],[data-rmg-motion="reduced"] *{transition:none!important;animation:none!important;}`;
            (document.head || document.body)?.append(st);
        }
        if (!floatTipBound && typeof document.addEventListener === "function") {
            floatTipBound = true;
            document.addEventListener("scroll", hideFloatingTooltip, true);
            document.addEventListener("keydown", ev => { if (ev?.key === "Escape") hideFloatingTooltip(); });
        }
        if (!themeObserverBound) {
            themeObserverBound = true;
            const ObsCtor = (typeof MutationObserver === "function" ? MutationObserver : null) || page?.MutationObserver || null;
            if (typeof ObsCtor === "function") {
                try {
                    const attrFilter = [
                        "data-wme-studio", "data-wme-studio-theme", "data-wme-studio-compact",
                        "data-wme-studio-corners", "data-wme-studio-motion", "data-wme-studio-addons",
                        "wz-theme", "data-theme", "theme", "class", "style"
                    ];
                    // Lightweight: coalesce bursts of attribute mutations (class/style churn) into one sync per frame.
                    let themeSyncQueued = false;
                    const raf = typeof page?.requestAnimationFrame === "function" ? page.requestAnimationFrame.bind(page) : (fn => setTimeout(fn, 16));
                    const obs = new ObsCtor(() => {
                        if (themeSyncQueued) return;
                        themeSyncQueued = true;
                        raf(() => { themeSyncQueued = false; syncAllGuidedThemes(); });
                    });
                    if (document.documentElement) obs.observe(document.documentElement, { attributes: true, attributeFilter: attrFilter });
                    if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: attrFilter });
                } catch (_) {}
            }
            const winTarget = page?.addEventListener ? page : (typeof window !== "undefined" && window?.addEventListener ? window : null);
            if (winTarget) {
                try {
                    winTarget.addEventListener("resize", () => {
                        if (typeof notifierEl !== "undefined" && notifierEl) positionNotifier(notifierEl);
                    });
                } catch (_) {}
            }
        }
    }
    function attachTooltip(el, tipKey) {
        if (!el || !tipKey) return el;
        const text = tr(tipKey);
        el.dataset.rmTip = text;
        el.setAttribute("data-rm-tip", text);
        el.className = el.className ? el.className + " rmg-tip" : "rmg-tip";
        if (typeof el.addEventListener === "function") {
            el.addEventListener("mouseenter", () => showFloatingTooltip(el));
            el.addEventListener("focusin", () => showFloatingTooltip(el));
            el.addEventListener("mouseleave", hideFloatingTooltip);
            el.addEventListener("focusout", hideFloatingTooltip);
            el.addEventListener("click", hideFloatingTooltip);
        }
        return el;
    }
    function infoTipBadge(tipKey) {
        const badge = node("span", "?");
        badge.setAttribute("tabindex", "0");
        badge.setAttribute("role", "note");
        badge.setAttribute("aria-label", tr(tipKey));
        badge.className = "rmg-help";
        return attachTooltip(badge, tipKey);
    }
    function headingWithTip(tag, titleText, tipKey) {
        const h = node(tag, titleText);
        if (tipKey) h.append(infoTipBadge(tipKey));
        return h;
    }
    function formatDefaultRuleLabel(code) {
        if (code === "BLOCKED") return tr("rule_default_blocked");
        if (code === "FREE") return tr("rule_default_free");
        if (code === "TOLL") return tr("rule_default_toll");
        return code || tr("unknown");
    }
    function formatDirectionLabel(code) {
        if (code === "FWD" || code === "REV" || code === "BOTH") return tr(code);
        return code || tr("unknown");
    }
    function formatLaneScopeLabel(code) {
        if (code === "WHOLE_SEGMENT" || code === "ALL") return tr("segment");
        if (code === "LEFT_LANE" || code === "LEFT") return tr("left");
        if (code === "MIDDLE_LANE" || code === "MIDDLE") return tr("center");
        if (code === "RIGHT_LANE" || code === "RIGHT") return tr("right");
        return code || tr("unknown");
    }
    function formatLaneTypeLabel(code) {
        const uiKey = LANE_TYPE_FROM_SDK[code];
        return uiKey ? tr(uiKey) : (code || tr("unknown"));
    }
    function formatVehicleRuleGroupLabel(code) {
        if (code === "FREE") return tr("rule_group_free");
        if (code === "BLOCKED") return tr("rule_group_blocked");
        if (code === "TOLL") return tr("rule_group_toll");
        return code || tr("unknown");
    }
    function formatVehicleEffectLabel(code) {
        if (code === "BLOCKED") return tr("rule_default_blocked");
        if (code === "FREE") return tr("rule_default_free");
        if (code === "TOLL") return tr("rule_default_toll");
        if (code === "UNKNOWN") return tr("unknown");
        return code || tr("unknown");
    }
    function formatConditionStatusLabel(status) {
        if (status === "UNCONDITIONAL") return tr("cond_status_unconditional");
        if (status === "CONDITIONAL") return tr("cond_status_conditional");
        return tr("cond_status_unknown");
    }
    function formatExistingWeekdays(weekdays) {
        if (Array.isArray(weekdays)) {
            if (!weekdays.length) return tr("unknown");
            const known = weekdays.filter(d => WEEKDAYS.includes(d));
            if (known.length === WEEKDAYS.length && new Set(known).size === WEEKDAYS.length) {
                return tr("existing_every_day");
            }
            if (known.length === weekdays.length) {
                return WEEKDAYS.filter(d => known.includes(d)).map(tr).join(", ");
            }
            return weekdays.map(d => WEEKDAYS.includes(d) ? tr(d) : String(d)).join(", ");
        }
        return weekdays ? String(weekdays) : tr("unknown");
    }
    function formatExistingTimeFrame(frame) {
        const parts = [];
        if (frame.startDate || frame.endDate) {
            parts.push((frame.startDate || "…") + " → " + (frame.endDate || "…"));
        } else {
            parts.push(tr("existing_all_dates"));
        }
        if (frame.fromTime || frame.toTime) {
            parts.push((frame.fromTime || "…") + " – " + (frame.toTime || "…"));
        } else {
            parts.push(tr("schedule_all_day"));
        }
        parts.push(tr("existing_weekdays") + ": " + formatExistingWeekdays(frame.weekdays));
        if (frame.timeZone) parts.push(frame.timeZone);
        if (frame.repeatYearly) parts.push(tr("existing_repeat_yearly"));
        if (frame.dayAlternation) parts.push(tr("existing_day_alternation") + ": " + frame.dayAlternation);
        if (frame.reviewRequired) parts.push(tr("existing_calendar_review"));
        return parts.join(" · ");
    }
    function formatLicensePlateRuleLabel(code) {
        if (code === "ENDS_WITH_EVEN") return tr("plate_even");
        if (code === "ENDS_WITH_ODD") return tr("plate_odd");
        const m = /^ENDS_WITH_([0-9])$/.exec(String(code || ""));
        if (m) return tr("plate_ends_with") + " " + m[1];
        return code || tr("unknown");
    }
    function removeNative() { nativeButton?.remove(); nativeButton = null; }
    function findNativeAnchor(allowHidden=false) {
        // The native panel uses "Add restrictions" when empty, "Edit restrictions"
        // when the segment has existing rules. Never invoke the native action.
        // Match exact localized labels only, and fail closed on ambiguous matches.
        const eligible=(el,requireVisible)=>!el.closest("#"+ID+"-root,#"+ID+"-dialog") &&
            el.id!==ID+"-native"&&!el.closest('[role="dialog"],dialog') &&
            (!requireVisible||el.getClientRects().length>0) &&
            !el.disabled&&el.getAttribute("aria-disabled")!=="true";
        const recognized=el=>nativeRestrictionAction(
            el.innerText||el.getAttribute("aria-label")||el.textContent);
        const search=requireVisible=>{
            const controls=[...document.querySelectorAll(
                'button,[role="button"],wz-button,a,[role="link"]'
            )].filter(el=>eligible(el,requireVisible)&&recognized(el));
            const outer=controls.filter(el=>!controls.some(other=>
                other!==el&&other.contains(el)));
            if(outer.length===1)return outer[0];
            if(outer.length>1)return null;
            // Some WME builds render "Modifica restrizioni" as a click target
            // without an explicit button role. Anchor beside its exact text leaf.
            const textLeaves=[...document.querySelectorAll('span,strong,div,p')]
                .filter(el=>eligible(el,requireVisible)&&recognized(el)&&
                    ![...el.children].some(child=>recognized(child)));
            return textLeaves.length===1?textLeaves[0]:null;
        };
        return search(true)||(allowHidden?search(false):null);
    }
    function placeNative() {
        if (!context || context.overSafe12Selection) { removeNative(); return false; }
        const dirs = context.isMultiSegment ?
            availableDirectionsForSegments(context.segments.map(e=>e.segment)) :
            availableDirections(context.segment);
        if (!dirs.length) { removeNative(); return false; }
        const anchor = findNativeAnchor();
        if (!anchor?.parentElement) { removeNative(); return false; }
        const labelText = context.isMultiSegment ?
            tr("launch")+" ("+context.selectedCount+" "+tr("multi_launch_suffix")+")" :
            tr(launchButtonLabelKey(context.segment));
        if (nativeButton?.isConnected && nativeButton.previousElementSibling === anchor) {
            if (nativeButton.textContent !== labelText) nativeButton.textContent=labelText;
            syncGuidedTheme(nativeButton);
            return true;
        }
        removeNative();
        nativeButton=button(labelText,event=>{
            // An unlabelled WME click target may wrap the "Edit restrictions"
            // text; never let our click bubble into its native edit handler.
            event.stopPropagation();
            openWizard();
        });
        nativeButton.addEventListener("pointerdown",event=>event.stopPropagation());
        nativeButton.addEventListener("mousedown",event=>event.stopPropagation());
        nativeButton.id=ID+"-native";
        nativeButton.style.display="block";
        nativeButton.style.margin="6px 0";
        syncGuidedTheme(nativeButton);
        anchor.insertAdjacentElement("afterend",nativeButton);
        return true;
    }
    function nativeEditActionAvailable(){
        const anchor=findNativeAnchor(true);
        return Boolean(anchor&&nativeRestrictionAction(
            anchor.innerText||anchor.getAttribute("aria-label")||anchor.textContent
        )==="edit");
    }
    function openNativeEditRestrictions(){
        // A direct, explicit user gesture only; never simulate a map edit.
        const anchor=findNativeAnchor(true);
        if(!anchor||nativeRestrictionAction(
            anchor.innerText||anchor.getAttribute("aria-label")||anchor.textContent
        )!=="edit")return;
        if(dialog?.open)dialog.close();
        anchor.click();
    }
    function renderExistingRestrictionList(segment,expanded=false,options={}){
        const {allowGuidedActions,permits}=options||{};
        const data=listExistingRestrictions(segment);
        const wrap=node("details");
        wrap.open=expanded;
        wrap.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);"+
            "margin-top:10px;padding:9px;background:var(--rmg-surface,#f8fafc);";
        const heading=node("summary",tr("existing_list")+
            " · "+(data.available?data.entries.length:tr("unknown")));
        heading.style.cssText="font-weight:600;cursor:pointer;";
        wrap.append(heading);
        if(!data.available){
            wrap.append(node("p",tr("existing_unknown")));
            return wrap;
        }
        if(!data.entries.length){
            wrap.append(node("p",tr("existing_none")));
            return wrap;
        }
        const motorChecks=autoEngineChecksForSegment(segment);
        for(const entry of data.entries){
            const item=node("details");
            item.open=data.entries.length===1;
            item.style.cssText="border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);"+
                "padding:8px;margin:7px 0;background:var(--rmg-bg,#fff);";
            const title=node("summary",
                tr("existing_rule")+" "+entry.index+" · "+
                formatDefaultRuleLabel(entry.defaultType)+" · "+
                formatDirectionLabel(entry.direction));
            title.style.cssText="font-weight:600;cursor:pointer;";
            item.append(title);
            const field=(label,value)=>{
                const p=node("p",tr(label)+": "+
                    (value===null||value===undefined||value===""?
                        tr("unknown"):String(value)));
                p.style.cssText="margin:5px 0;overflow-wrap:anywhere;";
                item.append(p);
            };
            field("existing_kind",formatDefaultRuleLabel(entry.defaultType));
            field("existing_direction",formatDirectionLabel(entry.direction));
            field("existing_scope",formatLaneScopeLabel(entry.laneScope));
            if(entry.laneType){
                field("existing_lane",formatLaneTypeLabel(entry.laneType));
            }
            field("existing_editability",entry.editable===null?null:
                tr(entry.editable?"existing_yes":"existing_no"));
            if(entry.expired===true)
                field("existing_expired",tr("existing_yes"));
            if(entry.description)
                field("existing_description",entry.description);
            const diagnostics=inspectNativeVehicleRules(
                segment.restrictions[entry.index-1]);
            const motorInfo=motorChecks?.get(entry.index)??null;
            if(diagnostics.rows.length){
                for(const rule of diagnostics.rows){
                    const names=rule.types.map(t=>vehicleLabels[t]?.[LANGS.indexOf(lang)]||t);
                    const parts=[formatVehicleRuleGroupLabel(rule.group)+": "+(names.join(", ")||tr("unknown"))];
                    if(rule.passCount!==null&&rule.passCount>0)
                        parts.push(tr("native_passes")+": "+rule.passCount);
                    if(rule.occupancyStatus==="MINIMUM")
                        parts.push(tr("native_occupants")+": "+rule.minPassengers);
                    if(rule.hasPlate)parts.push(tr("native_plate"));
                    if(rule.unknownFields.length)
                        parts.push(tr("native_other_fields")+": "+rule.unknownFields.join(", "));
                    const p=node("p",parts.join(" · "));
                    p.style.cssText="margin:5px 0;overflow-wrap:anywhere;font-size:12px;color:var(--rmg-text-secondary,#334155);";
                    item.append(p);
                }
            }else if(entry.ruleGroups.length){
                field("existing_rules",entry.ruleGroups.map(formatVehicleRuleGroupLabel).join(", "));
            }
            if(motorInfo?.status==="MATCH"&&motorInfo.count>0){
                const mp=node("p",tr("native_engine_row_count")+": "+motorInfo.count+" · "+tr("motor_preserved_auto"));
                mp.dataset.guidedMotorSummary="true";
                mp.style.cssText="margin:5px 0;padding:5px 8px;border-left:3px solid var(--rmg-info-border,#2563eb);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
                item.append(mp);
            }else if(diagnostics.rows.some(r=>r.hasEngine)){
                const mp=node("p",tr("native_engine"));
                mp.style.cssText="margin:5px 0;font-size:12px;color:var(--rmg-warn-text,#92400e);";
                item.append(mp);
            }
            if(!entry.framesKnown)
                field("existing_times",tr("unknown"));
            else if(!entry.frames.length)
                field("existing_times",tr("inspection_none"));
            else{
                const subtitle=node("p",tr("existing_times")+": "+entry.frames.length);
                subtitle.style.cssText="font-weight:600;margin:8px 0 4px;";
                item.append(subtitle);
                for(const [i,frame] of entry.frames.entries()){
                    const p=node("p",(i+1)+". "+formatExistingTimeFrame(frame));
                    p.style.cssText="margin:4px 0 4px 10px;overflow-wrap:anywhere;font-size:12px;";
                    item.append(p);
                }
            }
            if(allowGuidedActions??expanded){
                const nativeRow=segment?.restrictions?.[entry.index-1];
                const actionsBox=node("div");
                actionsBox.dataset.guidedExistingActions="true";
                actionsBox.style.cssText="margin-top:8px;padding-top:8px;border-top:1px solid var(--rmg-border,#e2e8f0);";
                if(!canDeleteExistingRestrictionInWizard(nativeRow)){
                    const locked=node("p",tr("edit_locked_note"));
                    locked.style.cssText="margin:0;font-size:12px;color:var(--rmg-warn-text,#92400e);font-weight:600;";
                    actionsBox.append(locked);
                }else{
                    let preload;
                    try{
                        preload=preloadExistingRestrictionToWizard(
                            nativeRow,segment,permits??context?.permits??null,
                            {engineCheck:motorInfo,preserveMotorsWithInternal:true,
                                country:context?.country??null,
                                plateAllowed:isLicensePlateCountry(context?.country)}
                        );
                    }catch(_){
                        preload={editableInWizard:false,blockers:["preservation_unknown"],
                            preloaded:null,saveAllowed:false,verified:false};
                    }
                    const rowBtns=node("div");
                    rowBtns.style.cssText="display:flex;gap:6px;flex-wrap:wrap;";
                    if(preload.editableInWizard){
                        const editBtn=attachTooltip(button(tr("edit_guided_btn"),()=>openWizard({mode:"EDIT",targetIndex:entry.index})),"tip_edit_guided");
                        editBtn.style.cssText="padding:5px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
                        rowBtns.append(editBtn);
                    }
                    const recreateBtn=attachTooltip(button(tr("delete_recreate_btn"),()=>openWizard({mode:"DELETE_AND_RECREATE",targetIndex:entry.index})),"tip_delete_recreate");
                    recreateBtn.style.cssText="padding:5px 9px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#92400e);cursor:pointer;font-size:12px;font-weight:600;";
                    const delBtn=attachTooltip(button(tr("delete_preview_btn"),()=>openDeletePreview(entry.index)),"tip_delete_rule");
                    delBtn.style.cssText="padding:5px 9px;border:1px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);cursor:pointer;font-size:12px;font-weight:600;";
                    rowBtns.append(recreateBtn,delBtn);
                    actionsBox.append(rowBtns);
                    if(!preload.editableInWizard){
                        const why=node("p",tr("edit_guided_unavailable")+": "+preload.blockers.map(tr).join("; "));
                        why.style.cssText="margin:5px 0 0;font-size:11px;color:var(--rmg-muted,#475569);";
                        actionsBox.append(why);
                    }
                    const pStorage=getPresetStorage();
                    if(pStorage){
                        const spWrap=node("div");
                        spWrap.style.cssText="margin-top:6px;";
                        const spForm=node("div");
                        spForm.style.cssText="display:none;margin-top:6px;padding:7px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-surface,#f8fafc);";
                        const spToggle=button(tr("save_single_preset_btn"),()=>{
                            spForm.style.display=spForm.style.display==="none"?"block":"none";
                        });
                        spToggle.dataset.guidedSaveSinglePreset=String(entry.index);
                        spToggle.style.cssText="padding:4px 8px;border:1px solid var(--rmg-teal-border,#0f766e);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-teal-bg,#f0fdfa);color:var(--rmg-teal-text,#115e59);cursor:pointer;font-size:11.5px;font-weight:600;";
                        const spInp=node("input");
                        spInp.type="text";
                        spInp.maxLength=80;
                        spInp.placeholder=tr("preset_name_placeholder");
                        spInp.value=typeof nativeRow?.description==="string"?nativeRow.description.trim().slice(0,60):"";
                        spInp.dataset.guidedSinglePresetName=String(entry.index);
                        spInp.style.cssText="width:100%;box-sizing:border-box;padding:5px 7px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,5px);font-size:12px;margin-bottom:5px;";
                        const spMsg=node("p");
                        spMsg.style.cssText="margin:4px 0 0;font-size:11.5px;font-weight:600;";
                        const spSave=button(tr("preset_save_draft_btn"),()=>{
                            const pname=spInp.value.trim();
                            if(!isValidPresetName(pname)){
                                spMsg.style.color="var(--rmg-err-text,#b91c1c)";
                                spMsg.textContent=tr("preset_invalid_name");
                                return;
                            }
                            try{
                                const built=buildPresetFromSingleRestriction(segment,entry.index,page);
                                writeLocalPreset(pStorage,pname,built);
                                selectedPresetName=pname;
                                presetStatusMessage=tr("save_single_preset_saved")+" ("+pname+")";
                                presetStatusIsError=false;
                                spMsg.style.color="var(--rmg-ok-text,#166534)";
                                spMsg.textContent=tr("save_single_preset_saved");
                                renderPanel();
                            }catch(err){
                                spMsg.style.color="var(--rmg-err-text,#b91c1c)";
                                spMsg.textContent=tr(err?.message||"preset_corrupt_error");
                            }
                        },"success");
                        spSave.dataset.guidedSinglePresetConfirm=String(entry.index);
                        spSave.style.cssText="padding:4px 10px;border:1px solid #15803d;border-radius:var(--rmg-btn-radius,5px);background:#16a34a;color:#fff;cursor:pointer;font-size:11.5px;font-weight:700;";
                        spForm.append(spInp,spSave,spMsg);
                        spWrap.append(spToggle,spForm);
                        actionsBox.append(spWrap);
                    }
                }
                item.append(actionsBox);
            }
            wrap.append(item);
        }
        if(nativeEditActionAvailable()){
            const edit=attachTooltip(button(tr("edit_native"),openNativeEditRestrictions),"tip_open_native");
            edit.style.marginTop="8px";
            wrap.append(edit);
        }
        return wrap;
    }
    function renderConflictPreflight(draft,segment,schedule,proposal={}){
        const report=previewRestrictionConflicts(draft,segment,schedule,proposal);
        const wrap=node("section");
        const textOf=status=>status==="POTENTIAL_CONFLICT"?"conflict_potential":
            status==="OVERLAP_REVIEW"?"conflict_overlap":
            status==="SEPARATE"?"conflict_separate":
            status==="NONE"?"conflict_absent":"conflict_unknown";
        if(report.status==="NONE"||report.status==="SEPARATE"){
            wrap.style.cssText="border:1px solid var(--rmg-ok-border,#bbf7d0);border-radius:var(--rmg-panel-radius,8px);"+
                "padding:8px 10px;margin-top:12px;background:var(--rmg-ok-bg,#f0fdf4);";
            const okLine=node("p","✓ "+tr(textOf(report.status)));
            okLine.setAttribute("role","status");
            okLine.style.cssText="margin:0;font-weight:600;color:var(--rmg-ok-text,#166534);font-size:13px;";
            wrap.append(okLine);
            return wrap;
        }
        wrap.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);"+
            "padding:10px;margin-top:12px;background:var(--rmg-surface,#f8fafc);";
        const heading=node("h4",tr("conflict_title"));
        heading.style.cssText="margin:2px 0 8px;";
        wrap.append(heading);
        const colorOf=status=>status==="POTENTIAL_CONFLICT"?"var(--rmg-err-text,#b91c1c)":
            status==="SEPARATE"||status==="NONE"?"var(--rmg-ok-text,#286244)":"var(--rmg-warn-text,#92400e)";
        const borderOf=status=>status==="POTENTIAL_CONFLICT"?"var(--rmg-err-border,#dc2626)":
            status==="SEPARATE"||status==="NONE"?"var(--rmg-ok-border,#22c55e)":"var(--rmg-warn-border,#d97706)";
        const headline=node("p",tr(textOf(report.status)));
        headline.setAttribute("role","status");
        headline.style.cssText="font-weight:700;color:"+colorOf(report.status)+";";
        wrap.append(headline);
        for(const item of report.items){
            const p=node("p",tr("existing_rule")+" "+item.index+": "+
                tr(textOf(item.status))+" — "+tr(item.reason));
            p.style.cssText="padding:6px 8px;margin:5px 0;background:var(--rmg-bg,#fff);"+
                "border-left:3px solid "+borderOf(item.status)+";border-radius:4px;";
            wrap.append(p);
            if(item.vehicleReview&&item.status!=="SEPARATE"){
                const details=node("details");
                details.style.cssText="padding:7px 9px;margin:2px 0 10px;"+
                    "border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
                const header=node("summary",tr("vehicle_conflict_title"));
                header.style.cssText="font-weight:600;cursor:pointer;";
                details.append(header);
                for(const result of item.vehicleReview.rows){
                    const name=vehicleLabels[result.vehicleType]?.[LANGS.indexOf(lang)]||
                        result.vehicleType;
                    const description=result.relation==="DIFFERENT"?"vehicle_different":
                        result.relation==="SAME"?"vehicle_same":
                        result.relation==="CONDITIONAL"?"vehicle_conditional":
                        "vehicle_unknown";
                    const line=node("p",name+" — "+
                        tr("vehicle_existing_effect")+": "+formatVehicleEffectLabel(result.existingEffect)+
                        " · "+tr("vehicle_proposed_effect")+": "+formatVehicleEffectLabel(result.proposedEffect)+
                        " · "+tr(description));
                    line.style.cssText="padding:5px 0;margin:4px 0;"+
                        "border-bottom:1px solid var(--rmg-border,#f1f5f9);font-size:12px;";
                    details.append(line);
                }
                const nativeData=inspectNativeVehicleRules(
                    segment.restrictions?.[item.index-1]);
                if(nativeData.rows.some(row=>row.status!=="UNCONDITIONAL")||
                   nativeData.legacyComparison==="DIFFERENT"||
                   nativeData.legacyComparison==="UNKNOWN"){
                    const summary=node("p",tr("native_conditions_title")+": "+
                        nativeData.rows.map(row=>formatVehicleRuleGroupLabel(row.group)+" #"+row.index+
                            " ("+formatConditionStatusLabel(row.status)+")").join(", "));
                    summary.style.cssText="font-size:12px;color:var(--rmg-warn-text,#92400e);";
                    details.append(summary);
                }
                if(item.vehicleReview.unmodeledNativeTypes){
                    const warning=node("p",tr("vehicle_compare_unmodeled"));
                    warning.style.cssText="color:var(--rmg-warn-text,#92400e);font-weight:600;";
                    details.append(warning);
                }
                const caveat=node("p",tr("vehicle_compare_caution"));
                caveat.style.cssText="font-size:12px;color:var(--rmg-warn-text,#7c2d12);";
                details.append(caveat);
                wrap.append(details);
            }
        }
        const note=node("p",tr("conflict_uncertain"));
        note.style.cssText="font-size:12px;color:var(--rmg-warn-text,#7c2d12);margin-top:10px;";
        wrap.append(note);
        return wrap;
    }
    const permissionLabel=eligibility=>eligibility.hasAnyPermission===false?"eligibility_no_permission":
        eligibility.hasAnyPermission===true?"eligibility_some_permission":"unknown";
    const drivableLabel=eligibility=>eligibility.drivable===true?"existing_yes":
        eligibility.drivable===false?"eligibility_non_drivable":"unknown";
    const tollStateLabel=state=>({
        NOT_TOLL:"toll_state_not_toll",
        TOLL_WITHOUT_TOLL_RESTRICTION:"toll_state_road_only",
        AMBIGUOUS_WITH_TOLL_RESTRICTION:"toll_state_ambiguous_restriction",
        AMBIGUOUS_UNKNOWN_RESTRICTIONS:"toll_state_ambiguous_unknown"
    }[state?.status]||"unknown");
    function renderExistingAlert(segment){
        const notice=inspectExistingRestrictionNotice(segment);
        if(!notice.present)return null;
        const box=node("div");
        box.setAttribute("role","alert");
        box.style.cssText="margin:10px 0;padding:10px 12px;border:2px solid var(--rmg-warn-border,#d97706);"+
            "border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);";
        const title=node("strong",tr("existing_alert_title")+
            (notice.unknown?"":" · "+notice.count));
        title.style.display="block";
        box.append(title,node("p",tr(notice.unknown?"existing_alert_unknown":"existing_alert_body")));
        if(notice.unknown){
            if(nativeEditActionAvailable()){
                const edit=button(tr("edit_or_delete_native"),openNativeEditRestrictions);
                edit.style.marginTop="4px";
                box.append(edit);
            }else{
                const hint=node("p",tr("edit_native_switch_tab"));
                hint.style.cssText="font-size:12px;margin:6px 0 0;";
                box.append(hint);
            }
        }
        return box;
    }
    function renderMultiExistingAlert(segments){
        const notice=inspectMultiExistingRestrictionNotice(segments);
        if(!notice.present)return null;
        const box=node("div");
        box.setAttribute("role","alert");
        box.dataset.guidedMultiExistingAlert="true";
        box.style.cssText="margin:10px 0;padding:10px 12px;border:2px solid var(--rmg-warn-border,#d97706);"+
            "border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);";
        const title=node("strong",tr("multi_existing_alert_title")+
            (notice.unknown?"":" · "+notice.totalCount));
        title.style.display="block";
        const segList=notice.affectedSegments.map(s=>
            "#"+s.id+" ("+(s.unknown?tr("unknown"):s.count)+")").join(", ");
        const idsLine=node("p",tr("multi_selected")+": "+segList);
        idsLine.style.cssText="margin:5px 0;font-size:12px;font-weight:600;";
        box.append(title,idsLine,node("p",tr("multi_existing_alert_body")));
        return box;
    }
    function renderMultiExistingSummary(segments,expanded=false){
        const wrap=node("details");
        wrap.open=expanded;
        wrap.dataset.guidedMultiExistingList="true";
        wrap.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);margin-top:10px;padding:9px;background:var(--rmg-surface,#f8fafc);";
        const notice=inspectMultiExistingRestrictionNotice(segments);
        const heading=node("summary",tr("existing_list")+" · "+
            (notice.unknown?tr("unknown"):notice.totalCount));
        heading.style.cssText="font-weight:600;cursor:pointer;";
        wrap.append(heading);
        for(const seg of segments){
            const count=Array.isArray(seg?.restrictions)?seg.restrictions.length:tr("unknown");
            const sub=node("details");
            sub.style.cssText="border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);padding:6px 8px;margin:6px 0;background:var(--rmg-bg,#fff);";
            const sum=node("summary",tr("multi_segment_label")+" #"+seg.id+" · "+count);
            sum.style.cssText="font-weight:600;cursor:pointer;font-size:12px;";
            sub.append(sum,renderExistingRestrictionList(seg,false,{allowGuidedActions:false}));
            wrap.append(sub);
        }
        return wrap;
    }
    function renderMultiConflictPreflight(draft,segments,schedule,proposal={}){
        const multiReport=previewMultiSegmentConflicts(draft,segments,schedule,proposal);
        const wrap=node("section");
        wrap.dataset.guidedMultiConflict="true";
        if(multiReport.status==="NONE"||multiReport.status==="SEPARATE"){
            wrap.style.cssText="border:1px solid var(--rmg-ok-border,#bbf7d0);border-radius:var(--rmg-panel-radius,8px);padding:8px 10px;margin-top:12px;background:var(--rmg-ok-bg,#f0fdf4);";
            const okLine=node("p","✓ "+tr("multi_conflict_ok")+" ("+segments.length+")");
            okLine.setAttribute("role","status");
            okLine.style.cssText="margin:0;font-weight:600;color:var(--rmg-ok-text,#166534);font-size:13px;";
            wrap.append(okLine);
            return wrap;
        }
        wrap.style.cssText="border:1px solid var(--rmg-err-border,#fca5a5);border-radius:var(--rmg-panel-radius,8px);padding:10px;margin-top:12px;background:var(--rmg-err-bg,#fef2f2);";
        const heading=node("h4",tr("conflict_title"));
        heading.style.cssText="margin:2px 0 8px;color:var(--rmg-err-text,#991b1b);";
        wrap.append(heading);
        const textOf=status=>status==="POTENTIAL_CONFLICT"?"conflict_potential":
            status==="OVERLAP_REVIEW"?"conflict_overlap":
            status==="SEPARATE"?"conflict_separate":
            status==="NONE"?"conflict_absent":"conflict_unknown";
        for(const entry of multiReport.blockingSegments){
            const p=node("p",tr("multi_segment_label")+" #"+entry.segmentId+": "+tr(textOf(entry.report.status)));
            p.style.cssText="padding:6px 8px;margin:5px 0;background:var(--rmg-bg,#fff);border-left:3px solid var(--rmg-err-border,#dc2626);border-radius:4px;font-weight:600;font-size:12px;color:var(--rmg-err-text,#991b1b);";
            wrap.append(p);
        }
        return wrap;
    }
    function getPresetStorage() {
        try { return page?.localStorage ?? (typeof localStorage !== "undefined" ? localStorage : null); }
        catch (_) { return null; }
    }
    let selectedPresetName = "";
    let presetStatusMessage = "";
    let presetStatusIsError = false;
    // 4.0.3: automatic preset backup on the Google Sheet (opt-in).
    let presetSyncing = false;
    let presetSyncTimer = null;
    let lastPresetFingerprint = null;
    let presetSyncState = { message: "", isError: false };
    function formatLocalDateTime(iso) {
        const d = new Date(String(iso || ""));
        if (!Number.isFinite(d.getTime())) return "";
        const p2 = n => String(n).padStart(2, "0");
        return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes());
    }
    async function syncPresetsToSheet(silent = true) {
        const storage = getPresetStorage();
        if (!storage || presetSyncing) return false;
        const cfg = readExpiryConfig(storage);
        if (!cfg.sheetUrl || !cfg.presetSync) return false;
        presetSyncing = true;
        try {
            const nowIso = new Date().toISOString();
            const collected = collectPresetSyncRows(storage, nowIso);
            const res = await callPresetSheetApi(cfg.sheetUrl, collected.rows, cfg.syncToken);
            const applied = applyRemotePresetRows(storage, res.presets, collected.meta);
            writePresetSyncMeta(storage, applied.meta);
            writeExpiryConfig(storage, { ...readExpiryConfig(storage), presetLastSyncAt: nowIso });
            lastPresetFingerprint = localPresetsFingerprint(storage);
            const notes = [];
            if (collected.tooLarge) notes.push(tr("preset_sync_too_large").replace("{n}", String(collected.tooLarge)));
            if (collected.invalid + applied.invalid) notes.push(tr("preset_sync_invalid").replace("{n}", String(collected.invalid + applied.invalid)));
            presetSyncState = {
                message: tr("preset_sync_ok")
                    .replace("{n}", String(collected.rows.filter(r => !r.deleted).length))
                    .replace("{i}", String(applied.imported + applied.removed)) + (notes.length ? " " + notes.join(" ") : ""),
                isError: notes.length > 0
            };
            renderPanel();
            return true;
        } catch (err) {
            presetSyncState = { message: tr(err?.message || "exp_network_error"), isError: true };
            renderPanel();
            return false;
        } finally {
            presetSyncing = false;
        }
    }
    // Any local preset change (save, rename, delete, calendar link, backup import) is detected by fingerprint
    // and uploaded automatically a moment later; the first render after loading WME also pulls the Sheet copy.
    function schedulePresetSyncIfChanged(storage, cfg) {
        if (!storage || !cfg.sheetUrl || !cfg.presetSync) return;
        const fp = localPresetsFingerprint(storage);
        if (fp === lastPresetFingerprint) return;
        lastPresetFingerprint = fp;
        if (presetSyncTimer) clearTimeout(presetSyncTimer);
        presetSyncTimer = setTimeout(() => { presetSyncTimer = null; syncPresetsToSheet(true).catch(() => {}); }, 1500);
    }
    function renderSaveDraftPresetBox(container, candidateRestrictions, internalMotorSpecs, sourceSegment) {
        if (!Array.isArray(candidateRestrictions) || !candidateRestrictions.length) return;
        const details = node("details");
        details.dataset.guidedSaveDraftPreset = "true";
        details.style.cssText = "margin-top:10px;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);";
        const sum = node("summary", tr("preset_save_draft_title"));
        sum.style.cssText = "font-weight:600;cursor:pointer;font-size:12px;color:var(--rmg-link,#1e3a8a);";
        details.append(sum);
        const row = node("div");
        row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center;";
        const nameInput = node("input");
        nameInput.type = "text";
        nameInput.placeholder = tr("preset_name_placeholder");
        nameInput.dataset.guidedDraftPresetName = "true";
        nameInput.style.cssText = "flex:1;min-width:140px;padding:6px 8px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);";
        const status = node("p");
        status.setAttribute("role", "status");
        status.style.cssText = "margin:6px 0 0;font-size:12px;font-weight:600;";
        const saveBtn = button(tr("preset_save_draft_btn"), () => {
            const storage = getPresetStorage();
            if (!storage) {
                status.style.color = "var(--rmg-err-text,#991b1b)";
                status.textContent = tr("preset_storage_unavailable");
                return;
            }
            const name = nameInput.value.trim();
            if (!isValidPresetName(name)) {
                status.style.color = "var(--rmg-err-text,#991b1b)";
                status.textContent = tr("preset_invalid_name");
                return;
            }
            const existing = readLocalPreset(storage, name);
            if (existing !== null) {
                const ask = page?.confirm ?? (typeof confirm === "function" ? confirm : null);
                if (typeof ask === "function" && !ask(tr("preset_confirm_overwrite"))) return;
            }
            try {
                const preserveCalendarId = existing && typeof existing.calendarId === "string" ? existing.calendarId : null;
                const built = buildPresetFromCandidateRestrictions(
                    candidateRestrictions, internalMotorSpecs, sourceSegment, { preserveCalendarId }
                );
                writeLocalPreset(storage, name, built);
                selectedPresetName = name;
                status.style.color = "var(--rmg-ok-text,#166534)";
                status.textContent = tr("preset_saved_ok");
                renderPanel();
            } catch (err) {
                status.style.color = "var(--rmg-err-text,#991b1b)";
                status.textContent = tr(err?.message || "preset_corrupt_error");
            }
        });
        saveBtn.dataset.guidedDraftPresetSave = "true";
        saveBtn.style.cssText = "padding:6px 10px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
        row.append(nameInput, saveBtn);
        details.append(row, status);
        container.append(details);
    }
    let selectedCalendarId = "";
    let calendarStatusMessage = "";
    let calendarStatusIsError = false;
    async function openPresetApplyPreview(presetName) {
        const storage = getPresetStorage();
        const rawPreset = readLocalPreset(storage, presetName);
        if (!rawPreset) return;
        let current;
        try { current = await readContext(sdk, page); } catch (_) { return; }
        if (!current || current.overSafe12Selection) return;
        const segmentEntries = current.isMultiSegment ? current.segments : [{
            segment: current.segment, access: current.access,
            isTollSegment: current.isTollSegment, roadTollFlags: current.roadTollFlags
        }];
        const engineChecksBySegment = new Map();
        for (const entry of segmentEntries) {
            const checks = autoEngineChecksForSegment(entry.segment);
            if (checks) engineChecksBySegment.set(entry.segment.id, checks);
        }
        let linkedCalendar = null;
        let missingLinkedCalendar = false;
        if (rawPreset && typeof rawPreset.calendarId === "string" && rawPreset.calendarId.trim()) {
            linkedCalendar = readLocalCalendar(storage, rawPreset.calendarId.trim());
            if (!linkedCalendar) missingLinkedCalendar = true;
        }
        const plan = missingLinkedCalendar ? null :
            buildPresetApplyPlan(rawPreset, segmentEntries, { engineChecksBySegment, calendar: linkedCalendar });
        if (dialog?.open) dialog.close();
        dialog?.remove();
        dialog = node("dialog"); dialog.id = ID + "-dialog";
        dialog.className = "rmg-dialog";
        dialog.dataset.guidedPresetPreview = "true";
        dialog.style.cssText = "width:min(480px,90vw);max-height:85vh;overflow:auto;border:1px solid var(--rmg-border,#9ca3af);border-radius:14px;padding:20px;background:var(--rmg-bg,#fff);color:var(--rmg-text,#202938);font:14px/1.5 system-ui;";
        syncGuidedTheme(dialog);
        for (const eventType of ["keydown", "keyup", "keypress"]) {
            dialog.addEventListener(eventType, event => event.stopPropagation());
        }
        document.body.append(dialog);
        const baselineSnapshots = segmentEntries.map(e => restrictionSnapshot(e.segment, true));
        const baselineMultiSnap = multiRestrictionSnapshot(segmentEntries.map(e => e.segment), true);
        const checkPresetFresh = async () => {
            let fresh;
            try { fresh = await readContext(sdk, page); } catch (_) {}
            if (!fresh || fresh.overSafe12Selection) return { reason: "changed" };
            if (JSON.stringify(fresh.selectedIds) !== JSON.stringify(current.selectedIds)) return { reason: "changed" };
            const freshSegs = fresh.isMultiSegment ? fresh.segments.map(e => e.segment) : [fresh.segment];
            if (multiRestrictionSnapshot(freshSegs, true) !== baselineMultiSnap) return { reason: "inspection_changed" };
            return { fresh };
        };
        dialog.append(
            node("h2", tr("preset_preview_title") + ": " + presetName),
            node("p", tr("multi_selected") + ": " + segmentEntries.length)
        );
        if (missingLinkedCalendar) {
            const missNote = node("p", tr("cal_linked_missing_error"));
            missNote.setAttribute("role", "alert");
            missNote.dataset.guidedPresetCalendarMissing = "true";
            missNote.style.cssText = "margin:8px 0;padding:8px 10px;border:2px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);font-size:12px;font-weight:600;";
            dialog.append(missNote);
            const footer = node("div");
            footer.style.cssText = "display:flex;gap:10px;margin-top:14px;";
            footer.append(button(tr("close"), () => dialog.close()));
            dialog.append(footer);
            dialog.showModal();
            return;
        }
        if (plan.anyInverted) {
            const invNote = node("p", tr("preset_inverted_note"));
            invNote.dataset.guidedPresetInverted = "true";
            invNote.style.cssText = "margin:6px 0;padding:7px 9px;border-left:3px solid var(--rmg-info-border,#2563eb);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
            dialog.append(invNote);
        }
        if (linkedCalendar) {
            const calNote = node("p", tr("cal_linked_calendar_note") + " " + linkedCalendar.name);
            calNote.dataset.guidedPresetCalendarNote = "true";
            calNote.style.cssText = "margin:6px 0;padding:7px 9px;border-left:3px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
            dialog.append(calNote);
        }
        const planBox = node("div");
        planBox.dataset.guidedPlanStatus = "true";
        planBox.style.cssText = "margin-top:8px;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
        planBox.append(node("h5", tr("plan_title")));
        const summaryLine = node("p", tr(plan.status === "CANDIDATE_COMPLETE" ? "plan_complete" : "plan_blocked"));
        summaryLine.style.cssText = "font-weight:600;color:" + (plan.status === "CANDIDATE_COMPLETE" ? "var(--rmg-ok-text,#17603c)" : "var(--rmg-err-text,#991b1b)") + ";";
        planBox.append(summaryLine);
        if (plan.safe12) {
            const budgetLine = node("p", tr("budget_total") + ": " +
                plan.safe12.restrictions + " / " + plan.safe12.timeFrames + " (max " + MAX_DRAFT_TIME_FRAMES + ")");
            budgetLine.style.cssText = "font-weight:700;color:" + (plan.safe12.overLimit ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-ok-text,#166534)") + ";";
            planBox.append(budgetLine);
        }
        const segList = node("ul");
        segList.style.cssText = "padding-left:18px;margin:6px 0;font-size:12px;";
        for (const sp of plan.segmentPlans) {
            const ok = sp.plan.status === "CANDIDATE_COMPLETE";
            const retainedCount = Array.isArray(sp.plan.retained) ? sp.plan.retained.length : 0;
            const addedCount = Array.isArray(sp.plan.addition?.candidateRestrictions) ? sp.plan.addition.candidateRestrictions.length : 0;
            const detail = ok ?
                tr("multi_segment_ready") + " (+" + addedCount + ", " + tr("before_after_retained") + ": " + retainedCount + ")" :
                tr("multi_segment_blocked") + ": " + sp.plan.blockers.map(tr).join("; ");
            const li = node("li", tr("multi_segment_label") + " #" + sp.segmentId + " · " + detail);
            li.style.color = ok ? "var(--rmg-ok-text,#166534)" : "var(--rmg-err-text,#991b1b)";
            segList.append(li);
        }
        planBox.append(segList);
        dialog.append(planBox);
        const applyBox = node("section");
        if (segmentEntries.length === 1) {
            const sp = plan.segmentPlans[0];
            renderControlledApplyBox(applyBox, {
                plan: sp?.plan ?? null,
                segment: segmentEntries[0].segment,
                access: segmentEntries[0].access,
                isTollSegment: segmentEntries[0].isTollSegment,
                roadTollFlags: segmentEntries[0].roadTollFlags,
                baselineSnapshot: baselineSnapshots[0],
                buttonLabelKey: "write_apply_btn",
                checkFresh: checkPresetFresh,
                calendarName: linkedCalendar?.name || ""
            });
        } else {
            renderControlledBatchApplyBox(applyBox, {
                batchPlan: plan,
                segmentEntries,
                baselineSnapshots,
                checkFresh: checkPresetFresh,
                calendarName: linkedCalendar?.name || ""
            });
        }
        dialog.append(applyBox);
        const footer = node("div");
        footer.style.cssText = "display:flex;gap:10px;margin-top:14px;";
        footer.append(button(tr("close"), () => dialog.close()));
        dialog.append(footer);
        dialog.showModal();
    }
    function renderPresetSection() {
        const storage = getPresetStorage();
        const names = storage ? listLocalPresets(storage) : [];
        const wrap = node("details");
        wrap.className = "rmg-accordion";
        wrap.dataset.guidedPresetSection = "true";
        wrap.open = Boolean(panelSectionOpen.presets || presetStatusMessage);
        wrap.addEventListener("toggle", () => { panelSectionOpen.presets = wrap.open; });
        const summary = node("summary");
        const sumLeft = node("span", tr("preset_section_title") + " (" + names.length + ")");
        sumLeft.append(infoTipBadge("tip_preset_section"));
        summary.append(sumLeft, node("span", "▾"));
        const body = node("div");
        body.className = "rmg-accordion-body";
        wrap.append(summary, body);
        if (!storage) {
            body.append(node("p", tr("preset_storage_unavailable")));
            return wrap;
        }
        if (selectedPresetName && !names.includes(selectedPresetName)) selectedPresetName = "";
        const select = node("select");
        select.dataset.guidedPresetSelect = "true";
        select.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:6px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);margin-bottom:6px;";
        const placeholder = node("option", names.length ? tr("preset_select_placeholder") : tr("preset_none_saved"));
        placeholder.value = "";
        select.append(placeholder);
        for (const name of names) {
            let label = name;
            try {
                const parsed = normalizeStoredPreset(readLocalPreset(storage, name));
                label += " (" + parsed.restrictions.length + ")";
                if (parsed.sourceDirection === PRESET_DIR.TWO_WAY) label += " · " + tr("preset_two_way_badge");
                if (parsed.calendarId) label += " 📅";
                if (parsed.motorcycleConditions.some(r => r.length)) label += " 🏍";
            } catch (_) {
                label += " ⚠";
            }
            const opt = node("option", label);
            opt.value = name;
            opt.selected = name === selectedPresetName;
            select.append(opt);
        }
        const nameInput = node("input");
        nameInput.type = "text";
        nameInput.value = selectedPresetName;
        nameInput.placeholder = tr("preset_name_placeholder");
        nameInput.dataset.guidedPresetNameInput = "true";
        nameInput.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:6px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);margin-bottom:8px;";
        select.addEventListener("change", () => {
            selectedPresetName = select.value;
            nameInput.value = select.value;
            presetStatusMessage = "";
            renderPanel();
        });
        const btns = node("div");
        btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
        const canApply = Boolean(selectedPresetName && context && !context.overSafe12Selection);
        const applyBtn = button(tr("preset_preview_apply_btn"), () => {
            if (selectedPresetName) openPresetApplyPreview(selectedPresetName);
        });
        applyBtn.dataset.guidedPresetApplyBtn = "true";
        applyBtn.disabled = !canApply;
        applyBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-ok-border,#15803d);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#166534);cursor:pointer;font-size:12px;font-weight:600;";

        const canSaveFromSegment = Boolean(context && !context.overSafe12Selection && !context.isMultiSegment &&
            Array.isArray(context.segment?.restrictions) && context.segment.restrictions.length > 0);
        const saveBtn = button(tr("preset_save_segment_btn"), () => {
            if (!canSaveFromSegment) {
                presetStatusMessage = tr("preset_empty_segment");
                presetStatusIsError = true;
                renderPanel();
                return;
            }
            const name = nameInput.value.trim();
            if (!isValidPresetName(name)) {
                presetStatusMessage = tr("preset_invalid_name");
                presetStatusIsError = true;
                renderPanel();
                return;
            }
            const existing = readLocalPreset(storage, name);
            if (existing !== null) {
                const ask = page?.confirm ?? (typeof confirm === "function" ? confirm : null);
                if (typeof ask === "function" && !ask(tr("preset_confirm_overwrite"))) return;
            }
            try {
                const preserveCalendarId = existing && typeof existing.calendarId === "string" ? existing.calendarId : null;
                const built = buildPresetFromSegment(context.segment, page, { preserveCalendarId });
                writeLocalPreset(storage, name, built);
                selectedPresetName = name;
                presetStatusMessage = tr("preset_saved_ok");
                presetStatusIsError = false;
                renderPanel();
            } catch (err) {
                presetStatusMessage = tr(err?.message || "preset_corrupt_error");
                presetStatusIsError = true;
                renderPanel();
            }
        });
        saveBtn.dataset.guidedPresetSaveBtn = "true";
        saveBtn.disabled = !canSaveFromSegment;
        saveBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";

        const renameBtn = button(tr("preset_rename_btn"), () => {
            if (!selectedPresetName) return;
            const askPrompt = page?.prompt ?? (typeof prompt === "function" ? prompt : null);
            const nextName = typeof askPrompt === "function" ? askPrompt(tr("preset_rename_prompt"), selectedPresetName) : nameInput.value;
            if (nextName === null || nextName === undefined) return;
            const trimmed = String(nextName).trim();
            if (!isValidPresetName(trimmed)) {
                presetStatusMessage = tr("preset_invalid_name");
                presetStatusIsError = true;
                renderPanel();
                return;
            }
            if (trimmed !== selectedPresetName && readLocalPreset(storage, trimmed) !== null) {
                const ask = page?.confirm ?? (typeof confirm === "function" ? confirm : null);
                if (typeof ask === "function" && !ask(tr("preset_confirm_overwrite"))) return;
            }
            try {
                selectedPresetName = renameLocalPreset(storage, selectedPresetName, trimmed);
                presetStatusMessage = tr("preset_renamed_ok");
                presetStatusIsError = false;
                renderPanel();
            } catch (err) {
                presetStatusMessage = tr(err?.message || "preset_corrupt_error");
                presetStatusIsError = true;
                renderPanel();
            }
        });
        renameBtn.dataset.guidedPresetRenameBtn = "true";
        renameBtn.disabled = !selectedPresetName;
        renameBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#334155);cursor:pointer;font-size:12px;font-weight:600;";

        const delBtn = button(tr("preset_delete_btn"), () => {
            if (!selectedPresetName) return;
            const ask = page?.confirm ?? (typeof confirm === "function" ? confirm : null);
            if (typeof ask === "function" && !ask(tr("preset_confirm_delete"))) return;
            try {
                deleteLocalPreset(storage, selectedPresetName);
                selectedPresetName = "";
                presetStatusMessage = tr("preset_deleted_ok");
                presetStatusIsError = false;
                renderPanel();
            } catch (err) {
                presetStatusMessage = tr(err?.message || "preset_corrupt_error");
                presetStatusIsError = true;
                renderPanel();
            }
        });
        delBtn.dataset.guidedPresetDeleteBtn = "true";
        delBtn.disabled = !selectedPresetName;
        delBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);cursor:pointer;font-size:12px;font-weight:600;";

        btns.append(applyBtn, saveBtn, renameBtn, delBtn);
        body.append(select, nameInput, btns);
        if (presetStatusMessage) {
            const msg = node("p", presetStatusMessage);
            msg.setAttribute("role", "status");
            msg.dataset.guidedPresetStatus = "true";
            msg.style.cssText = "margin:6px 0 0;font-size:12px;font-weight:600;color:" +
                (presetStatusIsError ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-ok-text,#166534)") + ";";
            body.append(msg);
        }
        const syncCfg = readExpiryConfig(storage);
        const syncOn = Boolean(syncCfg.sheetUrl && syncCfg.presetSync);
        const syncBox = node("div");
        syncBox.dataset.guidedPresetSyncNote = syncOn ? "on" : "off";
        syncBox.style.cssText = "margin-top:8px;padding:7px 9px;border-radius:var(--rmg-sm-radius,6px);font-size:12px;line-height:1.4;" + (syncOn ?
            "border:1px solid var(--rmg-info-border,#2563eb);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);" :
            "border:1px solid var(--rmg-warn-border,#d97706);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#92400e);");
        if (syncOn) {
            const when = formatLocalDateTime(syncCfg.presetLastSyncAt);
            syncBox.append(node("div", "☁️ " + tr("preset_sync_active") + (when ? " · " + tr("preset_sync_last").replace("{time}", when) : "")));
            if (presetSyncState.message) {
                const st = node("div", presetSyncState.message);
                st.setAttribute("role", "status");
                st.dataset.guidedPresetSyncStatus = presetSyncState.isError ? "error" : "ok";
                st.style.cssText = "margin-top:4px;font-weight:600;color:" + (presetSyncState.isError ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-ok-text,#166534)") + ";";
                syncBox.append(st);
            }
            const nowBtn = button("☁️ " + tr("preset_sync_now_btn"), () => { syncPresetsToSheet(false).catch(() => {}); });
            nowBtn.dataset.guidedPresetSyncNowBtn = "true";
            nowBtn.disabled = presetSyncing;
            nowBtn.style.cssText = "margin-top:6px;padding:5px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
            syncBox.append(nowBtn);
        } else {
            syncBox.append(node("div", "⚠️ " + tr("preset_local_warning")));
        }
        body.append(syncBox);
        schedulePresetSyncIfChanged(storage, syncCfg);
        return wrap;
    }
    function formatCalendarFrameLine(frame) {
        const dates = formatReadableDateSpan(frame.startDate, frame.endDate, tr);
        const days = formatReadableWeekdays(frame.weekdays, tr);
        const hours = frame.fromTime === null ? tr("schedule_all_day") :
            frame.fromTime + "–" + frame.toTime + (crossesMidnight(frame) ? " (" + tr("schedule_next_day") + ")" : "");
        return dates + (days ? " · " + days : "") + " · " + hours + (frame.repeatYearly ? " ↻" : "");
    }
    async function openCalendarOnlyApplyPreview(calendarId, previewOptions = {}) {
        const storage = getPresetStorage();
        const cal = readLocalCalendar(storage, calendarId);
        if (!cal) return;
        let current;
        try { current = await readContext(sdk, page); } catch (_) { return; }
        if (!current || current.overSafe12Selection) return;
        const segmentEntries = current.isMultiSegment ? current.segments : [{
            segment: current.segment, access: current.access,
            isTollSegment: current.isTollSegment, roadTollFlags: current.roadTollFlags
        }];
        const engineChecksBySegment = new Map();
        for (const entry of segmentEntries) {
            const checks = autoEngineChecksForSegment(entry.segment);
            if (checks) engineChecksBySegment.set(entry.segment.id, checks);
        }
        const plan = buildCalendarOnlyApplyPlan(cal, segmentEntries, { engineChecksBySegment });
        if (dialog?.open) dialog.close();
        dialog?.remove();
        dialog = node("dialog"); dialog.id = ID + "-dialog";
        dialog.className = "rmg-dialog";
        dialog.dataset.guidedCalendarApplyPreview = "true";
        dialog.style.cssText = "width:min(500px,92vw);max-height:85vh;overflow-y:auto;overflow-x:hidden;border:1px solid var(--rmg-border,#9ca3af);border-radius:14px;padding:20px;background:var(--rmg-bg,#fff);color:var(--rmg-text,#202938);font:14px/1.5 system-ui;";
        syncGuidedTheme(dialog);
        dialog.addEventListener("close", hideFloatingTooltip);
        for (const eventType of ["keydown", "keyup", "keypress"]) {
            dialog.addEventListener(eventType, event => event.stopPropagation());
        }
        document.body.append(dialog);
        const baselineSnapshots = segmentEntries.map(e => restrictionSnapshot(e.segment, true));
        const baselineMultiSnap = multiRestrictionSnapshot(segmentEntries.map(e => e.segment), true);
        const checkCalFresh = async () => {
            let fresh;
            try { fresh = await readContext(sdk, page); } catch (_) {}
            if (!fresh || fresh.overSafe12Selection) return { reason: "changed" };
            if (JSON.stringify(fresh.selectedIds) !== JSON.stringify(current.selectedIds)) return { reason: "changed" };
            const freshSegs = fresh.isMultiSegment ? fresh.segments.map(e => e.segment) : [fresh.segment];
            if (multiRestrictionSnapshot(freshSegs, true) !== baselineMultiSnap) return { reason: "inspection_changed" };
            return { fresh };
        };
        dialog.append(
            node("h2", tr("cal_apply_only_title") + ": " + cal.name),
            node("p", tr("multi_selected") + ": " + segmentEntries.length +
                (previewOptions?.zoneLabel ? " · " + previewOptions.zoneLabel : ""))
        );
        if (previewOptions?.introBanner) {
            const ib = node("p", previewOptions.introBanner);
            ib.style.cssText = "margin:6px 0;padding:7px 9px;border-left:3px solid var(--rmg-ok-border,#16a34a);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#14532d);font-size:12px;font-weight:600;";
            dialog.append(ib);
        }
        if (Array.isArray(plan.frames) && plan.frames.length) {
            const frameBox = node("div");
            frameBox.style.cssText = "margin:6px 0;padding:8px 10px;border-left:3px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;";
            frameBox.append(node("strong", tr("cal_preview_title") + ": " + plan.frames.length + " / " + MAX_DRAFT_TIME_FRAMES));
            const ul = node("ul");
            ul.style.cssText = "margin:4px 0 0;padding-left:18px;";
            for (const f of plan.frames) ul.append(node("li", formatCalendarFrameLine(f)));
            frameBox.append(ul);
            dialog.append(frameBox);
        }
        const planBox = node("div");
        planBox.dataset.guidedPlanStatus = "true";
        planBox.style.cssText = "margin-top:8px;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
        planBox.append(node("h5", tr("plan_title")));
        const summaryLine = node("p", tr(plan.status === "CANDIDATE_COMPLETE" ? "plan_complete" : "plan_blocked"));
        summaryLine.style.cssText = "font-weight:600;color:" + (plan.status === "CANDIDATE_COMPLETE" ? "var(--rmg-ok-text,#17603c)" : "var(--rmg-err-text,#991b1b)") + ";";
        planBox.append(summaryLine);
        if (plan.safe12) {
            const budgetLine = node("p", tr("budget_total") + ": " +
                plan.safe12.restrictions + " / " + plan.safe12.timeFrames + " (max " + MAX_DRAFT_TIME_FRAMES + ")");
            budgetLine.style.cssText = "font-weight:700;color:" + (plan.safe12.overLimit ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-ok-text,#166534)") + ";";
            planBox.append(budgetLine);
        }
        const segList = node("ul");
        segList.style.cssText = "padding-left:18px;margin:6px 0;font-size:12px;";
        for (const sp of plan.segmentPlans) {
            const ok = sp.plan.status === "CANDIDATE_COMPLETE";
            const updatedCount = Array.isArray(sp.plan.addition?.candidateRestrictions) ? sp.plan.addition.candidateRestrictions.length : 0;
            const keptCount = Array.isArray(sp.plan.retained) ? sp.plan.retained.length : 0;
            const detail = ok ?
                tr("multi_segment_ready") + " (↻" + updatedCount + ", " + tr("before_after_retained") + ": " + keptCount + ")" :
                tr("multi_segment_blocked") + ": " + sp.plan.blockers.map(tr).join("; ");
            const li = node("li", tr("multi_segment_label") + " #" + sp.segmentId + " · " + detail);
            li.style.color = ok ? "var(--rmg-ok-text,#166534)" : "var(--rmg-err-text,#991b1b)";
            segList.append(li);
        }
        planBox.append(segList);
        dialog.append(planBox);
        const applyBox = node("section");
        const nextZoneOpts = typeof previewOptions?.onNextZone === "function"
            ? {
                onAppliedPending: okBox => {
                    const nextWrap = node("div");
                    nextWrap.style.cssText = "margin-top:8px;padding-top:8px;border-top:1px solid var(--rmg-ok-border,#86efac);";
                    nextWrap.append(node("p", tr("notif_next_zone_prompt") + (previewOptions.nextZoneLabel ? " " + previewOptions.nextZoneLabel : "")));
                    const nextBtn = button("▶ " + tr("notif_next_zone_btn") + (previewOptions.nextZoneLabel ? " (" + previewOptions.nextZoneLabel + ")" : ""), () => {
                        dialog.close();
                        previewOptions.onNextZone();
                    }, "primary");
                    nextBtn.dataset.guidedNextZoneBtn = "true";
                    nextWrap.append(nextBtn);
                    okBox.append(nextWrap);
                }
            }
            : {};
        if (segmentEntries.length === 1) {
            const sp = plan.segmentPlans[0];
            renderControlledApplyBox(applyBox, {
                plan: sp?.plan ?? null,
                segment: segmentEntries[0].segment,
                access: segmentEntries[0].access,
                isTollSegment: segmentEntries[0].isTollSegment,
                roadTollFlags: segmentEntries[0].roadTollFlags,
                baselineSnapshot: baselineSnapshots[0],
                buttonLabelKey: "write_apply_btn",
                checkFresh: checkCalFresh,
                calendarName: cal.name,
                ...nextZoneOpts
            });
        } else {
            renderControlledBatchApplyBox(applyBox, {
                batchPlan: plan,
                segmentEntries,
                baselineSnapshots,
                checkFresh: checkCalFresh,
                calendarName: cal.name,
                ...nextZoneOpts
            });
        }
        dialog.append(applyBox);
        const footer = node("div");
        footer.style.cssText = "display:flex;gap:10px;margin-top:14px;";
        footer.append(button(tr("close"), () => dialog.close()));
        dialog.append(footer);
        dialog.showModal();
    }
    function openCalendarEditor(existingCalendar = null, editorOptions = {}) {
        const storage = getPresetStorage();
        if (!storage) return;
        const now = new Date();
        const curYear = now.getFullYear();
        const curYm = `${curYear}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        let defaultTz = "Europe/Rome";
        try { defaultTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Rome"; } catch (_) {}
        const src = existingCalendar ? JSON.parse(JSON.stringify(existingCalendar)) : null;
        const defaultCC = String(editorOptions?.defaultCountry || context?.country?.code || "IT").trim().toUpperCase().slice(0, 2);
        const draftCal = {
            id: src?.id || null,
            name: src?.name || "",
            timeZone: src?.timeZone || defaultTz,
            ranged: Boolean(src?.startDate || src?.endDate),
            startDate: src?.startDate || `${curYear}-01-01`,
            endDate: src?.endDate || `${curYear}-12-31`,
            repeatYearly: Boolean(src?.repeatYearly),
            slots: Array.isArray(src?.slots) ? src.slots.map(s => ({
                weekdays: Array.isArray(s.weekdays) ? [...s.weekdays] : ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
                allDay: Boolean(s.allDay),
                fromTime: s.fromTime || "08:00",
                toTime: s.toTime || "18:00"
            })) : [{ weekdays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"], allDay: false, fromTime: "08:00", toTime: "18:00" }],
            holidaySelectionEnabled: Boolean(src?.holidaySelectionEnabled && src?.holidayCountry),
            holidayMode: src?.holidayMode === "only" ? "only" : "exclude",
            holidayCountry: src?.holidayCountry || defaultCC,
            holidayRegion: src?.holidayRegion || "",
            holidayLocality: src?.holidayLocality || "",
            holidaySnapshot: src?.holidaySnapshot || null,
            localAnnualHolidays: Array.isArray(src?.localAnnualHolidays) ? src.localAnnualHolidays.map(h => ({ ...h })) : [],
            excludedRanges: Array.isArray(src?.excludedRanges) ? src.excludedRanges.map(r => ({ ...r })) : [],
            specialRules: Array.isArray(src?.specialRules) ? src.specialRules.map(r => ({ ...r })) : [],
            specialStartYear: Number(src?.specialStartYear ?? curYear),
            specialEndYear: Number(src?.specialEndYear ?? curYear),
            monthlyWindowStart: src?.monthlyWindowStart || curYm,
            monthlyWindowMonths: Number(src?.monthlyWindowMonths ?? 6)
        };
        let holidayLoadStatus = "";
        let holidayLoadError = false;
        const buildCandidateCalendar = () => ({
            id: draftCal.id,
            name: draftCal.name.trim(),
            timeZone: draftCal.timeZone.trim(),
            startDate: draftCal.ranged ? draftCal.startDate : null,
            endDate: draftCal.ranged ? draftCal.endDate : null,
            repeatYearly: draftCal.ranged ? Boolean(draftCal.repeatYearly) : false,
            slots: draftCal.slots.map(s => ({
                weekdays: [...s.weekdays],
                allDay: Boolean(s.allDay),
                fromTime: s.allDay ? null : s.fromTime,
                toTime: s.allDay ? null : s.toTime
            })),
            holidaySelectionEnabled: Boolean(draftCal.holidaySelectionEnabled),
            holidayMode: draftCal.holidaySelectionEnabled && draftCal.holidayMode === "only" ? "only" : "exclude",
            holidayCountry: draftCal.holidaySelectionEnabled ? draftCal.holidayCountry.trim().toUpperCase() : "",
            holidayRegion: draftCal.holidaySelectionEnabled ? draftCal.holidayRegion.trim().toUpperCase() : "",
            holidayLocality: draftCal.holidayLocality || "",
            holidaySnapshot: draftCal.holidaySelectionEnabled ? draftCal.holidaySnapshot : null,
            localAnnualHolidays: draftCal.localAnnualHolidays.map(h => ({
                name: String(h.name || "").trim(),
                month: Number(h.month),
                day: Number(h.day)
            })),
            excludedRanges: draftCal.excludedRanges.map(r => ({
                startDate: r.startDate,
                endDate: r.endDate || r.startDate,
                label: String(r.label || "").trim()
            })),
            specialRules: draftCal.specialRules.map(r => ({
                kind: r.kind,
                ordinal: Number(r.ordinal ?? 1),
                month: Number(r.month ?? 1),
                weekday: r.weekday || "MONDAY",
                dayOfMonth: Number(r.dayOfMonth ?? 1),
                offsetDays: Number(r.offsetDays ?? 0),
                allDay: Boolean(r.allDay),
                fromTime: r.allDay ? null : r.fromTime,
                toTime: r.allDay ? null : r.toTime
            })),
            specialStartYear: Number(draftCal.specialStartYear),
            specialEndYear: Number(draftCal.specialEndYear),
            monthlyWindowStart: draftCal.monthlyWindowStart,
            monthlyWindowMonths: Number(draftCal.monthlyWindowMonths)
        });
        const isStacked = Boolean(editorOptions?.stacked);
        let editorDlg;
        if (isStacked) {
            const prevCal = document.getElementById(ID + "-cal-dialog");
            if (prevCal?.open) prevCal.close();
            prevCal?.remove();
            editorDlg = node("dialog");
            editorDlg.id = ID + "-cal-dialog";
        } else {
            if (dialog?.open) dialog.close();
            dialog?.remove();
            dialog = node("dialog");
            dialog.id = ID + "-dialog";
            editorDlg = dialog;
        }
        editorDlg.className = "rmg-dialog";
        editorDlg.dataset.guidedCalendarEditor = "true";
        editorDlg.style.cssText = "width:min(600px,95vw);max-height:88vh;overflow-y:auto;overflow-x:hidden;border:1px solid var(--rmg-border,#9ca3af);border-radius:14px;padding:18px;background:var(--rmg-bg,#fff);color:var(--rmg-text,#202938);font:13px/1.45 system-ui;";
        syncGuidedTheme(editorDlg);
        editorDlg.addEventListener("close", hideFloatingTooltip);
        for (const eventType of ["keydown", "keyup", "keypress"]) {
            editorDlg.addEventListener(eventType, event => event.stopPropagation());
        }
        document.body.append(editorDlg);
        let previewBox = null;
        let saveBtn = null;
        const closeEditorDlg = () => {
            editorDlg.close();
            if (isStacked) editorDlg.remove();
        };
        const updateCalPreview = () => {
            const candidate = buildCandidateCalendar();
            let frames = null, errKey = "";
            try { frames = expandCalendarFrames(candidate); } catch (err) { errKey = err?.message || "cal_invalid_error"; }
            if (previewBox) {
                if (calStep === "summary") {
                    previewBox.replaceChildren(node("strong", tr("cal_preview_title")));
                    if (frames) {
                        const okP = node("p", frames.length + " / " + MAX_DRAFT_TIME_FRAMES + " SAFE20");
                        okP.dataset.guidedCalendarPreviewCount = String(frames.length);
                        okP.style.cssText = "margin:4px 0;font-weight:700;color:var(--rmg-ok-text,#166534);";
                        previewBox.append(okP);
                        const ul = node("ul");
                        ul.style.cssText = "margin:4px 0 0;padding-left:18px;font-size:12px;";
                        for (const f of frames) ul.append(node("li", formatCalendarFrameLine(f)));
                        previewBox.append(ul);
                    } else {
                        const errP = node("p", tr(errKey));
                        errP.setAttribute("role", "alert");
                        errP.dataset.guidedCalendarPreviewError = "true";
                        errP.style.cssText = "margin:4px 0 0;font-weight:600;color:var(--rmg-err-text,#991b1b);";
                        previewBox.append(errP);
                    }
                } else {
                    const p = node("p", frames ? tr("cal_wiz_preview_compact").replace("{n}", String(frames.length)) : (tr("cal_preview_title") + ": " + tr(errKey)));
                    if (frames) p.dataset.guidedCalendarPreviewCount = String(frames.length);
                    else p.dataset.guidedCalendarPreviewPending = "true";
                    p.style.cssText = "margin:0;font-size:12px;font-weight:600;color:" + (frames ? "var(--rmg-ok-text,#166534)" : "var(--rmg-muted,#475569)") + ";";
                    previewBox.replaceChildren(p);
                }
            }
            const stepErr = calendarWizardStepError(calStep, calType, candidate);
            if (navErrP) navErrP.textContent = stepErr && calStep !== "summary" ? tr(stepErr) : "";
            if (navNextBtn) navNextBtn.disabled = Boolean(stepErr);
            if (saveBtn) saveBtn.disabled = !frames || Boolean(stepErr);
        };
        // Wizard state: type decides the sequence of steps; existing calendars open on the summary.
        const isEditCal = Boolean(existingCalendar);
        let calType = deriveCalendarWizardType(src);
        let slotsBackup = null;
        const requestedStep = editorOptions?.startStep === "rules" && !calendarWizardSteps(calType).includes("rules") ?
            "extras" : editorOptions?.startStep;
        let calStep = (requestedStep && calendarWizardSteps(calType).includes(requestedStep)) ?
            requestedStep : (isEditCal ? "summary" : "type");
        let calMaxVisited = isEditCal ? calendarWizardSteps(calType).length - 1 : calendarWizardSteps(calType).indexOf(calStep);
        let navNextBtn = null;
        let navErrP = null;
        const DEFAULT_WEEKLY_SLOT = () => ({ weekdays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"], allDay: false, fromTime: "08:00", toTime: "18:00" });
        const ALL_DAYS_SLOT = () => ({ weekdays: [...WEEKDAYS], allDay: true, fromTime: "08:00", toTime: "18:00" });
        const slotsArePristine = () => draftCal.slots.length === 1 && !draftCal.slots[0].allDay &&
            draftCal.slots[0].fromTime === "08:00" && draftCal.slots[0].toTime === "18:00" &&
            draftCal.slots[0].weekdays.join() === DEFAULT_WEEKLY_SLOT().weekdays.join();
        const applyCalType = newType => {
            if (newType === calType || !CAL_WIZARD_TYPES.includes(newType)) return;
            if (newType === "holidays") {
                draftCal.holidaySelectionEnabled = true;
                draftCal.holidayMode = "only";
                draftCal.ranged = true;
                draftCal.repeatYearly = false;
                if (!draftCal.slots.length) draftCal.slots = slotsBackup?.length ? slotsBackup : [ALL_DAYS_SLOT()];
                if (slotsArePristine()) draftCal.slots = [ALL_DAYS_SLOT()];
            } else if (draftCal.holidayMode === "only") {
                draftCal.holidayMode = "exclude";
                draftCal.holidaySelectionEnabled = false;
            }
            if (newType === "special") {
                if (draftCal.slots.length) slotsBackup = draftCal.slots;
                draftCal.slots = [];
                draftCal.repeatYearly = false;
                if (!draftCal.specialRules.length) {
                    draftCal.specialRules.push({ kind: "monthly_nth_weekday", ordinal: 2, month: 1, weekday: "MONDAY", dayOfMonth: 1, offsetDays: 0, allDay: false, fromTime: "08:00", toTime: "14:00" });
                }
            } else if (!draftCal.slots.length) {
                draftCal.slots = slotsBackup?.length ? slotsBackup : [newType === "holidays" ? ALL_DAYS_SLOT() : DEFAULT_WEEKLY_SLOT()];
            }
            calType = newType;
            calMaxVisited = isEditCal ? calendarWizardSteps(calType).length - 1 : 0;
        };
        const ordinalLabel = ord => tr(ord === -1 ? "cal_ord_last" : ("cal_ord_" + ord));
        const renderEditor = () => {
            hideFloatingTooltip();
            const steps = calendarWizardSteps(calType);
            if (!steps.includes(calStep)) calStep = steps[0];
            const stepIdx = steps.indexOf(calStep);
            if (isEditCal) calMaxVisited = steps.length - 1;
            editorDlg.dataset.guidedCalStep = calStep;
            editorDlg.replaceChildren(node("h2", tr("cal_editor_title")));
            // Clickable progress bar (same look as the restriction wizard).
            const progressBar = node("div");
            progressBar.className = "rmg-progress";
            progressBar.dataset.guidedCalProgress = "true";
            const progLbl = node("span", tr("step_progress") + " " + (stepIdx + 1) + " " + tr("step_of") + " " + steps.length);
            progLbl.className = "rmg-progress-label";
            progressBar.append(progLbl);
            for (const [idx, stepId] of steps.entries()) {
                const pill = node("button", (idx + 1) + ". " + tr("cal_wiz_step_" + stepId));
                pill.type = "button";
                pill.className = "rmg-step-pill";
                pill.dataset.guidedCalProgressStep = stepId;
                if (idx === stepIdx) {
                    pill.dataset.state = "active";
                    pill.setAttribute("aria-current", "step");
                } else if (idx <= calMaxVisited) {
                    pill.dataset.state = "done";
                    pill.addEventListener("click", () => { calStep = stepId; renderEditor(); editorDlg.scrollTop = 0; });
                } else {
                    pill.disabled = true;
                }
                progressBar.append(pill);
            }
            editorDlg.append(progressBar);
            const stepHead = node("h3", tr(calStep === "type" ? "cal_wiz_type_q" : "cal_wiz_step_" + calStep));
            stepHead.style.cssText = "margin:4px 0 4px;";
            editorDlg.append(stepHead);
            const hintKey = {
                period: "cal_wiz_period_hint",
                slots: "cal_wiz_slots_hint",
                rules: "cal_wiz_rules_hint",
                holidays: calType === "holidays" ? "cal_wiz_holidays_hint_only" : "cal_wiz_holidays_hint_exclude",
                extras: "cal_wiz_extras_hint",
                summary: "cal_wiz_summary_hint"
            }[calStep];
            if (hintKey) {
                const hint = node("p", tr(hintKey));
                hint.dataset.guidedCalStepHint = calStep;
                hint.style.cssText = "margin:0 0 10px;font-size:12px;color:var(--rmg-muted,#475569);";
                editorDlg.append(hint);
            }
            let spMount = el => editorDlg.append(el);
            if (calStep === "type") {
                const typeBox = node("div");
                typeBox.setAttribute("role", "radiogroup");
                typeBox.dataset.guidedCalTypeGroup = "true";
                typeBox.style.cssText = "display:flex;flex-direction:column;gap:8px;margin:4px 0 8px;";
                for (const t of CAL_WIZARD_TYPES) {
                    const card = node("label"), radio = node("input");
                    const selected = calType === t;
                    card.style.cssText = "display:flex;gap:10px;align-items:flex-start;padding:10px 12px;cursor:pointer;border-radius:var(--rmg-panel-radius,8px);" +
                        "border:2px solid " + (selected ? "var(--rmg-accent,#1d4ed8)" : "var(--rmg-border,#cbd5e1)") + ";" +
                        "background:" + (selected ? "var(--rmg-info-bg,#eff6ff)" : "var(--rmg-surface,#f8fafc)") + ";" +
                        "color:" + (selected ? "var(--rmg-info-text,#1e3a8a)" : "var(--rmg-text,#1e293b)") + ";";
                    radio.type = "radio";
                    radio.name = ID + "-cal-type";
                    radio.value = t;
                    radio.checked = selected;
                    radio.dataset.guidedCalTypeOption = t;
                    radio.addEventListener("change", () => { if (radio.checked) { applyCalType(t); renderEditor(); } });
                    const txt = node("div");
                    const ttl = node("strong", tr("cal_type_" + t));
                    ttl.style.cssText = "display:block;font-size:13px;";
                    const desc = node("span", tr("cal_type_" + t + "_desc"));
                    desc.style.cssText = "display:block;font-size:11.5px;margin-top:2px;opacity:.9;";
                    txt.append(ttl, desc);
                    card.append(radio, txt);
                    typeBox.append(card);
                }
                editorDlg.append(typeBox);
            } else if (calStep === "period") {
            const grid = node("div");
            grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:10px;";
            const nameLbl = node("label", tr("cal_name_label"));
            nameLbl.style.cssText = "display:block;font-weight:600;";
            const nameInp = node("input");
            nameInp.type = "text"; nameInp.value = draftCal.name;
            nameInp.dataset.guidedCalName = "true";
            nameInp.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:6px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);";
            nameInp.addEventListener("input", () => { draftCal.name = nameInp.value; updateCalPreview(); });
            nameLbl.append(nameInp);
            const tzLbl = node("label", tr("cal_timezone_label"));
            tzLbl.style.cssText = "display:block;font-weight:600;";
            const tzInp = node("input");
            tzInp.type = "text"; tzInp.value = draftCal.timeZone;
            tzInp.dataset.guidedCalTimezone = "true";
            tzInp.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:6px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);";
            tzInp.addEventListener("input", () => { draftCal.timeZone = tzInp.value; updateCalPreview(); });
            tzLbl.append(tzInp);
            grid.append(nameLbl);
            editorDlg.append(grid);
            const tzDetails = node("details");
            tzDetails.dataset.guidedCalTimezoneMore = "true";
            tzDetails.style.cssText = "margin:0 0 8px;font-size:12px;";
            tzDetails.append(node("summary", tr("cal_wiz_timezone_more")), tzLbl);
            editorDlg.append(tzDetails);

            // Date range
            const rangedLbl = node("label"), rangedChk = node("input");
            rangedLbl.style.cssText = "display:flex;align-items:center;gap:6px;font-weight:600;margin:6px 0;";
            rangedChk.type = "checkbox"; rangedChk.checked = draftCal.ranged;
            rangedChk.dataset.guidedCalRanged = "true";
            rangedChk.addEventListener("change", () => { draftCal.ranged = rangedChk.checked; renderEditor(); });
            rangedLbl.append(rangedChk, document.createTextNode(tr("cal_ranged_label")));
            if (calType === "holidays") draftCal.ranged = true;
            else editorDlg.append(rangedLbl);
            if (draftCal.ranged) {
                const dRow = node("div");
                dRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:8px;";
                for (const field of ["startDate", "endDate"]) {
                    const dl = node("label", tr(field === "startDate" ? "schedule_start" : "schedule_end"));
                    dl.style.cssText = "display:block;font-weight:600;";
                    const di = node("input"); di.type = "date"; di.value = draftCal[field] || "";
                    di.dataset.guidedCalDate = field;
                    di.style.cssText = "display:block;padding:5px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);";
                    const onD = () => { draftCal[field] = di.value; updateCalPreview(); };
                    di.addEventListener("input", onD); di.addEventListener("change", onD);
                    dl.append(di); dRow.append(dl);
                }
                const repLbl = node("label"), repChk = node("input");
                repLbl.style.cssText = "display:flex;align-items:center;gap:5px;font-weight:600;";
                repChk.type = "checkbox"; repChk.checked = draftCal.repeatYearly;
                repChk.addEventListener("change", () => { draftCal.repeatYearly = repChk.checked; updateCalPreview(); });
                repLbl.append(repChk, document.createTextNode(tr("cal_repeat_yearly_label")));
                if (calType === "weekly") dRow.append(repLbl);
                editorDlg.append(dRow);
            }


            } else if (calStep === "slots") {
            // Weekly slots
            const slotSec = node("section");
            slotSec.style.cssText = "margin:8px 0;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);";
            slotSec.append(node("h4", tr("cal_slots_title")));
            const slotHint = node("p", tr("cal_slots_optional_hint"));
            slotHint.style.cssText = "margin:2px 0 6px;font-size:11.5px;color:var(--rmg-muted,#475569);";
            slotSec.append(slotHint);
            if (calType === "holidays") {
                const onlyHint = node("p", tr("cal_holiday_mode_only_hint"));
                onlyHint.dataset.guidedCalHolidayOnlyHint = "true";
                onlyHint.style.cssText = "margin:2px 0 6px;font-size:11.5px;color:var(--rmg-info-text,#1e3a8a);";
                const allDaysBtn = button(tr("cal_holiday_only_all_days_btn"), () => {
                    draftCal.slots = [{ weekdays: [...WEEKDAYS], allDay: true, fromTime: "08:00", toTime: "18:00" }];
                    renderEditor();
                });
                allDaysBtn.dataset.guidedCalHolidayOnlyAllDays = "true";
                slotSec.append(onlyHint, allDaysBtn);
            }
            for (const [idx, slot] of draftCal.slots.entries()) {
                const card = node("div");
                card.style.cssText = "padding:6px;margin:6px 0;border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
                card.append(weekdayQuickBar(days => { slot.weekdays = days; renderEditor(); }));
                const daysRow = node("div");
                daysRow.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;";
                for (const day of WEEKDAYS) {
                    const dl = node("label"), dc = node("input");
                    dl.style.cssText = "display:flex;align-items:center;gap:3px;padding:3px 5px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:5px;font-size:11px;";
                    dc.type = "checkbox"; dc.checked = slot.weekdays.includes(day);
                    dc.addEventListener("change", () => {
                        slot.weekdays = dc.checked ? [...slot.weekdays, day] : slot.weekdays.filter(v => v !== day);
                        slot.weekdays = WEEKDAYS.filter(v => slot.weekdays.includes(v));
                        updateCalPreview();
                    });
                    dl.append(dc, document.createTextNode(tr(day)));
                    daysRow.append(dl);
                }
                card.append(daysRow);
                const tRow = node("div");
                tRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;";
                const adLbl = node("label"), adChk = node("input");
                adLbl.style.cssText = "display:flex;align-items:center;gap:4px;";
                adChk.type = "checkbox"; adChk.checked = slot.allDay;
                adChk.addEventListener("change", () => { slot.allDay = adChk.checked; renderEditor(); });
                adLbl.append(adChk, document.createTextNode(tr("schedule_all_day")));
                tRow.append(adLbl);
                if (!slot.allDay) {
                    for (const prop of ["fromTime", "toTime"]) {
                        const ti = node("input"); ti.type = "time"; ti.value = slot[prop] || "08:00";
                        ti.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                        const onT = () => { slot[prop] = ti.value; updateCalPreview(); };
                        ti.addEventListener("input", onT); ti.addEventListener("change", onT);
                        tRow.append(ti);
                    }
                }
                tRow.append(button(tr("schedule_remove_slot"), () => { draftCal.slots.splice(idx, 1); renderEditor(); }));
                card.append(tRow);
                slotSec.append(card);
            }
            slotSec.append(button(tr("schedule_add_slot"), () => {
                if (draftCal.slots.length < MAX_DRAFT_TIME_FRAMES) {
                    draftCal.slots.push({ weekdays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"], allDay: false, fromTime: "08:00", toTime: "18:00" });
                    renderEditor();
                }
            }));
            editorDlg.append(slotSec);


            } else if (calStep === "rules") {
            // Special & Monthly recurrences (always visible: e.g. 2nd Monday of the month, 1st Sunday, Easter)
            const spSec = node("section");
            spSec.dataset.guidedCalSpecialSection = "true";
            spSec.style.cssText = "margin:8px 0;padding:10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);";
            const spHead = node("h4", "📆 " + tr("cal_special_title"));
            spHead.style.cssText = "margin:0 0 4px;";
            const spIntro = node("p", tr("cal_special_intro"));
            spIntro.style.cssText = "margin:0 0 8px;font-size:11.5px;color:var(--rmg-muted,#475569);";
            spSec.append(spHead, spIntro);

            const hasMonthlyRule = draftCal.specialRules.some(calIsMonthlyRule);
            const hasAnnualRule = draftCal.specialRules.some(r => r.kind === "nth_weekday" || r.kind === "easter");
            if (hasMonthlyRule || hasAnnualRule) {
                const winRow = node("div");
                winRow.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:6px 0;";
                if (hasMonthlyRule) {
                    const mwLbl = node("label", tr("cal_monthly_start"));
                    mwLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                    const mwInp = node("input"); mwInp.type = "month"; mwInp.value = draftCal.monthlyWindowStart;
                    mwInp.dataset.guidedCalMonthlyStart = "true";
                    mwInp.style.cssText = "display:block;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    const onMw = () => { draftCal.monthlyWindowStart = mwInp.value; updateCalPreview(); };
                    mwInp.addEventListener("input", onMw); mwInp.addEventListener("change", onMw);
                    mwLbl.append(mwInp);

                    const mmLbl = node("label", tr("cal_monthly_months"));
                    mmLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                    const mmInp = node("input"); mmInp.type = "number"; mmInp.min = "1"; mmInp.max = String(MAX_MONTHLY_MONTHS);
                    mmInp.value = String(draftCal.monthlyWindowMonths);
                    mmInp.dataset.guidedCalMonthlyMonths = "true";
                    mmInp.style.cssText = "display:block;width:64px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    mmInp.addEventListener("input", () => { draftCal.monthlyWindowMonths = Number(mmInp.value); updateCalPreview(); });
                    mmLbl.append(mmInp);

                    const renInline = button(tr("cal_renew_inline_btn"), () => {
                        try {
                            const renewed = buildRenewedMonthlyCalendar(buildCandidateCalendar());
                            draftCal.monthlyWindowStart = renewed.monthlyWindowStart;
                            renderEditor();
                        } catch (_) {}
                    });
                    renInline.dataset.guidedCalRenewInline = "true";
                    renInline.style.cssText = "padding:5px 8px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:5px;background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#92400e);cursor:pointer;font-size:11.5px;font-weight:600;";
                    winRow.append(mwLbl, mmLbl, renInline);
                }
                if (hasAnnualRule) {
                    const syLbl = node("label", tr("cal_special_years"));
                    syLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                    const syRow = node("div"); syRow.style.cssText = "display:flex;gap:4px;";
                    const sy1 = node("input"); sy1.type = "number"; sy1.value = String(draftCal.specialStartYear);
                    sy1.style.cssText = "width:68px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    sy1.addEventListener("input", () => { draftCal.specialStartYear = Number(sy1.value); updateCalPreview(); });
                    const sy2 = node("input"); sy2.type = "number"; sy2.value = String(draftCal.specialEndYear);
                    sy2.style.cssText = "width:68px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    sy2.addEventListener("input", () => { draftCal.specialEndYear = Number(sy2.value); updateCalPreview(); });
                    syRow.append(sy1, sy2); syLbl.append(syRow);
                    winRow.append(syLbl);
                }
                spSec.append(winRow);
            }
            for (const [idx, rule] of draftCal.specialRules.entries()) {
                const row = node("div");
                row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0;padding:7px;border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
                const kindSel = node("select");
                kindSel.dataset.guidedCalSpecialKind = String(idx);
                kindSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                for (const [k, lblKey] of [
                    ["monthly_nth_weekday", "cal_special_monthly_nth"],
                    ["monthly_day", "cal_special_monthly_day"],
                    ["nth_weekday", "cal_special_nth"],
                    ["easter", "cal_special_easter"]
                ]) {
                    const o = node("option", tr(lblKey)); o.value = k; o.selected = rule.kind === k; kindSel.append(o);
                }
                kindSel.addEventListener("change", () => { rule.kind = kindSel.value; renderEditor(); });
                row.append(kindSel);
                if (rule.kind === "monthly_nth_weekday" || rule.kind === "nth_weekday") {
                    const ordSel = node("select");
                    ordSel.dataset.guidedCalSpecialOrdinal = String(idx);
                    ordSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    for (const ord of [1, 2, 3, 4, 5, -1]) {
                        const o = node("option", ordinalLabel(ord)); o.value = String(ord); o.selected = Number(rule.ordinal) === ord; ordSel.append(o);
                    }
                    ordSel.addEventListener("change", () => { rule.ordinal = Number(ordSel.value); updateCalPreview(); });
                    const wdSel = node("select");
                    wdSel.dataset.guidedCalSpecialWeekday = String(idx);
                    wdSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    for (const wd of WEEKDAYS) {
                        const o = node("option", tr(wd)); o.value = wd; o.selected = rule.weekday === wd; wdSel.append(o);
                    }
                    wdSel.addEventListener("change", () => { rule.weekday = wdSel.value; updateCalPreview(); });
                    row.append(ordSel, wdSel);
                    if (rule.kind === "nth_weekday") {
                        const moSel = node("select");
                        moSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                        for (let m = 1; m <= 12; m++) {
                            const o = node("option", tr("cal_month_" + m)); o.value = String(m); o.selected = Number(rule.month || 1) === m; moSel.append(o);
                        }
                        moSel.addEventListener("change", () => { rule.month = Number(moSel.value); updateCalPreview(); });
                        row.append(moSel);
                    }
                } else if (rule.kind === "monthly_day") {
                    const dm = node("input"); dm.type = "number"; dm.min = "1"; dm.max = "31"; dm.value = String(rule.dayOfMonth || 1);
                    dm.dataset.guidedCalSpecialDay = String(idx);
                    dm.style.cssText = "width:58px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    dm.addEventListener("input", () => { rule.dayOfMonth = Number(dm.value); updateCalPreview(); });
                    row.append(node("span", tr("cal_day_label") + ":"), dm);
                } else if (rule.kind === "easter") {
                    const off = node("input"); off.type = "number"; off.min = "-60"; off.max = "60"; off.value = String(rule.offsetDays ?? 0);
                    off.style.cssText = "width:60px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    off.addEventListener("input", () => { rule.offsetDays = Number(off.value); updateCalPreview(); });
                    row.append(node("span", tr("cal_offset_days_label") + ":"), off);
                }
                const ad = node("input"); ad.type = "checkbox"; ad.checked = Boolean(rule.allDay);
                ad.addEventListener("change", () => { rule.allDay = ad.checked; renderEditor(); });
                const adL = node("label"); adL.append(ad, document.createTextNode(" " + tr("schedule_all_day")));
                row.append(adL);
                if (!rule.allDay) {
                    for (const prop of ["fromTime", "toTime"]) {
                        const ti = node("input"); ti.type = "time"; ti.value = rule[prop] || (prop === "fromTime" ? "08:00" : "18:00");
                        ti.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                        ti.addEventListener("input", () => { rule[prop] = ti.value; updateCalPreview(); });
                        row.append(ti);
                    }
                }
                row.append(button("×", () => { draftCal.specialRules.splice(idx, 1); renderEditor(); }));
                spSec.append(row);
            }
            const spBtns = node("div");
            spBtns.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;";
            const addSpBtn = button("+ " + tr("cal_special_add"), () => {
                if (draftCal.specialRules.length < 8) {
                    draftCal.repeatYearly = false;
                    draftCal.specialRules.push({ kind: "monthly_nth_weekday", ordinal: 2, month: 1, weekday: "MONDAY", dayOfMonth: 1, offsetDays: 0, allDay: false, fromTime: "08:00", toTime: "14:00" });
                    renderEditor();
                }
            });
            addSpBtn.dataset.guidedCalAddSpecial = "true";
            addSpBtn.style.cssText = "padding:5px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
            spBtns.append(addSpBtn);
            if (draftCal.specialRules.length > 0 && draftCal.slots.length > 0) {
                const onlyMonthlyBtn = button(tr("cal_special_only_btn"), () => {
                    draftCal.slots = [];
                    calType = "special";
                    calStep = "rules";
                    calMaxVisited = calendarWizardSteps(calType).indexOf("rules");
                    renderEditor();
                });
                onlyMonthlyBtn.dataset.guidedCalOnlySpecial = "true";
                onlyMonthlyBtn.style.cssText = "padding:5px 9px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#334155);cursor:pointer;font-size:12px;font-weight:600;";
                spBtns.append(onlyMonthlyBtn);
            }
            spSec.append(spBtns);
            spMount(spSec);


            } else if (calStep === "holidays") {
            // A. Public holidays (Nager.Holidays) with ISO 3166-1 / ISO 3166-2 autocomplete datalists
            const holBox = node("div");
            holBox.style.cssText = "padding:8px;margin-bottom:8px;border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
            const holLbl = node("label"), holChk = node("input");
            holLbl.style.cssText = "display:flex;align-items:center;gap:6px;font-weight:700;";
            holChk.type = "checkbox"; holChk.checked = draftCal.holidaySelectionEnabled;
            holChk.dataset.guidedCalHolidaysToggle = "true";
            holChk.addEventListener("change", () => {
                draftCal.holidaySelectionEnabled = holChk.checked;
                if (holChk.checked) {
                    if (!draftCal.ranged) draftCal.ranged = true;
                    draftCal.repeatYearly = false;
                }
                renderEditor();
            });
            holLbl.append(holChk, document.createTextNode(tr("cal_wiz_holidays_exclude_label")));
            if (calType === "holidays") {
                draftCal.holidaySelectionEnabled = true;
                draftCal.holidayMode = "only";
                const srcTitle = node("strong", tr("cal_holidays_title"));
                srcTitle.style.cssText = "display:block;font-size:12px;";
                holBox.append(srcTitle);
            } else {
                draftCal.holidayMode = "exclude";
                holBox.append(holLbl);
            }
            if (draftCal.holidaySelectionEnabled) {
                const countriesListId = ID + "-cal-countries";
                const regionsListId = ID + "-cal-regions";
                const countryDatalist = node("datalist");
                countryDatalist.id = countriesListId;
                countryDatalist.dataset.guidedCalCountriesList = "true";
                for (const item of holidayCountryOptions(lang)) {
                    const opt = node("option", item.name);
                    opt.value = item.code;
                    opt.setAttribute("label", item.name);
                    countryDatalist.append(opt);
                }
                const regionDatalist = node("datalist");
                regionDatalist.id = regionsListId;
                regionDatalist.dataset.guidedCalRegionsList = "true";

                const hRow = node("div");
                hRow.style.cssText = "display:grid;grid-template-columns:minmax(90px,1fr) minmax(135px,1.3fr) minmax(120px,1.2fr);gap:8px;align-items:end;margin-top:6px;";
                const ccLbl = node("label", tr("cal_holiday_country"));
                ccLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                const ccInp = node("input");
                ccInp.type = "text"; ccInp.maxLength = 2; ccInp.value = draftCal.holidayCountry;
                ccInp.placeholder = "IT, DE, PT…";
                ccInp.setAttribute("list", countriesListId);
                ccInp.dataset.guidedCalHolidayCountry = "true";
                ccInp.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:5px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                ccLbl.append(ccInp);

                const regLbl = node("label", tr("cal_holiday_region"));
                regLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                const regInp = node("input");
                regInp.type = "text"; regInp.value = draftCal.holidayRegion;
                regInp.setAttribute("list", regionsListId);
                regInp.dataset.guidedCalHolidayRegion = "true";
                regInp.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:5px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                regLbl.append(regInp);

                const locLbl = node("label", tr("cal_holiday_locality"));
                locLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                const locInp = node("input");
                locInp.type = "text"; locInp.maxLength = 90; locInp.value = draftCal.holidayLocality || "";
                locInp.dataset.guidedCalHolidayLocality = "true";
                locInp.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:5px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                locInp.addEventListener("input", () => { draftCal.holidayLocality = locInp.value; });
                locLbl.append(locInp);

                const regHelp = node("p", "");
                regHelp.dataset.guidedCalRegionHelp = "true";
                regHelp.style.cssText = "margin:4px 0 0;font-size:11px;color:var(--rmg-muted,#475569);";

                const populateRegionsInPlace = (ccRaw) => {
                    const cc = String(ccRaw || "").trim().toUpperCase();
                    regionDatalist.replaceChildren();
                    const opts = holidayRegionOptions(cc);
                    for (const r of opts) {
                        const o = node("option", r.name);
                        o.value = r.code;
                        o.setAttribute("label", r.name);
                        regionDatalist.append(o);
                    }
                    const cleanedReg = sanitizeHolidayRegionForCountry(cc, draftCal.holidayRegion);
                    if (cleanedReg !== draftCal.holidayRegion) {
                        draftCal.holidayRegion = cleanedReg;
                        regInp.value = cleanedReg;
                    }
                    regInp.placeholder = cc ? (cc + "-…") : "";
                    regHelp.textContent = cc
                        ? tr("cal_holiday_regions_count").replace("{count}", String(opts.length))
                        : tr("cal_holiday_select_country_first");
                };
                populateRegionsInPlace(draftCal.holidayCountry);

                const onCountryChange = () => {
                    const prev = draftCal.holidayCountry;
                    draftCal.holidayCountry = ccInp.value.trim().toUpperCase();
                    if (draftCal.holidayCountry !== prev) {
                        draftCal.holidaySnapshot = null;
                        holidayLoadStatus = "";
                    }
                    populateRegionsInPlace(draftCal.holidayCountry);
                    updateCalPreview();
                };
                ccInp.addEventListener("input", onCountryChange);
                ccInp.addEventListener("change", onCountryChange);

                const onRegionChange = () => {
                    const prev = draftCal.holidayRegion;
                    draftCal.holidayRegion = regInp.value.trim().toUpperCase();
                    if (draftCal.holidayRegion !== prev) {
                        draftCal.holidaySnapshot = null;
                        holidayLoadStatus = "";
                    }
                    updateCalPreview();
                };
                regInp.addEventListener("input", onRegionChange);
                regInp.addEventListener("change", onRegionChange);

                const loadBtn = button("🌐 " + tr("cal_holiday_load_btn"), async () => {
                    holidayLoadStatus = tr("cal_holiday_loading");
                    holidayLoadError = false;
                    renderEditor();
                    try {
                        const snap = await buildHolidaySnapshotFromApi(
                            draftCal.holidayCountry, draftCal.holidayRegion, draftCal.startDate, draftCal.endDate
                        );
                        draftCal.holidaySnapshot = snap;
                        holidayLoadStatus = tr("cal_holiday_loaded") + ": " + snap.dates.length;
                        holidayLoadError = false;
                    } catch (err) {
                        holidayLoadStatus = tr(err?.message || "cal_network_error");
                        holidayLoadError = true;
                    }
                    renderEditor();
                });
                loadBtn.dataset.guidedCalLoadHolidays = "true";
                loadBtn.style.cssText = "margin-top:6px;padding:6px 10px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
                hRow.append(ccLbl, regLbl, locLbl);
                holBox.append(countryDatalist, regionDatalist, hRow, regHelp, loadBtn);
                const snapText = holidayLoadStatus || (draftCal.holidaySnapshot ?
                    tr("cal_holiday_loaded") + ": " + draftCal.holidaySnapshot.dates.length + " (" + draftCal.holidaySnapshot.country + (draftCal.holidaySnapshot.region ? " / " + draftCal.holidaySnapshot.region : "") + ")" :
                    tr("cal_holiday_none"));
                const snapP = node("p", snapText);
                snapP.style.cssText = "margin:5px 0 0;font-size:12px;font-weight:600;color:" + (holidayLoadError ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-link,#1e3a8a)") + ";";
                holBox.append(snapP);

            }
            editorDlg.append(holBox);


            } else if (calStep === "extras") {
            const excSec = node("section");
            excSec.dataset.guidedCalExclusionsSection = "true";
            if (calType === "holidays") {
                const onlyNote = node("p", tr("cal_wiz_extras_only_hint"));
                onlyNote.style.cssText = "margin:0 0 8px;font-size:11.5px;color:var(--rmg-info-text,#1e3a8a);";
                excSec.append(onlyNote);
            }
            // B. Custom excluded date periods (e.g. school holidays, summer breaks) - always visible
            const rangeBox = node("div");
            rangeBox.style.cssText = "padding:8px;margin-bottom:8px;border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
            const rangeTitle = node("strong", tr("cal_excluded_ranges_title"));
            rangeTitle.style.cssText = "display:block;font-size:12px;margin-bottom:4px;";
            rangeBox.append(rangeTitle);
            for (const [idx, r] of draftCal.excludedRanges.entries()) {
                const row = node("div");
                row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:end;margin:6px 0;padding:6px;border:1px solid var(--rmg-border,#f1f5f9);border-radius:5px;background:var(--rmg-surface,#f8fafc);";
                const sLbl = node("label", tr("schedule_start"));
                sLbl.style.cssText = "display:block;font-size:11px;font-weight:600;";
                const s = node("input"); s.type = "date"; s.value = r.startDate || "";
                s.dataset.guidedCalExclStart = String(idx);
                s.style.cssText = "display:block;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                sLbl.append(s);

                const eLbl = node("label", tr("schedule_end"));
                eLbl.style.cssText = "display:block;font-size:11px;font-weight:600;";
                const e = node("input"); e.type = "date"; e.value = r.endDate || r.startDate || "";
                e.dataset.guidedCalExclEnd = String(idx);
                e.style.cssText = "display:block;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                eLbl.append(e);

                const onStart = () => {
                    r.startDate = s.value;
                    if (!r.endDate || r.endDate < s.value) { r.endDate = s.value; e.value = s.value; }
                    updateCalPreview();
                };
                const onEnd = () => { r.endDate = e.value; updateCalPreview(); };
                s.addEventListener("input", onStart); s.addEventListener("change", onStart);
                e.addEventListener("input", onEnd); e.addEventListener("change", onEnd);

                const lb = node("input"); lb.type = "text"; lb.value = r.label || "";
                lb.placeholder = tr("cal_exclusion_reason_ph");
                lb.dataset.guidedCalExclLabel = String(idx);
                lb.style.cssText = "flex:1;min-width:130px;padding:5px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                lb.addEventListener("input", () => { r.label = lb.value; updateCalPreview(); });
                row.append(sLbl, eLbl, lb, button("×", () => { draftCal.excludedRanges.splice(idx, 1); renderEditor(); }));
                rangeBox.append(row);
            }
            const addExclBtn = button("+ " + tr("cal_exclusion_add"), () => {
                if (!draftCal.ranged) draftCal.ranged = true;
                draftCal.repeatYearly = false;
                if (draftCal.excludedRanges.length < MAX_CUSTOM_EXCLUSIONS) {
                    draftCal.excludedRanges.push({ startDate: draftCal.startDate || `${curYear}-01-01`, endDate: draftCal.startDate || `${curYear}-01-01`, label: "" });
                    renderEditor();
                }
            });
            addExclBtn.dataset.guidedCalAddExclusion = "true";
            addExclBtn.style.cssText = "padding:5px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
            rangeBox.append(addExclBtn);
            excSec.append(rangeBox);

            // C. Local annual holidays (e.g. Patron Saint)
            const localBox = node("div");
            localBox.style.cssText = "padding:8px;border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
            const localTitle = node("strong", tr("cal_local_holidays_title"));
            localTitle.style.cssText = "display:block;font-size:12px;margin-bottom:4px;";
            localBox.append(localTitle);
            for (const [idx, h] of draftCal.localAnnualHolidays.entries()) {
                const row = node("div");
                row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:end;margin:5px 0;";
                const nm = node("input"); nm.type = "text"; nm.value = h.name || "";
                nm.placeholder = tr("cal_local_name_ph");
                nm.style.cssText = "flex:1;min-width:130px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                nm.addEventListener("input", () => { h.name = nm.value; updateCalPreview(); });
                const moLbl = node("label", tr("cal_month_label"));
                moLbl.style.cssText = "display:block;font-size:11px;font-weight:600;";
                const mo = node("select");
                for (let m = 1; m <= 12; m++) {
                    const o = node("option", tr("cal_month_" + m)); o.value = String(m); o.selected = Number(h.month || 1) === m; mo.append(o);
                }
                mo.style.cssText = "display:block;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                mo.addEventListener("change", () => { h.month = Number(mo.value); updateCalPreview(); });
                moLbl.append(mo);
                const dyLbl = node("label", tr("cal_day_label"));
                dyLbl.style.cssText = "display:block;font-size:11px;font-weight:600;";
                const dy = node("input"); dy.type = "number"; dy.min = "1"; dy.max = "31"; dy.value = String(h.day || 1);
                dy.style.cssText = "display:block;width:54px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                dy.addEventListener("input", () => { h.day = Number(dy.value); updateCalPreview(); });
                dyLbl.append(dy);
                row.append(nm, moLbl, dyLbl, button("×", () => { draftCal.localAnnualHolidays.splice(idx, 1); renderEditor(); }));
                localBox.append(row);
            }
            const addLocalBtn = button("+ " + tr("cal_local_holiday_add"), () => {
                if (!draftCal.ranged) draftCal.ranged = true;
                draftCal.repeatYearly = false;
                if (draftCal.localAnnualHolidays.length < MAX_LOCAL_ANNUAL_HOLIDAYS) {
                    draftCal.localAnnualHolidays.push({ name: "", month: 1, day: 1 });
                    renderEditor();
                }
            });
            addLocalBtn.dataset.guidedCalAddLocalHoliday = "true";
            addLocalBtn.style.cssText = "padding:5px 9px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#1e293b);cursor:pointer;font-size:12px;font-weight:600;";
            localBox.append(addLocalBtn);
            excSec.append(localBox);
            editorDlg.append(excSec);


                if (calType !== "special") {
                    const spDetails = node("details");
                    spDetails.dataset.guidedCalExtraSpecial = "true";
                    spDetails.open = draftCal.specialRules.length > 0;
                    spDetails.style.cssText = "margin:8px 0;";
                    const spSum = node("summary", tr("cal_wiz_extras_special_title"));
                    spSum.style.cssText = "cursor:pointer;font-weight:700;font-size:12px;";
                    spDetails.append(spSum);
                    spDetails.addEventListener("toggle", () => {
                        if (spDetails.open && spDetails.children.length === 1) renderExtraSpecial();
                    });
                    const renderExtraSpecial = () => {
                        spMount = el => spDetails.append(el);
            // Special & Monthly recurrences (always visible: e.g. 2nd Monday of the month, 1st Sunday, Easter)
            const spSec = node("section");
            spSec.dataset.guidedCalSpecialSection = "true";
            spSec.style.cssText = "margin:8px 0;padding:10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);";
            const spHead = node("h4", "📆 " + tr("cal_special_title"));
            spHead.style.cssText = "margin:0 0 4px;";
            const spIntro = node("p", tr("cal_special_intro"));
            spIntro.style.cssText = "margin:0 0 8px;font-size:11.5px;color:var(--rmg-muted,#475569);";
            spSec.append(spHead, spIntro);

            const hasMonthlyRule = draftCal.specialRules.some(calIsMonthlyRule);
            const hasAnnualRule = draftCal.specialRules.some(r => r.kind === "nth_weekday" || r.kind === "easter");
            if (hasMonthlyRule || hasAnnualRule) {
                const winRow = node("div");
                winRow.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:6px 0;";
                if (hasMonthlyRule) {
                    const mwLbl = node("label", tr("cal_monthly_start"));
                    mwLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                    const mwInp = node("input"); mwInp.type = "month"; mwInp.value = draftCal.monthlyWindowStart;
                    mwInp.dataset.guidedCalMonthlyStart = "true";
                    mwInp.style.cssText = "display:block;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    const onMw = () => { draftCal.monthlyWindowStart = mwInp.value; updateCalPreview(); };
                    mwInp.addEventListener("input", onMw); mwInp.addEventListener("change", onMw);
                    mwLbl.append(mwInp);

                    const mmLbl = node("label", tr("cal_monthly_months"));
                    mmLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                    const mmInp = node("input"); mmInp.type = "number"; mmInp.min = "1"; mmInp.max = String(MAX_MONTHLY_MONTHS);
                    mmInp.value = String(draftCal.monthlyWindowMonths);
                    mmInp.dataset.guidedCalMonthlyMonths = "true";
                    mmInp.style.cssText = "display:block;width:64px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    mmInp.addEventListener("input", () => { draftCal.monthlyWindowMonths = Number(mmInp.value); updateCalPreview(); });
                    mmLbl.append(mmInp);

                    const renInline = button(tr("cal_renew_inline_btn"), () => {
                        try {
                            const renewed = buildRenewedMonthlyCalendar(buildCandidateCalendar());
                            draftCal.monthlyWindowStart = renewed.monthlyWindowStart;
                            renderEditor();
                        } catch (_) {}
                    });
                    renInline.dataset.guidedCalRenewInline = "true";
                    renInline.style.cssText = "padding:5px 8px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:5px;background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#92400e);cursor:pointer;font-size:11.5px;font-weight:600;";
                    winRow.append(mwLbl, mmLbl, renInline);
                }
                if (hasAnnualRule) {
                    const syLbl = node("label", tr("cal_special_years"));
                    syLbl.style.cssText = "display:block;font-size:12px;font-weight:600;";
                    const syRow = node("div"); syRow.style.cssText = "display:flex;gap:4px;";
                    const sy1 = node("input"); sy1.type = "number"; sy1.value = String(draftCal.specialStartYear);
                    sy1.style.cssText = "width:68px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    sy1.addEventListener("input", () => { draftCal.specialStartYear = Number(sy1.value); updateCalPreview(); });
                    const sy2 = node("input"); sy2.type = "number"; sy2.value = String(draftCal.specialEndYear);
                    sy2.style.cssText = "width:68px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    sy2.addEventListener("input", () => { draftCal.specialEndYear = Number(sy2.value); updateCalPreview(); });
                    syRow.append(sy1, sy2); syLbl.append(syRow);
                    winRow.append(syLbl);
                }
                spSec.append(winRow);
            }
            for (const [idx, rule] of draftCal.specialRules.entries()) {
                const row = node("div");
                row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0;padding:7px;border:1px solid var(--rmg-border,#e2e8f0);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-bg,#fff);";
                const kindSel = node("select");
                kindSel.dataset.guidedCalSpecialKind = String(idx);
                kindSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                for (const [k, lblKey] of [
                    ["monthly_nth_weekday", "cal_special_monthly_nth"],
                    ["monthly_day", "cal_special_monthly_day"],
                    ["nth_weekday", "cal_special_nth"],
                    ["easter", "cal_special_easter"]
                ]) {
                    const o = node("option", tr(lblKey)); o.value = k; o.selected = rule.kind === k; kindSel.append(o);
                }
                kindSel.addEventListener("change", () => { rule.kind = kindSel.value; renderEditor(); });
                row.append(kindSel);
                if (rule.kind === "monthly_nth_weekday" || rule.kind === "nth_weekday") {
                    const ordSel = node("select");
                    ordSel.dataset.guidedCalSpecialOrdinal = String(idx);
                    ordSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    for (const ord of [1, 2, 3, 4, 5, -1]) {
                        const o = node("option", ordinalLabel(ord)); o.value = String(ord); o.selected = Number(rule.ordinal) === ord; ordSel.append(o);
                    }
                    ordSel.addEventListener("change", () => { rule.ordinal = Number(ordSel.value); updateCalPreview(); });
                    const wdSel = node("select");
                    wdSel.dataset.guidedCalSpecialWeekday = String(idx);
                    wdSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    for (const wd of WEEKDAYS) {
                        const o = node("option", tr(wd)); o.value = wd; o.selected = rule.weekday === wd; wdSel.append(o);
                    }
                    wdSel.addEventListener("change", () => { rule.weekday = wdSel.value; updateCalPreview(); });
                    row.append(ordSel, wdSel);
                    if (rule.kind === "nth_weekday") {
                        const moSel = node("select");
                        moSel.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                        for (let m = 1; m <= 12; m++) {
                            const o = node("option", tr("cal_month_" + m)); o.value = String(m); o.selected = Number(rule.month || 1) === m; moSel.append(o);
                        }
                        moSel.addEventListener("change", () => { rule.month = Number(moSel.value); updateCalPreview(); });
                        row.append(moSel);
                    }
                } else if (rule.kind === "monthly_day") {
                    const dm = node("input"); dm.type = "number"; dm.min = "1"; dm.max = "31"; dm.value = String(rule.dayOfMonth || 1);
                    dm.dataset.guidedCalSpecialDay = String(idx);
                    dm.style.cssText = "width:58px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    dm.addEventListener("input", () => { rule.dayOfMonth = Number(dm.value); updateCalPreview(); });
                    row.append(node("span", tr("cal_day_label") + ":"), dm);
                } else if (rule.kind === "easter") {
                    const off = node("input"); off.type = "number"; off.min = "-60"; off.max = "60"; off.value = String(rule.offsetDays ?? 0);
                    off.style.cssText = "width:60px;padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                    off.addEventListener("input", () => { rule.offsetDays = Number(off.value); updateCalPreview(); });
                    row.append(node("span", tr("cal_offset_days_label") + ":"), off);
                }
                const ad = node("input"); ad.type = "checkbox"; ad.checked = Boolean(rule.allDay);
                ad.addEventListener("change", () => { rule.allDay = ad.checked; renderEditor(); });
                const adL = node("label"); adL.append(ad, document.createTextNode(" " + tr("schedule_all_day")));
                row.append(adL);
                if (!rule.allDay) {
                    for (const prop of ["fromTime", "toTime"]) {
                        const ti = node("input"); ti.type = "time"; ti.value = rule[prop] || (prop === "fromTime" ? "08:00" : "18:00");
                        ti.style.cssText = "padding:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:5px;";
                        ti.addEventListener("input", () => { rule[prop] = ti.value; updateCalPreview(); });
                        row.append(ti);
                    }
                }
                row.append(button("×", () => { draftCal.specialRules.splice(idx, 1); renderEditor(); }));
                spSec.append(row);
            }
            const spBtns = node("div");
            spBtns.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;";
            const addSpBtn = button("+ " + tr("cal_special_add"), () => {
                if (draftCal.specialRules.length < 8) {
                    draftCal.repeatYearly = false;
                    draftCal.specialRules.push({ kind: "monthly_nth_weekday", ordinal: 2, month: 1, weekday: "MONDAY", dayOfMonth: 1, offsetDays: 0, allDay: false, fromTime: "08:00", toTime: "14:00" });
                    renderEditor();
                }
            });
            addSpBtn.dataset.guidedCalAddSpecial = "true";
            addSpBtn.style.cssText = "padding:5px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
            spBtns.append(addSpBtn);
            if (draftCal.specialRules.length > 0 && draftCal.slots.length > 0) {
                const onlyMonthlyBtn = button(tr("cal_special_only_btn"), () => {
                    draftCal.slots = [];
                    calType = "special";
                    calStep = "rules";
                    calMaxVisited = calendarWizardSteps(calType).indexOf("rules");
                    renderEditor();
                });
                onlyMonthlyBtn.dataset.guidedCalOnlySpecial = "true";
                onlyMonthlyBtn.style.cssText = "padding:5px 9px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#334155);cursor:pointer;font-size:12px;font-weight:600;";
                spBtns.append(onlyMonthlyBtn);
            }
            spSec.append(spBtns);
            spMount(spSec);


                    };
                    if (spDetails.open) renderExtraSpecial();
                    editorDlg.append(spDetails);
                }
            } else if (calStep === "summary") {
                const sumCard = node("div");
                sumCard.dataset.guidedCalSummary = "true";
                sumCard.style.cssText = "margin:0 0 8px;padding:10px 12px;border:1px solid var(--rmg-info-border,#60a5fa);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12.5px;";
                const nameT = node("strong", draftCal.name.trim() || "—");
                nameT.style.cssText = "display:block;font-size:14px;margin-bottom:6px;";
                sumCard.append(nameT);
                const row = (labelKey, value, key) => {
                    const r = node("div");
                    r.dataset.guidedCalSummaryRow = key;
                    r.style.cssText = "margin:3px 0;";
                    const b = node("b", tr(labelKey) + ": ");
                    r.append(b, document.createTextNode(value));
                    sumCard.append(r);
                };
                row("cal_sum_type", tr("cal_type_" + calType), "type");
                const cand = buildCandidateCalendar();
                const periodText = cand.startDate ? (formatReadableDateSpan(cand.startDate, cand.endDate, tr) + (cand.repeatYearly ? " (" + tr("cal_sum_yearly") + ")" : "")) : tr("cal_sum_no_end");
                row("cal_sum_period", periodText, "period");
                if (cand.slots.length) {
                    row("cal_sum_slots", cand.slots.map(sl => formatReadableWeekdays(sl.weekdays, tr) + " · " +
                        (sl.allDay ? tr("schedule_all_day") : (sl.fromTime + "–" + sl.toTime))).join(" | "), "slots");
                }
                if (cand.specialRules.length) row("cal_sum_rules", String(cand.specialRules.length), "rules");
                let holText = tr("cal_sum_holidays_none");
                if (cand.holidayCountry) {
                    let n = 0;
                    try { n = calendarHolidayDateSet(normalizeStoredCalendar(cand)).size; } catch (_) {}
                    const place = cand.holidayCountry + (cand.holidayRegion ? " / " + cand.holidayRegion : "");
                    holText = tr(cand.holidayMode === "only" ? "cal_sum_holidays_only" : "cal_sum_holidays_excluded")
                        .replace("{place}", place).replace("{n}", String(n));
                }
                row("cal_sum_holidays", holText, "holidays");
                row("cal_sum_extras", tr("cal_sum_extras_value").replace("{r}", String(cand.excludedRanges.length)).replace("{l}", String(cand.localAnnualHolidays.length)), "extras");
                editorDlg.append(sumCard);
                const nextHint = node("p", tr("cal_save_next_hint"));
                nextHint.style.cssText = "margin:0 0 6px;font-size:11.5px;color:var(--rmg-muted,#475569);";
                editorDlg.append(nextHint);
            }

            previewBox = null;
            if (calStep !== "type" && calStep !== "period") {
                previewBox = node("div");
                previewBox.dataset.guidedCalPreview = "true";
                previewBox.style.cssText = "margin-top:10px;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);";
                editorDlg.append(previewBox);
            }
            navErrP = node("p", "");
            navErrP.setAttribute("role", "alert");
            navErrP.dataset.guidedCalStepError = "true";
            navErrP.style.cssText = "margin:8px 0 0;font-size:12px;font-weight:600;color:var(--rmg-err-text,#991b1b);";
            editorDlg.append(navErrP);

            const footer = node("div");
            footer.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;";
            navNextBtn = null;
            saveBtn = null;
            if (stepIdx > 0) {
                const backBtn = button("← " + tr("back"), () => { calStep = steps[stepIdx - 1]; renderEditor(); editorDlg.scrollTop = 0; });
                backBtn.dataset.guidedCalBack = "true";
                footer.append(backBtn);
            }
            if (calStep !== "summary") {
                navNextBtn = button(tr("next") + " →", () => {
                    if (calendarWizardStepError(calStep, calType, buildCandidateCalendar())) { updateCalPreview(); return; }
                    calStep = steps[stepIdx + 1];
                    calMaxVisited = Math.max(calMaxVisited, stepIdx + 1);
                    renderEditor();
                    editorDlg.scrollTop = 0;
                }, "primary");
                navNextBtn.dataset.guidedCalNext = "true";
                footer.append(navNextBtn);
            }
            if (calStep === "summary" || isEditCal) {
                saveBtn = button(tr("cal_save_btn"), () => {
                    try {
                        const saved = writeLocalCalendar(storage, buildCandidateCalendar());
                        selectedCalendarId = saved.id;
                        calendarStatusMessage = tr("cal_saved_ok");
                        calendarStatusIsError = false;
                        closeEditorDlg();
                        renderPanel();
                        if (typeof editorOptions?.onSaved === "function") {
                            editorOptions.onSaved(saved);
                        }
                    } catch (err) {
                        calendarStatusMessage = tr(err?.message || "cal_invalid_error");
                        calendarStatusIsError = true;
                        updateCalPreview();
                    }
                }, "success");
                saveBtn.dataset.guidedCalSaveBtn = "true";
                footer.append(saveBtn);
            }
            footer.append(button(tr("close"), closeEditorDlg));
            editorDlg.append(footer);
            updateCalPreview();
        };
        renderEditor();
        editorDlg.showModal();
    }
    function renderCalendarSection() {
        const storage = getPresetStorage();
        const calendars = storage ? listLocalCalendars(storage) : [];
        const alerts = storage ? collectCalendarExpiryAlerts(calendars) : [];
        const wrap = node("details");
        wrap.className = "rmg-accordion";
        wrap.dataset.guidedCalendarSection = "true";
        wrap.open = Boolean(panelSectionOpen.calendars || calendarStatusMessage || alerts.length > 0);
        wrap.addEventListener("toggle", () => { panelSectionOpen.calendars = wrap.open; });
        const summary = node("summary");
        const sumLeft = node("span", tr("cal_section_title") + " (" + calendars.length + ")" + (alerts.length ? " ⚠" : ""));
        sumLeft.append(infoTipBadge("tip_cal_section"));
        summary.append(sumLeft, node("span", "▾"));
        const body = node("div");
        body.className = "rmg-accordion-body";
        wrap.append(summary, body);
        if (!storage) {
            body.append(node("p", tr("preset_storage_unavailable")));
            return wrap;
        }
        if (selectedCalendarId && !calendars.some(c => c.id === selectedCalendarId)) selectedCalendarId = "";
        if (alerts.length) {
            const alertBox = node("div");
            alertBox.setAttribute("role", "alert");
            alertBox.dataset.guidedCalendarExpiryAlert = "true";
            alertBox.style.cssText = "margin:0 0 8px;padding:7px 9px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-size:12px;";
            alertBox.append(node("strong", tr("cal_expiry_title")));
            for (const al of alerts) {
                const row = node("div");
                row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:4px;";
                const badge = tr(al.expired ? "cal_expired_badge" : "cal_expiring_badge");
                row.append(node("span", al.name + " · " + badge + " (" + al.date + ")"));
                const targetCal = calendars.find(c => c.id === al.id) || null;
                if (al.monthly && targetCal) {
                    const renBtn = button(tr("cal_renew_btn"), () => {
                        const renewed = buildRenewedMonthlyCalendar(targetCal);
                        openCalendarEditor(renewed, { startStep: "rules" });
                    });
                    renBtn.dataset.guidedCalRenewBtn = al.id;
                    renBtn.style.cssText = "padding:3px 7px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:5px;background:var(--rmg-bg,#fff);color:var(--rmg-warn-text,#92400e);cursor:pointer;font-size:11px;font-weight:600;";
                    row.append(renBtn);
                }
                alertBox.append(row);
            }
            body.append(alertBox);
        }
        const select = node("select");
        select.dataset.guidedCalendarSelect = "true";
        select.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:6px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);margin-bottom:8px;";
        const ph = node("option", calendars.length ? tr("cal_select_placeholder") : tr("cal_none_saved"));
        ph.value = "";
        select.append(ph);
        for (const cal of calendars) {
            let countBadge = "";
            try { countBadge = " (" + expandCalendarFrames(cal).length + "/" + MAX_DRAFT_TIME_FRAMES + ")"; } catch (_) { countBadge = " ⚠"; }
            const opt = node("option", cal.name + countBadge);
            opt.value = cal.id;
            opt.selected = cal.id === selectedCalendarId;
            select.append(opt);
        }
        select.addEventListener("change", () => {
            selectedCalendarId = select.value;
            calendarStatusMessage = "";
            renderPanel();
        });
        const btns = node("div");
        btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
        const newBtn = button(tr("cal_new_btn"), () => openCalendarEditor(null));
        newBtn.dataset.guidedCalendarNewBtn = "true";
        newBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";

        const selectedCal = calendars.find(c => c.id === selectedCalendarId) || null;
        const editBtn = button(tr("cal_edit_btn"), () => { if (selectedCal) openCalendarEditor(selectedCal); });
        editBtn.dataset.guidedCalendarEditBtn = "true";
        editBtn.disabled = !selectedCal;
        editBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#334155);cursor:pointer;font-size:12px;font-weight:600;";

        const canApplyCal = Boolean(selectedCal && context && !context.overSafe12Selection);
        const applyOnlyBtn = button(tr("cal_apply_only_btn"), () => {
            if (selectedCal) openCalendarOnlyApplyPreview(selectedCal.id);
        });
        applyOnlyBtn.dataset.guidedCalendarApplyBtn = "true";
        applyOnlyBtn.disabled = !canApplyCal;
        applyOnlyBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-ok-border,#15803d);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#166534);cursor:pointer;font-size:12px;font-weight:600;";

        const rawSelPreset = selectedPresetName ? readLocalPreset(storage, selectedPresetName) : null;
        const isLinkedToSelPreset = Boolean(selectedCal && rawSelPreset && !Array.isArray(rawSelPreset) && rawSelPreset.calendarId === selectedCal.id);
        const linkBtn = button(tr(isLinkedToSelPreset ? "cal_unlink_preset_btn" : "cal_link_preset_btn"), () => {
            if (!selectedPresetName) return;
            const raw = readLocalPreset(storage, selectedPresetName);
            if (!raw) return;
            try {
                const norm = normalizeStoredPreset(raw);
                const updated = {
                    formatVersion: PRESET_FORMAT_VERSION,
                    legacy: false,
                    sourceDirection: norm.sourceDirection,
                    sourceDirectionLabel: norm.sourceDirectionLabel,
                    motorcycleDataCaptured: norm.motorcycleDataCaptured,
                    restrictions: norm.restrictions,
                    rawRestrictions: norm.rawRestrictions,
                    motorcycleConditions: norm.motorcycleConditions,
                    calendarId: isLinkedToSelPreset ? null : (selectedCal ? selectedCal.id : null)
                };
                writeLocalPreset(storage, selectedPresetName, updated);
                calendarStatusMessage = tr(isLinkedToSelPreset ? "cal_unlinked_ok" : "cal_linked_ok");
                calendarStatusIsError = false;
                renderPanel();
            } catch (err) {
                calendarStatusMessage = tr(err?.message || "preset_corrupt_error");
                calendarStatusIsError = true;
                renderPanel();
            }
        });
        linkBtn.dataset.guidedCalendarLinkBtn = "true";
        linkBtn.disabled = !(selectedPresetName && (selectedCal || isLinkedToSelPreset));
        linkBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-purple-border,#7c3aed);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-purple-bg,#f5f3ff);color:var(--rmg-purple-text,#5b21b6);cursor:pointer;font-size:12px;font-weight:600;";

        const delBtn = button(tr("cal_delete_btn"), () => {
            if (!selectedCal) return;
            const ask = page?.confirm ?? (typeof confirm === "function" ? confirm : null);
            if (typeof ask === "function" && !ask(tr("cal_confirm_delete"))) return;
            try {
                deleteLocalCalendar(storage, selectedCal.id);
                selectedCalendarId = "";
                calendarStatusMessage = tr("cal_deleted_ok");
                calendarStatusIsError = false;
                renderPanel();
            } catch (err) {
                calendarStatusMessage = tr(err?.message || "cal_invalid_error");
                calendarStatusIsError = true;
                renderPanel();
            }
        });
        delBtn.dataset.guidedCalendarDeleteBtn = "true";
        delBtn.disabled = !selectedCal;
        delBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);cursor:pointer;font-size:12px;font-weight:600;";

        btns.append(newBtn, editBtn, applyOnlyBtn, linkBtn, delBtn);
        body.append(select, btns);
        if (calendarStatusMessage) {
            const msg = node("p", calendarStatusMessage);
            msg.setAttribute("role", "status");
            msg.dataset.guidedCalendarStatus = "true";
            msg.style.cssText = "margin:6px 0 0;font-size:12px;font-weight:600;color:" +
                (calendarStatusIsError ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-ok-text,#166534)") + ";";
            body.append(msg);
        }
        return wrap;
    }
    let backupStatusMessage = "";
    let backupStatusIsError = false;
    function renderBackupSection() {
        const storage = getPresetStorage();
        const wrap = node("details");
        wrap.className = "rmg-accordion";
        wrap.dataset.guidedBackupSection = "true";
        wrap.open = Boolean(panelSectionOpen.backup || backupStatusMessage);
        wrap.addEventListener("toggle", () => { panelSectionOpen.backup = wrap.open; });
        const summary = node("summary");
        const sumLeft = node("span", tr("backup_section_title"));
        sumLeft.append(infoTipBadge("tip_backup_section"));
        summary.append(sumLeft, node("span", "▾"));
        const body = node("div");
        body.className = "rmg-accordion-body";
        wrap.append(summary, body);
        if (!storage) {
            body.append(node("p", tr("preset_storage_unavailable")));
            return wrap;
        }
        const btns = node("div");
        btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
        const exportBtn = button(tr("backup_export_btn"), () => {
            try {
                const payload = buildBackupPayload(storage);
                const jsonText = JSON.stringify(payload, null, 2);
                const BlobCtor = page?.Blob ?? (typeof Blob !== "undefined" ? Blob : null);
                const UrlApi = page?.URL ?? (typeof URL !== "undefined" ? URL : null);
                if (typeof BlobCtor !== "function" || typeof UrlApi?.createObjectURL !== "function") {
                    throw Error("backup_invalid_json");
                }
                const url = UrlApi.createObjectURL(new BlobCtor([jsonText], { type: "application/json" }));
                const link = node("a");
                link.href = url;
                link.download = BACKUP_FILENAME;
                document.body.append(link);
                link.click();
                link.remove();
                if (typeof UrlApi.revokeObjectURL === "function") {
                    setTimeout(() => UrlApi.revokeObjectURL(url), 1000);
                }
                const pCount = Object.keys(payload.presets).length;
                const cCount = payload.calendars.length;
                backupStatusMessage = tr("backup_exported_ok") + " (" + pCount + " / " + cCount + ").";
                backupStatusIsError = false;
                renderPanel();
            } catch (err) {
                backupStatusMessage = tr(err?.message || "backup_invalid_json");
                backupStatusIsError = true;
                renderPanel();
            }
        });
        exportBtn.dataset.guidedBackupExportBtn = "true";
        exportBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";

        const fileInput = node("input");
        fileInput.type = "file";
        fileInput.accept = ".json,application/json";
        fileInput.hidden = true;
        fileInput.dataset.guidedBackupFile = "true";
        fileInput.addEventListener("change", async () => {
            const file = fileInput.files?.[0];
            fileInput.value = "";
            if (!file) return;
            try {
                const text = await file.text();
                const parsed = parseBackupPayload(text);
                const conflicts = inspectBackupConflicts(storage, parsed);
                const ask = page?.confirm ?? (typeof confirm === "function" ? confirm : null);
                const summary = tr("backup_confirm_import") +
                    " (" + conflicts.totalPresets + " / " + conflicts.totalCalendars + ")\n" +
                    tr("backup_overwrite_warning");
                if (typeof ask === "function" && !ask(summary)) return;
                const applied = applyParsedBackup(storage, parsed);
                backupStatusMessage = tr("backup_imported_ok") + " (" + applied.presets + " / " + applied.calendars + ").";
                backupStatusIsError = false;
                renderPanel();
            } catch (err) {
                backupStatusMessage = tr(err?.message || "backup_invalid_json");
                backupStatusIsError = true;
                renderPanel();
            }
        });

        const importBtn = button(tr("backup_import_btn"), () => fileInput.click());
        importBtn.dataset.guidedBackupImportBtn = "true";
        importBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-ok-border,#15803d);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#166534);cursor:pointer;font-size:12px;font-weight:600;";

        btns.append(exportBtn, importBtn);
        const localNote = node("p", "⚠️ " + tr("backup_local_warning"));
        localNote.dataset.guidedBackupLocalNote = "true";
        localNote.style.cssText = "margin:0 0 8px;padding:7px 9px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#92400e);font-size:12px;line-height:1.4;";
        body.append(localNote, btns, fileInput);
        if (backupStatusMessage) {
            const msg = node("p", backupStatusMessage);
            msg.setAttribute("role", "status");
            msg.dataset.guidedBackupStatus = "true";
            msg.style.cssText = "margin:6px 0 0;font-size:12px;font-weight:600;color:" +
                (backupStatusIsError ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-ok-text,#166534)") + ";";
            body.append(msg);
        }
        return wrap;
    }
    let expiryStatusMessage = "";
    let expiryStatusIsError = false;
    let expirySyncing = false;
    let notifierEl = null;
    let notifierMode = "card"; // "card" (compact openable card) | "expanded" | "pill"
    let notifierDismissed = false;
    let notifierBusy = false;
    let notifierFeedback = "";
    let notifierFeedbackIsError = false;
    let wasClient = null;
    let wasReady = false;
    let wasPending = false;
    const wasPushedFingerprints = new Map();
    let updateNotice = null; // { payload } while the one-time update notice is visible

    // Remembered version: GM storage is per installed script (alpha and stable stay separate);
    // localStorage fallback is keyed by script ID because both builds share the WME origin.
    function readLastSeenVersion() {
        try { if (typeof GM_getValue === "function") { const v = GM_getValue(LAST_SEEN_VERSION_KEY, ""); if (v) return String(v); } } catch (_) {}
        try { return String(getPresetStorage()?.getItem(LAST_SEEN_VERSION_KEY + ":" + ID) || ""); } catch (_) { return ""; }
    }
    function writeLastSeenVersion(v) {
        try { if (typeof GM_setValue === "function") GM_setValue(LAST_SEEN_VERSION_KEY, String(v)); } catch (_) {}
        try { getPresetStorage()?.setItem(LAST_SEEN_VERSION_KEY + ":" + ID, String(v)); } catch (_) {}
    }
    function openReleaseNotes(url) {
        const target = typeof url === "string" && url.startsWith(REPO_URL + "/") ? url : releaseNotesUrl(VERSION);
        try {
            const opener = typeof page?.open === "function" ? page.open.bind(page) : (typeof window !== "undefined" && typeof window.open === "function" ? window.open.bind(window) : null);
            if (opener) opener(target, "_blank", "noopener");
        } catch (_) {}
    }
    function dismissUpdateNotice() {
        const id = updateNotice?.payload?.id;
        updateNotice = null;
        if (id && wasReady && typeof wasClient?.notification?.remove === "function") {
            try { wasClient.notification.remove(id); } catch (_) {}
        }
        try { renderPanel(); } catch (_) {}
    }
    function deliverUpdateNoticeToBell() {
        const payload = updateNotice?.payload;
        if (!payload || !wasReady || typeof wasClient?.notification?.add !== "function") return false;
        try { wasClient.notification.add(payload); } catch (_) { return false; }
        if (typeof wasClient?.snackbar?.show === "function") {
            try { wasClient.snackbar.show(payload.title); } catch (_) {}
        }
        return true;
    }
    // Called once per page load after WME Alert System had its chance to start.
    // Drop release notices of other versions that WME Alert System may still hold from earlier sessions.
    function pruneStaleReleaseNotices(keepId) {
        if (!wasReady || typeof wasClient?.notification?.list !== "function" || typeof wasClient.notification.remove !== "function") return;
        try {
            for (const n of (wasClient.notification.list() || [])) {
                const id = String(n?.id || "");
                if (id.startsWith(RELEASE_NOTICE_ID_PREFIX) && id !== keepId) wasClient.notification.remove(id);
            }
        } catch (_) {}
    }
    function checkUpdateNotice() {
        const decision = evaluateUpdateNotice(readLastSeenVersion(), VERSION, hasExistingRmData(getPresetStorage()));
        if (decision.store) writeLastSeenVersion(VERSION);
        const payload = decision.show ? buildUpdateNoticePayload(VERSION, decision.previous, { tr }) : null;
        pruneStaleReleaseNotices(payload ? payload.id : RELEASE_NOTICE_ID_PREFIX + VERSION);
        if (!payload) return false;
        updateNotice = { payload };
        deliverUpdateNoticeToBell();
        try { renderPanel(); } catch (_) {}
        return true;
    }
    function renderUpdateNoticeBanner() {
        const payload = updateNotice?.payload;
        if (!payload) return null;
        const box = node("div");
        box.setAttribute("role", "status");
        box.dataset.guidedUpdateNotice = payload.id;
        box.style.cssText = "margin:0 0 10px;padding:9px 10px;border:1px solid var(--rmg-info-border,#60a5fa);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;";
        const title = node("strong", payload.title);
        title.style.cssText = "display:block;margin-bottom:4px;";
        const msg = node("p", payload.message);
        msg.style.cssText = "margin:0 0 8px;line-height:1.4;";
        const row = node("div");
        row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
        const notesBtn = button(payload.buttonText, () => { openReleaseNotes(payload.data?.url); dismissUpdateNotice(); }, "primary");
        notesBtn.dataset.guidedUpdateNotes = "true";
        const closeBtn = button(tr("update_dismiss_btn"), () => dismissUpdateNotice(), "secondary");
        closeBtn.dataset.guidedUpdateDismiss = "true";
        row.append(notesBtn, closeBtn);
        box.append(title, msg, row);
        return box;
    }

    function showNotifierFeedback(msg, isError = false) {
        notifierFeedback = msg || "";
        notifierFeedbackIsError = Boolean(isError);
        if (wasReady && msg && typeof wasClient?.snackbar?.show === "function") {
            try { wasClient.snackbar.show(msg); } catch (_) {}
        }
        renderNotificationCenter();
    }
    async function initWmeAlertSystem() {
        const wasGlobal = (typeof WmeAlertSystem !== "undefined" ? WmeAlertSystem : null) || page?.WmeAlertSystem || null;
        if (!wasGlobal || typeof wasGlobal.ready !== "function") return false;
        let timer = null;
        try {
            const api = await Promise.race([
                wasGlobal.ready(),
                new Promise((_, reject) => { timer = setTimeout(() => reject(Error("was_timeout")), 10000); })
            ]);
            if (timer) clearTimeout(timer);
            if (!api || typeof api.register !== "function") return false;
            const client = api.register({
                scriptId: ID,
                scriptName: "Restriction Manager",
                version: VERSION
            });
            if (!client?.notification || typeof client.notification.add !== "function") return false;
            if (typeof client.notification.onAction === "function") {
                client.notification.onAction(WAS_UPDATE_ACTION, notification => {
                    const itemId = notification?.data?.itemId || notification?.id;
                    const found = getCurrentNotificationItems().find(i => i.id === itemId);
                    if (found) handleNotificationUpdateAction(found, 0).catch(() => {});
                });
            }
            if (typeof client.notification.onAction === "function") {
                client.notification.onAction(WAS_RELEASE_ACTION, notification => {
                    openReleaseNotes(notification?.data?.url);
                    dismissUpdateNotice();
                });
            }
            wasClient = client;
            wasReady = true;
            updateTabBadge();
            return true;
        } catch (_) {
            if (timer) clearTimeout(timer);
            return false;
        }
    }

    function getCurrentNotificationItems() {
        const storage = getPresetStorage();
        if (!storage) return [];
        const cfg = readExpiryConfig(storage);
        const entries = readExpiryEntries(storage);
        const calendars = listLocalCalendars(storage);
        return buildNotificationItems(entries, calendars, cfg.warnDays);
    }
    function updateTabBadge() {
        const items = getCurrentNotificationItems();
        const total = items.length;
        if (tabLabelNode) {
            tabLabelNode.textContent = total > 0 ? ("RM 4.0 RC (" + total + ")") : "RM 4.0 RC";
        }
        renderNotificationCenter(items);
    }
    function recordPendingExpiriesForSegments(segmentEntries, restrictionsBySegId, options = {}) {
        const storage = getPresetStorage();
        if (!storage) return 0;
        const status = options.status || "PENDING_SAVE";
        const calName = typeof options.calendarName === "string" ? options.calendarName : "";
        const href = page?.location?.href || "";
        const nowIso = new Date().toISOString();
        let added = 0;
        for (const entry of (Array.isArray(segmentEntries) ? segmentEntries : [])) {
            const seg = entry?.segment;
            if (!seg || seg.id === undefined || seg.id === null) continue;
            const rows = typeof restrictionsBySegId?.get === "function"
                ? restrictionsBySegId.get(seg.id)
                : (Array.isArray(restrictionsBySegId) ? restrictionsBySegId : seg.restrictions);
            const expDate = extractExpirationDateFromRestrictions(rows);
            if (!expDate) continue;
            const firstDesc = Array.isArray(rows)
                ? (rows.find(r => typeof r?.description === "string" && r.description.trim())?.description?.trim() || "")
                : "";
            const saved = upsertExpiryEntry(storage, {
                entryId: "exp-" + seg.id + "-" + expDate,
                segmentId: String(seg.id),
                permalink: buildSegmentPermalink(seg, href),
                streetCity: entry.streetCity || "",
                country: entry.country?.name || entry.country?.code || "",
                summary: buildSafeRestrictionSummary(rows),
                calendarName: calName,
                expirationDate: expDate,
                status,
                updatedAt: nowIso,
                note: firstDesc
            });
            if (saved) added++;
        }
        if (added > 0) updateTabBadge();
        return added;
    }
    async function syncExpirySheet(action = "sync", silent = false) {
        const storage = getPresetStorage();
        if (!storage || expirySyncing) return false;
        const cfg = readExpiryConfig(storage);
        if (!cfg.sheetUrl) return false;
        expirySyncing = true;
        try {
            const local = readExpiryEntries(storage);
            const res = await callExpirySheetApi(cfg.sheetUrl, action, local, cfg.syncToken);
            const merged = mergeRemoteExpiryEntries(local, res.entries);
            writeExpiryEntries(storage, merged);
            writeExpiryConfig(storage, { ...readExpiryConfig(storage), lastSyncAt: new Date().toISOString() });
            if (!silent) {
                expiryStatusMessage = tr("exp_sync_ok") + " (" + merged.length + ").";
                expiryStatusIsError = false;
                if (cfg.presetSync) syncPresetsToSheet(false).catch(() => {});
            }
            updateTabBadge();
            renderPanel();
            return true;
        } catch (err) {
            if (!silent) {
                expiryStatusMessage = tr(err?.message || "exp_network_error");
                expiryStatusIsError = true;
                renderPanel();
            }
            return false;
        } finally {
            expirySyncing = false;
        }
    }
    async function handleWmeSaveFinished() {
        const storage = getPresetStorage();
        if (!storage) return;
        const nowIso = new Date().toISOString();
        const { promoted, promotedEntries } = promotePendingExpiryEntries(storage, nowIso);
        if (promoted > 0 && Array.isArray(promotedEntries) && promotedEntries.length) {
            resolveSupersededExpiryEntries(
                storage,
                promotedEntries.map(e => e.segmentId),
                promotedEntries.map(e => e.entryId),
                nowIso
            );
        }
        updateTabBadge();
        const cfg = readExpiryConfig(storage);
        if (promoted > 0 && cfg.sheetUrl) {
            await syncExpirySheet("sync", true);
        } else if (promoted > 0) {
            renderPanel();
        }
    }
    async function focusAndSelectSegments(entries, options = {}) {
        const list = Array.isArray(entries) ? entries.filter(Boolean) : [];
        const rawIds = [];
        const seen = new Set();
        for (const e of list) {
            const idStr = String(e.segmentId || "").trim();
            if (!idStr || seen.has(idStr)) continue;
            seen.add(idStr);
            const numId = Number(idStr);
            rawIds.push(Number.isFinite(numId) ? numId : idStr);
        }
        if (!rawIds.length) return { ok: false, foundIds: [], missingIds: [], partial: false };

        const viewport = computeSegmentsViewport(list);
        const probeLoaded = async () => {
            const found = [];
            const missing = [];
            for (const id of rawIds) {
                let seg = null;
                try {
                    if (typeof sdk?.DataModel?.Segments?.getById === "function") {
                        seg = await sdk.DataModel.Segments.getById({ segmentId: id });
                    }
                } catch (_) { seg = null; }
                if (seg) found.push(id);
                else missing.push(id);
            }
            return { found, missing };
        };

        const timeoutMs = Number.isFinite(Number(options.timeoutMs)) ? Number(options.timeoutMs) : 8000;
        let offHandler = null;
        let mapLoadedResolve = null;
        const waitMapTick = () => new Promise(resolve => {
            mapLoadedResolve = resolve;
            setTimeout(() => {
                if (mapLoadedResolve === resolve) mapLoadedResolve = null;
                resolve();
            }, 250);
        });
        if (viewport && typeof sdk?.Map?.setMapCenter === "function") {
            if (typeof sdk?.Events?.on === "function") {
                const onLoaded = () => {
                    if (mapLoadedResolve) {
                        const r = mapLoadedResolve;
                        mapLoadedResolve = null;
                        r();
                    }
                };
                try {
                    const ret = sdk.Events.on({ eventName: "wme-map-data-loaded", eventHandler: onLoaded });
                    offHandler = typeof ret === "function"
                        ? ret
                        : (typeof sdk?.Events?.off === "function"
                            ? () => { try { sdk.Events.off({ eventName: "wme-map-data-loaded", eventHandler: onLoaded }); } catch (_) {} }
                            : null);
                } catch (_) {}
            }
            try {
                await sdk.Map.setMapCenter({
                    lonLat: { lon: viewport.lon, lat: viewport.lat },
                    zoomLevel: viewport.zoomLevel
                });
            } catch (_) {}
        }

        let probe = { found: [], missing: [...rawIds] };
        try {
            const deadline = Date.now() + timeoutMs;
            probe = await probeLoaded();
            while (probe.missing.length > 0 && Date.now() < deadline) {
                await waitMapTick();
                probe = await probeLoaded();
            }
        } finally {
            if (typeof offHandler === "function") {
                try { offHandler(); } catch (_) {}
            }
        }

        if (probe.found.length > 0 && typeof sdk?.Editing?.setSelection === "function") {
            try {
                await sdk.Editing.setSelection({
                    selection: { ids: probe.found, objectType: "segment" }
                });
            } catch (_) {}
            lastKey = "";
            await refresh();
        }
        return {
            ok: probe.found.length > 0,
            foundIds: probe.found,
            missingIds: probe.missing,
            partial: probe.found.length > 0 && probe.missing.length > 0
        };
    }
    async function applyCalendarToZone(calendarId, clusters, zoneIdx = 0, introBanner = "") {
        const cl = Array.isArray(clusters) ? clusters[zoneIdx] : null;
        if (!cl || !cl.entries?.length) return;
        notifierBusy = true;
        showNotifierFeedback(tr("notif_loading_map"), false);
        try {
            const res = await focusAndSelectSegments(cl.entries);
            if (!res.ok) {
                showNotifierFeedback(tr("notif_not_found"), true);
                return;
            }
            if (res.partial) {
                showNotifierFeedback(
                    tr("notif_partial_select").replace("{ok}", String(res.foundIds.length)).replace("{total}", String(cl.segmentIds.length)),
                    false
                );
            } else {
                notifierFeedback = "";
                notifierFeedbackIsError = false;
            }
            const zoneLabel = clusters.length > 1
                ? (tr("notif_zone_label") + " " + (zoneIdx + 1) + "/" + clusters.length)
                : "";
            const hasNext = zoneIdx + 1 < clusters.length;
            const nextZoneLabel = hasNext
                ? (tr("notif_zone_label") + " " + (zoneIdx + 2) + "/" + clusters.length)
                : "";
            await openCalendarOnlyApplyPreview(calendarId, {
                introBanner,
                zoneLabel,
                nextZoneLabel,
                onNextZone: hasNext ? () => { applyCalendarToZone(calendarId, clusters, zoneIdx + 1, "").catch(() => {}); } : null
            });
        } finally {
            notifierBusy = false;
            renderNotificationCenter();
        }
    }
    async function handleNotificationUpdateAction(item, zoneIdx = 0) {
        if (!item || notifierBusy) return;
        const storage = getPresetStorage();
        const clusters = Array.isArray(item.allClusters) && item.allClusters.length
            ? item.allClusters
            : (item.entries?.length ? [{ zoneIndex: 1, totalZones: 1, entries: item.entries, segmentIds: item.segmentIds || [] }] : []);
        const cl = clusters[zoneIdx] || null;
        const hasNext = cl && zoneIdx + 1 < clusters.length;
        const nextZoneLabel = hasNext
            ? (tr("notif_zone_label") + " " + (zoneIdx + 2) + "/" + clusters.length)
            : "";

        if (item.kind === "CALENDAR") {
            const cal = storage ? readLocalCalendar(storage, item.calendarId) : null;
            if (!cal) return;
            notifierBusy = true;
            if (cl) showNotifierFeedback(tr("notif_loading_map"), false);
            else { notifierFeedback = ""; notifierFeedbackIsError = false; renderNotificationCenter(); }
            let focusRes = { ok: false, foundIds: [], missingIds: [], partial: false };
            try {
                if (cl) {
                    focusRes = await focusAndSelectSegments(cl.entries);
                    if (focusRes.partial) {
                        showNotifierFeedback(
                            tr("notif_partial_select")
                                .replace("{ok}", String(focusRes.foundIds.length))
                                .replace("{total}", String(cl.segmentIds.length)),
                            false
                        );
                    } else if (!focusRes.ok) {
                        showNotifierFeedback(tr("notif_not_found"), true);
                    } else {
                        notifierFeedback = "";
                        notifierFeedbackIsError = false;
                    }
                }
            } finally {
                notifierBusy = false;
                renderNotificationCenter();
            }
            const prefilled = item.monthly ? buildRenewedMonthlyCalendar(cal) : cal;
            openCalendarEditor(prefilled, {
                // Renewal: open the wizard where the dates to extend live.
                startStep: item.monthly ? "rules" : "period",
                onSaved: savedCal => {
                    if (focusRes.ok && cl) {
                        const zoneLabel = clusters.length > 1
                            ? (tr("notif_zone_label") + " 1/" + clusters.length)
                            : "";
                        openCalendarOnlyApplyPreview(savedCal.id, {
                            introBanner: tr("notif_apply_cal_title"),
                            zoneLabel,
                            nextZoneLabel,
                            onNextZone: hasNext
                                ? () => { applyCalendarToZone(savedCal.id, clusters, 1, "").catch(() => {}); }
                                : null
                        }).catch(() => {});
                    }
                }
            });
            return;
        }

        // RESTRICTION flow (single segment -> Step 7 Guided Edit, multi-segment -> selected batch / calendar)
        if (!cl) return;
        notifierBusy = true;
        showNotifierFeedback(tr("notif_loading_map"), false);
        try {
            const focusRes = await focusAndSelectSegments(cl.entries);
            if (!focusRes.ok) {
                showNotifierFeedback(tr("notif_not_found"), true);
                const fallbackLink = cl.entries[0]?.permalink;
                if (fallbackLink && typeof page?.open === "function") {
                    page.open(fallbackLink, "_blank", "noopener,noreferrer");
                }
                return;
            }
            if (focusRes.partial) {
                showNotifierFeedback(
                    tr("notif_partial_select").replace("{ok}", String(focusRes.foundIds.length)).replace("{total}", String(cl.segmentIds.length)),
                    false
                );
            } else {
                notifierFeedback = "";
                notifierFeedbackIsError = false;
            }

            const onNextZone = hasNext
                ? () => { handleNotificationUpdateAction(item, zoneIdx + 1).catch(() => {}); }
                : null;
            const zoneLabel = clusters.length > 1
                ? (tr("notif_zone_label") + " " + (zoneIdx + 1) + "/" + clusters.length)
                : "";

            // If entries reference an existing local calendar, use Calendar-Only apply directly on multi-segment
            if (focusRes.foundIds.length > 1 && item.calendarName && storage) {
                const matchedCal = listLocalCalendars(storage)
                    .find(c => c.name.trim().toLowerCase() === item.calendarName.trim().toLowerCase());
                if (matchedCal) {
                    await openCalendarOnlyApplyPreview(matchedCal.id, {
                        zoneLabel,
                        nextZoneLabel,
                        onNextZone
                    });
                    return;
                }
            }

            if (focusRes.foundIds.length === 1 && context?.segment) {
                const idx = findMatchingRestrictionIndexForExpiry(context.segment, item.date);
                if (idx !== null) {
                    await openWizard({
                        mode: "EDIT",
                        targetIndex: idx,
                        initialStep: 7,
                        zoneLabel,
                        nextZoneLabel,
                        onNextZone
                    });
                    return;
                }
            }
            await openWizard({ zoneLabel, nextZoneLabel, onNextZone });
        } finally {
            notifierBusy = false;
            renderNotificationCenter();
        }
    }
    function renderNotificationCenter(precomputedItems = null) {
        const items = Array.isArray(precomputedItems) ? precomputedItems : getCurrentNotificationItems();
        if (wasReady && wasClient) {
            syncBellNotifications(wasClient, items, { tr }, wasPushedFingerprints);
            if (notifierEl) {
                notifierEl.remove();
                notifierEl = null;
            }
            return;
        }
        if (wasPending) return;
        if (!items.length || notifierDismissed) {
            if (notifierEl) {
                notifierEl.remove();
                notifierEl = null;
            }
            return;
        }
        ensureGuidedStyles();
        if (!notifierEl) {
            notifierEl = node("div");
            notifierEl.id = ID + "-notifier";
            notifierEl.className = "rmg-notifier";
            notifierEl.setAttribute("role", "region");
            notifierEl.setAttribute("aria-label", tr("notif_card_title"));
        }
        if (document.body && notifierEl.parentElement !== document.body) {
            document.body.append(notifierEl);
        }
        syncGuidedTheme(notifierEl);
        positionNotifier(notifierEl);
        notifierEl.replaceChildren();
        const hasExpired = items.some(i => i.expired);

        if (notifierMode === "pill") {
            const pill = button("🔔 " + tr("notif_pill_label") + " (" + items.length + ")", () => {
                notifierMode = "expanded";
                renderNotificationCenter();
            });
            pill.className = "rmg-notifier-pill";
            pill.dataset.urgent = hasExpired ? "true" : "false";
            pill.dataset.guidedNotifPill = "true";
            notifierEl.append(pill);
            return;
        }

        const card = node("div");
        card.className = "rmg-notifier-card";
        card.dataset.urgent = hasExpired ? "true" : "false";
        card.dataset.guidedNotifCard = notifierMode;

        const head = node("div");
        head.className = "rmg-notifier-head";
        const headTitle = node("strong", "🔔 " + tr("notif_card_title") + " (" + items.length + ")");
        headTitle.style.cssText = "font-size:13px;color:" + (hasExpired ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-warn-text,#92400e)") + ";";
        const headBtns = node("div");
        headBtns.style.cssText = "display:flex;gap:4px;align-items:center;";
        if (notifierMode === "card") {
            const openBtn = button(tr("notif_open_btn"), () => {
                notifierMode = "expanded";
                renderNotificationCenter();
            }, "primary");
            openBtn.dataset.guidedNotifOpen = "true";
            openBtn.style.cssText = "padding:3px 8px;border:1px solid var(--rmg-accent,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-accent,#2563eb);color:var(--rmg-on-accent,#fff);font-size:11.5px;font-weight:700;cursor:pointer;";
            headBtns.append(openBtn);
        }
        const minBtn = button("—", () => {
            notifierMode = "pill";
            renderNotificationCenter();
        });
        minBtn.title = tr("notif_minimize_btn");
        minBtn.dataset.guidedNotifMin = "true";
        minBtn.style.cssText = "padding:2px 7px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#334155);font-size:12px;font-weight:700;cursor:pointer;";
        const closeBtn = button("✕", () => {
            notifierDismissed = true;
            renderNotificationCenter();
        });
        closeBtn.title = tr("notif_dismiss_btn");
        closeBtn.dataset.guidedNotifDismiss = "true";
        closeBtn.style.cssText = "padding:2px 7px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#334155);font-size:12px;font-weight:700;cursor:pointer;";
        headBtns.append(minBtn, closeBtn);
        head.append(headTitle, headBtns);
        card.append(head);

        const fmtDue = item => item.expired
            ? tr("exp_expired_badge")
            : (item.daysLeft === 0 ? tr("exp_due_today") : tr("exp_due_days").replace("{n}", String(item.daysLeft)));

        if (notifierMode === "card") {
            const first = items[0];
            const preview = node("div");
            preview.style.cssText = "padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;";
            const typeTag = tr(first.kind === "CALENDAR" ? "notif_type_calendar" : "notif_type_restriction");
            const txt = node("span", typeTag + ": " + first.title + " · " + fmtDue(first));
            txt.style.cssText = "color:var(--rmg-text-secondary,#334155);font-weight:600;";
            const quickUpd = attachTooltip(button("🔄 " + tr("notif_update_btn"), () => {
                notifierMode = "expanded";
                handleNotificationUpdateAction(first, 0).catch(() => {});
            }), "tip_notif_update");
            quickUpd.dataset.guidedNotifUpdate = first.id;
            quickUpd.disabled = notifierBusy;
            quickUpd.style.cssText = "padding:4px 9px;border:1px solid #15803d;border-radius:var(--rmg-btn-radius,6px);background:#16a34a;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;";
            preview.append(txt, quickUpd);
            card.append(preview);
        } else {
            const list = node("div");
            list.className = "rmg-notifier-list";
            for (const item of items) {
                const row = node("div");
                row.className = "rmg-notifier-row";
                const typeTag = tr(item.kind === "CALENDAR" ? "notif_type_calendar" : "notif_type_restriction");
                const segMeta = item.totalSegments > 0
                    ? (" · " + (item.totalSegments === 1 ? tr("notif_segment_single") : (item.totalSegments + " " + tr("notif_segments_count"))) +
                        (item.totalZones > 1 ? (" (" + item.totalZones + " " + tr("notif_zone_label").toLowerCase() + ")") : ""))
                    : "";
                const l1 = node("p", fmtDue(item) + " · " + item.date + " · " + typeTag);
                l1.style.cssText = "margin:0;font-size:11.5px;font-weight:700;color:" + (item.expired ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-warn-text,#92400e)") + ";";
                const l2 = node("p", item.title + (item.subtitle ? " · " + item.subtitle : "") + segMeta);
                l2.style.cssText = "margin:2px 0 6px;font-size:12px;color:var(--rmg-text,#1e293b);font-weight:600;";
                const rBtns = node("div");
                rBtns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
                const updBtn = attachTooltip(button("🔄 " + tr("notif_update_btn"), () => {
                    handleNotificationUpdateAction(item, 0).catch(() => {});
                }), "tip_notif_update");
                updBtn.dataset.guidedNotifUpdate = item.id;
                updBtn.disabled = notifierBusy;
                updBtn.style.cssText = "padding:4px 10px;border:1px solid #15803d;border-radius:var(--rmg-btn-radius,6px);background:#16a34a;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;";
                rBtns.append(updBtn);
                if (item.kind === "RESTRICTION") {
                    const doneBtn = button("✓ " + tr("exp_done_btn"), async () => {
                        const storage = getPresetStorage();
                        if (!storage) return;
                        const allEntries = item.allClusters?.length
                            ? item.allClusters.flatMap(c => c.entries)
                            : (item.entries || []);
                        for (const en of allEntries) markExpiryEntryDone(storage, en.entryId);
                        updateTabBadge();
                        renderPanel();
                        if (readExpiryConfig(storage).sheetUrl) await syncExpirySheet("sync", true);
                    });
                    doneBtn.dataset.guidedNotifDone = item.id;
                    doneBtn.style.cssText = "padding:4px 8px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#334155);font-size:11.5px;font-weight:600;cursor:pointer;";
                    rBtns.append(doneBtn);
                }
                row.append(l1, l2, rBtns);
                list.append(row);
            }
            card.append(list);
        }

        if (notifierFeedback) {
            const fb = node("p", notifierFeedback);
            fb.setAttribute("role", "status");
            fb.dataset.guidedNotifStatus = "true";
            fb.style.cssText = "margin:0;padding:6px 12px;border-top:1px solid var(--rmg-border,#e2e8f0);font-size:11.5px;font-weight:600;color:" +
                (notifierFeedbackIsError ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-link,#1d4ed8)") + ";background:var(--rmg-surface,#f8fafc);";
            card.append(fb);
        }
        notifierEl.append(card);
    }
    function navigateToExpiryEntry(entry) {
        if (!entry) return;
        focusAndSelectSegments([entry]).then(res => {
            if (!res.ok && entry.permalink && typeof page?.open === "function") {
                page.open(entry.permalink, "_blank", "noopener,noreferrer");
            }
        }).catch(() => {
            if (entry.permalink && typeof page?.open === "function") {
                page.open(entry.permalink, "_blank", "noopener,noreferrer");
            }
        });
    }
    function openExpirySheetSetupDialog() {
        const storage = getPresetStorage();
        if (!storage) {
            expiryStatusMessage = tr("preset_storage_unavailable");
            expiryStatusIsError = true;
            renderPanel();
            return;
        }
        if (dialog?.open) dialog.close();
        dialog?.remove();
        dialog = node("dialog");
        dialog.id = ID + "-dialog";
        dialog.className = "rmg-dialog";
        dialog.dataset.guidedExpirySetup = "true";
        dialog.style.cssText = "width:min(540px,92vw);max-height:85vh;overflow-y:auto;overflow-x:hidden;border:1px solid var(--rmg-border,#9ca3af);border-radius:14px;padding:18px;background:var(--rmg-bg,#fff);color:var(--rmg-text,#202938);font:13px/1.45 system-ui;";
        syncGuidedTheme(dialog);
        dialog.addEventListener("close", hideFloatingTooltip);
        for (const ev of ["keydown","keyup","keypress"]) {
            dialog.addEventListener(ev, e => e.stopPropagation());
        }
        document.body.append(dialog);

        const cfg = readExpiryConfig(storage);
        const currentToken = cfg.syncToken || generateExpiryToken();

        const title = node("h3", tr("exp_setup_title"));
        title.style.cssText = "margin:0 0 8px;";
        const intro = node("p", tr("exp_setup_intro"));
        intro.style.cssText = "margin:0 0 8px;color:var(--rmg-text-secondary,#334155);";

        const stepsList = node("div");
        stepsList.style.cssText = "padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-surface,#f8fafc);margin-bottom:10px;font-size:12px;";
        for (const key of ["exp_setup_step1","exp_setup_step2","exp_setup_step3","exp_setup_step4"]) {
            const p = node("p", tr(key));
            p.style.cssText = "margin:3px 0;";
            stepsList.append(p);
        }

        const tokenLbl = node("label", tr("exp_token_label"));
        tokenLbl.style.cssText = "display:block;font-weight:600;margin-top:8px;";
        const tokenIn = node("input");
        tokenIn.type = "text";
        tokenIn.value = currentToken;
        tokenIn.dataset.guidedExpToken = "true";
        tokenIn.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:6px 8px;margin-top:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);font:12px monospace;";
        tokenLbl.append(tokenIn);

        const copyStatus = node("p", "");
        copyStatus.setAttribute("role", "status");
        copyStatus.style.cssText = "margin:5px 0 0;font-size:12px;font-weight:600;color:var(--rmg-ok-text,#166534);";

        const copyBtn = button("📋 " + tr("exp_copy_script_btn"), async () => {
            const code = generateAppsScriptTemplate(tokenIn.value.trim());
            try {
                if (page?.navigator?.clipboard?.writeText) {
                    await page.navigator.clipboard.writeText(code);
                } else if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(code);
                }
                copyStatus.textContent = tr("exp_copied_ok");
            } catch (_) {
                copyStatus.textContent = tr("exp_copied_ok");
            }
        });
        copyBtn.dataset.guidedExpCopyBtn = "true";
        copyBtn.style.cssText = "margin-top:8px;padding:7px 11px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:700;";

        const urlLbl = node("label", tr("exp_url_label"));
        urlLbl.style.cssText = "display:block;font-weight:600;margin-top:10px;";
        const urlIn = node("input");
        urlIn.type = "url";
        urlIn.value = cfg.sheetUrl || "";
        urlIn.placeholder = tr("exp_url_placeholder");
        urlIn.dataset.guidedExpUrl = "true";
        urlIn.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:7px 8px;margin-top:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);font:inherit;";
        urlLbl.append(urlIn);

        const daysLbl = node("label", tr("exp_warn_days_label"));
        daysLbl.style.cssText = "display:block;font-weight:600;margin-top:10px;";
        const daysIn = node("input");
        daysIn.type = "number";
        daysIn.min = "1";
        daysIn.max = "180";
        daysIn.value = String(cfg.warnDays);
        daysIn.dataset.guidedExpWarnDays = "true";
        daysIn.style.cssText = "display:block;width:110px;padding:6px 8px;margin-top:4px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:var(--rmg-sm-radius,6px);font:inherit;";
        daysLbl.append(daysIn);

        const presetSyncLbl = node("label");
        presetSyncLbl.style.cssText = "display:flex;gap:7px;align-items:flex-start;font-weight:600;margin-top:12px;cursor:pointer;";
        const presetSyncIn = node("input");
        presetSyncIn.type = "checkbox";
        presetSyncIn.checked = cfg.presetSync;
        presetSyncIn.dataset.guidedExpPresetSync = "true";
        presetSyncIn.style.cssText = "margin-top:2px;";
        presetSyncLbl.append(presetSyncIn, document.createTextNode(tr("preset_sync_label")));
        const presetSyncHint = node("p", tr("preset_sync_hint"));
        presetSyncHint.dataset.guidedExpPresetSyncHint = "true";
        presetSyncHint.style.cssText = "margin:4px 0 0 22px;font-size:12px;color:var(--rmg-text-secondary,#334155);line-height:1.4;";

        const modalStatus = node("p", "");
        modalStatus.setAttribute("role", "status");
        modalStatus.dataset.guidedExpModalStatus = "true";
        modalStatus.style.cssText = "margin:8px 0 0;font-size:12px;font-weight:600;";

        const footer = node("div");
        footer.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;";

        const testSaveBtn = button(tr("exp_test_save_btn"), async () => {
            const url = urlIn.value.trim();
            const token = tokenIn.value.trim();
            const warnDays = Number(daysIn.value) || EXPIRY_WARNING_DAYS;
            if (!isValidExpirySheetUrl(url)) {
                modalStatus.style.color = "var(--rmg-err-text,#991b1b)";
                modalStatus.textContent = tr("exp_invalid_sheet_url");
                return;
            }
            testSaveBtn.disabled = true;
            modalStatus.style.color = "var(--rmg-link,#1e3a8a)";
            modalStatus.textContent = "…";
            try {
                const local = readExpiryEntries(storage);
                const res = await callExpirySheetApi(url, "sync", local, token);
                const merged = mergeRemoteExpiryEntries(local, res.entries);
                writeExpiryEntries(storage, merged);
                writeExpiryConfig(storage, { ...readExpiryConfig(storage), sheetUrl: url, syncToken: token, warnDays, lastSyncAt: new Date().toISOString(), presetSync: presetSyncIn.checked });
                expiryStatusMessage = tr("exp_sync_ok") + " (" + merged.length + ").";
                expiryStatusIsError = false;
                updateTabBadge();
                if (presetSyncIn.checked) {
                    lastPresetFingerprint = null;
                    const ok = await syncPresetsToSheet(false);
                    if (!ok) {
                        modalStatus.style.color = "var(--rmg-err-text,#991b1b)";
                        modalStatus.textContent = presetSyncState.message || tr("exp_network_error");
                        return;
                    }
                }
                renderPanel();
                dialog.close();
            } catch (err) {
                modalStatus.style.color = "var(--rmg-err-text,#991b1b)";
                modalStatus.textContent = tr(err?.message || "exp_network_error");
            } finally {
                testSaveBtn.disabled = false;
            }
        });
        testSaveBtn.dataset.guidedExpTestSaveBtn = "true";
        testSaveBtn.style.cssText = "padding:7px 12px;border:1px solid #15803d;border-radius:var(--rmg-btn-radius,6px);background:#16a34a;color:#fff;cursor:pointer;font-weight:700;";

        const saveOnlyBtn = button(tr("exp_save_settings_btn"), () => {
            const warnDays = Number(daysIn.value) || EXPIRY_WARNING_DAYS;
            const url = urlIn.value.trim();
            if (url && !isValidExpirySheetUrl(url)) {
                modalStatus.style.color = "var(--rmg-err-text,#991b1b)";
                modalStatus.textContent = tr("exp_invalid_sheet_url");
                return;
            }
            writeExpiryConfig(storage, {
                ...readExpiryConfig(storage),
                sheetUrl: url,
                syncToken: tokenIn.value.trim(),
                warnDays,
                lastSyncAt: cfg.lastSyncAt,
                presetSync: presetSyncIn.checked
            });
            if (presetSyncIn.checked) lastPresetFingerprint = null;
            updateTabBadge();
            renderPanel();
            dialog.close();
        });
        saveOnlyBtn.dataset.guidedExpSaveOnlyBtn = "true";
        saveOnlyBtn.style.cssText = "padding:7px 12px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#1e293b);cursor:pointer;font-weight:600;";

        footer.append(testSaveBtn, saveOnlyBtn);
        if (cfg.sheetUrl) {
            const disconnectBtn = button(tr("exp_disconnect_btn"), () => {
                writeExpiryConfig(storage, { ...readExpiryConfig(storage), sheetUrl: "", syncToken: tokenIn.value.trim(), warnDays: Number(daysIn.value) || EXPIRY_WARNING_DAYS, lastSyncAt: null });
                expiryStatusMessage = tr("exp_sheet_not_linked");
                expiryStatusIsError = false;
                updateTabBadge();
                renderPanel();
                dialog.close();
            });
            disconnectBtn.dataset.guidedExpDisconnectBtn = "true";
            disconnectBtn.style.cssText = "padding:7px 11px;border:1px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);cursor:pointer;font-weight:600;";
            footer.append(disconnectBtn);
        }
        footer.append(button(tr("close"), () => dialog.close()));

        dialog.replaceChildren(title, intro, stepsList, tokenLbl, copyBtn, copyStatus, urlLbl, daysLbl, presetSyncLbl, presetSyncHint, modalStatus, footer);
        dialog.showModal();
    }
    function renderExpirySection() {
        const storage = getPresetStorage();
        const cfg = readExpiryConfig(storage);
        const entries = readExpiryEntries(storage);
        const alerts = collectRestrictionExpiryAlerts(entries, cfg.warnDays);
        const pending = entries.filter(e => e.status === "PENDING_SAVE");

        const wrap = node("details");
        wrap.dataset.guidedExpirySection = "true";
        wrap.className = "rmg-accordion";
        wrap.open = panelSectionOpen.expiry || alerts.length > 0 || pending.length > 0;
        wrap.addEventListener("toggle", () => { panelSectionOpen.expiry = wrap.open; });

        const sum = node("summary");
        const titleLeft = node("span");
        titleLeft.style.cssText = "display:inline-flex;align-items:center;";
        titleLeft.append(
            document.createTextNode(tr("exp_section_title") + " (" + entries.length + ")" + (alerts.length ? " ⚠" : "")),
            infoTipBadge("tip_exp_section")
        );
        const caret = node("span", "▾");
        caret.style.cssText = "font-size:11px;color:var(--rmg-muted,#64748b);";
        sum.append(titleLeft, caret);
        const body = node("div");
        body.className = "rmg-accordion-body";
        wrap.append(sum, body);

        if (!storage) {
            body.append(node("p", tr("preset_storage_unavailable")));
            return wrap;
        }

        // Urgent expiration alerts banner
        if (alerts.length) {
            const alertBox = node("div");
            alertBox.setAttribute("role", "alert");
            alertBox.dataset.guidedExpiryAlerts = "true";
            alertBox.style.cssText = "margin:0 0 8px;padding:7px 9px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-size:12px;";
            const at = node("strong", tr("exp_alert_title") + " (" + alerts.length + ")");
            at.style.display = "block";
            alertBox.append(at);
            for (const al of alerts) {
                const row = node("div");
                row.style.cssText = "margin-top:6px;padding-top:6px;border-top:1px solid var(--rmg-warn-border,#fde68a);";
                const badgeText = al.expired
                    ? tr("exp_expired_badge")
                    : (al.daysLeft === 0 ? tr("exp_due_today") : tr("exp_due_days").replace("{n}", String(al.daysLeft)));
                const line = node("p",
                    badgeText + " · " + al.date +
                    (al.entry.streetCity ? " · " + al.entry.streetCity : " · #" + al.entry.segmentId) +
                    (al.entry.note ? " (" + al.entry.note + ")" : ""));
                line.style.cssText = "margin:0 0 4px;font-weight:600;color:" + (al.expired ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-warn-text,#92400e)") + ";";
                const rBtns = node("div");
                rBtns.style.cssText = "display:flex;gap:5px;flex-wrap:wrap;";
                const updBtn = attachTooltip(button("🔄 " + tr("notif_update_btn"), () => {
                    handleNotificationUpdateAction({
                        id: "res:" + al.entry.entryId,
                        kind: "RESTRICTION",
                        calendarId: null,
                        calendarName: al.entry.calendarName || "",
                        title: al.entry.note || al.entry.streetCity || ("#" + al.entry.segmentId),
                        date: al.date,
                        daysLeft: al.daysLeft,
                        expired: al.expired,
                        entries: [al.entry],
                        segmentIds: [al.entry.segmentId],
                        allClusters: [{ zoneIndex: 1, totalZones: 1, entries: [al.entry], segmentIds: [al.entry.segmentId], viewport: computeSegmentsViewport([al.entry]) }]
                    }, 0).catch(() => {});
                }), "tip_notif_update");
                updBtn.dataset.guidedExpUpdateBtn = al.entry.entryId;
                updBtn.style.cssText = "padding:3px 7px;border:1px solid #15803d;border-radius:5px;background:#16a34a;color:#fff;cursor:pointer;font-size:11px;font-weight:700;";
                const gotoBtn = button("📍 " + tr("exp_goto_btn"), () => navigateToExpiryEntry(al.entry));
                gotoBtn.dataset.guidedExpGotoBtn = al.entry.entryId;
                gotoBtn.style.cssText = "padding:3px 7px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:5px;background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:11px;font-weight:600;";
                const doneBtn = button("✓ " + tr("exp_done_btn"), async () => {
                    markExpiryEntryDone(storage, al.entry.entryId);
                    updateTabBadge();
                    renderPanel();
                    if (cfg.sheetUrl) await syncExpirySheet("sync", true);
                });
                doneBtn.dataset.guidedExpDoneBtn = al.entry.entryId;
                doneBtn.style.cssText = "padding:3px 7px;border:1px solid var(--rmg-ok-border,#15803d);border-radius:5px;background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#166534);cursor:pointer;font-size:11px;font-weight:600;";
                const delBtn = button("🗑️", () => {
                    deleteExpiryEntry(storage, al.entry.entryId);
                    updateTabBadge();
                    renderPanel();
                });
                delBtn.dataset.guidedExpDelBtn = al.entry.entryId;
                delBtn.style.cssText = "padding:3px 7px;border:1px solid var(--rmg-err-border,#dc2626);border-radius:5px;background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);cursor:pointer;font-size:11px;";
                rBtns.append(updBtn, gotoBtn, doneBtn, delBtn);
                row.append(line, rBtns);
                alertBox.append(row);
            }
            body.append(alertBox);
        }

        // Pending WME Save queue notice
        if (pending.length) {
            const pBox = node("div");
            pBox.dataset.guidedExpiryPending = "true";
            pBox.style.cssText = "margin:0 0 8px;padding:7px 9px;border:1px solid var(--rmg-info-border,#93c5fd);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;";
            const pt = node("strong", tr("exp_pending_title") + " (" + pending.length + ")");
            pt.style.display = "block";
            const ph = node("p", tr("exp_pending_hint"));
            ph.style.cssText = "margin:3px 0 5px;font-size:11px;";
            pBox.append(pt, ph);
            for (const pe of pending) {
                const pr = node("div");
                pr.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:3px;";
                pr.append(node("span", pe.expirationDate + " · " + (pe.streetCity || "#" + pe.segmentId)));
                const rmBtn = button(tr("exp_delete_btn"), () => {
                    deleteExpiryEntry(storage, pe.entryId);
                    updateTabBadge();
                    renderPanel();
                });
                rmBtn.style.cssText = "padding:2px 6px;border:1px solid var(--rmg-err-border,#dc2626);border-radius:4px;background:var(--rmg-bg,#fff);color:var(--rmg-err-text,#991b1b);cursor:pointer;font-size:11px;";
                pr.append(rmBtn);
                pBox.append(pr);
            }
            body.append(pBox);
        }

        const sheetStatus = node("p", cfg.sheetUrl ? ("✓ " + tr("exp_sheet_linked")) : tr("exp_sheet_not_linked"));
        sheetStatus.style.cssText = "margin:0 0 7px;font-size:11.5px;color:" + (cfg.sheetUrl ? "var(--rmg-ok-text,#166534)" : "var(--rmg-muted,#475569)") + ";font-weight:600;";
        body.append(sheetStatus);

        const btnRow = node("div");
        btnRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";

        const trackBtn = attachTooltip(button("➕ " + tr("exp_track_seg_btn"), () => {
            if (!context || context.overSafe12Selection || !context.segments?.length) {
                expiryStatusMessage = tr("select");
                expiryStatusIsError = true;
                renderPanel();
                return;
            }
            const added = recordPendingExpiriesForSegments(context.segments, null, { status: "ACTIVE" });
            if (added > 0) {
                expiryStatusMessage = tr("exp_tracked_ok") + " (" + added + ").";
                expiryStatusIsError = false;
                if (cfg.sheetUrl) syncExpirySheet("sync", true).catch(() => {});
            } else {
                expiryStatusMessage = tr("exp_track_none");
                expiryStatusIsError = true;
            }
            renderPanel();
        }), "tip_exp_track_seg");
        trackBtn.dataset.guidedExpTrackBtn = "true";
        trackBtn.disabled = !context || context.overSafe12Selection;
        trackBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";

        const setupBtn = attachTooltip(button("📊 " + tr("exp_setup_btn"), openExpirySheetSetupDialog), "tip_exp_setup");
        setupBtn.dataset.guidedExpSetupBtn = "true";
        setupBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-border-strong,#64748b);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-btn-bg,#fff);color:var(--rmg-text,#1e293b);cursor:pointer;font-size:12px;font-weight:600;";
        btnRow.append(trackBtn, setupBtn);

        if (cfg.sheetUrl) {
            const syncBtn = attachTooltip(button("🔄 " + tr("exp_sync_btn"), () => syncExpirySheet("sync", false)), "tip_exp_sync");
            syncBtn.dataset.guidedExpSyncBtn = "true";
            syncBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-ok-border,#15803d);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#166534);cursor:pointer;font-size:12px;font-weight:600;";
            btnRow.append(syncBtn);
        }
        const refreshNotifBtn = button(tr("expiry_refresh_notif_btn"), () => {
            wasPushedFingerprints.clear();
            notifierDismissed = false;
            updateTabBadge();
            expiryStatusMessage = tr("expiry_refresh_notif_done");
            expiryStatusIsError = false;
            showNotifierFeedback(tr("expiry_refresh_notif_done"), false);
            renderPanel();
        });
        refreshNotifBtn.dataset.guidedRefreshNotifs = "true";
        refreshNotifBtn.style.cssText = "padding:6px 9px;border:1px solid var(--rmg-border,#94a3b8);border-radius:var(--rmg-btn-radius,6px);background:var(--rmg-surface-alt,#f8fafc);color:var(--rmg-text,#1e293b);cursor:pointer;font-size:12px;font-weight:600;";
        btnRow.append(refreshNotifBtn);
        body.append(btnRow);

        if (entries.length) {
            const allList = node("details");
            allList.style.cssText = "margin-top:8px;font-size:12px;";
            const allSum = node("summary", tr("exp_all_list") + " (" + entries.length + ")");
            allSum.style.cssText = "cursor:pointer;font-weight:600;color:var(--rmg-text-secondary,#334155);";
            allList.append(allSum);
            for (const item of entries) {
                const p = node("p",
                    item.expirationDate + " · " +
                    (item.streetCity || "#" + item.segmentId) + " · " +
                    (item.status === "DONE" ? tr("exp_status_done") :
                     item.status === "PENDING_SAVE" ? tr("exp_pending_title") : tr("exp_status_active")));
                p.style.cssText = "margin:4px 0 0 8px;color:var(--rmg-muted,#475569);font-size:11.5px;";
                allList.append(p);
            }
            body.append(allList);
        } else {
            const emptyP = node("p", tr("exp_none"));
            emptyP.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--rmg-muted,#64748b);";
            body.append(emptyP);
        }

        if (expiryStatusMessage) {
            const msg = node("p", expiryStatusMessage);
            msg.setAttribute("role", "status");
            msg.dataset.guidedExpiryStatus = "true";
            msg.style.cssText = "margin:6px 0 0;font-size:12px;font-weight:600;color:" +
                (expiryStatusIsError ? "var(--rmg-err-text,#991b1b)" : "var(--rmg-ok-text,#166534)") + ";";
            body.append(msg);
        }
        return wrap;
    }
    function renderPanel() {
        ensureGuidedStyles();
        updateTabBadge();
        const root = pane.querySelector("#"+ID+"-root");
        if (!root) return;
        syncGuidedTheme(root);
        const header = node("h3", "Restriction Manager " + VERSION);
        header.style.cssText = "margin:0 0 6px;";
        root.replaceChildren(header);
        const updateBanner = renderUpdateNoticeBanner();
        if (updateBanner) root.append(updateBanner);
        if (!context) { root.append(node("p",tr("select")),renderPresetSection(),renderCalendarSection(),renderBackupSection(),renderExpirySection()); return; }
        if (context.overSafe12Selection) {
            const box=node("div");
            box.setAttribute("role","alert");
            box.dataset.guidedOverSafe12="true";
            box.style.cssText="margin:10px 0;padding:10px 12px;border:2px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-weight:600;";
            box.append(
                node("p",tr("multi_selected")+": "+context.selectedCount+" (max "+MAX_DRAFT_TIME_FRAMES+")"),
                node("p",tr("multi_over_safe12"))
            );
            root.append(box,renderPresetSection(),renderCalendarSection(),renderBackupSection(),renderExpirySection());
            return;
        }
        if (context.isMultiSegment) {
            const segs=context.segments.map(e=>e.segment);
            const notice=inspectMultiExistingRestrictionNotice(segs);
            const totalExisting=notice.unknown?tr("unknown"):notice.totalCount;
            const countryText=context.multiCountryMismatch?tr("unknown"):(context.country?.name||tr("unknown"));
            root.append(node("p",tr("multi_selected")+": "+context.selectedCount+
                " · "+tr("country")+": "+countryText+" · "+tr("observed")+": "+totalExisting));
            if (context.multiCountryMismatch) {
                const warn=node("p",tr("multi_country_mismatch"));
                warn.style.cssText="margin:6px 0;padding:8px 10px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-size:12px;";
                root.append(warn);
            }
            const commonDirs=availableDirectionsForSegments(segs);
            if (!commonDirs.length) {
                const dirWarn=node("p",tr("multi_no_common_direction"));
                dirWarn.setAttribute("role","alert");
                dirWarn.dataset.guidedNoCommonDir="true";
                dirWarn.style.cssText="margin:8px 0;padding:8px 10px;border:2px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);font-weight:600;font-size:12px;";
                root.append(dirWarn);
            }
            const existingAlert=renderMultiExistingAlert(segs);
            if(existingAlert)root.append(existingAlert);
            const ctaRow=node("div");
            ctaRow.style.cssText="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;";
            const launch=attachTooltip(button(tr("launch")+" ("+context.selectedCount+" "+tr("multi_launch_suffix")+")",openWizard,"primary"),"tip_launch");
            launch.dataset.guidedMultiLaunch="true";
            launch.disabled=!commonDirs.length;
            ctaRow.append(launch);
            const editableCount=segs.reduce((sum,s)=>sum+(Array.isArray(s?.restrictions)?s.restrictions.filter(canDeleteExistingRestrictionInWizard).length:0),0);
            if(editableCount>0){
                const delAllBtn=button(tr("multi_delete_btn")+" ("+editableCount+")",openMultiDeletePreview,"danger");
                delAllBtn.dataset.guidedMultiDeleteBtn="true";
                delAllBtn.style.fontSize="12.5px";
                ctaRow.append(delAllBtn);
            }
            root.append(ctaRow);
            root.append(renderMultiExistingSummary(segs,false));
            root.append(renderPresetSection(),renderCalendarSection(),renderBackupSection(),renderExpirySection());
            return;
        }
        const count=Array.isArray(context.segment.restrictions)?context.segment.restrictions.length:tr("unknown");
        root.append(node("p",tr("country")+": "+(context.country?.name || tr("unknown"))+" · "+tr("observed")+": "+count));
        const existingAlert=renderExistingAlert(context.segment);
        if(existingAlert)root.append(existingAlert);
        const launch=attachTooltip(button(tr(launchButtonLabelKey(context.segment)),openWizard,"primary"),"tip_launch");
        launch.disabled=!availableDirections(context.segment).length;
        root.append(launch);
        root.append(renderExistingRestrictionList(context.segment,true));
        root.append(renderPresetSection(),renderCalendarSection(),renderBackupSection(),renderExpirySection());
    }
    let lastKey="";
    async function refresh() {
        if (refreshing || document.hidden) return;
        refreshing=true;
        try {
            const l=await sdk.Settings.getLocale();
            const candidate=String(l?.localeCode || "en").toLowerCase().split(/[-_]/)[0];
            lang=LANGS.includes(candidate)?candidate:"en";
            context=await readContext(sdk,page);
            const injected=placeNative();
            const canEditNative=nativeEditActionAvailable();
            const key=context?.overSafe12Selection?
                JSON.stringify([lang,"OVER_SAFE12",context.selectedIds,injected]):
                context?.isMultiSegment?
                    JSON.stringify([lang,"MULTI",context.selectedIds,context.country,context.multiCountryMismatch,
                        context.segments.map(e=>[e.segment.id,e.access,e.isTollSegment,e.roadTollFlags??null]),
                        availableDirectionsForSegments(context.segments.map(e=>e.segment)),
                        multiRestrictionSnapshot(context.segments.map(e=>e.segment),true),injected,canEditNative]):
                    JSON.stringify([lang,context?.segment?.id,context?.country,context?.access,
                        context?.isTollSegment,context?.roadTollFlags??null,availableDirections(context?.segment),
                        restrictionSnapshot(context?.segment,true),injected,canEditNative]);
            if (key!==lastKey) { lastKey=key; renderPanel(); }
        } catch (err) {
            console.warn("[Restriction Manager] Refresh error:", err?.message || "Unavailable");
            context=null; removeNative(); if(lastKey!=="error"){lastKey="error";renderPanel();}
        }
        finally { refreshing=false; }
    }
    function renderControlledApplyBox(container,{plan,segment,access,isTollSegment=null,roadTollFlags=null,baselineSnapshot,buttonLabelKey,checkFresh,calendarName="",onAppliedPending=null}) {
        container.replaceChildren();
        container.dataset.guidedApplyBox="true";
        const gate=evaluateControlledWriteGate(plan,segment,access,{pageWindow:page,isTollSegment,roadTollFlags});
        const heading=node("h4",tr("write_box_title"));
        heading.style.cssText="margin:0 0 8px;";
        container.append(heading);
        if(!gate.allowed){
            container.style.cssText="margin-top:12px;padding:10px 12px;border:1px solid var(--rmg-warn-border,#d97706);"+
                "border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);";
            container.append(node("p",tr("write_blocked_intro")));
            const list=node("ul");
            list.style.cssText="padding-left:20px;margin:6px 0;";
            for(const reason of gate.blockers)list.append(node("li",tr(reason)));
            container.append(list);
            return;
        }
        container.style.cssText="margin-top:12px;padding:12px;border:2px solid var(--rmg-ok-border,#16a34a);"+
            "border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#14532d);";
        container.append(node("p",tr("write_ready_intro")));
        if(gate.usesInternalMotorPreservation){
            const motoNote=node("p",tr("motor_preserve_notice"));
            motoNote.dataset.guidedMotorPreserveNotice="true";
            motoNote.style.cssText="margin:6px 0;padding:7px 9px;border-left:3px solid var(--rmg-info-border,#2563eb);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
            container.append(motoNote);
        }
        const confirmLabel=node("label");
        confirmLabel.style.cssText="display:flex;align-items:start;gap:8px;margin:10px 0;font-weight:600;cursor:pointer;";
        const confirm=node("input");
        confirm.type="checkbox";
        confirm.dataset.guidedWriteConfirm="true";
        confirmLabel.append(confirm,document.createTextNode(tr("write_confirm_label")));
        const statusBox=node("div");
        statusBox.dataset.guidedWriteResult="true";
        statusBox.setAttribute("role","status");
        statusBox.style.marginTop="10px";
        let applied=false;
        const applyBtn=button(tr(buttonLabelKey||"write_apply_btn"),async()=>{
            if(!confirm.checked||applied)return;
            applyBtn.disabled=true;
            confirm.disabled=true;
            statusBox.replaceChildren(node("p",tr("write_applying")));
            const outcome=await executeControlledSegmentWrite(
                sdk,page,segment.id,plan.candidateRestrictions,baselineSnapshot,
                {plan,access,isTollSegment,roadTollFlags,checkFresh,internalMotorSpecs:plan.internalMotorSpecs}
            );
            if(outcome.status==="APPLIED_PENDING"){
                applied=true;
                const segMeta=context?.segments?.find(e=>e?.segment?.id===segment.id);
                const recorded=recordPendingExpiriesForSegments(
                    [{segment,country:segMeta?.country??context?.country??null,streetCity:segMeta?.streetCity||""}],
                    plan.candidateRestrictions,
                    {status:"PENDING_SAVE",calendarName}
                );
                const okBox=node("div");
                okBox.dataset.guidedWriteOutcome="APPLIED_PENDING";
                okBox.style.cssText="padding:10px;border:2px solid var(--rmg-ok-border,#15803d);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-ok-bg-strong,#dcfce7);color:var(--rmg-ok-text,#14532d);";
                const okTitle=node("strong",tr("write_success_title"));
                okTitle.style.display="block";
                okBox.append(okTitle,node("p",tr("write_success_body")));
                if(typeof onAppliedPending==="function"){
                    try{onAppliedPending(okBox);}catch(_){}
                }
                statusBox.replaceChildren(okBox);
                if(recorded>0)renderPanel();
                refresh().catch(()=>{});
                return;
            }
            if(outcome.status==="ABORTED"){
                const warnBox=node("div");
                warnBox.dataset.guidedWriteOutcome="ABORTED";
                warnBox.setAttribute("role","alert");
                warnBox.style.cssText="padding:10px;border:2px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-weight:600;";
                warnBox.append(node("p",tr("write_aborted")+": "+tr(outcome.reason)));
                statusBox.replaceChildren(warnBox);
                refresh().catch(()=>{});
                return;
            }
            const errBox=node("div");
            errBox.dataset.guidedWriteOutcome=outcome.status;
            errBox.setAttribute("role","alert");
            errBox.style.cssText="padding:10px;border:2px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);font-weight:600;";
            errBox.append(node("p",tr(outcome.status==="ROLLED_BACK"?"write_rolled_back":"write_manual_undo")));
            statusBox.replaceChildren(errBox);
            refresh().catch(()=>{});
        });
        applyBtn.dataset.guidedApplyBtn="true";
        applyBtn.disabled=true;
        applyBtn.style.cssText="padding:9px 14px;border:1px solid #15803d;border-radius:var(--rmg-btn-radius,6px);background:#16a34a;color:#fff;cursor:pointer;font-weight:700;";
        confirm.addEventListener("change",()=>{
            if(!applied)applyBtn.disabled=!confirm.checked;
        });
        container.append(confirmLabel,applyBtn,statusBox);
    }
    function renderControlledBatchApplyBox(container,{batchPlan,segmentEntries,baselineSnapshots,checkFresh,calendarName="",buttonLabelKey="multi_apply_btn",buttonVariant="success",onAppliedPending=null}) {
        container.replaceChildren();
        container.dataset.guidedApplyBox="true";
        container.dataset.guidedBatchApplyBox="true";
        const gate=evaluateControlledBatchWriteGate(batchPlan,segmentEntries,{pageWindow:page});
        const heading=node("h4",tr("write_box_title"));
        heading.style.cssText="margin:0 0 8px;";
        container.append(heading);
        if(!gate.allowed){
            container.style.cssText="margin-top:12px;padding:10px 12px;border:1px solid var(--rmg-warn-border,#d97706);"+
                "border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);";
            container.append(node("p",tr("write_blocked_intro")));
            const list=node("ul");
            list.style.cssText="padding-left:20px;margin:6px 0;";
            for(const reason of gate.blockers)list.append(node("li",tr(reason)));
            container.append(list);
            return;
        }
        container.style.cssText="margin-top:12px;padding:12px;border:2px solid var(--rmg-ok-border,#16a34a);"+
            "border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#14532d);";
        container.append(node("p",tr("write_ready_intro")));
        if(gate.usesInternalMotorPreservation){
            const motoNote=node("p",tr("motor_preserve_notice"));
            motoNote.dataset.guidedMotorPreserveNotice="true";
            motoNote.style.cssText="margin:6px 0;padding:7px 9px;border-left:3px solid var(--rmg-info-border,#2563eb);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
            container.append(motoNote);
        }
        const confirmLabel=node("label");
        confirmLabel.style.cssText="display:flex;align-items:start;gap:8px;margin:10px 0;font-weight:600;cursor:pointer;";
        const confirm=node("input");
        confirm.type="checkbox";
        confirm.dataset.guidedWriteConfirm="true";
        confirmLabel.append(confirm,document.createTextNode(tr("write_confirm_label")));
        const statusBox=node("div");
        statusBox.dataset.guidedWriteResult="true";
        statusBox.setAttribute("role","status");
        statusBox.style.marginTop="10px";
        let applied=false;
        const applyBtn=button(tr(buttonLabelKey)+" ("+segmentEntries.length+")",async()=>{
            if(!confirm.checked||applied)return;
            applyBtn.disabled=true;
            confirm.disabled=true;
            statusBox.replaceChildren(node("p",tr("write_applying")));
            const tasks=segmentEntries.map((entry,idx)=>{
                const sp=batchPlan.segmentPlans[idx];
                return {
                    segmentId:entry.segment.id,
                    expectedRestrictions:sp.plan.candidateRestrictions,
                    baselineSnapshot:baselineSnapshots[idx],
                    plan:sp.plan,
                    access:entry.access,
                    isTollSegment:entry.isTollSegment,
                    roadTollFlags:entry.roadTollFlags,
                    internalMotorSpecs:sp.plan.internalMotorSpecs
                };
            });
            const outcome=await executeControlledBatchWrite(sdk,page,tasks,{batchPlan,checkFresh});
            if(outcome.status==="APPLIED_PENDING"){
                applied=true;
                const bySegId=new Map(tasks.map(t=>[t.segmentId,t.expectedRestrictions]));
                const recorded=recordPendingExpiriesForSegments(segmentEntries,bySegId,{status:"PENDING_SAVE",calendarName});
                const okBox=node("div");
                okBox.dataset.guidedWriteOutcome="APPLIED_PENDING";
                okBox.style.cssText="padding:10px;border:2px solid var(--rmg-ok-border,#15803d);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-ok-bg-strong,#dcfce7);color:var(--rmg-ok-text,#14532d);";
                const okTitle=node("strong",tr("multi_write_success_title")+" ("+outcome.appliedCount+")");
                okTitle.style.display="block";
                okBox.append(okTitle,node("p",tr("multi_write_success_body")));
                if(typeof onAppliedPending==="function"){
                    try{onAppliedPending(okBox);}catch(_){}
                }
                statusBox.replaceChildren(okBox);
                if(recorded>0)renderPanel();
                refresh().catch(()=>{});
                return;
            }
            if(outcome.status==="ABORTED"){
                const warnBox=node("div");
                warnBox.dataset.guidedWriteOutcome="ABORTED";
                warnBox.setAttribute("role","alert");
                warnBox.style.cssText="padding:10px;border:2px solid var(--rmg-warn-border,#d97706);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-weight:600;";
                warnBox.append(node("p",tr("write_aborted")+": "+tr(outcome.reason)));
                statusBox.replaceChildren(warnBox);
                refresh().catch(()=>{});
                return;
            }
            const errBox=node("div");
            errBox.dataset.guidedWriteOutcome=outcome.status;
            errBox.setAttribute("role","alert");
            errBox.style.cssText="padding:10px;border:2px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);font-weight:600;";
            errBox.append(node("p",tr(outcome.status==="ROLLED_BACK_ALL"?
                "multi_write_rolled_back_all":"multi_write_partial_manual_undo")));
            statusBox.replaceChildren(errBox);
            refresh().catch(()=>{});
        },buttonVariant);
        applyBtn.dataset.guidedApplyBtn="true";
        applyBtn.disabled=true;
        confirm.addEventListener("change",()=>{
            if(!applied)applyBtn.disabled=!confirm.checked;
        });
        container.append(confirmLabel,applyBtn,statusBox);
    }
    function autoEngineChecksForSegment(segment,excludeIndex=null){
        const rows=segment?.restrictions;
        if(!Array.isArray(rows)||!rows.length)return null;
        const hasMoto=rows.some((r,idx)=>idx+1!==excludeIndex&&
            inspectNativeVehicleRules(r).rows.some(rule=>rule.types.includes("MOTORCYCLE")));
        if(!hasMoto)return null;
        try{return captureInternalMotorPreservation(page,segment);}catch(_){return null;}
    }
    async function openDeletePreview(targetIndex) {
        let current;
        try { current=await readContext(sdk,page); } catch (_) {return;}
        if (!current) return;
        if (dialog?.open) dialog.close();
        dialog?.remove();
        dialog=node("dialog"); dialog.id=ID+"-dialog";
        dialog.className="rmg-dialog";
        dialog.style.cssText="width:min(480px,90vw);max-height:85vh;overflow:auto;border:1px solid var(--rmg-border,#9ca3af);border-radius:14px;padding:20px;background:var(--rmg-bg,#fff);color:var(--rmg-text,#202938);font:14px/1.5 system-ui;";
        syncGuidedTheme(dialog);
        for(const eventType of ["keydown","keyup","keypress"]){
            dialog.addEventListener(eventType,event=>event.stopPropagation());
        }
        document.body.append(dialog);
        const baselineSnapshot=restrictionSnapshot(current.segment,true);
        const checkDeleteContext=async()=>{
            let fresh;
            try{fresh=await readContext(sdk,page);}catch(_){}
            if(!fresh||fresh.segment.id!==current.segment.id||
               JSON.stringify(fresh.access)!==JSON.stringify(current.access)||
               restrictionSnapshot(fresh.segment,true)!==baselineSnapshot){
                return {reason:"inspection_changed"};
            }
            return {fresh};
        };
        const targetRow=current.segment?.restrictions?.[targetIndex-1];
        if(!canDeleteExistingRestrictionInWizard(targetRow)){
            dialog.replaceChildren(
                node("h2",tr("delete_preview_title")),
                node("p",tr("edit_target_not_editable")),
                button(tr("close"),()=>dialog.close())
            );
            dialog.showModal();
            return;
        }
        const planBox=node("div");
        planBox.dataset.guidedDeletePlan="true";
        planBox.style.cssText="margin-top:10px;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:var(--rmg-sm-radius,6px);background:var(--rmg-surface,#fff);";
        const applyBox=node("section");
        const initialEngineChecks=autoEngineChecksForSegment(current.segment,targetIndex);
        const renderDeletePlan=(engineChecks=initialEngineChecks)=>{
            planBox.replaceChildren(node("h5",tr("plan_title")));
            const plan=buildExistingActionPlan("DELETE",targetIndex,current.segment,null,{
                access:current.access,engineChecks,preserveMotorsWithInternal:true
            });
            const summaryLine=node("p",tr(plan.status==="CANDIDATE_COMPLETE"?"delete_plan_complete":"plan_blocked"));
            summaryLine.style.cssText="font-weight:600;color:"+
                (plan.status==="CANDIDATE_COMPLETE"?"var(--rmg-ok-text,#17603c)":"var(--rmg-err-text,#991b1b)")+";";
            planBox.append(summaryLine);
            if(Array.isArray(plan.retained)&&plan.retained.length){
                const list=node("ul");
                list.style.cssText="padding-left:20px;margin:6px 0;";
                for(const row of plan.retained){
                    const state=row.status==="CANDIDATE_READY"?
                        tr(row.requiresInternalMotorPreservation?"motor_preserve_ready":"plan_row_ready"):
                        tr("plan_row_blocked")+": "+row.blockers.map(tr).join("; ");
                    list.append(node("li",tr("existing_rule")+" "+row.index+" · "+state));
                }
                planBox.append(list);
            }
            if(plan.status!=="CANDIDATE_COMPLETE"&&plan.blockers.length){
                const reasons=node("ul");
                reasons.style.cssText="padding-left:20px;margin:6px 0;color:var(--rmg-err-text,#991b1b);";
                for(const reason of plan.blockers)reasons.append(node("li",tr(reason)));
                planBox.append(reasons);
            }
            if(plan.safe12){
                planBox.append(node("p",tr("budget_total")+": "+
                    plan.safe12.restrictions+" / "+plan.safe12.timeFrames+" (max "+MAX_DRAFT_TIME_FRAMES+")"));
            }
            renderControlledApplyBox(applyBox,{
                plan,segment:current.segment,access:current.access,
                isTollSegment:current.isTollSegment,roadTollFlags:current.roadTollFlags,
                baselineSnapshot,buttonLabelKey:"write_apply_delete_btn",checkFresh:checkDeleteContext
            });
        };
        const removing=node("p",tr("delete_preview_removing")+": "+tr("existing_rule")+" "+targetIndex);
        removing.style.cssText="padding:8px 10px;border:2px solid var(--rmg-err-border,#dc2626);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);font-weight:700;";
        const otherIndices=(current.segment.restrictions||[]).map((_,i)=>i+1).filter(i=>i!==targetIndex);
        const remainingNote=node("p",otherIndices.length?
            tr("delete_preview_remaining")+": "+otherIndices.map(i=>tr("existing_rule")+" "+i).join(", "):
            tr("delete_preview_none_left"));
        const footer=node("div");
        footer.style.cssText="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;";
        footer.append(button(tr("close"),()=>dialog.close()));
        if(nativeEditActionAvailable()){
            footer.append(button(tr("edit_or_delete_native"),openNativeEditRestrictions));
        }else{
            const hint=node("p",tr("edit_native_switch_tab"));
            hint.style.cssText="font-size:12px;color:var(--rmg-muted,#475569);margin:8px 0 0;";
            footer.append(hint);
        }
        renderDeletePlan();
        dialog.replaceChildren(
            node("h2",tr("delete_preview_title")),
            node("p",tr("country")+": "+(current.country?.name||tr("unknown"))),
            node("p",tr("mode_readonly_note")),
            node("h4",tr("before_after_before")),
            renderExistingRestrictionList(current.segment,false,{allowGuidedActions:false}),
            node("h4",tr("before_after_after")),
            removing,remainingNote,planBox,applyBox,footer
        );
        dialog.showModal();
    }
    async function openMultiDeletePreview() {
        let current;
        try { current=await readContext(sdk,page); } catch (_) {return;}
        if (!current || !current.isMultiSegment || current.overSafe12Selection) return;
        if (dialog?.open) dialog.close();
        dialog?.remove();
        dialog=node("dialog"); dialog.id=ID+"-dialog";
        dialog.className="rmg-dialog";
        dialog.dataset.guidedMultiDeleteDialog="true";
        dialog.style.cssText="width:min(520px,92vw);max-height:85vh;overflow-y:auto;overflow-x:hidden;border:1px solid var(--rmg-border,#9ca3af);border-radius:14px;padding:20px;background:var(--rmg-bg,#fff);color:var(--rmg-text,#202938);font:14px/1.5 system-ui;";
        syncGuidedTheme(dialog);
        dialog.addEventListener("close",hideFloatingTooltip);
        for(const eventType of ["keydown","keyup","keypress"]){
            dialog.addEventListener(eventType,event=>event.stopPropagation());
        }
        document.body.append(dialog);
        const batchPlan=buildMultiSegmentDeletePlan(current.segments,{pageWindow:page});
        const affectedEntries=batchPlan.affectedEntries;
        const baselineSnapshots=affectedEntries.map(e=>restrictionSnapshot(e.segment,true));
        const expectedIds=current.segments.map(e=>String(e.segment.id));
        const allBaselines=current.segments.map(e=>restrictionSnapshot(e.segment,true));
        const checkFresh=async()=>{
            let fresh;
            try{fresh=await readContext(sdk,page);}catch(_){}
            if(!fresh||!fresh.isMultiSegment||fresh.segments.length!==expectedIds.length)return {reason:"inspection_changed"};
            for(let i=0;i<expectedIds.length;i++){
                if(String(fresh.segments[i].segment.id)!==expectedIds[i]||
                   JSON.stringify(fresh.segments[i].access)!==JSON.stringify(current.segments[i].access)||
                   restrictionSnapshot(fresh.segments[i].segment,true)!==allBaselines[i]){
                    return {reason:"inspection_changed"};
                }
            }
            return {fresh};
        };
        const summaryBox=node("div");
        summaryBox.dataset.guidedMultiDeleteSummary="true";
        summaryBox.style.cssText="margin:10px 0;padding:10px 12px;border:1px solid var(--rmg-err-border,#fca5a5);border-radius:var(--rmg-panel-radius,8px);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);";
        summaryBox.append(
            node("p",tr("multi_delete_summary_removed")+": "+batchPlan.totalRemoved),
            node("p",tr("multi_delete_summary_kept")+": "+batchPlan.totalKept)
        );
        const list=node("ul");
        list.style.cssText="margin:8px 0;padding-left:20px;font-size:13px;";
        for(const sp of batchPlan.allSegmentPlans){
            const statusText=sp.plan.blockers.length?
                " · "+sp.plan.blockers.map(tr).join("; "):
                " · "+tr("multi_delete_seg_line")+": "+sp.removedCount+
                (sp.keptCount?" · "+tr("multi_delete_summary_kept")+": "+sp.keptCount:"");
            list.append(node("li","#"+sp.segmentId+statusText));
        }
        const applyBox=node("section");
        if(affectedEntries.length>0){
            renderControlledBatchApplyBox(applyBox,{
                batchPlan,
                segmentEntries:affectedEntries,
                baselineSnapshots,
                checkFresh,
                buttonLabelKey:"multi_delete_apply_btn",
                buttonVariant:"danger"
            });
        }else{
            const emptyP=node("p",tr("multi_delete_none_editable"));
            emptyP.setAttribute("role","alert");
            emptyP.style.cssText="color:var(--rmg-warn-text,#92400e);font-weight:600;";
            applyBox.append(emptyP);
        }
        const footer=node("div");
        footer.style.cssText="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;";
        footer.append(button(tr("close"),()=>dialog.close()));
        dialog.replaceChildren(
            node("h2",tr("multi_delete_title")),
            node("p",tr("multi_delete_intro")),
            summaryBox,
            list,
            applyBox,
            footer
        );
        dialog.showModal();
    }
    async function openWizard(wizardOptions=null) {
        const opts=wizardOptions&&typeof wizardOptions==="object"&&!("isTrusted" in wizardOptions)?wizardOptions:{};
        let current;
        try { current=await readContext(sdk,page); } catch (_) {return;}
        if (!current || current.overSafe12Selection) return;
        const isMulti=Boolean(current.isMultiSegment);
        const currentSegments=()=>isMulti?current.segments.map(e=>e.segment):[current.segment];
        const currentDirs=ctx=>{
            const c=ctx||current;
            return c.isMultiSegment?availableDirectionsForSegments(c.segments.map(e=>e.segment)):availableDirections(c.segment);
        };
        const initialDirs=currentDirs(current);
        if (!initialDirs.length) return;
        const actionMode=!isMulti&&(opts.mode==="EDIT"||opts.mode==="DELETE_AND_RECREATE")?opts.mode:"CREATE";
        const targetIndex=actionMode!=="CREATE"&&Number.isSafeInteger(opts.targetIndex)?opts.targetIndex:null;
        if (dialog?.open) dialog.close();
        dialog?.remove();
        dialog=node("dialog"); dialog.id=ID+"-dialog";
        dialog.className="rmg-dialog";
        dialog.style.cssText="width:min(500px,92vw);max-height:85vh;overflow-y:auto;overflow-x:hidden;border:1px solid var(--rmg-border,#9ca3af);border-radius:14px;padding:20px;background:var(--rmg-bg,#fff);color:var(--rmg-text,#202938);font:14px/1.5 system-ui;";
        syncGuidedTheme(dialog);
        dialog.addEventListener("close",hideFloatingTooltip);
        for(const eventType of ["keydown","keyup","keypress"]){
            // Keep keyboard input (including numpad digits/arrows) inside the
            // modal wizard so WME map panning/shortcuts cannot hijack typing.
            dialog.addEventListener(eventType,event=>event.stopPropagation());
        }
        document.body.append(dialog);
        let step=0;
        const baselineSnapshot=restrictionSnapshot(current.segment,true);
        const baselineSnapshots=isMulti?current.segments.map(e=>restrictionSnapshot(e.segment,true)):[baselineSnapshot];
        const baselineMultiSnapshot=isMulti?multiRestrictionSnapshot(currentSegments(),true):baselineSnapshot;
        const draft={direction:availableDirections(current.segment).at(-1),scope:"segment",lane:"lane_none",restrictionType:"BLOCKED",vehicleTypes:[],description:""};
        if(isMulti)draft.direction=initialDirs.at(-1);
        const vehicleRules=Object.create(null);
        const motorDraft={enabled:false,conditions:[]};
        const redSchedule={
            startDate:"",endDate:"",weekdays:[...WEEKDAYS],allDay:true,
            slots:[{fromTime:"08:00",toTime:"18:00"}]
        };
        const cloneSchedule=src=>({
            startDate:src.startDate||"",
            endDate:src.endDate||"",
            weekdays:[...src.weekdays],
            allDay:Boolean(src.allDay),
            slots:src.slots.map(s=>({fromTime:s.fromTime,toTime:s.toTime}))
        });
        const directionalSchedules={
            enabled:false,
            fwd:cloneSchedule(redSchedule),
            rev:cloneSchedule(redSchedule)
        };
        let selectedSavedCalendarId="";
        const activeSavedCalendarFrames=()=>{
            if(!selectedSavedCalendarId)return null;
            const cal=readLocalCalendar(getPresetStorage(),selectedSavedCalendarId);
            if(!cal)return null;
            try{return expandCalendarFrames(cal);}catch(_){return null;}
        };
        const activeDirectionalSchedules=()=>
            !selectedSavedCalendarId&&draft.direction==="BOTH"&&directionalSchedules.enabled?directionalSchedules:null;
        const plateAllowed=isMulti?
            isLicensePlateAllowedForEntries(current.segments):
            isLicensePlateCountry(current.country);
        let preservedMotorSpec=null;
        let preservedVehicleTypes=[];
        if(targetIndex!==null){
            const targetRow=current.segment?.restrictions?.[targetIndex-1];
            if(!canDeleteExistingRestrictionInWizard(targetRow)){
                dialog.replaceChildren(
                    node("p",tr("edit_target_not_editable")),
                    button(tr("close"),()=>dialog.close())
                );
                dialog.showModal();
                return;
            }
            if(actionMode==="EDIT"){
                const targetMotorChecks=autoEngineChecksForSegment(current.segment);
                const pre=preloadExistingRestrictionToWizard(
                    targetRow,current.segment,current.permits,
                    {engineCheck:targetMotorChecks?.get(targetIndex)??null,
                        preserveMotorsWithInternal:true,decodeMotorsForEdit:true,
                        country:current.country??null,plateAllowed}
                );
                if(!pre.editableInWizard||!pre.preloaded){
                    dialog.replaceChildren(
                        node("p",tr("edit_guided_unavailable")+": "+pre.blockers.map(tr).join("; ")),
                        button(tr("close"),()=>dialog.close())
                    );
                    dialog.showModal();
                    return;
                }
                Object.assign(draft,pre.preloaded.draft);
                for(const [k,v] of Object.entries(pre.preloaded.vehicleRules)){
                    vehicleRules[k]={...v,permitIds:[...v.permitIds]};
                }
                motorDraft.enabled=pre.preloaded.motorDraft.enabled;
                motorDraft.conditions=pre.preloaded.motorDraft.conditions.map(c=>({...c}));
                redSchedule.startDate=pre.preloaded.redSchedule.startDate;
                redSchedule.endDate=pre.preloaded.redSchedule.endDate;
                redSchedule.weekdays=[...pre.preloaded.redSchedule.weekdays];
                redSchedule.allDay=pre.preloaded.redSchedule.allDay;
                redSchedule.slots=pre.preloaded.redSchedule.slots.map(s=>({...s}));
                directionalSchedules.fwd=cloneSchedule(redSchedule);
                directionalSchedules.rev=cloneSchedule(redSchedule);
                preservedMotorSpec=pre.preloaded.preservedMotorSpec||null;
                preservedVehicleTypes=Array.isArray(pre.preloaded.preservedVehicleTypes)?
                    [...pre.preloaded.preservedVehicleTypes]:[];
                if(Number.isSafeInteger(opts.initialStep)&&[0,1,2,3,4,5,6,7].includes(opts.initialStep)){
                    step=opts.initialStep;
                }
            }
        }
        const activeSavedCalendarName=()=>{
            if(!selectedSavedCalendarId)return "";
            return readLocalCalendar(getPresetStorage(),selectedSavedCalendarId)?.name||"";
        };
        const wizardNextZoneOpts=typeof opts.onNextZone==="function"?{
            onAppliedPending:okBox=>{
                const nextWrap=node("div");
                nextWrap.style.cssText="margin-top:8px;padding-top:8px;border-top:1px solid var(--rmg-ok-border,#86efac);";
                nextWrap.append(node("p",tr("notif_next_zone_prompt")+(opts.nextZoneLabel?" "+opts.nextZoneLabel:"")));
                const nextBtn=button("▶ "+tr("notif_next_zone_btn")+(opts.nextZoneLabel?" ("+opts.nextZoneLabel+")":""),()=>{
                    dialog.close();
                    opts.onNextZone();
                });
                nextBtn.dataset.guidedNextZoneBtn="true";
                nextBtn.style.cssText="padding:7px 12px;border:1px solid var(--rmg-accent,#1d4ed8);border-radius:6px;background:var(--rmg-accent,#2563eb);color:var(--rmg-on-accent,#fff);cursor:pointer;font-weight:700;";
                nextWrap.append(nextBtn);
                okBox.append(nextWrap);
            }
        }:{};
        const activeReplacementMotorSpec=()=>{
            if(!preservedMotorSpec||actionMode!=="EDIT")return null;
            if(draft.restrictionType!=="BLOCKED"||motorDraft.enabled)return null;
            const currentTypes=selectedVehicleTypes(draft.vehicleTypes);
            if(currentTypes.length!==preservedVehicleTypes.length)return null;
            if(!preservedVehicleTypes.every(t=>currentTypes.includes(t)))return null;
            return preservedMotorSpec;
        };
        const remainingSegmentFor=seg=>{
            if(targetIndex===null||!Array.isArray(seg?.restrictions))return seg;
            return {...seg,restrictions:seg.restrictions.filter((_,idx)=>idx!==targetIndex-1)};
        };
        const emptyRule=()=>({
            requiresPass:false,requiresOccupancy:false,requiresPlate:false,
            permitIds:[],minPassengers:null,licensePlateRule:null
        });
        let radioGroupSeq=0;
        const options = (keys,value,onChange,groupName="") => {
            const box=node("div");
            const radioName=ID+"-choice-"+(groupName||String(++radioGroupSeq));
            for(const k of keys) {
                const label=node("label"),input=node("input");
                input.type="radio";input.name=radioName;input.value=k;input.checked=k===value;
                input.addEventListener("change",()=>{onChange(k);render();});
                const colors = keys===RESTRICTION_TYPES ? RESTRICTION_COLORS[k] : null;
                if (colors) {
                    const selected=input.checked;
                    label.dataset.restrictionType=k;
                    const kindVar={BLOCKED:"red",ALLOWED:"green",TOLL:"blue"}[k]||"blue";
                    label.dataset.rmgKind=kindVar;
                    label.style.cssText="display:flex;align-items:center;gap:9px;margin:6px 0;padding:10px 12px;"+
                        "border:2px solid "+(selected?"var(--rmg-kind-"+kindVar+"-border,"+colors.border+")":"transparent")+";border-radius:var(--rmg-panel-radius,8px);"+
                        "background:"+(selected?"var(--rmg-kind-"+kindVar+"-active,"+colors.active+")":"var(--rmg-kind-"+kindVar+"-bg,"+colors.background+")")+";"+
                        "color:var(--rmg-kind-"+kindVar+"-text,#1e293b);font-weight:600;cursor:pointer;";
                    input.style.accentColor=colors.border;
                    input.style.margin="0";
                    input.style.flexShrink="0";
                } else {
                    label.style.cssText="display:flex;align-items:center;gap:8px;padding:6px 0;cursor:pointer;";
                    input.style.accentColor="#2563eb";
                    input.style.margin="0";
                }
                label.append(input,document.createTextNode(tr(k)));box.append(label);
            }
            return box;
        };
        function isAdvancedValid(){
            try {
                if(draft.restrictionType==="ALLOWED")
                    normalizeVehicleRules(draft.vehicleTypes,vehicleRules,current.permits);
                else if(draft.restrictionType==="BLOCKED")
                    normalizeMotorDraft(motorDraft,draft.vehicleTypes.includes("MOTORCYCLE"));
                else return false;
                return true;
            }catch(_){return false;}
        }
        function isScheduleValid(){
            if(selectedSavedCalendarId){
                const frames=activeSavedCalendarFrames();
                return Array.isArray(frames)&&frames.length>0&&frames.length<=MAX_DRAFT_TIME_FRAMES;
            }
            try {
                normalizeDirectionalSchedules(draft,redSchedule,activeDirectionalSchedules());
                return true;
            }catch(_){return false;}
        }
        function formatScheduleFrame(frame){
            const dates=formatReadableDateSpan(frame.startDate,frame.endDate,tr);
            const days=formatReadableWeekdays(frame.weekdays,tr);
            const hours=frame.fromTime===null?tr("schedule_all_day"):
                frame.fromTime+"–"+frame.toTime+
                (crossesMidnight(frame)?" ("+tr("schedule_next_day")+")":"");
            return [dates,days,hours].filter(Boolean).join(" · ");
        }
        function renderScheduleSummary(schedule,target=dialog){
            const periodHead=node("strong",tr("summary_period_label")+":");
            periodHead.style.cssText="display:block;margin:8px 0 3px;font-size:12.5px;color:var(--rmg-muted,#475569);";
            target.append(periodHead);
            const savedFrames=activeSavedCalendarFrames();
            if(savedFrames){
                const badge=node("p",tr("cal_step7_using_note"));
                badge.dataset.guidedSavedCalSummary="true";
                badge.style.cssText="margin:2px 0 4px;font-weight:600;color:var(--rmg-link,#2563eb);";
                target.append(badge);
                for(const frame of savedFrames){
                    const fp=node("p",formatCalendarFrameLine(frame));
                    fp.style.cssText="margin:2px 0;";
                    target.append(fp);
                }
                return;
            }
            const split=activeDirectionalSchedules();
            if(split){
                const entries=normalizeDirectionalSchedules(draft,redSchedule,split);
                const badge=node("p",tr("schedule_split_summary_badge"));
                badge.dataset.guidedSplitSummary="true";
                badge.style.cssText="margin:2px 0 4px;font-weight:600;color:var(--rmg-link,#2563eb);";
                target.append(badge);
                for(const entry of entries){
                    const sub=node("p",tr(entry.direction==="FWD"?"schedule_split_fwd":"schedule_split_rev"));
                    sub.style.cssText="font-weight:700;margin:6px 0 2px;";
                    target.append(sub);
                    for(const frame of entry.schedule.timeFrames){
                        const fp=node("p",formatScheduleFrame(frame));
                        fp.style.cssText="margin:2px 0;";
                        target.append(fp);
                    }
                }
            }else{
                for(const frame of schedule.timeFrames){
                    const fp=node("p",formatScheduleFrame(frame));
                    fp.style.cssText="margin:2px 0;";
                    target.append(fp);
                }
            }
        }
        let step6ApplyBox=null;
        function renderBeforeAfterPreview(schedule,conversion){
            const split=activeDirectionalSchedules();
            const savedCalendarFrames=activeSavedCalendarFrames();
            if(isMulti){
                const details=node("details");
                details.open=true;
                details.dataset.guidedMultiBeforeAfter="true";
                details.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:8px;padding:10px;"+
                    "margin-top:12px;background:var(--rmg-surface,#f8fafc);";
                const heading=node("summary",tr("before_after_title")+" · "+current.selectedCount+" "+tr("multi_launch_suffix"));
                heading.style.cssText="font-weight:600;cursor:pointer;";
                details.append(heading);
                const planBox=node("div");
                planBox.dataset.guidedPlanStatus="true";
                planBox.style.cssText="margin-top:8px;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:6px;background:var(--rmg-bg,#fff);";
                planBox.append(node("h5",tr("plan_title")));
                const engineChecksBySegment=new Map();
                for(const entry of current.segments){
                    const checks=autoEngineChecksForSegment(entry.segment);
                    if(checks)engineChecksBySegment.set(entry.segment.id,checks);
                }
                let batchPlan=null;
                try{
                    batchPlan=buildMultiSegmentBeforeAfterPlan(
                        draft,current.segments,redSchedule,vehicleRules,current.permits,motorDraft,
                        {engineChecksBySegment,preserveMotorsWithInternal:true,allowInternalMotorCreation:true,
                            directionalSchedules:split,savedCalendarFrames,
                            country:current.country??null,plateAllowed}
                    );
                }catch(_){batchPlan=null;}
                if(!batchPlan){
                    planBox.append(node("p",tr("plan_blocked")));
                    if(step6ApplyBox){
                        renderControlledBatchApplyBox(step6ApplyBox,{
                            batchPlan:null,segmentEntries:current.segments,baselineSnapshots,checkFresh:checkDraftContext
                        });
                    }
                    details.append(planBox);
                    return details;
                }
                const summaryLine=node("p",tr(batchPlan.status==="CANDIDATE_COMPLETE"?"plan_complete":"plan_blocked"));
                summaryLine.style.cssText="font-weight:600;color:"+(batchPlan.status==="CANDIDATE_COMPLETE"?"var(--rmg-ok-text,#17603c)":"var(--rmg-err-text,#991b1b)")+";";
                planBox.append(summaryLine);
                if(batchPlan.safe12){
                    const budgetLine=node("p",tr("budget_total")+": "+
                        batchPlan.safe12.restrictions+" / "+batchPlan.safe12.timeFrames+" (max "+MAX_DRAFT_TIME_FRAMES+")");
                    budgetLine.dataset.guidedMultiSafe12="true";
                    budgetLine.style.cssText="font-weight:700;color:"+(batchPlan.safe12.overLimit?"var(--rmg-err-text,#991b1b)":"var(--rmg-ok-text,#166534)")+";";
                    planBox.append(budgetLine);
                }
                const segList=node("ul");
                segList.style.cssText="padding-left:18px;margin:6px 0;font-size:12px;";
                for(const sp of batchPlan.segmentPlans){
                    const ok=sp.plan.status==="CANDIDATE_COMPLETE";
                    const retainedCount=Array.isArray(sp.plan.retained)?sp.plan.retained.length:0;
                    const addedCount=Array.isArray(sp.plan.addition?.candidateRestrictions)?sp.plan.addition.candidateRestrictions.length:0;
                    const detail=ok?
                        tr("multi_segment_ready")+" (+"+addedCount+", "+tr("before_after_retained")+": "+retainedCount+")":
                        tr("multi_segment_blocked")+": "+sp.plan.blockers.map(tr).join("; ");
                    const li=node("li",tr("multi_segment_label")+" #"+sp.segmentId+" · "+detail);
                    li.style.color=ok?"var(--rmg-ok-text,#166534)":"var(--rmg-err-text,#991b1b)";
                    segList.append(li);
                }
                planBox.append(segList);
                if(step6ApplyBox){
                    renderControlledBatchApplyBox(step6ApplyBox,{
                        batchPlan,segmentEntries:current.segments,baselineSnapshots,checkFresh:checkDraftContext,
                        calendarName:activeSavedCalendarName(),...wizardNextZoneOpts
                    });
                    if(batchPlan.status==="CANDIDATE_COMPLETE"){
                        const addRows=batchPlan.segmentPlans[0]?.plan?.addition?.candidateRestrictions;
                        const addSpecs=addRows?addRows.map(()=>batchPlan.segmentPlans[0]?.plan?.addition?.internalMotorSpec??null):null;
                        renderSaveDraftPresetBox(step6ApplyBox,addRows,addSpecs,current.segment);
                    }
                }
                details.append(planBox);
                return details;
            }
            const preview=previewDraftBeforeAfter(current.segment,schedule);
            const details=node("details");
            details.open=true;
            details.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:8px;padding:10px;"+
                "margin-top:12px;background:var(--rmg-surface,#f8fafc);";
            const heading=node("summary",tr("before_after_title"));
            heading.style.cssText="font-weight:600;cursor:pointer;";
            details.append(heading,node("h4",tr("before_after_before")));
            if(draft.restrictionType==="TOLL"){
                details.append(node("p",tr("inspection_toll_state")+": "+tr(tollStateLabel(conversion.tollState))));
            }
            const planBox=node("div");
            planBox.dataset.guidedPlanStatus="true";
            planBox.style.cssText="margin-top:10px;padding:8px 10px;border:1px solid var(--rmg-border,#cbd5e1);"+
                "border-radius:6px;background:var(--rmg-bg,#fff);";
            const initialEngineChecks=autoEngineChecksForSegment(current.segment,targetIndex);
            const renderPlanStatus=(engineChecks=initialEngineChecks)=>{
                planBox.replaceChildren(node("h5",tr("plan_title")));
                let plan=null;
                try{
                    plan=targetIndex!==null?
                        buildExistingActionPlan(
                            "REPLACE",targetIndex,current.segment,
                            {draft,schedule:redSchedule,vehicleRules,permits:current.permits,motorDraft},
                            {mode:actionMode,access:current.access,
                                isTollSegment:current.isTollSegment,roadTollFlags:current.roadTollFlags,
                                engineChecks,preserveMotorsWithInternal:true,
                                allowInternalMotorCreation:true,
                                directionalSchedules:split,savedCalendarFrames,
                                country:current.country??null,plateAllowed,
                                replacementMotorSpec:activeReplacementMotorSpec()}
                        ):
                        buildStructuredBeforeAfterPlan(
                            draft,current.segment,redSchedule,vehicleRules,current.permits,motorDraft,
                            {access:current.access,
                                isTollSegment:current.isTollSegment,roadTollFlags:current.roadTollFlags,
                                engineChecks,preserveMotorsWithInternal:true,allowInternalMotorCreation:true,
                                directionalSchedules:split,savedCalendarFrames,
                                country:current.country??null,plateAllowed}
                        );
                }catch(_){
                    planBox.append(node("p",tr("plan_blocked")));
                    if(step6ApplyBox){
                        renderControlledApplyBox(step6ApplyBox,{
                            plan:null,segment:current.segment,access:current.access,
                            isTollSegment:current.isTollSegment,roadTollFlags:current.roadTollFlags,
                            baselineSnapshot,buttonLabelKey:"write_apply_btn",checkFresh:checkDraftContext
                        });
                    }
                    return;
                }
                const summaryLine=node("p",tr(plan.status==="CANDIDATE_COMPLETE"?"plan_complete":"plan_blocked"));
                summaryLine.style.cssText="font-weight:600;color:"+
                    (plan.status==="CANDIDATE_COMPLETE"?"var(--rmg-ok-text,#17603c)":"var(--rmg-err-text,#991b1b)")+";";
                planBox.append(summaryLine);
                if(targetIndex!==null){
                    const removedLine=node("p",tr("delete_preview_removing")+": "+tr("existing_rule")+" "+targetIndex);
                    removedLine.style.cssText="margin:5px 0;color:var(--rmg-err-text,#991b1b);font-weight:600;";
                    planBox.append(removedLine);
                }
                if(Array.isArray(plan.retained)&&plan.retained.length){
                    const list=node("ul");
                    list.style.cssText="padding-left:20px;margin:6px 0;";
                    for(const row of plan.retained){
                        const state=row.status==="CANDIDATE_READY"?
                            tr(row.requiresInternalMotorPreservation?"motor_preserve_ready":"plan_row_ready"):
                            tr("plan_row_blocked")+": "+row.blockers.map(tr).join("; ");
                        list.append(node("li",tr("existing_rule")+" "+row.index+" · "+state));
                    }
                    planBox.append(list);
                }
                const addLine=node("p",plan.addition.status==="CANDIDATE_READY"?
                    tr("plan_add_ready"):
                    tr("plan_add_blocked")+": "+plan.addition.blockers.map(tr).join("; "));
                addLine.style.cssText="margin:6px 0;color:"+
                    (plan.addition.status==="CANDIDATE_READY"?"var(--rmg-ok-text,#17603c)":"var(--rmg-err-text,#991b1b)")+";";
                planBox.append(addLine);
                if(plan.safe12){
                    planBox.append(node("p",tr("budget_total")+": "+
                        plan.safe12.restrictions+" / "+plan.safe12.timeFrames+" (max "+MAX_DRAFT_TIME_FRAMES+")"));
                }
                for(const warning of plan.addition.warnings){
                    const note=node("p",tr(warning));
                    note.style.cssText="font-size:12px;color:var(--rmg-muted,#475569);margin:4px 0;";
                    planBox.append(note);
                }
                if(step6ApplyBox){
                    renderControlledApplyBox(step6ApplyBox,{
                        plan,segment:current.segment,access:current.access,
                        isTollSegment:current.isTollSegment,roadTollFlags:current.roadTollFlags,
                        baselineSnapshot,buttonLabelKey:"write_apply_btn",checkFresh:checkDraftContext,
                        calendarName:activeSavedCalendarName(),...wizardNextZoneOpts
                    });
                    if(plan.status==="CANDIDATE_COMPLETE"&&Array.isArray(plan.addition?.candidateRestrictions)){
                        const addRows=plan.addition.candidateRestrictions;
                        const addSpecs=addRows.map(()=>plan.addition.internalMotorSpec??null);
                        renderSaveDraftPresetBox(step6ApplyBox,addRows,addSpecs,current.segment);
                    }
                }
            };
            if(preview.before===null)details.append(node("p",tr("existing_unknown")));
            else details.append(renderExistingRestrictionList(current.segment,false,{allowGuidedActions:false}));
            details.append(node("h4",tr("before_after_after")));
            const retained=preview.after.retained;
            if(targetIndex!==null){
                const rm=node("p",tr("delete_preview_removing")+": "+tr("existing_rule")+" "+targetIndex);
                rm.style.cssText="color:var(--rmg-err-text,#991b1b);font-weight:600;";
                details.append(rm);
            }
            const keptList=Array.isArray(retained)&&targetIndex!==null?
                retained.filter(index=>index!==targetIndex):retained;
            if(keptList===null)details.append(node("p",tr("before_after_unknown")));
            else if(!keptList.length)details.append(node("p",tr(targetIndex!==null?"delete_preview_none_left":"preservation_none")));
            else{
                const names=keptList.map(index=>tr("existing_rule")+" "+index);
                details.append(node("p",tr("before_after_retained")+" · "+names.join(", ")),
                    node("p",tr(conversion.preservation.status==="UNKNOWN"?"preservation_unknown":"preservation_roundtrip")));
            }
            const additions=node("ol");
            const whereSummary=formatWhereLine(conversion.directionDesign,conversion.laneScopeDesign,conversion.laneTypeDesign,tr);
            const design=[tr(conversion.restrictionIntent),whereSummary].filter(Boolean).join(" · ");
            details.append(node("p",tr("before_after_addition")+" · "+design));
            if(conversion.overrideType){
                const types=conversion.vehicleConditionRows.map(row=>
                    vehicleLabels[row.vehicleType]?.[LANGS.indexOf(lang)]||row.vehicleType);
                details.append(node("p",tr("conversion_overrides")+" · "+formatVehicleRuleGroupLabel(conversion.overrideType)+": "+types.join(", ")));
            }
            if(split){
                for(const entry of normalizeDirectionalSchedules(draft,redSchedule,split)){
                    for(const frame of entry.schedule.timeFrames){
                        additions.append(node("li",tr(entry.direction)+" · "+formatScheduleFrame(frame)));
                    }
                }
            }else{
                for(const frame of preview.after.additions)additions.append(node("li",formatScheduleFrame(frame)));
            }
            details.append(additions,node("p",tr("calendar_draft_zone")+" · "+tr("calendar_zone_unset")));
            if(draft.restrictionType==="TOLL")details.append(node("p",tr("toll_rule_native_note")));
            renderPlanStatus();
            details.append(planBox);
            return details;
        }
        function isDraftReadyForSummary(){
            if(!availableDirections(current.segment).includes(draft.direction))return false;
            if(!SCOPES.includes(draft.scope)||!LANES.includes(draft.lane)||!RESTRICTION_TYPES.includes(draft.restrictionType))return false;
            if((draft.restrictionType==="TOLL"||draft.restrictionType==="ALLOWED")&&!selectedVehicleTypes(draft.vehicleTypes).length)return false;
            if((draft.restrictionType==="ALLOWED"||(draft.restrictionType==="BLOCKED"&&draft.vehicleTypes.includes("MOTORCYCLE")))&&!isAdvancedValid())return false;
            if(!isScheduleValid()||currentConflictGate().blocked)return false;
            return true;
        }
        function refreshNext(){
            const next=dialog.querySelector('[data-guided-next="true"]');
            if(next){
                if(step===5)next.disabled=!isAdvancedValid();
                if(step===7)next.disabled=!isScheduleValid()||currentConflictGate().blocked;
            }
            const summaryJump=dialog.querySelector('[data-guided-edit-step="6"]');
            if(summaryJump)summaryJump.disabled=!isDraftReadyForSummary();
        }
        // Separate picker instance for each vehicle that actually requires a pass.
        // It keeps the same alphabetic, accent-insensitive autocomplete semantics.
        function vehiclePermitPicker(type,rule){
            const wrapper=node("div");
            if(current.permits===null){
                wrapper.append(node("p",tr("permits_missing")));
            }else if(!current.permits.length){
                wrapper.append(node("p",tr("permits_empty")));
            }else{
                const searchLabel=node("label",tr("permit_search"));
                searchLabel.style.cssText="display:block;font-weight:600;margin-top:8px;";
                const search=node("input");
                search.type="search";search.autocomplete="off";
                search.placeholder=tr("permit_search_placeholder");
                search.id=ID+"-pass-query-"+type;
                search.style.cssText="display:block;width:100%;box-sizing:border-box;"+
                    "padding:7px;margin:6px 0;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:6px;";
                search.setAttribute("role","combobox");
                search.setAttribute("aria-autocomplete","list");
                search.setAttribute("aria-controls",ID+"-pass-suggest-"+type);
                search.setAttribute("aria-expanded","false");
                searchLabel.append(search);
                const suggestions=node("div");
                suggestions.id=ID+"-pass-suggest-"+type;
                suggestions.setAttribute("role","listbox");
                suggestions.style.cssText="max-height:130px;overflow:auto;"+
                    "border:1px solid var(--rmg-border,#cbd5e1);border-radius:6px;display:none;";
                const list=node("div");
                list.style.cssText="max-height:120px;overflow:auto;"+
                    "border:1px solid var(--rmg-border,#cbd5e1);border-radius:6px;padding:4px;";
                const count=node("p");
                count.setAttribute("aria-live","polite");
                count.style.cssText="font-size:12px;margin:5px 0;";
                const warning=node("p");
                warning.setAttribute("role","alert");
                warning.style.cssText="font-size:12px;color:var(--rmg-err-text,#b91c1c);font-weight:600;";
                let matches=[],active=-1;
                const togglePermit=id=>{
                    rule.permitIds=rule.permitIds.includes(id)?
                        rule.permitIds.filter(value=>value!==id):
                        [...rule.permitIds,id];
                    draw();
                    refreshNext();
                };
                function draw(){
                    matches=filterPermits(current.permits,search.value,lang);
                    if(active>=Math.min(matches.length,8))active=-1;
                    warning.textContent=rule.permitIds.length?"":tr("missing_vehicle_pass");
                    warning.hidden=!!rule.permitIds.length;
                    count.textContent=tr("permit_selected_count")+": "+rule.permitIds.length;
                    list.replaceChildren();
                    if(!matches.length)list.append(node("p",tr("permit_search_empty")));
                    for(const permit of matches){
                        const item=node("label"),check=node("input");
                        item.style.cssText="display:flex;align-items:center;gap:7px;"+
                            "padding:4px;cursor:pointer;";
                        check.type="checkbox";check.checked=rule.permitIds.includes(permit.id);
                        check.addEventListener("change",()=>togglePermit(permit.id));
                        item.append(check,document.createTextNode(permit.name));
                        list.append(item);
                    }
                    suggestions.replaceChildren();
                    const top=normalizePermitSearch(search.value)?matches.slice(0,8):[];
                    suggestions.style.display=top.length?"block":"none";
                    search.setAttribute("aria-expanded",top.length?"true":"false");
                    search.removeAttribute("aria-activedescendant");
                    top.forEach((permit,index)=>{
                        const option=button(
                            (rule.permitIds.includes(permit.id)?"✓ ":"+ ")+permit.name,
                            ()=>{togglePermit(permit.id);search.focus();}
                        );
                        option.id=ID+"-pass-option-"+type+"-"+index;
                        option.setAttribute("role","option");
                        option.setAttribute("aria-selected",String(rule.permitIds.includes(permit.id)));
                        option.style.cssText="display:block;width:100%;text-align:left;"+
                            "background:"+(active===index?"var(--rmg-info-bg,#dbeafe)":"var(--rmg-bg,#fff)")+";"+
                            "color:var(--rmg-text,#202938);border:0;padding:6px 8px;cursor:pointer;";
                        suggestions.append(option);
                    });
                    if(active>=0&&top.length)
                        search.setAttribute("aria-activedescendant",ID+"-pass-option-"+type+"-"+active);
                }
                search.addEventListener("input",()=>{active=-1;draw();});
                search.addEventListener("keydown",event=>{
                    if(event.key==="Escape"&&search.value){
                        search.value="";active=-1;draw();event.preventDefault();
                        return;
                    }
                    if(!normalizePermitSearch(search.value)||!matches.length)return;
                    const n=Math.min(matches.length,8);
                    if(event.key==="ArrowDown"||event.key==="ArrowUp"){
                        active=event.key==="ArrowDown"?(active+1)%n:
                            (active<=0?n-1:active-1);
                        draw();event.preventDefault();
                    }else if(event.key==="Enter"){
                        togglePermit(matches[active<0?0:active].id);
                        event.preventDefault();
                    }
                });
                wrapper.append(searchLabel,suggestions,count,list,warning);
                draw();
                return wrapper;
            }
            const missing=node("p",tr("missing_vehicle_pass"));
            missing.style.color="var(--rmg-err-text,#b91c1c)";
            wrapper.append(missing);
            return wrapper;
        }
        async function checkDraftContext(){
            let fresh;
            try {fresh=await readContext(sdk,page);} catch (_) {}
            if (!fresh || fresh.overSafe12Selection) return {reason:"changed"};
            if (isMulti) {
                if (!fresh.isMultiSegment ||
                    JSON.stringify(fresh.selectedIds)!==JSON.stringify(current.selectedIds) ||
                    JSON.stringify(fresh.country)!==JSON.stringify(current.country) ||
                    fresh.multiCountryMismatch!==current.multiCountryMismatch ||
                    JSON.stringify(fresh.permits)!==JSON.stringify(current.permits) ||
                    !availableDirectionsForSegments(fresh.segments.map(e=>e.segment)).includes(draft.direction))
                    return {reason:"changed"};
                for (let i=0;i<current.segments.length;i++) {
                    const f=fresh.segments[i], c=current.segments[i];
                    if (JSON.stringify(f.access)!==JSON.stringify(c.access) ||
                        f.isTollSegment!==c.isTollSegment ||
                        JSON.stringify(f.roadTollFlags??null)!==JSON.stringify(c.roadTollFlags??null))
                        return {reason:"changed"};
                }
                const latestMultiSnapshot=multiRestrictionSnapshot(fresh.segments.map(e=>e.segment),true);
                if (baselineMultiSnapshot!==latestMultiSnapshot) {
                    const comparable=baselineMultiSnapshot!==null&&latestMultiSnapshot!==null;
                    return {reason:comparable?"inspection_changed":"inspection_uncomparable"};
                }
                return {fresh};
            }
            if (fresh.isMultiSegment || fresh.segment.id!==current.segment.id ||
                JSON.stringify(fresh.country)!==JSON.stringify(current.country) ||
                JSON.stringify(fresh.permits)!==JSON.stringify(current.permits) ||
                JSON.stringify(fresh.access)!==JSON.stringify(current.access) ||
                fresh.isTollSegment!==current.isTollSegment ||
                JSON.stringify(fresh.roadTollFlags??null)!==JSON.stringify(current.roadTollFlags??null) ||
                !availableDirections(fresh.segment).includes(draft.direction))
                return {reason:"changed"};
            // A comparable SDK projection can detect changes even when
            // deprecated SDK aliases prevent an exact preservation snapshot.
            const latestSnapshot=restrictionSnapshot(fresh.segment,true);
            if(baselineSnapshot!==latestSnapshot){
                const comparable=baselineSnapshot!==null&&latestSnapshot!==null;
                return {reason:comparable?"inspection_changed":"inspection_uncomparable"};
            }
            return {fresh};
        }
        function showDraftContextProblem(reason){
            // Keep the dialog open and replace the stale preview with the reason.
            // There was no map action to undo.
            dialog.replaceChildren(node("p",tr(reason)),button(tr("close"),()=>dialog.close()));
        }
        function currentConflictGate(targetCtxOrSeg=null){
            try{
                const split=activeDirectionalSchedules();
                const savedCalendarFrames=activeSavedCalendarFrames();
                if(isMulti){
                    const segs=Array.isArray(targetCtxOrSeg)?targetCtxOrSeg:
                        (Array.isArray(targetCtxOrSeg?.segments)?targetCtxOrSeg.segments.map(e=>e.segment):currentSegments());
                    return evaluateMultiConflictGate(previewMultiSegmentConflicts(
                        draft,segs,redSchedule,{vehicleRules,motorDraft,directionalSchedules:split,savedCalendarFrames}
                    ));
                }
                const targetSegment=targetCtxOrSeg&&"restrictions" in targetCtxOrSeg?targetCtxOrSeg:current.segment;
                return evaluateConflictGate(previewRestrictionConflicts(
                    draft,remainingSegmentFor(targetSegment),redSchedule,{vehicleRules,motorDraft,directionalSchedules:split,savedCalendarFrames}
                ));
            }catch(_){
                return evaluateConflictGate(null);
            }
        }
        function currentTollRoadCompat(){
            if(isMulti)return checkMultiTollRoadCompatibility(current.segments);
            const editingExistingToll=targetIndex!==null&&
                current.segment?.restrictions?.[targetIndex-1]?.defaultType==="TOLL";
            return checkTollRoadCompatibility(
                current.segment,current.isTollSegment,current.roadTollFlags,
                {editingExistingToll}
            );
        }
        async function advance() {
            if ((step === 0 || step === 1) && !SCOPES.includes(draft.scope)) return;
            if ((step === 0 || step === 2) && !LANES.includes(draft.lane)) return;
            if (step === 3 && !RESTRICTION_TYPES.includes(draft.restrictionType)) return;
            if (step===4 && (draft.restrictionType==="TOLL"||draft.restrictionType==="ALLOWED")
                && !selectedVehicleTypes(draft.vehicleTypes).length)return;
            if(step===5){
                try{
                    if(draft.restrictionType==="ALLOWED")
                        normalizeVehicleRules(draft.vehicleTypes,vehicleRules,current.permits);
                    else if(draft.restrictionType==="BLOCKED")
                        normalizeMotorDraft(motorDraft,draft.vehicleTypes.includes("MOTORCYCLE"));
                    else return;
                    normalizeDraft(draft,current.segment);
                }catch(_){return;}
            }
            if(step===7){
                if(!isScheduleValid())return;
                if(currentConflictGate().blocked)return;
            }
            const activeDialog=dialog,activeStep=step,activeControl=dialog.querySelector('[data-guided-next="true"]');
            const {fresh,reason}=await checkDraftContext();
            if(activeDialog!==dialog||!activeDialog.open||step!==activeStep||!activeControl?.isConnected)return;
            if(reason){showDraftContextProblem(reason);return;}
            if(step===7&&currentConflictGate(isMulti?fresh:fresh.segment).blocked){current=fresh;render();return;}
            const destination=nextWizardStep(step,draft.restrictionType,draft.vehicleTypes);
            if(destination===null)return;
            if(destination===6)current=fresh;
            step=destination;
            render();
            dialog.scrollTop=0;
        }
        async function jumpToEditStep(dest){
            const targetDest=(dest===1||dest===2)?0:dest;
            if(targetDest===step)return;
            if(targetDest===6){
                if(!isDraftReadyForSummary())return;
                const activeDialog=dialog;
                const {fresh,reason}=await checkDraftContext();
                if(activeDialog!==dialog||!activeDialog.open)return;
                if(reason){showDraftContextProblem(reason);return;}
                if(currentConflictGate(isMulti?fresh:fresh.segment).blocked){
                    current=fresh;step=7;render();dialog.scrollTop=0;return;
                }
                current=fresh;
            }
            step=targetDest;
            render();
            dialog.scrollTop=0;
        }
        function render(){
            hideFloatingTooltip();
            syncGuidedTheme(dialog);
            const headingText=isMulti?
                tr("launch")+" ("+current.selectedCount+" "+tr("multi_launch_suffix")+")":
                tr(actionMode==="EDIT"?"launch_existing":launchButtonLabelKey(current.segment));
            dialog.replaceChildren(
                node("h2",headingText),
                node("p",tr("country")+": "+(current.country?.name || tr("unknown")))
            );
            // Visual progress bar (steps already visited are clickable to jump back directly)
            const seq=wizardStepSequence(draft.restrictionType,draft.vehicleTypes);
            const curSeqIdx=Math.max(0,seq.indexOf(step));
            const stepLabelKey={0:"edit_nav_where",3:"edit_nav_kind",4:"edit_nav_vehicles",5:"edit_nav_conditions",7:"edit_nav_schedule",6:"edit_nav_summary"};
            const progressBar=node("div");
            progressBar.className="rmg-progress";
            progressBar.dataset.guidedProgressBar="true";
            const progLbl=node("span",tr("step_progress")+" "+(curSeqIdx+1)+" "+tr("step_of")+" "+seq.length);
            progLbl.className="rmg-progress-label";
            progLbl.dataset.guidedProgressText="true";
            progressBar.append(progLbl);
            for(let idx=0;idx<seq.length;idx++){
                const sId=seq[idx];
                const pill=node("button",(idx+1)+". "+tr(stepLabelKey[sId]||"step_where"));
                pill.type="button";
                pill.className="rmg-step-pill";
                pill.dataset.guidedProgressStep=String(sId);
                if(idx===curSeqIdx){
                    pill.dataset.state="active";
                    pill.setAttribute("aria-current","step");
                }else if(idx<curSeqIdx){
                    pill.dataset.state="done";
                    pill.addEventListener("click",()=>{step=sId;render();dialog.scrollTop=0;});
                }else{
                    pill.dataset.state="todo";
                    pill.disabled=true;
                }
                progressBar.append(pill);
            }
            dialog.append(progressBar);
            if(isMulti){
                const multiBanner=node("div");
                multiBanner.dataset.guidedMultiBanner="true";
                multiBanner.style.cssText="margin:8px 0;padding:8px 10px;border:2px solid var(--rmg-info-border,#2563eb);border-radius:8px;background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:13px;";
                const mLabel=node("strong",tr("multi_mode_banner")+" · "+current.selectedCount+" "+tr("multi_launch_suffix"));
                mLabel.style.display="block";
                multiBanner.append(mLabel);
                if(current.multiCountryMismatch){
                    multiBanner.append(node("span",tr("multi_country_mismatch")));
                }
                dialog.append(multiBanner);
            }else if(targetIndex!==null){
                const banner=node("div");
                banner.dataset.guidedActionBanner=actionMode;
                banner.style.cssText="margin:8px 0;padding:8px 10px;border:2px solid "+
                    (actionMode==="EDIT"?"var(--rmg-info-border,#2563eb)":"var(--rmg-warn-border,#d97706)")+";border-radius:8px;background:"+
                    (actionMode==="EDIT"?"var(--rmg-info-bg,#eff6ff)":"var(--rmg-warn-bg,#fffbeb)")+";color:"+
                    (actionMode==="EDIT"?"var(--rmg-info-text,#1e3a8a)":"var(--rmg-warn-text,#78350f)")+";font-size:13px;";
                const label=node("strong",tr(actionMode==="EDIT"?"mode_edit_banner":"mode_recreate_banner")+
                    " "+tr("existing_rule")+" "+targetIndex);
                label.style.display="block";
                banner.append(label,node("span",tr("mode_readonly_note")));
                if(actionMode==="EDIT"){
                    const navHint=node("p",tr("edit_nav_hint"));
                    navHint.style.cssText="margin:8px 0 5px;font-weight:600;font-size:12px;";
                    const navBar=node("div");
                    navBar.dataset.guidedEditNav="true";
                    navBar.style.cssText="display:flex;flex-wrap:wrap;gap:5px;";
                    const hasStep5=draft.restrictionType==="ALLOWED"&&selectedVehicleTypes(draft.vehicleTypes).length>0||
                        draft.restrictionType==="BLOCKED"&&draft.vehicleTypes.includes("MOTORCYCLE");
                    const items=[
                        [0,"edit_nav_where"],
                        [3,"edit_nav_kind"],
                        [4,"edit_nav_vehicles"],
                        ...(hasStep5?[[5,"edit_nav_conditions"]]:[]),
                        [7,"edit_nav_schedule"],
                        [6,"edit_nav_summary"]
                    ];
                    for(const [targetStep,key] of items){
                        const active=step===targetStep;
                        const jumpBtn=button(tr(key),()=>jumpToEditStep(targetStep));
                        jumpBtn.dataset.guidedEditStep=String(targetStep);
                        if(targetStep===6)jumpBtn.disabled=!isDraftReadyForSummary();
                        jumpBtn.style.cssText="padding:4px 8px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;"+
                            (active?"background:var(--rmg-accent,#2563eb);color:var(--rmg-on-accent,#fff);":"background:var(--rmg-bg,#fff);color:var(--rmg-link,#1d4ed8);");
                        navBar.append(jumpBtn);
                    }
                    banner.append(navHint,navBar);
                }
                dialog.append(banner);
            }
            if(step===0) {
                const setDirection=v=>{
                    draft.direction=v;
                    if(v!=="BOTH")directionalSchedules.enabled=false;
                };
                if(isMulti){
                    const segs=currentSegments();
                    const multiAlert=renderMultiExistingAlert(segs);
                    if(multiAlert)dialog.append(multiAlert);
                    dialog.append(headingWithTip("h3",tr("step_where"),"tip_step_direction"));
                    const dirHead=node("h4",tr("direction"));dirHead.style.cssText="margin:8px 0 4px;font-size:13px;";
                    dialog.append(dirHead,options(currentDirs(current),draft.direction,setDirection,"direction"));
                    dialog.append(renderMultiExistingSummary(segs,false));
                }else{
                    if(targetIndex===null){
                        const existingAlert=renderExistingAlert(current.segment);
                        if(existingAlert)dialog.append(existingAlert);
                        dialog.append(renderExistingRestrictionList(current.segment,true));
                    }
                    dialog.append(headingWithTip("h3",tr("step_where"),"tip_step_direction"));
                    const dirHead=node("h4",tr("direction"));dirHead.style.cssText="margin:8px 0 4px;font-size:13px;";
                    dialog.append(dirHead,options(availableDirections(current.segment),draft.direction,setDirection,"direction"));
                    if(targetIndex!==null){
                        dialog.append(renderExistingRestrictionList(current.segment,false,{allowGuidedActions:false}));
                    }
                }
                // Scope (Whole segment / Left / Middle / Right lane) — Whole segment preselected
                const scopeHead=headingWithTip("h4",tr("scope"),"tip_step_scope");
                scopeHead.style.cssText="margin:12px 0 4px;font-size:13px;";
                dialog.append(scopeHead,options(SCOPES,draft.scope,v=>{draft.scope=v;},"scope"));
                if (!SCOPES.includes(draft.scope)) {
                    const warning=node("p",tr("choose_scope"));
                    warning.setAttribute("role","alert");
                    warning.style.cssText="color:var(--rmg-err-text,#c62828);font-weight:600;margin:8px 0;";
                    dialog.append(warning);
                }else if(draft.scope==="segment"){
                    const segWarn=node("p",tr("scope_whole_segment_warn"));
                    segWarn.dataset.guidedWholeSegmentWarn="true";
                    segWarn.style.cssText="margin-top:8px;padding:7px 9px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:6px;background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-size:12px;font-weight:600;";
                    dialog.append(segWarn);
                }
                // Lane type (Regular / HOV / HOT / Express / Public transport / Fast) — Regular preselected
                const laneHead=headingWithTip("h4",tr("lane"),"tip_step_lane");
                laneHead.style.cssText="margin:12px 0 4px;font-size:13px;";
                dialog.append(laneHead,options(LANES,draft.lane,v=>draft.lane=v,"lane"));
                if(draft.lane==="carpool_toll_free"){
                    const hotNote=node("p",tr("lane_hot_toll_note"));
                    hotNote.dataset.guidedHotTollNote="true";
                    hotNote.style.cssText="margin-top:8px;padding:7px 9px;border-left:3px solid var(--rmg-info-border,#2563eb);border-radius:6px;background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
                    dialog.append(hotNote);
                }
            }
            if(step===3) {
                dialog.append(headingWithTip("h3",tr("restriction_kind"),"tip_step_kind"),
                    options(RESTRICTION_TYPES,draft.restrictionType,v=>{
                        if(draft.restrictionType===v)return;
                        draft.restrictionType=v;
                        draft.vehicleTypes=[];
                        motorDraft.enabled=false;motorDraft.conditions=[];
                        for(const key of Object.keys(vehicleRules))delete vehicleRules[key];
                    },"kind"));
                if(draft.restrictionType==="TOLL"){
                    const tollCompat=currentTollRoadCompat();
                    if(!tollCompat.compatible&&tollCompat.blocker){
                        const msgText=isMulti&&Array.isArray(tollCompat.incompatibleSegments)&&tollCompat.incompatibleSegments.length?
                            tr("multi_toll_incompatible")+" ("+tollCompat.incompatibleSegments.map(s=>"#"+s.segmentId).join(", ")+"): "+tr(tollCompat.blocker):
                            tr(tollCompat.blocker);
                        const warn=node("p",msgText);
                        warn.setAttribute("role","alert");
                        warn.dataset.guidedTollRoadWarn="true";
                        warn.style.cssText="margin-top:10px;padding:8px 10px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:6px;background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-size:12px;font-weight:600;";
                        dialog.append(warn);
                    }
                }
            }
            if(step===4) {
                dialog.append(headingWithTip("h3",tr(draft.restrictionType==="BLOCKED"?"blocked_vehicle_step":
                    draft.restrictionType==="ALLOWED"?"allowed_step":"toll_vehicle_step"),"tip_step_vehicles"));
                const helpKey = draft.restrictionType==="BLOCKED"?"vehicles_optional":
                    draft.restrictionType==="ALLOWED"?"vehicles_allowed":"vehicles_toll";
                dialog.append(node("p",tr(helpKey)));
                const all = node("div");
                all.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:6px;";
                for (const type of VEHICLE_TYPES) {
                    const label=node("label"),input=node("input");
                    input.type="checkbox";input.value=type;input.checked=draft.vehicleTypes.includes(type);
                    input.addEventListener("change",()=>{
                        draft.vehicleTypes=input.checked?
                            [...new Set([...draft.vehicleTypes,type])]:
                            draft.vehicleTypes.filter(value=>value!==type);
                        if(input.checked)vehicleRules[type]=emptyRule();
                        else delete vehicleRules[type]; // Never retain hidden conditions on deselection.
                        if(type==="MOTORCYCLE"&&!input.checked){
                            motorDraft.enabled=false;motorDraft.conditions=[];
                        }
                        render();
                    });
                    label.style.cssText="display:flex;align-items:start;gap:6px;font-size:12px;padding:5px 0;";
                    label.append(input,document.createTextNode(vehicleLabels[type]?.[LANGS.indexOf(lang)]||type));
                    all.append(label);
                }
                dialog.append(all);
                if(draft.restrictionType==="TOLL"){
                    const tollNote=node("p",tr("toll_rule_native_note"));
                    tollNote.dataset.guidedTollNativeNote="true";
                    tollNote.style.cssText="margin-top:10px;padding:8px 10px;border-left:3px solid var(--rmg-info-border,#2563eb);border-radius:6px;background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
                    dialog.append(tollNote);
                    const tollCompat=currentTollRoadCompat();
                    if(!tollCompat.compatible&&tollCompat.blocker){
                        const msgText=isMulti&&Array.isArray(tollCompat.incompatibleSegments)&&tollCompat.incompatibleSegments.length?
                            tr("multi_toll_incompatible")+" ("+tollCompat.incompatibleSegments.map(s=>"#"+s.segmentId).join(", ")+"): "+tr(tollCompat.blocker):
                            tr(tollCompat.blocker);
                        const warn=node("p",msgText);
                        warn.setAttribute("role","alert");
                        warn.dataset.guidedTollRoadWarn="true";
                        warn.style.cssText="margin-top:8px;padding:8px 10px;border:1px solid var(--rmg-warn-border,#d97706);border-radius:6px;background:var(--rmg-warn-bg,#fffbeb);color:var(--rmg-warn-text,#78350f);font-size:12px;font-weight:600;";
                        dialog.append(warn);
                    }
                }
                if((draft.restrictionType==="TOLL"||draft.restrictionType==="ALLOWED") && !draft.vehicleTypes.length) {
                    const warning=node("p",tr(draft.restrictionType==="ALLOWED"?"allowed_required":"select_vehicle"));
                    warning.setAttribute("role","alert");warning.style.cssText="color:var(--rmg-err-text,#c62828);font-weight:600;";
                    dialog.append(warning);
                }
            }
            if(step===5) {
                if(draft.restrictionType==="BLOCKED"){
                    dialog.append(headingWithTip("h3",tr("motorcycle_step"),"tip_step_conditions"),node("p",tr("motorcycle_intro")));
                    const enableLabel=node("label"),enable=node("input");
                    enableLabel.style.cssText="display:flex;align-items:center;gap:8px;"+
                        "margin:12px 0;font-weight:600;cursor:pointer;";
                    enable.type="checkbox";enable.checked=motorDraft.enabled;
                    enable.addEventListener("change",()=>{
                        motorDraft.enabled=enable.checked;
                        motorDraft.conditions=[];
                        render();
                    });
                    enableLabel.append(enable,document.createTextNode(tr("motorcycle_enable")));
                    dialog.append(enableLabel);
                    const preserved=activeReplacementMotorSpec();
                    if(!motorDraft.enabled){
                        if(preserved){
                            const note=node("p",tr("native_engine_row_count")+": "+preserved.count+" · "+tr("motor_edit_preserve_note"));
                            note.dataset.guidedMotorEditPreserve="true";
                            note.style.cssText="padding:10px;border-left:3px solid var(--rmg-info-border,#2563eb);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);border-radius:7px;font-weight:600;";
                            dialog.append(note);
                        }else{
                            const note=node("p",tr("motor_ban_all"));
                            note.style.cssText="padding:10px;background:var(--rmg-err-bg-strong,#fee2e2);color:var(--rmg-err-text,#7f1d1d);border-radius:7px;";
                            dialog.append(note);
                        }
                    }else{
                        for(const engine of MOTOR_ENGINE_TYPES){
                            const match=motorDraft.conditions.find(c=>c.engineType===engine);
                            const card=node("div");
                            card.style.cssText="background:var(--rmg-err-bg-strong,#fee2e2);padding:12px;"+
                                "border-radius:8px;margin:9px 0;";
                            const selectLabel=node("label"),check=node("input");
                            selectLabel.style.cssText="display:flex;gap:8px;align-items:center;"+
                                "font-weight:600;cursor:pointer;";
                            check.type="checkbox";check.checked=!!match;
                            check.addEventListener("change",()=>{
                                if(check.checked)motorDraft.conditions.push({
                                    engineType:engine,operator:"ALL",capacityThreshold:null
                                });
                                else motorDraft.conditions=motorDraft.conditions.filter(c=>c.engineType!==engine);
                                render();
                            });
                            selectLabel.append(check,document.createTextNode(
                                tr(engine==="FUEL"?"motor_select_fuel":"motor_select_electric")));
                            card.append(selectLabel);
                            if(match){
                                const caption=node("label",
                                    tr(engine==="FUEL"?"motor_limit_cc":"motor_limit_kw"));
                                caption.style.cssText="display:block;margin-top:8px;font-size:12px;";
                                const comparator=node("select");
                                comparator.style.cssText="display:block;max-width:100%;padding:7px;"+
                                    "border:1px solid var(--rmg-err-border,#fca5a5);border-radius:6px;margin:5px 0;";
                                for(const value of MOTOR_COMPARATORS){
                                    const option=node("option",tr(value==="ALL"?"motor_compare_all":
                                        value==="LT"?"motor_compare_lt":"motor_compare_lte"));
                                    option.value=value;option.selected=match.operator===value;
                                    comparator.append(option);
                                }
                                comparator.addEventListener("change",()=>{
                                    match.operator=comparator.value;
                                    match.capacityThreshold=null;
                                    render();
                                });
                                caption.append(comparator);card.append(caption);
                                if(match.operator!=="ALL"){
                                    const threshold=node("input");
                                    threshold.type="number";
                                    threshold.min=engine==="FUEL"?"1":"0.01";
                                    threshold.step=engine==="FUEL"?"1":"any";
                                    threshold.placeholder=engine==="FUEL"?"cc":"kW";
                                    threshold.value=match.capacityThreshold===null?"":
                                        String(match.capacityThreshold);
                                    threshold.style.cssText="width:125px;padding:7px;"+
                                        "border:1px solid var(--rmg-err-border,#fca5a5);border-radius:6px;";
                                    const error=node("p",tr("motor_threshold_required"));
                                    error.setAttribute("role","alert");
                                    error.style.cssText="color:var(--rmg-err-text,#991b1b);font-weight:600;";
                                    const updateThreshold=()=>{
                                        match.capacityThreshold=threshold.value.trim()===""?
                                            null:Number(threshold.value);
                                        const invalid=!Number.isFinite(match.capacityThreshold)||
                                            match.capacityThreshold<=0||
                                            (engine==="FUEL"&&!Number.isSafeInteger(match.capacityThreshold));
                                        error.hidden=!invalid;
                                        refreshNext();
                                    };
                                    threshold.addEventListener("input",updateThreshold);
                                    threshold.addEventListener("change",updateThreshold);
                                    card.append(threshold,error);
                                    updateThreshold();
                                }
                            }
                            dialog.append(card);
                        }
                        if(!motorDraft.conditions.length){
                            const warning=node("p",tr("motor_select_required"));
                            warning.setAttribute("role","alert");
                            warning.style.cssText="color:var(--rmg-err-text,#b91c1c);font-weight:600;";
                            dialog.append(warning);
                        }
                        dialog.append(node("p",tr("motor_ban_conditional")));
                    }
                }else if(draft.restrictionType==="ALLOWED"){
                    dialog.append(headingWithTip("h3",tr("advanced"),"tip_step_conditions"),node("p",tr("advanced_allowed_intro")));
                    for(const type of selectedVehicleTypes(draft.vehicleTypes)){
                        const rule=vehicleRules[type]??(vehicleRules[type]=emptyRule());
                        const card=node("div");
                        card.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:9px;"+
                            "padding:12px;margin:10px 0;background:var(--rmg-surface,#f8fafc);";
                        const title=node("h4",vehicleLabels[type]?.[LANGS.indexOf(lang)]||type);
                        title.style.cssText="margin:0 0 8px;color:var(--rmg-text,#243447);";
                        card.append(title);
                        function toggleRequirement(key,text,tipKey){
                            const label=node("label"),check=node("input");
                            label.style.cssText="display:flex;align-items:center;gap:8px;"+
                                "margin:7px 0;cursor:pointer;";
                            check.type="checkbox";check.checked=Boolean(rule[key]);
                            if(key==="requiresPlate")check.dataset.guidedPlateToggle=type;
                            check.addEventListener("change",()=>{
                                rule[key]=check.checked;
                                if(key==="requiresPass")rule.permitIds=[];
                                if(key==="requiresOccupancy")rule.minPassengers=null;
                                if(key==="requiresPlate")rule.licensePlateRule=null;
                                render();
                            });
                            label.append(check,document.createTextNode(text));
                            if(tipKey)label.append(infoTipBadge(tipKey));
                            return label;
                        }
                        card.append(
                            toggleRequirement("requiresPass",tr("requires_pass")),
                            toggleRequirement("requiresOccupancy",tr("requires_occupancy"))
                        );
                        if(plateAllowed){
                            card.append(toggleRequirement("requiresPlate",tr("requires_plate"),"tip_vehicle_plate"));
                        }
                        if(!rule.requiresPass&&!rule.requiresOccupancy&&!rule.requiresPlate){
                            const info=node("p",tr("direct_access"));
                            info.style.cssText="color:var(--rmg-ok-text,#17603c);font-weight:600;margin:8px 0;";
                            card.append(info);
                        }
                        if(rule.requiresPass){
                            const subTitle=node("h5",tr("country_permits"));
                            subTitle.style.cssText="margin:10px 0 5px;";
                            card.append(subTitle,vehiclePermitPicker(type,rule));
                        }
                        if(rule.requiresOccupancy){
                            const label=node("label",tr("vehicle_occupancy"));
                            label.style.cssText="display:block;margin-top:10px;font-weight:600;";
                            const input=node("input");
                            input.type="number";input.min="2";input.step="1";
                            input.value=rule.minPassengers===null?"":String(rule.minPassengers);
                            input.style.cssText="display:block;width:115px;padding:7px;"+
                                "margin:5px 0;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:6px;";
                            const warning=node("p",tr("missing_vehicle_occupancy"));
                            warning.style.cssText="color:var(--rmg-err-text,#b91c1c);font-weight:600;";
                            warning.setAttribute("role","alert");
                            const updateOccupancy=()=>{
                                rule.minPassengers=input.value.trim()===""?null:Number(input.value);
                                warning.hidden=Number.isSafeInteger(rule.minPassengers)&&rule.minPassengers>=2;
                                refreshNext();
                            };
                            input.addEventListener("input",updateOccupancy);
                            input.addEventListener("change",updateOccupancy);
                            label.append(input);card.append(label,warning);
                            updateOccupancy();
                        }
                        if(plateAllowed&&rule.requiresPlate){
                            const label=node("label",tr("vehicle_plate"));
                            label.style.cssText="display:block;margin-top:10px;font-weight:600;";
                            const sel=node("select");
                            sel.dataset.guidedPlateRule=type;
                            sel.style.cssText="display:block;width:100%;max-width:260px;padding:7px;"+
                                "margin:5px 0;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:6px;background:var(--rmg-bg,#fff);font:inherit;";
                            const ph=node("option",tr("plate_select_placeholder"));
                            ph.value="";
                            sel.append(ph);
                            for(const code of LICENSE_PLATE_RULES){
                                const opt=node("option",formatLicensePlateRuleLabel(code));
                                opt.value=code;
                                sel.append(opt);
                            }
                            sel.value=isSdkPlateRule(rule.licensePlateRule)?rule.licensePlateRule:"";
                            const warning=node("p",tr("missing_vehicle_plate"));
                            warning.style.cssText="color:var(--rmg-err-text,#b91c1c);font-weight:600;";
                            warning.setAttribute("role","alert");
                            const updatePlate=()=>{
                                rule.licensePlateRule=isSdkPlateRule(sel.value)?sel.value:null;
                                warning.hidden=isSdkPlateRule(rule.licensePlateRule);
                                refreshNext();
                            };
                            sel.addEventListener("change",updatePlate);
                            label.append(sel);card.append(label,warning);
                            updatePlate();
                        }
                        if(rule.requiresPass&&rule.requiresOccupancy)
                            card.append(node("p",tr("both_conditions")));
                        dialog.append(card);
                    }
                }
            }
            if(step===7&&RESTRICTION_TYPES.includes(draft.restrictionType)){
                const scheduleTitle=draft.restrictionType==="ALLOWED"?"green_schedule":
                    draft.restrictionType==="TOLL"?"toll_schedule":"red_schedule";
                const scheduleIntro=draft.restrictionType==="ALLOWED"?"green_schedule_intro":
                    draft.restrictionType==="TOLL"?"toll_schedule_intro":"red_schedule_intro";
                dialog.append(headingWithTip("h3",tr(scheduleTitle),"tip_step_schedule"),node("p",tr(scheduleIntro)));
                const feedback=node("div");
                feedback.dataset.guidedScheduleFeedback="true";
                const renderScheduleFeedback=()=>{
                    feedback.replaceChildren();
                    const split=activeDirectionalSchedules();
                    const savedCalendarFrames=activeSavedCalendarFrames();
                    const hasOvernight=savedCalendarFrames?
                        savedCalendarFrames.some(f=>f.fromTime!==null&&crossesMidnight(f)):
                        (split?
                            ((!split.fwd.allDay&&split.fwd.slots.some(crossesMidnight))||
                             (!split.rev.allDay&&split.rev.slots.some(crossesMidnight))):
                            (!redSchedule.allDay&&redSchedule.slots.some(crossesMidnight)));
                    if(hasOvernight)feedback.append(node("p",tr("schedule_overnight")));
                    if(isScheduleValid()){
                        const conflictProposal={vehicleRules,motorDraft,directionalSchedules:split,savedCalendarFrames};
                        if(isMulti){
                            const segs=currentSegments();
                            feedback.append(renderMultiConflictPreflight(draft,segs,redSchedule,conflictProposal));
                            const gate=currentConflictGate();
                            if(gate.blocked){
                                const blockBox=node("div");
                                blockBox.setAttribute("role","alert");
                                blockBox.style.cssText="margin-top:10px;padding:10px 12px;border:2px solid var(--rmg-err-border,#dc2626);"+
                                    "border-radius:8px;background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);font-weight:600;";
                                blockBox.append(node("p",tr("multi_conflict_blocked")));
                                feedback.append(blockBox);
                            }
                            try{
                                const proposedFrames=savedCalendarFrames||
                                    normalizeDirectionalSchedules(draft,redSchedule,split).flatMap(e=>e.schedule.timeFrames);
                                const budget=estimateGuidedOperationBudget(
                                    segs.map(seg=>({existingRestrictions:seg?.restrictions,proposedTimeFrames:proposedFrames}))
                                );
                                const bLine=node("p",tr("multi_safe12_live")+": "+
                                    (budget.status==="UNKNOWN"?tr("unknown"):
                                        budget.projectedRestrictions+" / "+budget.projectedFrames+" (max "+MAX_DRAFT_TIME_FRAMES+")"));
                                bLine.dataset.guidedMultiSafe12Live="true";
                                bLine.style.cssText="margin-top:8px;padding:7px 10px;border-radius:6px;font-size:12px;font-weight:700;"+
                                    (budget.status==="OVER"?"border:1px solid var(--rmg-err-border,#dc2626);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);":
                                        "border:1px solid var(--rmg-ok-border,#bbf7d0);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#166534);");
                                feedback.append(bLine);
                                if(budget.status==="OVER"){
                                    const overWarn=node("p",tr("multi_safe12_over"));
                                    overWarn.setAttribute("role","alert");
                                    overWarn.style.cssText="margin:4px 0 0;font-size:12px;color:var(--rmg-err-text,#991b1b);font-weight:600;";
                                    feedback.append(overWarn);
                                }
                            }catch(_){}
                        }else{
                            feedback.append(renderConflictPreflight(draft,remainingSegmentFor(current.segment),redSchedule,conflictProposal));
                            const gate=currentConflictGate();
                            if(gate.blocked){
                                const blockBox=node("div");
                                blockBox.setAttribute("role","alert");
                                blockBox.style.cssText="margin-top:10px;padding:10px 12px;border:2px solid var(--rmg-err-border,#dc2626);"+
                                    "border-radius:8px;background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);font-weight:600;";
                                blockBox.append(node("p",tr(gate.reason)));
                                if(nativeEditActionAvailable()){
                                    const edit=button(tr("edit_or_delete_native"),openNativeEditRestrictions);
                                    edit.style.marginTop="4px";
                                    blockBox.append(edit);
                                }else{
                                    const hint=node("p",tr("edit_native_switch_tab"));
                                    hint.style.cssText="font-size:12px;font-weight:400;margin:6px 0 0;";
                                    blockBox.append(hint);
                                }
                                feedback.append(blockBox);
                            }
                            if(split||savedCalendarFrames){
                                try{
                                    const proposedFrames=savedCalendarFrames||
                                        normalizeDirectionalSchedules(draft,redSchedule,split).flatMap(e=>e.schedule.timeFrames);
                                    const baseSeg=remainingSegmentFor(current.segment);
                                    const budget=estimateGuidedOperationBudget([{existingRestrictions:baseSeg?.restrictions,proposedTimeFrames:proposedFrames}]);
                                    const bLine=node("p",tr("budget_total")+": "+
                                        (budget.status==="UNKNOWN"?tr("unknown"):
                                            budget.projectedRestrictions+" / "+budget.projectedFrames+" (max "+MAX_DRAFT_TIME_FRAMES+")"));
                                    bLine.dataset.guidedSplitSafe12Live="true";
                                    bLine.style.cssText="margin-top:8px;padding:7px 10px;border-radius:6px;font-size:12px;font-weight:700;"+
                                        (budget.status==="OVER"?"border:1px solid var(--rmg-err-border,#dc2626);background:var(--rmg-err-bg,#fef2f2);color:var(--rmg-err-text,#991b1b);":
                                            "border:1px solid var(--rmg-ok-border,#bbf7d0);background:var(--rmg-ok-bg,#f0fdf4);color:var(--rmg-ok-text,#166534);");
                                    feedback.append(bLine);
                                }catch(_){}
                            }
                        }
                    }else{
                        const error=node("p",tr("schedule_invalid"));
                        error.setAttribute("role","alert");
                        error.style.cssText="color:var(--rmg-err-text,#b91c1c);font-weight:600;";
                        feedback.append(error);
                    }
                    refreshNext();
                };
                const calStore=getPresetStorage();
                const savedCalendars=listLocalCalendars(calStore);
                if(calStore){
                    const calWrap=node("div");
                    calWrap.style.cssText="margin:8px 0 12px;padding:9px 11px;border:1px solid var(--rmg-info-border,#93c5fd);border-radius:8px;background:var(--rmg-info-bg,#eff6ff);";
                    if(savedCalendars.length){
                        const calLbl=node("label",tr("cal_step7_saved_label"));
                        calLbl.style.cssText="display:block;font-weight:700;color:var(--rmg-info-text,#1e3a8a);margin-bottom:5px;font-size:12px;";
                        const calSel=node("select");
                        calSel.dataset.guidedStep7Calendar="true";
                        calSel.style.cssText="display:block;width:100%;box-sizing:border-box;padding:6px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:6px;background:var(--rmg-bg,#fff);";
                        const manOpt=node("option",tr("cal_step7_manual_opt"));
                        manOpt.value="";
                        calSel.append(manOpt);
                        for(const cal of savedCalendars){
                            const opt=node("option",cal.name);
                            opt.value=cal.id;
                            opt.selected=cal.id===selectedSavedCalendarId;
                            calSel.append(opt);
                        }
                        calSel.addEventListener("change",()=>{
                            selectedSavedCalendarId=calSel.value;
                            if(selectedSavedCalendarId)directionalSchedules.enabled=false;
                            render();
                        });
                        calLbl.append(calSel);
                        calWrap.append(calLbl);
                    }
                    const createCalBtn=button(tr("cal_create_from_step7_btn"),()=>{
                        openCalendarEditor(null,{
                            stacked:true,
                            defaultCountry:current.country?.code||"",
                            onSaved:saved=>{
                                selectedSavedCalendarId=saved.id;
                                directionalSchedules.enabled=false;
                                render();
                            }
                        });
                    });
                    createCalBtn.dataset.guidedStep7CreateCal="true";
                    createCalBtn.style.cssText="margin-top:"+(savedCalendars.length?"6px":"0")+
                        ";padding:5px 10px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:6px;background:var(--rmg-bg,#fff);color:var(--rmg-link,#1d4ed8);font-size:12px;font-weight:700;cursor:pointer;";
                    calWrap.append(createCalBtn);
                    const activeFrames=activeSavedCalendarFrames();
                    if(activeFrames){
                        const note=node("p",tr("cal_step7_using_note"));
                        note.style.cssText="margin:6px 0 3px;font-size:12px;font-weight:600;color:var(--rmg-info-text,#1e3a8a);";
                        const ul=node("ul");
                        ul.style.cssText="margin:0;padding-left:18px;font-size:12px;color:var(--rmg-info-text,#1e3a8a);";
                        for(const f of activeFrames)ul.append(node("li",formatCalendarFrameLine(f)));
                        calWrap.append(note,ul);
                    }
                    dialog.append(calWrap);
                }
                const renderScheduleEditor=(container,targetSchedule,dirTag=null)=>{
                    const dates=node("div");
                    dates.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;";
                    for(const field of ["startDate","endDate"]){
                        const label=node("label",tr(field==="startDate"?"schedule_start":"schedule_end"));
                        label.style.cssText="display:block;font-weight:600;";
                        const input=node("input");input.type="date";input.value=targetSchedule[field];
                        if(dirTag)input.dataset.guidedSplitDir=dirTag;
                        input.style.cssText="display:block;box-sizing:border-box;width:100%;"+
                            "padding:7px;border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:6px;";
                        const updateDate=()=>{targetSchedule[field]=input.value;renderScheduleFeedback();};
                        input.addEventListener("input",updateDate);
                        input.addEventListener("change",updateDate);
                        label.append(input);dates.append(label);
                    }
                    container.append(dates,node("h4",tr("schedule_days")));
                    container.append(weekdayQuickBar(selectedDays=>{
                        targetSchedule.weekdays=selectedDays;
                        render();
                    }));
                    const days=node("div");
                    days.style.cssText="display:flex;flex-wrap:wrap;gap:5px;";
                    for(const day of WEEKDAYS){
                        const label=node("label"),input=node("input");
                        label.style.cssText="display:flex;gap:4px;align-items:center;"+
                            "padding:5px;border:1px solid var(--rmg-border,#cbd5e1);border-radius:6px;";
                        input.type="checkbox";input.checked=targetSchedule.weekdays.includes(day);
                        if(dirTag)input.dataset.guidedSplitDir=dirTag;
                        input.addEventListener("change",()=>{
                            targetSchedule.weekdays=input.checked?[...targetSchedule.weekdays,day]:
                                targetSchedule.weekdays.filter(value=>value!==day);
                            targetSchedule.weekdays=WEEKDAYS.filter(value=>targetSchedule.weekdays.includes(value));
                            renderScheduleFeedback();
                        });
                        label.append(input,document.createTextNode(tr(day)));days.append(label);
                    }
                    container.append(days);
                    const label=node("label"),allDay=node("input");
                    label.style.cssText="display:flex;align-items:center;gap:8px;margin:12px 0;";
                    allDay.type="checkbox";allDay.checked=targetSchedule.allDay;
                    if(dirTag){allDay.dataset.guidedSplitDir=dirTag;allDay.dataset.guidedSplitAllDay=dirTag;}
                    allDay.addEventListener("change",()=>{targetSchedule.allDay=allDay.checked;render();});
                    label.append(allDay,document.createTextNode(tr("schedule_all_day")));container.append(label);
                    if(!targetSchedule.allDay){
                        for(const [index,slot] of targetSchedule.slots.entries()){
                            const row=node("div");row.style.cssText="display:flex;gap:8px;flex-wrap:wrap;"+
                                "align-items:end;margin:8px 0;";
                            for(const prop of ["fromTime","toTime"]){
                                const field=node("label",tr(prop==="fromTime"?"schedule_from":"schedule_to"));
                                field.style.cssText="display:block;font-weight:600;";
                                const input=node("input");input.type="time";input.value=slot[prop];
                                if(dirTag){input.dataset.guidedSplitDir=dirTag;input.dataset.guidedSplitProp=prop;}
                                input.style.cssText="display:block;padding:7px;"+
                                    "border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:6px;";
                                const updateTime=()=>{
                                    targetSchedule.slots[index][prop]=input.value;
                                    renderScheduleFeedback();
                                };
                                input.addEventListener("input",updateTime);
                                input.addEventListener("change",updateTime);
                                field.append(input);row.append(field);
                            }
                            if(targetSchedule.slots.length>1)
                                row.append(button(tr("schedule_remove_slot"),()=>{
                                    targetSchedule.slots.splice(index,1);render();
                                }));
                            container.append(row);
                        }
                        const add=button(tr("schedule_add_slot"),()=>{
                            if(targetSchedule.slots.length<MAX_DRAFT_TIME_FRAMES){
                                targetSchedule.slots.push({fromTime:"08:00",toTime:"18:00"});
                                render();
                            }
                        });
                        add.disabled=targetSchedule.slots.length>=MAX_DRAFT_TIME_FRAMES;
                        container.append(add);
                    }
                };
                if(!selectedSavedCalendarId){
                    if(draft.direction==="BOTH"){
                        const splitWrap=node("div");
                        splitWrap.style.cssText="margin:8px 0 12px;padding:9px 11px;border:1px solid var(--rmg-info-border,#93c5fd);border-radius:8px;background:var(--rmg-info-bg,#eff6ff);";
                        const splitLabel=node("label"),splitToggle=node("input");
                        splitLabel.style.cssText="display:flex;align-items:center;gap:8px;font-weight:700;color:var(--rmg-info-text,#1e3a8a);cursor:pointer;";
                        splitToggle.type="checkbox";
                        splitToggle.checked=directionalSchedules.enabled;
                        splitToggle.dataset.guidedSplitToggle="true";
                        splitToggle.addEventListener("change",()=>{
                            directionalSchedules.enabled=splitToggle.checked;
                            if(splitToggle.checked){
                                directionalSchedules.fwd=cloneSchedule(redSchedule);
                                directionalSchedules.rev=cloneSchedule(redSchedule);
                            }
                            render();
                        });
                        splitLabel.append(splitToggle,document.createTextNode(tr("schedule_split_toggle")));
                        const splitHint=node("p",tr("schedule_split_intro"));
                        splitHint.style.cssText="margin:5px 0 0;font-size:12px;color:var(--rmg-info-text,#1e40af);";
                        splitWrap.append(splitLabel,splitHint);
                        dialog.append(splitWrap);
                    }
                    if(activeDirectionalSchedules()){
                        const fwdCard=node("section");
                        fwdCard.dataset.guidedSplitCard="FWD";
                        fwdCard.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:8px;padding:10px;margin:8px 0;background:var(--rmg-surface,#f8fafc);";
                        const fwdHead=node("h4",tr("schedule_split_fwd"));
                        fwdHead.style.cssText="margin:0 0 8px;color:var(--rmg-info-text,#1e3a8a);";
                        fwdCard.append(fwdHead);
                        renderScheduleEditor(fwdCard,directionalSchedules.fwd,"FWD");
                        dialog.append(fwdCard);

                        const copyBtn=button(tr("schedule_split_copy"),()=>{
                            directionalSchedules.rev=cloneSchedule(directionalSchedules.fwd);
                            render();
                        });
                        copyBtn.dataset.guidedSplitCopy="true";
                        copyBtn.style.cssText="margin:4px 0 8px;padding:6px 10px;border:1px solid var(--rmg-info-border,#2563eb);border-radius:6px;background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-link,#1d4ed8);cursor:pointer;font-size:12px;font-weight:600;";
                        dialog.append(copyBtn);

                        const revCard=node("section");
                        revCard.dataset.guidedSplitCard="REV";
                        revCard.style.cssText="border:1px solid var(--rmg-border,#cbd5e1);border-radius:8px;padding:10px;margin:8px 0;background:var(--rmg-surface,#f8fafc);";
                        const revHead=node("h4",tr("schedule_split_rev"));
                        revHead.style.cssText="margin:0 0 8px;color:var(--rmg-info-text,#1e3a8a);";
                        revCard.append(revHead);
                        renderScheduleEditor(revCard,directionalSchedules.rev,"REV");
                        dialog.append(revCard);
                    }else{
                        renderScheduleEditor(dialog,redSchedule,null);
                    }
                }
                const descWrap=node("div");
                descWrap.style.cssText="margin-top:12px;";
                const descLbl=headingWithTip("label",tr("description_label"),"tip_description");
                descLbl.style.cssText="display:block;font-weight:600;margin-bottom:4px;";
                const descArea=node("textarea");
                descArea.rows=2;
                descArea.maxLength=200;
                descArea.placeholder=tr("description_placeholder");
                descArea.value=draft.description||"";
                descArea.dataset.guidedDescription="true";
                descArea.style.cssText="display:block;box-sizing:border-box;width:100%;padding:7px;"+
                    "border:1px solid var(--rmg-border-strong,#9ca3af);border-radius:6px;font:inherit;resize:vertical;";
                descArea.addEventListener("input",()=>{draft.description=descArea.value.slice(0,200);});
                descWrap.append(descLbl,descArea);
                dialog.append(descWrap);
                dialog.append(feedback);
                renderScheduleFeedback();
            }
            if(step===6) {
                const savedFrames=activeSavedCalendarFrames();
                const schedule=savedFrames?{timeFrames:savedFrames}:normalizeRedSchedule(redSchedule);
                // Read-only design review. Never pass this object to updateSegment.
                const conversion=reviewSdkConversion(
                    draft,current.segment,redSchedule,vehicleRules,
                    current.permits,motorDraft,current.country,
                    {access:current.access,isTollSegment:current.isTollSegment}
                );
                const accentKind={BLOCKED:"red",ALLOWED:"green",TOLL:"blue"}[draft.restrictionType];
                const accent=accentKind?"var(--rmg-kind-"+accentKind+"-border,"+RESTRICTION_COLORS[draft.restrictionType].border+")":"var(--rmg-info-border,#2563eb)";
                const summaryCard=node("div");
                summaryCard.dataset.guidedSummaryCard="true";
                summaryCard.style.cssText="margin:8px 0 10px;padding:12px 14px;border:1px solid var(--rmg-border,#cbd5e1);"+
                    "border-left:5px solid "+accent+";border-radius:8px;background:var(--rmg-surface,#f8fafc);";
                const addField=(labelKey,valueText)=>{
                    const row=node("p");
                    row.style.cssText="margin:4px 0;";
                    const lbl=node("strong",tr(labelKey)+": ");
                    lbl.style.color="var(--rmg-muted,#475569)";
                    row.append(lbl,document.createTextNode(valueText));
                    summaryCard.append(row);
                    return row;
                };
                const appendDescriptionSummary=checked=>{
                    if(checked?.description){
                        const dp=node("p",tr("existing_description")+": "+checked.description);
                        dp.dataset.guidedSummaryDescription="true";
                        dp.style.cssText="margin:8px 0 0;padding:6px 8px;border-left:3px solid var(--rmg-border-strong,#64748b);background:var(--rmg-bg,#fff);border-radius:5px;font-size:13px;";
                        summaryCard.append(dp);
                    }
                };
                dialog.append(headingWithTip("h3",tr("summary"),"tip_step_summary"));
                if(draft.restrictionType==="ALLOWED"){
                    const checked=normalizeDraft(draft,current.segment);
                    const conditions=normalizeVehicleRules(
                        checked.vehicleTypes,vehicleRules,current.permits
                    );
                    addField("summary_where_label",formatWhereLine(checked.direction,checked.scope,checked.lane,tr));
                    addField("summary_rule_label",tr("allowed_default"));
                    const vTitle=node("strong",tr("vehicle_rules_summary"));
                    vTitle.style.cssText="display:block;margin:8px 0 4px;font-size:12.5px;color:var(--rmg-muted,#475569);";
                    summaryCard.append(vTitle);
                    for(const rule of conditions.vehicles){
                        const box=node("div");
                        box.style.cssText="padding:7px 9px;margin:5px 0;border-radius:6px;"+
                            "border-left:4px solid "+(rule.access==="DIRECT"?"var(--rmg-kind-green-border,#258B4C)":"var(--rmg-kind-blue-border,#1E7ACD)")+";"+
                            "background:var(--rmg-bg,#fff);";
                        box.append(node("strong",vehicleLabels[rule.vehicleType]?.[LANGS.indexOf(lang)]||rule.vehicleType));
                        if(rule.access==="DIRECT")box.append(node("p",tr("direct_access")));
                        if(rule.requiresPass){
                            const names=rule.permitIds.map(id=>
                                current.permits?.find(p=>p.id===id)?.name||id);
                            box.append(node("p",tr("country_permits")+": "+names.join(", ")));
                        }
                        if(rule.requiresOccupancy)
                            box.append(node("p",tr("vehicle_occupancy")+": "+rule.minPassengers));
                        if(rule.requiresPlate){
                            const pl=node("p",tr("vehicle_plate")+": "+formatLicensePlateRuleLabel(rule.licensePlateRule));
                            pl.dataset.guidedSummaryPlate="true";
                            box.append(pl);
                        }
                        if(rule.requiresPass&&rule.requiresOccupancy)
                            box.append(node("p",tr("both_conditions")));
                        summaryCard.append(box);
                    }
                    const oth=node("p",tr("others_blocked"));
                    oth.style.cssText="margin:4px 0;font-size:12.5px;color:var(--rmg-muted,#475569);";
                    summaryCard.append(oth);
                    renderScheduleSummary(schedule,summaryCard);
                    appendDescriptionSummary(checked);
                }else if(draft.restrictionType==="BLOCKED"){
                    const checked=normalizeDraft(draft,current.segment);
                    const motor=normalizeMotorDraft(motorDraft,
                        checked.vehicleTypes.includes("MOTORCYCLE"));
                    addField("summary_where_label",formatWhereLine(checked.direction,checked.scope,checked.lane,tr));
                    if(!checked.vehicleTypes.length){
                        addField("summary_rule_label",tr("blocked_everyone"));
                    }else{
                        addField("summary_rule_label",tr("blocked_preview")+": "+
                            checked.vehicleTypes.map(type=>
                                vehicleLabels[type]?.[LANGS.indexOf(lang)]||type).join(", "));
                        const onlyP=node("p",tr("blocked_only_selected"));
                        onlyP.style.cssText="margin:2px 0 4px;font-size:12.5px;color:var(--rmg-muted,#475569);";
                        summaryCard.append(onlyP);
                    }
                    if(checked.vehicleTypes.includes("MOTORCYCLE")){
                        const preserved=activeReplacementMotorSpec();
                        if(motor.mode==="ALL_MOTORCYCLES"&&preserved){
                            const note=node("p",tr("native_engine_row_count")+": "+preserved.count+" · "+tr("motor_edit_preserve_note"));
                            note.dataset.guidedMotorEditPreserve="true";
                            note.style.cssText="margin:6px 0;padding:7px 9px;border-left:3px solid var(--rmg-info-border,#2563eb);background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);border-radius:6px;font-size:12px;font-weight:600;";
                            summaryCard.append(note);
                        }else if(motor.mode==="ALL_MOTORCYCLES"){
                            summaryCard.append(node("p",tr("motor_ban_all")));
                        }else{
                            summaryCard.append(node("p",tr("motor_ban_conditional")));
                            for(const entry of motor.conditions){
                                const engine=tr(entry.engineType==="FUEL"?"motor_select_fuel":"motor_select_electric");
                                const cmp=entry.operator==="ALL"?tr("motor_compare_all"):
                                    entry.operator==="LT"?"<":"≤";
                                const unit=entry.engineType==="FUEL"?"cc":"kW";
                                const description=entry.operator==="ALL"?engine+" · "+cmp:
                                    engine+" · "+cmp+" "+entry.capacityThreshold+" "+unit;
                                summaryCard.append(node("p",description));
                            }
                        }
                    }
                    renderScheduleSummary(schedule,summaryCard);
                    appendDescriptionSummary(checked);
                }else if(draft.restrictionType==="TOLL"){
                    const checked=normalizeDraft(draft,current.segment);
                    const tollNote=node("p",tr("toll_rule_native_note"));
                    tollNote.dataset.guidedTollNativeNote="true";
                    tollNote.style.cssText="margin:6px 0;padding:7px 9px;border-left:3px solid var(--rmg-info-border,#2563eb);border-radius:6px;background:var(--rmg-info-bg,#eff6ff);color:var(--rmg-info-text,#1e3a8a);font-size:12px;font-weight:600;";
                    addField("summary_where_label",formatWhereLine(checked.direction,checked.scope,checked.lane,tr));
                    addField("summary_rule_label",tr("toll_preview")+": "+
                        checked.vehicleTypes.map(type=>
                            vehicleLabels[type]?.[LANGS.indexOf(lang)]||type).join(", "));
                    const nonEx=node("p",tr("toll_nonexempt"));
                    nonEx.style.cssText="margin:2px 0 4px;font-size:12.5px;color:var(--rmg-muted,#475569);";
                    summaryCard.append(nonEx,tollNote);
                    renderScheduleSummary(schedule,summaryCard);
                    appendDescriptionSummary(checked);
                }
                dialog.append(summaryCard);
                step6ApplyBox=node("section");
                dialog.append(renderBeforeAfterPreview(schedule,conversion));
                dialog.append(step6ApplyBox);
            }
            const footer=node("div");footer.style.cssText="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;";
            footer.append(button(tr("close"),()=>dialog.close(),"secondary"));
            if(step>0)footer.append(button(tr("back"),()=>{
                const previous=previousWizardStep(step,draft.restrictionType,draft.vehicleTypes);
                if(previous!==null){step=previous;render();}
            },"secondary"));
            if(step!==6){
                const next=button(tr("next"),advance,"primary");
                next.dataset.guidedNext="true";
                next.disabled=(step===0&&(!SCOPES.includes(draft.scope)||!LANES.includes(draft.lane)))||
                    (step===4&&(draft.restrictionType==="TOLL"||draft.restrictionType==="ALLOWED")&&!draft.vehicleTypes.length) ||
                    (step===5&&!isAdvancedValid())||
                    (step===7&&!isScheduleValid())||
                    (step===7&&currentConflictGate().blocked);
                footer.append(next);
            }
            dialog.append(footer);
        }
        render();
        dialog.showModal();
    }
    async function start(){
        for(let i=0;i<120 && typeof page.getWmeSdk!=="function";i++)await new Promise(r=>setTimeout(r,500));
        if(typeof page.getWmeSdk!=="function")return;
        sdk=page.getWmeSdk({scriptId:ID,scriptName:"Restriction Manager 4.0 RC",mode:"async"});
        ensureGuidedStyles();
        const tab=await sdk.Sidebar.registerScriptTab();
        pane=tab.tabPane;
        tabLabelNode=tab.tabLabel;
        tabLabelNode.textContent="RM 4.0 RC";
        // Official WME Studio script-bar metadata (Settings > Developers):
        // Studio cannot read @icon, so name and a square >=32px icon live on the tab label.
        try{
            const gmScript=(typeof GM_info==="object"&&GM_info&&typeof GM_info.script==="object")?GM_info.script:null;
            const studioName=(typeof gmScript?.name==="string"&&gmScript.name.trim())?gmScript.name.trim():"Restriction Manager";
            const studioIcon=(typeof gmScript?.icon==="string"&&/^(https:|data:image\/|blob:)/.test(gmScript.icon.trim()))?gmScript.icon.trim():STUDIO_ICON_URL;
            tabLabelNode.title=studioName;
            if(tabLabelNode.dataset){
                tabLabelNode.dataset.scriptName=studioName;
                tabLabelNode.dataset.iconUrl=studioIcon;
            }
            if(typeof tabLabelNode.setAttribute==="function"){
                tabLabelNode.setAttribute("data-script-name",studioName);
                tabLabelNode.setAttribute("data-icon-url",studioIcon);
            }
        }catch(_){}
        const root=node("div");root.id=ID+"-root";root.style.padding="12px";pane.append(root);
        if(typeof sdk?.Events?.on==="function"){
            try{
                sdk.Events.on({
                    eventName:"wme-save-finished",
                    eventHandler:()=>{handleWmeSaveFinished().catch(()=>{});}
                });
            }catch(_){}
        }
        const hasWas=(typeof WmeAlertSystem!=="undefined"&&typeof WmeAlertSystem?.ready==="function")||
            typeof page?.WmeAlertSystem?.ready==="function";
        if(hasWas)wasPending=true;
        updateTabBadge();
        await refresh();
        if(hasWas){
            initWmeAlertSystem().finally(()=>{
                wasPending=false;
                updateTabBadge();
                checkUpdateNotice();
            });
        }else{
            checkUpdateNotice();
        }
        if(readExpiryConfig(getPresetStorage()).sheetUrl){
            syncExpirySheet("list",true).catch(()=>{});
        }
        setInterval(refresh,1200);
    }
    start().catch(e=>console.warn("[Restriction Manager] Startup failed:",e?.message || "Unavailable"));
})();
