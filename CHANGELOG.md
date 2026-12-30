# Changelog

Version numbers follow the MAJOR.MINOR.PATCH convention. Stable builds are distributed via GitHub Releases.

## [4.0.9] — 2026-12-30
Stable release promoted from Alpha `4.0.19-alpha.1` (identity, version and update highlights aside). It bundles Alphas `4.0.18-alpha.1`, `4.0.18-alpha.2`, and `4.0.19-alpha.1` plus `DESIGN.md`, confirmed live by the editor on 2026-12-30 in WME Standard and Beta (details below).
### Added & Fixed
- **Consistent multi-segment edit label, preloaded Guided Edit & accessible Edit Hub (1–20 segments):** keeps *«Modifica restrizione guidata (X segmenti)»* whenever any selected segment has existing or unreadable restrictions, opens directly in preloaded `EDIT` mode for 1 common editable rule, and opens an accessible Edit Hub for 2+/partial/locked/duplicate rules with targeted multi-segment edit, delete & recreate, and delete keeping sibling and `editable: false` rows intact.
- **Native panel & sidebar multi-line button fix:** defensive intrinsic-sizing CSS prevents two-line multi-segment button labels inside `#edit-panel` from clipping or overlapping the inline *Copy / Clear…* pills below.
- **`DESIGN.md` & general UI/UX/accessibility polish:** codified 109 color tokens (`primary`, `light`, `dark`, `black`, `action`), typography, radii, spacing, motion rules, and 10 components (linted via `@google/design.md`, `errors: 0`); unified single `EDIT` progress/quick-jump bar; compact semantic `.rmg-card` + `.rmg-meta-chip` existing-restriction cards; Step 4 `.rmg-check-card` selectors + live Red status pill; danger red confirmation buttons on single-segment Delete; sticky `.rmg-dialog-footer` across all modals + `Back` scroll-to-top; clean sidebar header/context bar/count badges + smooth `::details-content` motion respecting reduced motion; `aria-labelledby` across all modals, `aria-label` on icon buttons/selects/inputs, clickable `?` tooltip badges without toggling `<summary>`, and IME-safe `Enter` submit + `aria-expanded`/focus on inline Save-as-preset forms.
### Compatibility & Safety
- Preset (`rtmgr:`), calendar (`rmcal:`), expiry (`rmexp:*`), Google Sheet sync, and JSON backup (`rmBackupVersion: 1`) formats unchanged. Sole `Segments.updateSegment` call site, fail-closed conflict/permission/TOLL/duplicate/SAFE20 gates, post-write verification, `undo()` rollback, no `hasToll` mutation, and manual WME Save only.

## Alpha history included in 4.0.9

## [4.0.19-alpha.1] — 2026-12-30 (Alpha, branch `develop/v4-guided-restrictions`)
Design system codification (`DESIGN.md`) and general UI/UX, accessibility, and keyboard polish across sidebar, wizard, existing restriction cards, and all modals (`dist/Restriction_Manager.user.js` stable `4.0.8` untouched). **Confirmed live by the editor on 2026-12-30 in WME Standard and Beta.**
### Added & Improved
- **Adopted `DESIGN.md` (`google-labs-code/design.md`):** codified 109 color tokens (`primary`, `light`, `dark`, `black`, `action`), typography scales, radii, spacing, motion rules, and 10 components at repo root; linted cleanly with `npx -y @google/design.md lint DESIGN.md` (`errors: 0`). Zero build or npm overhead added to the userscript.
- **UI/UX polish & visual hierarchy:**
  - Unified single progress + quick-jump navigation bar in `EDIT` mode (`data-guided-edit-nav="true"` reusing `.rmg-progress` + `.rmg-progress-hint`, removing the duplicate step bar inside the banner).
  - Compact semantic existing-restriction cards (`.rmg-card[data-rmg-kind="red|green|blue|warn"]` with left color stripe) and pill metadata rows (`.rmg-meta-row` / `<p class="rmg-meta-chip">`, warning/danger tones for read-only and expired rows) preserving all localized `existing_*` fields.
  - Step 4 vehicle selectors upgraded to `.rmg-check-card` full-row cards on both Red and Green/Blue paths, with a live Red status pill (`data-guided-red-live-status="true"`, `role="status"`).
  - Reordered collapsed read-only existing-restrictions reference box below Lane Type in Step 0 (`EDIT`/`DELETE_AND_RECREATE` single-segment modes).
  - Clean sidebar header (`.rmg-panel-head`, `.rmg-panel-title`, `.rmg-ver-badge`), structured context bar (`.rmg-context-bar`), unified alert boxes (`.rmg-alert[data-tone="warn|danger|ok"]`), tinted compact action buttons (`.rmg-btn-sm` + `.rmg-btn-tint-*`), accordion count badges (`.rmg-count-badge[data-warn]`), and progressive `details.rmg-accordion::details-content` smooth slide respecting `prefers-reduced-motion` and WME Studio reduced-motion flags.
  - Consistent sticky `.rmg-dialog-footer` across all dialogs (with right-aligned primary *Next* button via `margin-inline-start: auto`), `scrollbar-gutter: stable`, `Back` button resets `dialog.scrollTop = 0`, and danger red confirmation buttons (`rmg-btn-danger`) on single-segment `openDeletePreview` / `openQuickDeletePreview` / `openTargetedDeletePreview`.
- **Accessibility & keyboard UX:**
  - Shared `createGuidedDialog` and `setDialogTitle` helpers wire matching `aria-labelledby` headings, theme sync, tooltip cleanup, and keyboard isolation across `openWizard`, `openDeletePreview`, `openQuickDeletePreview`, `openTargetedDeletePreview`, `openPresetApplyPreview`, `openClipboardPastePreview`, `openCalendarOnlyApplyPreview`, `openCalendarEditor`, and `openExpirySheetSetupDialog`.
  - Added `aria-label` on selects, preset name inputs, and icon-only buttons (`🗑️` in Expiry, `—` and `✕` in Notification Center).
  - Made `?` tooltip badges (`infoTipBadge`) clickable and keyboard-activatable (`Enter`/`Space`) calling `preventDefault()` + `stopPropagation()` so clicking `?` inside `<summary>` shows the tooltip without toggling the accordion.
  - Added `aria-expanded`, focus-on-open, and IME-safe `Enter` submit (`!ev.isComposing`) on inline Save-as-preset forms (single restriction row, clipboard, wizard draft, and local presets section).
### Compatibility & Safety
- All write-safety invariants unchanged: sole `Segments.updateSegment` call site, mandatory Before/After confirmation, pre-write freshness recheck, canonical post-write verification, surgical `undo()` rollback, `editable: false` untouched, no `hasToll` mutation, **manual WME Save only**, 7 languages preserved, and privacy-safe inspector unchanged.
- **Verification status:** `DESIGN.md` lint (`errors: 0`), syntax, `validate.cjs`, `promote-alpha.cjs --check`, and expanded `tests/guided-alpha.cjs` (incl. `4.0.19-alpha.1` fake-DOM checks) green; CI green (`52773199196`); **confirmed live by the editor on 2026-12-30** in WME Standard & Beta.

