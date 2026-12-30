# Restriction Manager 4.0.9 — Release Notes

> **Version:** **`4.0.9`** (stable, `dist/Restriction_Manager.user.js`, promoted from Alpha `4.0.19-alpha.1` which bundles `4.0.18-alpha.1`, `4.0.18-alpha.2`, and `4.0.19-alpha.1`, live-tested on **WME Standard and Beta** on December 30, 2026).
> **Compatibility:** automatic update from `4.0.8`, `4.0.7`, `4.0.6`, `4.0.5`, `4.0.4`, `4.0.3`, `4.0.2`, `4.0.1`, `4.0.0`, and `3.2.0` in Tampermonkey; saved presets (`rtmgr:`), calendars (`rmcal:`), expirations (`rmexp:*`), Google Sheet sync, and JSON backups (`rmBackupVersion: 1`) are fully preserved.
> **License:** `GPL-3.0-or-later`.

---

## What's New

### 1. Preloaded Guided Edit & “Existing restrictions” Hub (1–20 segments)
- **Consistent multi-segment label (`launchButtonLabelKeyForSegments`):** the sidebar, native WME segment panel, and modal header consistently display **“Edit guided restriction (X segments)”** whenever at least one selected segment has existing or unreadable restrictions.
- **Direct preloaded Guided Edit:** when all selected segments share a single editable, preloadable restriction, the button opens directly into `EDIT` mode with all active options preloaded, quick-jump step navigation, **Delete this restriction**, and **+ Add new restriction**.
- **Accessible “Existing restrictions” Hub (`groupExistingRestrictionsForEdit`):** when 2+ restrictions exist, rules differ or are partial across segments, duplicates appear on the same segment, or protected (`editable: false`) / unreadable rows are present, an accessible Hub dialog opens with grouped cards, common vs. partial badges, and targeted actions (*Guided edit*, *Edit on N segments*, *Edit on #id*, *Delete and recreate*, targeted *Delete*, *+ Add new restriction*, and *Delete editable (X)*).
- **Safe targeted multi-segment actions (`buildMultiSegmentExistingActionPlan`):** editing or deleting a single restriction across multiple segments keeps sibling and protected (`editable: false`) rows untouched; identical duplicate rows on the same segment in multi-segment mode remain safely blocked (*fail-closed*).

### 2. Multi-Line Button Overflow/Overlap Fix in WME Native Panel
- **No clipping or overlap (`#restriction-manager-sdk-native.rmg-btn`, `#restriction-manager-sdk-root .rmg-btn`, `#restriction-manager-sdk-native-cp .rmg-cp-mini-btn`):** defensive intrinsic sizing (`height: auto`, `block-size: auto`, `max-height: none`, `line-height: 1.3`, `white-space: normal`, `overflow-wrap: break-word`, `text-wrap: balance`, `flex: 0 0 auto`) ensures two-line multi-segment labels inside WME's native panel never clip or overlap the inline *Copy / Clear…* pills below.

### 3. Refreshed UI, `DESIGN.md`, Accessibility & Keyboard Polish
- **`DESIGN.md` specification:** codified 109 color tokens (`primary`, `light`, `dark`, `black`, `action`), typography scales, radii, spacing, motion rules, and 10 components (linted with `@google/design.md`, `errors: 0`), with zero build steps or npm dependencies added to the userscript.
- **Unified single `EDIT` navigation bar:** removed the duplicate step-jump bar; `.rmg-progress` now serves directly as the quick-jump bar (`data-guided-edit-nav="true"`) with clean labels and a contextual hint.
- **Compact semantic cards & improved Step 4:** existing restriction cards show a color-coded side stripe (`red` / `green` / `blue` / `warn`) and compact metadata chips (`.rmg-meta-row` / `.rmg-meta-chip`) highlighting read-only and expired states; Step 4 vehicle selectors use full-row check cards (`.rmg-check-card`) and the Red path includes a live status pill (`role="status"`).
- **Consistent delete confirmation & modal navigation:** confirmation buttons for single-segment deletions now use **danger red** (`rmg-btn-danger`); all modals share a sticky footer (`.rmg-dialog-footer` with *Next* right-aligned), `scrollbar-gutter: stable`, and *Back* resets scroll to the top.
- **Cleaner sidebar:** header with version badge, context bar (`.rmg-context-bar`), unified alert boxes (`.rmg-alert`), accordion count badges (`.rmg-count-badge[data-warn]`), and progressive `::details-content` transitions respecting `prefers-reduced-motion` and the WME Studio reduced-motion flag.
- **Accessibility & keyboard UX:** `createGuidedDialog` and `setDialogTitle` wire matching `aria-labelledby` headings and keyboard isolation across all modals; added `aria-label` on selects, preset name inputs, and icon-only buttons (`🗑️`, `—`, `✕`); `?` tooltip badges are clickable and keyboard-activatable (`Enter`/`Space`) without toggling the parent `<summary>`; inline *Save as preset* forms add `aria-expanded`, auto-focus, and IME-safe `Enter` submission (`!ev.isComposing`).

---

## Compatibility & Safety
- Preset (`rtmgr:` `FORMAT = 5`), calendar (`rmcal:`), expiration (`rmexp:*`), and JSON backup (`rmBackupVersion: 1`) formats remain unchanged and backwards-compatible.
- All safety invariants remain enforced: sole `Segments.updateSegment` call site (`executeControlledBatchWrite` → `executeControlledSegmentWrite`), mandatory Before/After confirmation checkbox, pre-write freshness recheck, canonical post-write verification, automatic `undo()` rollback on mismatch, *fail-closed* guards for `editable: false`, conflicts, missing permissions, `TOLL` on global toll roads, multi-segment duplicates, and SAFE20, no `hasToll` mutation, and **manual WME Save only**.