## [4.0.18-alpha.2] — 2026-12-30 (Alpha, branch `develop/v4-guided-restrictions`)
Native segment panel and sidebar button text overflow/overlap fix for multi-line labels (`dist/Restriction_Manager.user.js` stable `4.0.8` untouched). **Confirmed live by the editor on 2026-12-30 in WME Standard and Beta (bundled in `4.0.9`).**
### Fixed
- **Prevent multi-line button text overflow and overlap (`#rm-guided-alpha-native.rmg-btn`, `#rm-guided-alpha-root .rmg-btn`, `#rm-guided-alpha-native-cp .rmg-cp-mini-btn`):** enforced intrinsic `height: auto` / `block-size: auto`, `max-height: none` / `max-block-size: none`, `line-height: 1.3`, `white-space: normal`, `overflow-wrap: break-word`, balanced wrapping (`text-wrap: balance`), and `flex: 0 0 auto` (plus `margin: 6px 0 8px` on `.rmg-native-cp-bar`) so WME's fixed-height `<button>` styles inside `#edit-panel` cannot clip or spill two-line multi-segment labels onto the inline *Copy / Clear…* pills below. Theme colors, borders, radii, hover, and disabled states remain untouched.
### Compatibility & Safety
- Pure CSS layout fix; no behavior, write-gate, storage, or preset/calendar format changes.
- **Verification status:** automated Node/CSS regression and fake-DOM tests passing in `tests/guided-alpha.cjs`; CI green (`52768873280`); **confirmed live by the editor on 2026-12-30** in WME Standard & Beta.

## [4.0.18-alpha.1] — 2026-12-30 (Alpha, branch `develop/v4-guided-restrictions`)
Multi-segment edit button label consistency, direct preloaded Guided Edit (1–20 segments), and accessible Edit Hub for existing restrictions (`dist/Restriction_Manager.user.js` stable `4.0.8` untouched). **Functional behavior confirmed live by the editor on 2026-12-30** (native panel button overflow reported in screenshot and fixed in `4.0.18-alpha.2`).
### Fixed & Added
- **Consistent multi-segment edit button label (`launchButtonLabelKeyForSegments`):** sidebar, WME native panel (`placeNative`), and modal heading (`openWizard`) now keep *«Modifica restrizione guidata (X segmenti)»* whenever any selected segment has existing or unreadable restrictions, instead of switching to *«Crea restrizione guidata (X segmenti)»*.
- **Direct preloaded Guided Edit (1–20 segments):** clicking *«Modifica restrizione guidata»* when all selected segments share a single common editable, preloadable restriction opens directly in preloaded `EDIT` mode with all active options preserved, quick-jump step buttons, *Elimina questa restrizione*, and *+ Aggiungi nuova restrizione*.
- **Accessible «Restrizioni già presenti» Edit Hub (`groupExistingRestrictionsForEdit`):** when 2+ restrictions exist, rules differ or are only partial across segments, duplicates appear on the same segment, or non-preloadable/read-only (`editable: false`)/unreadable rows are present, opens an accessible `<dialog>` Hub (`data-guided-edit-hub="true"`, `aria-labelledby`) listing grouped restriction cards with active options, common vs partial badges, *Modifica guidata* / *Modifica su N segmenti* / *Modifica su #id*, *Elimina e ricrea*, targeted *Elimina*, *+ Aggiungi nuova restrizione*, *Elimina modificabili (X)*, and *Chiudi*. Duplicate identical rows on a single segment stay individually editable/deletable, while duplicate rows on the same segment in multi-segment mode fail closed (`edit_multi_duplicate_in_segment`).
- **Multi-segment existing action plans & targeted delete (`buildMultiSegmentExistingActionPlan`, `openTargetedDeletePreview`):** delegates strictly to `buildExistingActionPlan` + `countSafe20PerSegment` per segment, excludes only the targeted row during Step 7 conflict/SAFE20 checks while blocking sibling conflicts, adds `editingExistingTollBySegment` handling in `checkMultiTollRoadCompatibility`, and supports targeted single-restriction deletion across multiple segments without touching siblings or `editable: false`.
- **7-language updates (`it/en/fr/es/de/pt/pt-BR`):** updated `multi_existing_alert_body` and added 15 jargon-free labels for Hub, multi-edit/recreate banners, duplicate-in-segment guard, and targeted delete dialog; `UPDATE_HIGHLIGHTS_VERSION` set to `"4.0.18"` with all 7 `update_highlights` ≤ 260 chars.
### Compatibility & Safety
- All writes remain routed through the sole `Segments.updateSegment` call site (`executeControlledBatchWrite` → `executeControlledSegmentWrite`) with mandatory Before/After confirmation, pre-write freshness recheck, canonical post-write verification, surgical `undo()` rollback, and **manual WME Save only**.
- `editable: false` rows, missing permissions, mixed-country permits, global `TOLL` road blocks, sibling conflicts, multi-segment duplicates, and SAFE20 overflows remain strictly blocked (*fail-closed*).
- **Verification status:** automated Node unit and fake-DOM integration tests passing in `tests/guided-alpha.cjs`; CI green (`52766453717`); **functional behavior confirmed live by the editor on 2026-12-30** (visual button overflow screenshot fixed in `4.0.18-alpha.2`).

## [4.0.8] — 2026-12-30
Stable release promoted from Alpha `4.0.17-alpha.1` (identity, version and update highlights aside), confirmed live by the editor on 2026-12-30 in WME Standard and Beta (details below).
### Added
- **Quick session Copy/Paste (segment or single row, incl. read-only `editable: false`):** copy all restrictions or a single rule without creating a preset, with automatic `H:MM` → `HH:MM` normalization and motorcycle `engineCapacities` capture.
- **4 controlled paste modes (1–20 segments):** *Replace A→B* (`REPLACE_FWD`), *Replace B→A* (`REPLACE_REV`), *Replace all (Exact)* (`REPLACE_EXACT`), and *Append (Merge)* (`APPEND`) inside a compact Before/After modal with live mode switching, SAFE20 budget, safe directional re-targeting (exact-clone dedup + self-overlap blocking), and mandatory confirmation checkbox.
- **Inline WME quick bar, WME-style tabular inspector, Save-as-preset & shortcuts:** compact inline bar below the guided button (*Copy*, *Replace A→B*, *Replace B→A*, *Clear…*), new `Quick Copy / Paste` sidebar accordion with privacy-safe 7-language table (Light/Dark/Full Black/WME Studio WCAG AA, zero Raw JSON / pass IDs / plate codes / engine JSON), **Save clipboard as preset**, and guarded shortcuts `Alt+Shift+C` / `Alt+Shift+V` / `Alt+Shift+B`.
- **Directional Quick Delete (1–20 segments):** single-segment and multi-segment deletion with *All directions* / *Only A→B* / *Only B→A* scope selector when mixed directions exist, retaining the opposite direction and motorcycle rules while protecting `editable: false`.
### Compatibility & Safety
- Preset, calendar and JSON backup formats unchanged. Sole `Segments.updateSegment` call site, fail-closed conflict/permission/TOLL/SAFE20 gates, post-write verification, `undo()` rollback, no `hasToll` mutation, and manual WME Save only.

## Alpha history included in 4.0.8

## [4.0.17-alpha.1] — 2026-12-30 (Alpha, branch `develop/v4-guided-restrictions`)
Quick session Copy/Paste and directional Quick Delete integrated natively in the Alpha channel (inspired by `WME Segment Restrictions Copy/Paste`; `dist/Restriction_Manager.user.js` stable `4.0.7` untouched). **Confirmed live by the editor on 2026-12-30.**
### Added
- **Session Copy/Paste (`buildClipboardFromSegment`, `buildClipboardFromSingleRestriction`, `buildClipboardPastePlan`):** copy all restrictions from a segment or a single rule from the existing list (including read-only / `editable: false` source restrictions via `allowReadOnlyTemplate: true`), with automatic `H:MM` → `HH:MM` normalization and motorcycle `engineCapacities` capture.
- **4 controlled paste modes (1–20 segments):** *Replace A→B* (`REPLACE_FWD`), *Replace B→A* (`REPLACE_REV`), *Replace all (Exact)* (`REPLACE_EXACT`), and *Append (Merge)* (`APPEND`) inside a compact Before/After modal with live mode switching, SAFE20 budget, and mandatory confirmation checkbox.
- **Safe directional re-targeting (`retargetClipboardItems`):** updates `direction` (and `rawJson.direction` for motorcycle rows), automatically deduplicates identical symmetric `FWD`+`REV` clones, and blocks overlapping rules from mixed source directions (`cp_retarget_self_overlap`).
- **WME-style tabular inspector (`buildClipboardInspectorGroups`):** semantic, scrollable table in the new `Copia / Incolla rapido` sidebar accordion (5th accordion) and outgoing preview inside the paste modal, supporting Light/Dark/Full Black/WME Studio (WCAG AA) and all **7 languages** (`it/en/fr/es/de/pt/pt-BR`). **Privacy-safe:** no `console.log` of payloads, no Raw JSON, no pass IDs, no raw license plate codes, and no raw engine JSON.
- **Inline WME quick bar (`#rm-guided-alpha-native-cp`):** compact bar placed directly after `#rm-guided-alpha-native` with *Copy*, *Replace A→B*, *Replace B→A* (context-aware disabled states + tooltips), and *Clear…* (Quick Delete).
- **Save clipboard as preset & keyboard shortcuts:** save session clipboard directly to `rtmgr:` local presets (with existing sheet sync integration), plus guarded shortcuts `Alt+Shift+C` (Copy), `Alt+Shift+V` (Replace A→B modal), and `Alt+Shift+B` (Replace B→A modal), ignored inside inputs and while dialogs are open.
- **Directional Quick Delete (`ALL` / `FWD` / `REV`):** extended `buildMultiSegmentDeletePlan` with backwards-compatible `directionFilter`, added single-segment Quick Delete button in the sidebar, and unified `openQuickDeletePreview` (1–20 segments) with live scope selector when mixed directions exist.
### Compatibility & Safety
- All writes go exclusively through `executeControlledSegmentWrite` / `executeControlledBatchWrite` (sole `Segments.updateSegment` call site), with mandatory Before/After confirmation, pre-write freshness recheck, canonical post-write verification, surgical `undo()` rollback, and **manual WME Save only**.
- `editable: false` rows, legacy unwritable categories (`TRUCK`/`HYBRID`/`RV`), conflicts on `APPEND` or retained `BOTH` rows, unavailable one-way directions, incompatible global `TOLL` roads, missing edit permissions, and SAFE20 overflows remain strictly blocked (*fail-closed*).
- **Verification status:** automated Node unit and fake-DOM integration tests passing in `tests/guided-alpha.cjs`, `tests/validate.cjs`, and `promote-alpha.cjs --check`; CI green (`52748268184`), and **confirmed live on 2026-12-30** in WME Standard and Beta.

## [4.0.7] — 2026-12-29
Stable release promoted from Alpha `4.0.16-alpha.3` (identity, version and update highlights aside). It bundles Alphas `4.0.16-alpha.1`, `4.0.16-alpha.2`, and `4.0.16-alpha.3`, confirmed live by the editor on 2026-12-29 in WME Standard and Beta (details below).
### Added
- **All 5 writable WME vehicle types (`PUBLIC_TRANSPORTATION` added):** `PRIVATE`, `EV`, `MOTORCYCLE`, `PUBLIC_TRANSPORTATION`, and `TAXI` across Red (`BLOCKED`), Green (`ALLOWED`), and Blue (`TOLL`), fully localized in all 7 languages (`it/en/fr/es/de/pt/pt-BR`).
- **Unified multi-row `OR` / intra-row `AND` rule builder (Step 4 for Green & Blue):** multiple `OR` rule rows (including duplicate vehicle types), **«Any vehicle»** (`vehicleTypes: []` in `FREE` rules with ≥ 1 active condition), occupancy selector (`0 / 2+ / 3+ / 4+`), searchable per-row pass picker, and 8-country license plates — with full parity on Blue `TOLL` exemptions.
- **Optional «Repeat every year» (`repeatYearly`):** Step 7 and Guided Edit preload when both start and end dates are set, with conservative conflict handling.
### Changed & Fixed
- **Save presets from read-only segments / `editable: false` restrictions:** whole-segment and per-row *Save as preset* now work on read-only source segments while keeping edit/delete/recreate blocked and requiring edit permissions on the target segment when applying.
- **Legacy single-digit hour normalization (`"6:00"`, `"9:00"` → `"06:00"`, `"09:00"`):** eliminates false *«Validità da verificare nel pannello WME»* notices, false *«Struttura da verificare»* blocks, lexicographical time-comparison errors, and blank `<input type="time">` preloads on older WME segments.
- **Preset & Guided Edit parity fixes:** fixed «Any vehicle» inspection/display on conditional `FREE` rules, restricted motorcycle `engineCapacities` checks strictly to `BLOCKED` profiles, allowed empty known sibling arrays in `vehicleRules`, supported `weekdays: null` → all 7 weekdays in preload, and added conservative `repeatYearly` / `dayAlternation` conflict checks on preset apply.
### Compatibility & Safety
- Preset, calendar and JSON backup formats unchanged. Sole `Segments.updateSegment` call site, rollback on mismatch, no `hasToll` mutation, and manual WME Save only.

## Alpha history included in 4.0.7

## [4.0.16-alpha.3] — 2026-12-29 (Alpha, branch `develop/v4-guided-restrictions`)
Legacy single-digit hour normalization fix discovered on live Ontario `Hwy 404 S HOV` 4-restriction segment (`dist/Restriction_Manager.user.js` stable `4.0.6` untouched). **Confirmed live by the editor on 2026-12-29.**
### Fixed
- **Accept and normalize legacy WME single-digit hour times (`"6:00"`, `"9:00"` → `"06:00"`, `"09:00"`):** added pure helper `normalizeScheduleTime` (keeping `isScheduleTime` strict `HH:MM` for drafts and outgoing SDK writes) and applied it on read/audit/serialization/preset/verify paths (`inspectNativeTimeFrame`, `compareInternalCalendarFrames`, `inspectRestrictionUpdateShape`, `serializeExistingRestrictionForSdk`, `verifyAppliedSegmentRestrictions`, `normalizePresetRestrictionData`). Eliminates false `"Struttura da verificare"` (`preservation_field_shape`) blocks when saving presets, false `Validità da verificare nel pannello WME` warnings, lexicographical `"6:00" >= "10:00"` bugs in conflict comparisons, blank `<input type="time">` preloads in Guided Edit, and false post-write rollbacks if WME echoes back `H:MM`.
### Compatibility & Safety
- Outgoing writes, drafts, and stored presets always use canonical `HH:MM` (`"06:00"`, `"09:00"`). Truly invalid times (`"24:00"`, `"6:60"`, `"06:00:00"`, whitespace, non-strings) remain strictly rejected (`reviewRequired: true` / `preservation_field_shape` / `preset_corrupt_error`).
- **Verification status:** automated Node regression tests passing in `tests/guided-alpha.cjs`, CI green, and **confirmed live on 2026-12-29** (no `Validità da verificare nel pannello WME` warning, 4-restriction preset saves and applies 1:1 to other segments, all other checks positive).

## [4.0.16-alpha.2] — 2026-12-28 (Alpha, branch `develop/v4-guided-restrictions`)
Two preset safety and usability fixes in the Alpha channel (`dist/Restriction_Manager.user.js` stable `4.0.6` untouched). **Confirmed live by the editor on 2026-12-29 (via `4.0.16-alpha.3`).**
### Changed & Fixed
- **Save presets from read-only segments / `editable: false` restrictions:** `buildPresetFromSegment` and `buildPresetFromSingleRestriction` now pass opt-in `allowReadOnlyTemplate: true` to `serializeExistingRestrictionForSdk`, allowing valid writable restrictions to be copied as local presets even when the source restriction has `editable: false` or the editor lacks edit permission on the source segment. The per-row *«Salva come preset»* button is now visible on locked (`editable: false`) cards too while keeping `edit_locked_note` visible and edit/recreate/delete actions hidden.
- **Conservative `repeatYearly` and `dayAlternation` conflict checks on preset apply:** `presetRowsConflictWithExisting` now treats `repeatYearly: true` (both existing and proposed) and proposed `dayAlternation != null` conservatively as overlapping when direction and lane match, preventing a yearly recurring preset from slipping past the conflict gate against another year's restriction. Empty targets, opposite directions, and non-overlapping distinct lanes remain allowed.
### Compatibility & Safety
- All non-negotiable invariants preserved: `serializeExistingRestrictionForSdk` still blocks `editable: false` by default and returns the true `editable` boolean; `preloadExistingRestrictionToWizard` explicitly forces `allowReadOnlyTemplate: false`; unknown `editable` (`null`/non-boolean), legacy unwritable vehicle types (`TRUCK`/`HYBRID`/`RV`), missing `BLOCKED` motorcycle data, and applying presets to segments without edit permissions (`conversion_no_permission`) or with locked existing rows (`preservation_field_permission`) all remain strictly blocked.
- **Verification status:** automated Node unit, fail-closed, conflict, and fake-DOM tests passing in `tests/guided-alpha.cjs`, CI green, and **confirmed live on 2026-12-29** (via `4.0.16-alpha.3`).

## [4.0.16-alpha.1] — 2026-12-28 (Alpha, branch `develop/v4-guided-restrictions`)
Full parity with writable native Waze Map Editor segment restrictions in the Alpha channel (`dist/Restriction_Manager.user.js` stable `4.0.6` untouched). **Confirmed live by the editor on 2026-12-29 (via `4.0.16-alpha.3`).**
### Added
- **All 5 writable WME vehicle types (`PUBLIC_TRANSPORTATION` added):** `VEHICLE_TYPES` now exposes `PRIVATE`, `EV`, `MOTORCYCLE`, `PUBLIC_TRANSPORTATION`, and `TAXI` across Red (`BLOCKED`), Green (`ALLOWED`), and Blue (`TOLL`), with full 7-language translations (`it/en/fr/es/de/pt/pt-BR`). Legacy read-only SDK categories (`TRUCK`, `HYBRID`, `RV`, etc.) remain blocked and preserved read-only.
- **Unified multi-row `OR` / intra-row `AND` rule builder (Step 4 for Green & Blue):** combines vehicle selection and conditions into a single Step 4 screen (`[0, 3, 4, 7, 6]`), supporting multiple `OR` rule rows (including multiple rows for the same vehicle type), **«Qualsiasi veicolo»** (`vehicleTypes: []` strictly limited to `FREE` rules with ≥ 1 active condition), occupancy pill selector (`0 / 2+ / 3+ / 4+`), searchable per-row pass picker with unique IDs, and 8-country license plate rules. Blue (`TOLL`) exemptions now support the exact same conditions as Green (`ALLOWED`).
- **Optional «Ripeti ogni anno» (`repeatYearly`):** added to Step 7 (enabled and selectable only when both start and end dates are set) and Guided Edit preload; treated conservatively in conflict preview (never declared `SEPARATE` on same direction/lane).
### Changed & Fixed
- **«Qualsiasi veicolo» (`vehicleTypes: []`) inspection, presets & Guided Edit:** fixed `inspectNativeVehicleCondition`, `inspectRestrictionUpdateShape`, `reviewVehicleConflictEffects`, `serializeExistingRestrictionForSdk`, `normalizePresetRestrictionData`, `evaluateControlledWriteGate`, and `renderExistingRestrictionList` so native conditional `FREE` rules with `vehicleTypes: []` (such as Ontario HOV rules) display as **«Qualsiasi veicolo»** instead of *«Non rilevato»* and can be saved as presets, applied, and edited in Guided Edit without *«Struttura da verificare»*. Neutral `minPassengers: 0` stays conservative (`UNKNOWN`) in the diagnostic reader while still displaying the «Qualsiasi veicolo» target label.
- **Hidden audit & preload bug fixes:** restricted motorcycle `engineCapacities` checks (`native_engine_review` / `restrictionHasMotorcycle`) strictly to `BLOCKED` profiles (eliminating false blocks when saving/editing Green or Blue rules containing `MOTORCYCLE`), allowed empty known sibling arrays (e.g. `{ FREE: [...], BLOCKED: [] }`) in `vehicleRules`, and supported `weekdays: null` → all 7 weekdays plus `repeatYearly: true` (with both dates) in `preloadExistingRestrictionToWizard`.
- **Cleaner UX & 7-language copy:** removed outdated `conversion_conditions` warning on Pass+Occupants, removed 9 obsolete single-row Step 4/5 labels while keeping zero orphan keys, and updated `update_highlights` for `4.0.16` (≤ 260 chars across all 7 languages).
### Compatibility & Safety
- All non-negotiable invariants preserved: sole `Segments.updateSegment` entry point in `executeControlledSegmentWrite`, manual WME Save only, `editable: false` untouched, hard conflict blocking, SAFE20 per segment, no `hasToll` mutation + `toll_road_all_vehicles_blocked` guard, pass/plate/engine redaction in logs/diagnostics, backward-compatible `rtmgr:` `FORMAT = 5` presets and `rmBackupVersion: 1` backups.
- **Verification status:** automated Node unit, fail-closed, 7-language, preset, and fake-DOM end-to-end tests passing in `tests/guided-alpha.cjs`, CI green, and **confirmed live on 2026-12-29** (via `4.0.16-alpha.3`).

## [4.0.6] — 2026-12-08
Stable release promoted from Alpha `4.0.15-alpha.1` (identity, version and update highlights aside). It bundles Alpha `4.0.14-alpha.1` (confirmed live on 2026-12-07) and Alpha `4.0.15-alpha.1` (confirmed live on 2026-12-08) in WME Standard and Beta (details below).
### Added
- **Brazilian Portuguese (`pt-BR`) as 7th full interface language:** complete `pt-BR` localization across all 649 labels and 4 vehicle classes using WME Brazil terminology (*pedágio*, *faixa*, *placa*, *salvar*, *excluir*, *arquivo*, *Planilha Google*), plus `resolveSupportedLang(localeCode)` so WME `pt-BR`/`pt_BR` resolves cleanly without colliding with European Portuguese (`pt`/`pt-PT`).
### Changed & Fixed
- **Permission-aware disabling of guided restriction buttons (single & multi-segment):** when the WME editor lacks editing permission on one or more selected segments (or when WME disables its native restrictions anchor), guided create/edit/delete/apply buttons in both the WME segment panel and script sidebar remain visible but dimmed and disabled with an explanatory tooltip, alert banner, and runtime fail-closed entry guards, while read-only actions (*Salva come preset*, *Salva dal segmento*, viewing restrictions, managing local presets/calendars/backups) stay enabled.
### Compatibility & Safety
- Preset, calendar and JSON backup formats unchanged. Restriction writes unchanged; manual WME Save only.

## Alpha history included in 4.0.6

### 4.0.15 (Alpha `4.0.15-alpha.1`, confirmed live 2026-12-08)
### Added
- **Brazilian Portuguese (`pt-BR`) 7th language:** added `pt-BR` to `LANGS`, `resolveSupportedLang(localeCode)` (used by `refresh()` and `sortPermits`), all 649 `labels`, 4 `vehicleLabels`, `nativeEditLabels` (`"modificar restrição"`), and 7-language parity checks across `scripts/promote-alpha.cjs`, `tests/lib/update-notice-checks.cjs`, and `tests/guided-alpha.cjs`.

### 4.0.14 (Alpha `4.0.14-alpha.1`, confirmed live 2026-12-07)
### Changed & Fixed
- **Permission-aware disabling of guided restriction buttons (single & multi-segment):** when the WME editor lacks editing permission on one or more selected segments (`hasPermissions` returns `false` or cannot be verified, or when WME itself disables the native restrictions anchor), guided action buttons remain visible but are dimmed (`.rmg-btn:disabled` opacity `0.48`, `not-allowed` cursor, `disabled`, `aria-disabled="true"` on the native panel button, explanatory `title` tooltip, and alert banner in the sidebar):
  - **WME segment editing panel:** `#rm-guided-alpha-native` (*Crea / Modifica restrizione guidata* or multi-segment *Crea restrizione guidata (N segmenti)*), anchored cleanly even beside a disabled native `<wz-button>`.
  - **Script sidebar:** main guided launch CTA, per-row *Modifica guidata*, *Elimina e ricrea*, and *Elimina*, multi-segment *Elimina restrizioni modificabili*, *Anteprima e applica* (Local presets), and *Applica solo calendario* (Advanced calendars).
  - **Read-only actions stay enabled:** viewing existing restrictions, *Salva come preset*, *Salva dal segmento*, managing local presets/calendars/backups, and native WME fallback when WME leaves it active.
- **Runtime fail-closed entry guards:** `openWizard`, `openDeletePreview`, `openMultiDeletePreview`, `openPresetApplyPreview`, `openCalendarOnlyApplyPreview`, `applyCalendarToZone`, and `handleNotificationUpdateAction` re-verify selection permissions against fresh context before opening modals or proceeding, updating both panels in-place if permissions were revoked.

## [4.0.5] — 2026-12-07
Stable release with the same code as Alpha `4.0.13-alpha.1` (identity, version and update highlights aside). It includes Alphas `4.0.10-alpha.1` to `4.0.13-alpha.1` (details below), all confirmed live by the editor in WME Standard and Beta.
### Changed
- **Clear live feedback on Google Sheet sync buttons:** clicking *Save to Sheet now* or *Sync now* immediately disables the button with an *in progress…* state, runs expirations → presets → calendars sequentially, and shows a bordered result box with an exact `HH:MM:SS` timestamp right below the action buttons.
- **Accessible green buttons (WCAG AA):** darkened green action buttons (`#15803d` / `#166534`) to meet WCAG AA contrast (≥ 4.5:1) across Light, Dark and Full Black themes.
- **Internal modularization & cleanup:** split `openWizard` and `openCalendarEditor` into per-step helpers (eliminating a 155-line duplicate block), removed 16 unused label keys with an automated guard, and added `scripts/promote-alpha.cjs`.
### Fixed
- **Google Sheet Apps Script hardening:** plain-text (`@`) formatting and formula escaping on `RM_Scadenze` (with legacy `Date` recovery), clean round-trip without duplicate apostrophes on `Preset`/`Calendari`, and `LockService.getScriptLock()` in `doPost` against concurrent syncs. Existing linked Sheets should recopy the Apps Script code and publish a new deployment version (same URL).
- **Browser `localStorage` error resilience:** added `safeStorageSet` with a translated quota-exceeded message across all 6 languages and wrapped remaining UI storage calls in `try/catch`.
### Compatibility & Safety
- Preset, calendar and JSON backup formats unchanged. Restriction writes unchanged; manual WME Save only.

## Alpha history included in 4.0.5

### 4.0.13 (Alpha `4.0.13-alpha.1`, confirmed live 2026-12-07)
### Changed
- **Clear live feedback on Google Sheet sync buttons:** clicking *Save to Sheet now* (Presets/Calendars) or *Sync now* (Expirations) immediately disables the button, displays an *in progress…* status box (`sheet_sync_in_progress`), and renders a bordered result banner (`✓` / `⚠️`) with an exact `HH:MM:SS` timestamp.
- **Sequential sync & prominent placement:** `syncExpirySheet` now awaits `syncPresetsToSheet(false)` and `syncCalendarsToSheet(false)` sequentially (avoiding lock contention and reporting partial failures via `exp_sync_partial_err`), and the expiry status box sits right under the action buttons instead of below the expiry list. `formatLocalDateTime` now includes seconds.

### 4.0.12 (Alpha `4.0.12-alpha.1`, confirmed live 2026-12-06)
### Changed
- **Internal wizard & calendar modularization (no behaviour change):** split `openCalendarEditor` (`renderCalSpecialRulesSection` + `renderCalStepType`/`Period`/`Slots`/`Holidays`/`Extras`/`Summary`) and `openWizard` (`renderStepWhere`/`Kind`/`Vehicles`/`Conditions`/`Schedule`/`Summary`) into per-step helpers, eliminating the 155-line duplicate special-rules block in `openCalendarEditor`. Added structural and dispatcher-size tests in `tests/guided-alpha.cjs`.

### 4.0.11 (Alpha `4.0.11-alpha.1`, confirmed live 2026-12-06)
### Changed
- **Accessible green buttons (WCAG AA):** darkened green action buttons (`#16a34a` → `#15803d` with `#166534` border and `#fff` text) so all primary green buttons meet WCAG AA contrast (≥ 4.5:1).
- **CI & issue template alignment:** updated `.github/ISSUE_TEMPLATE/bug_report.yml` (`4.0.4`, console error context instead of removed 3.x Diagnostics), added `scripts/promote-alpha.cjs --check` to `.github/workflows/checks.yml` and `.github/workflows/draft-release.yml`, and made draft releases reuse `docs/RELEASE_NOTES_<version>.md` when present.
### Fixed
- **Browser `localStorage` error resilience:** added `safeStorageSet` to map `QuotaExceededError` to a clear translated message (`storage_quota_exceeded`), and wrapped remaining UI storage calls (expiry tracker actions, Google Sheet settings save/disconnect, WME save handler) in `try/catch`.
- **Internal label cleanup:** removed 16 unused label keys (96 dead strings across 6 languages) and added an automated guard preventing future orphan labels.

### 4.0.10 (Alpha `4.0.10-alpha.1`, confirmed live 2026-12-06)
### Fixed
- **Google Sheet Apps Script (`RM_Scadenze`, `Preset`, `Calendari`):**
  - `RM_Scadenze` cells are now written with plain-text number formatting (`@`) and formula escaping (`asText_`/`fromText_`), preventing Google Sheets from converting `YYYY-MM-DD` expiration dates into `Date` objects; `readRows_` also recovers legacy `Date` cells already stored by earlier versions.
  - `Preset` and `Calendari` strip the single protective apostrophe (`fromText_`) on read so names starting with `=`, `+`, `-` or `@` round-trip cleanly on `@`-formatted sheets without accumulating duplicate apostrophes.
  - `doPost` now uses `LockService.getScriptLock()` (`withLock_`, 15 s timeout returning `{ ok: false, error: "busy" }`) to serialize concurrent sync requests across tabs/startup.
  - Aligned missing `@exclude` lines (`https://www.waze.com/user/*`, `https://beta.waze.com/user/*`) in the Alpha header with the stable build.
### Added
- **`scripts/promote-alpha.cjs`:** reproducible Alpha → Stable promotion and header-parity check script (`--check`, dry-run by default, `--write` explicit).

## [4.0.4] — 2026-12-06
Stable release with the same code as Alpha `4.0.9-alpha.1` (identity, version and update highlights aside). It includes Alphas `4.0.8-alpha.1` and `4.0.9-alpha.1` (details below), both confirmed live by the editor in WME Standard and Beta.
### Added
- Saved presets can be applied straight from the first step of *Create guided restriction* (one or more segments), through the existing preset preview, with a "Back to the guided wizard" button.
### Changed
- SAFE20 is counted per segment (max 20 restrictions and 20 time frames per segment, existing ones included, and max 20 segments) instead of over the whole operation; the total is informative. A 20-frame preset can be applied to 20 segments.
### Compatibility & Safety
- Preset, calendar and JSON backup formats unchanged. Restriction writes unchanged; manual WME Save only.

## Alpha history included in 4.0.4

### 4.0.9 (Alpha `4.0.9-alpha.1`, confirmed live 2026-12-06)
### Changed
- **SAFE20 per segment:** the limit is no longer the sum over all selected segments. Each segment may hold at most 20 restrictions and 20 time frames (existing ones included), with at most 20 segments per operation; the total is shown for information only. A 20-frame preset can now be applied to 20 segments. Single-segment behaviour unchanged.

### 4.0.8 (Alpha `4.0.8-alpha.1`, confirmed live 2026-12-06)
### Added
- **Saved presets in step 1 of the guided wizard:** when creating a restriction on one or more segments, a "Use a saved preset" box (shown only if presets exist) opens the existing preset preview (plan, conflict check, SAFE20, one-way inversion, linked calendar, Before/After, controlled write, manual Save), with a "Back to the guided wizard" button. Preset, calendar and backup formats unchanged.

## [4.0.3] — 2026-12-05
Stable release with the same code as Alpha `4.0.7-alpha.1` (identity, version and update highlights aside). It includes everything from Alphas `4.0.3-alpha.1` to `4.0.7-alpha.1` (details below), all confirmed live by the editor in WME Standard and Beta.
### Added
- Optional automatic saving of presets ("Preset" sheet) and advanced calendars ("Calendari" sheet) to the personal expirations Google Sheet, with restore in other linked browsers. If the Sheet is already linked, the Apps Script code must be copied again and a new deployment version published (same URL).
- Data-loss notices when presets/calendars are stored only in the browser (only for what is not saved to the Sheet once it is linked).
### Changed
- More modern, compact restriction wizard: pill choices, restriction type descriptions, progress bar, sticky Close/Back/Next buttons (same order in the calendar wizard), street/city context, no empty "existing · 0" box in step 1, focus rings, scroll containment.
- Leaner summary: time zone shown once, Before/After collapsed by default, visible ▾ arrow on every expandable box.
### Fixed
- *Save to Sheet now* could stay disabled after a sync until the next panel refresh.
### Compatibility & Safety
- Preset, calendar and JSON backup formats unchanged; sync metadata in separate keys (`rmpreset:sync`, `rmcalsync:meta`). Restriction writes unchanged; manual WME Save only.

## Alpha history included in 4.0.3

### 4.0.7 (Alpha `4.0.7-alpha.1`, confirmed live 2026-12-05)
#### Changed
- **Visible arrow on every expandable box:** WME hides the browser's disclosure triangle, so a collapsed box such as *Before/After summary* gave no hint that it could be opened. Every expandable box in the sidebar and in the dialogs (Before/After, existing restrictions, *Save this configuration as a local preset*…) now shows a ▾ arrow on the right, like the sidebar sections, which turns when the box is open; hovering the title highlights it. Presentation only.

### 4.0.6 (Alpha `4.0.6-alpha.1`, confirmed live 2026-12-05)
#### Changed
- **Data-loss notices only where needed:** without a linked Google Sheet all notices stay. With the Sheet linked, the Presets / Advanced calendars sections warn only if that kind is not saved to the Sheet (as before), and the JSON Backup notice now names only what is not saved there (presets or calendars) and disappears when both are saved.
- **Leaner summary:** the time zone is shown only once (the "Default WME time zone" check in *Check before applying*; the fixed, sometimes inaccurate "Time zone · WME default" line under *After* was removed with its two labels), and the *Before/After summary* starts collapsed (one click to open; the colored summary card stays visible), so the summary fits on one screen.
#### Not changed
- The sidebar keeps polling every 1.2 s: the SDK event names could not be verified from official sources in this session, and the poll also re-attaches the button next to WME's native *Add/Edit restrictions* and picks up native edits/undo.
- Presentation only: drafts, conflict checks, SDK writes and storage formats unchanged. Stable `4.0.2` unchanged.

### 4.0.5 (Alpha `4.0.5-alpha.1`, confirmed live 2026-12-05)
#### Changed
- **More modern, compact restriction wizard** (general review requested by the editor):
  - direction, lane scope and lane type are shown as button-style choices (accessible radio group) instead of long vertical lists, so step 1 fits on one screen;
  - each restriction type card (No entry / Access allowed / Toll exemption) has a one-line description;
  - the progress area shows *Step X of Y* with a progress bar, and the step chips stay on one row;
  - *Close / Back / Next* stay visible at the bottom of the window while scrolling, in both the restriction and calendar wizards, now with the same order;
  - the segment's street and city are shown under the title (wizard and sidebar);
  - the empty *Existing restrictions · 0* box is no longer shown in step 1 (unknown data is still shown);
  - keyboard focus rings, hover feedback and a soft shadow on all dialogs; the wizard window is a little wider (580 px).
- Scrolling inside a dialog no longer chains to the WME map behind it (`overscroll-behavior: contain`).
#### Compatibility & Safety
- Presentation only: no change to drafts, conflict checks, SDK writes, presets, calendars, backup or Sheet sync. Manual WME Save only. Stable `4.0.2` unchanged.

### 4.0.4 (Alpha `4.0.4-alpha.1`, confirmed live 2026-12-05)
#### Added
- **Optional automatic backup of advanced calendars on the personal Google Sheet:** in *Set up Google Sheet* a second checkbox saves advanced calendars to a separate **"Calendari"** sheet of the expirations Google Sheet (columns `id`, `name`, `updatedAt`, `deleted`, `calendarJson`), with the same behaviour as presets: automatic upload a moment after every change, download of calendars changed in other linked browsers at WME start, newest change wins, Sheet copy wins on first activation, deletions as tombstones, invalid rows ignored, calendars larger than one cell kept local and reported. Status, data-loss note and *Save to Sheet now* button in the Advanced calendars section. Presets and calendars are switched on independently.
- Updated Apps Script code (new `calendars_sync` action, `Calendari` sheet); a script deployed with 4.0.3 is detected as outdated and the editor is asked to paste the new code and publish a new deployment version (same URL).
#### Fixed
- *Save to Sheet now* stayed disabled after an automatic save until the next panel refresh (4.0.3); the sync flag is now cleared before re-rendering.
#### Compatibility & Safety
- The `rmcal:` calendar format, presets and JSON backup are unchanged; calendar sync metadata lives in a separate key (`rmcalsync:meta`), not in backups. Opt-in, off by default. No WME write or Save involved. Stable `4.0.2` unchanged.

### 4.0.3 (Alpha `4.0.3-alpha.1`, confirmed live 2026-12-05)
#### Added
- **Optional automatic preset backup on the personal Google Sheet:** in *Set up Google Sheet* a new checkbox saves presets to a separate **"Preset"** sheet of the expirations Google Sheet (columns `name`, `updatedAt`, `deleted`, `presetJson`). Every local change (save, rename, delete, calendar link, backup import) is uploaded automatically a moment later; at WME start the presets changed in other linked browsers are downloaded. Newest change wins; on first activation in a browser the Sheet copy wins for same-name presets; deletions travel as tombstones; invalid or hand-edited rows are ignored, never written. Presets larger than one Sheet cell (45,000 characters) stay local and are reported. *Save to Sheet now* button in the Presets section.
- Updated Apps Script code (still one Web App, same URL): the expiry sync is unchanged and the new `presets_sync` action manages the "Preset" sheet; an older deployed script is detected and the editor is asked to paste the new code and publish a new deployment version.
- **Data-loss notes:** the Presets section (when the Sheet backup is off) and the JSON Backup section now warn that presets and calendars are stored only in the browser and can be lost without a backup.
#### Compatibility & Safety
- The `rtmgr:` preset format, calendars and JSON backup are unchanged; sync metadata lives in a separate key (`rmpreset:sync`), not in backups. Opt-in, off by default; network only to the editor's own `script.google.com` Web App, with the existing personal key. No WME write or Save involved. Stable `4.0.2` unchanged.

## [4.0.2] — 2026-12-04
### Changed
- **Advanced Calendars — step-by-step wizard:** the single-panel calendar editor is replaced by the same guided, step-by-step approach as the restriction wizard, with a clickable progress bar (*Passo X di 6*) and Back / Next buttons. Step 1 asks *when the restriction should be active* (every week on fixed days and times / only on holidays / on special recurring dates) and pre-fills sensible defaults; then *Name and period*, *Days and times* (or *Special dates*), *Holidays*, *Exclusions*, and a plain-language *Summary* with the SAFE20 frame preview and the Save button. Each step is checked before moving on (missing name, inverted dates, empty slots, holidays not loaded or loaded for another country/period...), with the reason shown under the buttons. Existing calendars open directly on the Summary, with Save available on every step; renewals open on *Name and period* or on the monthly rules.
- The *holidays only* mode is now chosen at step 1 (*Solo nei giorni festivi*) instead of the radio menu shown after loading holidays; the holidays step offers a single *exclude public holidays* checkbox for the other types.
### Compatibility & Safety
- No change to the calendar model (`rmcal:`, `holidayMode`), presets, JSON backup, restrictions or SDK writes. Manual WME Save only. Stable `4.0.1` unchanged.

## [4.0.1] — 2026-12-04
### Fixed
- **Dark Mode on plain WME:** Restriction Manager no longer follows the operating system's dark mode (`prefers-color-scheme`). WME has no native dark theme, so with an OS in dark mode the sidebar showed white titles on WME's white panel. The theme now follows only explicit WME/theme-script signals (`wz-theme`, `data-theme`, exact `dark`/`light` classes) and, as a fallback, the luminance of the actually rendered page background; a white WME always keeps the Light theme.
- **Readability in Dark Mode:** remaining hard-coded light colours (Advanced Calendar editor, wizard steps, sidebar sections) converted to theme tokens; darker accent so white button text meets WCAG AA.
### Added
- **Official WME Studio support:** script name and icon on Studio's script bar (`data-script-name`, `data-icon-url`, `@icon`), Light / Dark / Full Black themes from `html[data-wme-studio-theme]`, Studio colours and corner sizes (always with fallbacks), reduced motion and Floating mode placement of the notification card.
- **Advanced Calendars — "Holidays only" mode** (editor section renamed *Holidays and excluded periods*): after loading public holidays (Nager.Holidays), a menu lets the editor either *exclude* them (previous behaviour, still the default) or create restrictions **only on holidays**. Consecutive holidays (e.g. Easter Sunday + Monday, 25–26 December) become one time frame; local annual holidays count as holidays; custom excluded periods still win; time slots and weekdays filter which holidays apply (one-click *Every day · All day*). SAFE20 stays fail-closed. Saved in the calendar as `holidayMode: "only"` (absent = `"exclude"`).
- **"Restriction Manager updated" notice:** after Tampermonkey installs a new version, the first WME load shows a one-time notice in the native WME bell + snackbar (via *WME Alert System*), or a banner in the script tab when it is not available, with the highlights in 6 languages and a *What's new* link to the release notes. Fresh installs stay silent; updates from `4.0.0` are recognised by existing presets/calendars/expiry data. No network call: only the last seen version is remembered locally (`GM_setValue`).
- **Live theme switching** without reloading WME (lightweight `MutationObserver` on `<html>`/`<body>`), also for *WME Dark Mode* and future native themes.
### Compatibility & Safety
- Calendars and JSON backup gain the optional field `holidayMode`; existing calendars and `3.2.0` / `4.0.0` backups are read unchanged (`exclude`). ⚠️ A *holidays only* calendar exported from `4.0.1` and imported into `3.2.0` / `4.0.0` would be read as *exclude holidays*: older versions ignore the new field.
- No change to restrictions, presets (`rtmgr:`), JSON backup structure, `@name`, `@namespace` or `scriptId`. Manual WME Save only.

## [4.0.0] — 2026-12-03
### Added
- **Guided Creator wizard:** step-by-step creation, direct editing (with quick step jumps), single-restriction delete/recreate, and multi-segment bulk delete for `editable: true` restrictions, with a unified "Where it applies" start screen, clickable progress bar, and clean natural-language summary card.
- **Full restriction coverage:** Red (*No transit*, with full motorcycle engine cc/kW creation, direct editing and preservation), Green (*Allowed transit*, with per-vehicle-type rules, alphabetic permit autocomplete, min passengers, and license plate rules in the 8 Waze-enabled countries), and Blue (*Toll-exempt `TOLL`*, mutually exclusive with global *Toll road*).
- **All 5 WME special lane types** (`HOV`, `HOT`, `EXPRESS`, `BUS`, `FAST`), overnight time frames (`fromTime > toTime`), and optional *Additional information* (`description`).
- **Separate `A→B` / `B→A` directional schedules** (Issue #3).
- **Automatic WME Dark Mode**, clear button hierarchy, and floating help tooltips.
- **Advanced Calendars & Local Presets:** 249 ISO countries + region autocomplete for Nager.Holidays, directly visible custom excluded periods (e.g. school breaks) and monthly/movable recurrences, quick-create from Step 7, single-restriction "Save as preset", and "Apply calendar only".
- **Expiration tracker & native WME notifications:** local tracking (`rmexp:*`), optional personal Google Sheet sync via Apps Script, and native WME bell notifications + snackbar via **WME Alert System** (GPL-3.0) with 1-click zone-grouped guided renewal.
### Changed
- **SAFE20 guardrail:** operational limit raised to 20 restrictions and 20 time frames across an entire operation (single- or multi-segment), strictly fail-closed with post-write verification and automatic `undo()` rollback on mismatch.
- **License updated to `GPL-3.0-or-later`** (previous releases `<= 3.2.0` were MIT) for full compatibility with *WME Alert System* (GPL-3.0).
### Compatibility & Safety
- Seamless Tampermonkey update from `3.2.0` (`@name`, `@namespace`, `scriptId`, `rtmgr:`, `rmcal:` and JSON backup `rmBackupVersion: 1` 100% preserved).
- Manual WME Save only (`Editing.save` is never called); existing non-editable (`editable: false`) restrictions and conflicting configurations are strictly protected.
- Full live validation confirmed on WME Standard and Beta; 6 languages (`it`, `en`, `fr`, `es`, `de`, `pt`).

## [3.2.0] — 2026-11-21
### Added
- Monthly nth-weekday and numerical day-of-month occurrences, with a configurable 1–12 month window.
- Renewal preparation and expiry reminder; the editor must confirm changes to the saved local calendar and separately reapply them to WME segments.
### Safety
- Limit all restrictions and time-frame definitions to 12 for an entire operation, including retained restrictions and all selected segments.
- Disable yearly repetition when special occurrences are configured; reject incompatible legacy configurations on application.
- Validate calendar expansion, import, preview and the SDK write path; never silently truncate results over the cap.
- Expand automated regression coverage for calendar, recurrence and batch edge cases.
### Notes
- No automatic updates to WME segments on calendar renewal.
- Use JSON backup before installing. Always review previews, WME pending changes, and official local schedules.

## [3.1.2] — 2026-11-19 (released)
### Fixed
- The sidebar header version badge now reads the runtime SCRIPT_VERSION instead of a hardcoded older number.
- New tests guard against static version badges, so future releases keep the label in sync.
### Unchanged
- All restriction, calendar, holiday, preview, diagnostics and multilingual behaviors.

## [3.1.1] — 2026-11-18 (released)
### Fixed
- Resolve asynchronous SDK and WME version getters in the compatibility panel.
- Identify Beta/Standard environment with the async SDK.
- Include resolved version data in JSON diagnostic exports.
### Unchanged
- Presets, calendars, preview, conflict checks, and multilingual UI.

## [3.1.0] — 2026-11-18 (tested on WME production/Beta; diagnostics issue found)
### Added
- SDK capability report (version, environment, required and optional functions).
- Small local-only diagnostic log with bounded history, redacted counters and JSON export.
- A recheck button and clear-log action in Tools.
- Repository scaffold, GitHub issue templates, CI and manual draft-release workflow.
### Changed
- Removed a debug statement that printed raw saved presets to the browser console.
### Known limits
- Private WME APIs for motorcycle engine conditions remain experimental.
- Multi-segment operations are not atomic; an error may occur after earlier segments were updated locally.
- WME production/Beta editing was user-tested; async SDK metadata displayed n/a (fixed in 3.1.1).

## [3.0.2] — 2026-11-18 (user-tested)
- Automatic country-based holiday selection and dynamic ISO subdivision choices.
- Removed the Italy-only holiday checkbox; legacy calendars preserved.

## [3.0.1] — 2026-11-17
- Tampermonkey cross-origin holiday requests and Nager.Date v4 integration.

## [3.0.0] — 2026-11-17
- Holiday territory selection and calendar expiration notices.

## [2.9.0] — 2026-11-17 (user-tested)
- Before/after preview of changes and potential overlap/conflict detection.

## [2.8.0] — 2026-11-17 (user-tested)
- Internal translation dictionaries: Italian, English, French, Spanish, German and Portuguese.

## [2.7.x] — 2026-11
- National holidays, custom excluded dates and periods; Beta SDK initialization fallback.

## [2.6.x] and earlier
- Calendar library, mobile dates, motorcycle engine data, direction inversion, responsive WME sidebar and JSON backup.
