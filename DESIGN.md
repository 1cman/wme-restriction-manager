---
version: "alpha"
name: "Restriction Manager (WME)"
description: "Compact, high-contrast, safety-first design system for the Restriction Manager Tampermonkey userscript inside Waze Map Editor (Standard & Beta)."
colors:
  primary: "#1d4ed8"
  light:
    bg: "#ffffff"
    surface: "#f8fafc"
    surface-alt: "#f1f5f9"
    hover: "#e2e8f0"
    text: "#1e293b"
    text-secondary: "#334155"
    muted: "#475569"
    border: "#cbd5e1"
    border-strong: "#94a3b8"
    btn-bg: "#f1f5f9"
    input-bg: "#ffffff"
    input-text: "#0f172a"
    accent: "#1d4ed8"
    on-accent: "#ffffff"
    link: "#1d4ed8"
    info-bg: "#eff6ff"
    info-border: "#60a5fa"
    info-text: "#1e3a8a"
    ok-bg: "#f0fdf4"
    ok-bg-strong: "#dcfce7"
    ok-border: "#22c55e"
    ok-text: "#166534"
    warn-bg: "#fffbeb"
    warn-border: "#d97706"
    warn-text: "#92400e"
    err-bg: "#fef2f2"
    err-bg-strong: "#fee2e2"
    err-border: "#ef4444"
    err-text: "#991b1b"
    purple-bg: "#f5f3ff"
    purple-border: "#7c3aed"
    purple-text: "#5b21b6"
    teal-bg: "#f0fdfa"
    teal-border: "#0f766e"
    teal-text: "#115e59"
    kind-red-bg: "#FDE8E7"
    kind-red-active: "#F8CBC7"
    kind-red-border: "#D93933"
    kind-red-text: "#450a0a"
    kind-green-bg: "#E5F4E8"
    kind-green-active: "#C6E9CE"
    kind-green-border: "#258B4C"
    kind-green-text: "#052e16"
    kind-blue-bg: "#E5F2FF"
    kind-blue-active: "#C9E2FC"
    kind-blue-border: "#1E7ACD"
    kind-blue-text: "#0c4a6e"
  dark:
    bg: "#1e2430"
    surface: "#262f3f"
    surface-alt: "#303b4f"
    hover: "#3b4963"
    text: "#f1f5f9"
    text-secondary: "#e2e8f0"
    muted: "#cbd5e1"
    border: "#475569"
    border-strong: "#64748b"
    btn-bg: "#334155"
    input-bg: "#161b24"
    input-text: "#f8fafc"
    accent: "#2563eb"
    on-accent: "#ffffff"
    link: "#93c5fd"
    info-bg: "#172554"
    info-border: "#3b82f6"
    info-text: "#dbeafe"
    ok-bg: "#052e16"
    ok-bg-strong: "#14532d"
    ok-border: "#22c55e"
    ok-text: "#bbf7d0"
    warn-bg: "#451a03"
    warn-border: "#f59e0b"
    warn-text: "#fde68a"
    err-bg: "#450a0a"
    err-bg-strong: "#5c1111"
    err-border: "#f87171"
    err-text: "#fecaca"
    purple-bg: "#2e1065"
    purple-border: "#a78bfa"
    purple-text: "#ddd6fe"
    teal-bg: "#042f2e"
    teal-border: "#2dd4bf"
    teal-text: "#99f6e4"
    kind-red-bg: "#3b1219"
    kind-red-active: "#5c1620"
    kind-red-border: "#f87171"
    kind-red-text: "#fee2e2"
    kind-green-bg: "#0d3321"
    kind-green-active: "#14492f"
    kind-green-border: "#4ade80"
    kind-green-text: "#dcfce7"
    kind-blue-bg: "#0f294a"
    kind-blue-active: "#173b6c"
    kind-blue-border: "#60a5fa"
    kind-blue-text: "#dbeafe"
  black:
    bg: "#0a0a0c"
    surface: "#121318"
    surface-alt: "#1a1c24"
    hover: "#242834"
    btn-bg: "#1e222d"
    input-bg: "#0f1117"
    border: "#2e3440"
    border-strong: "#434c5e"
  action:
    success-bg: "#15803d"
    success-border: "#166534"
    success-text: "#ffffff"
    danger-bg: "#dc2626"
    danger-border: "#dc2626"
    danger-text: "#ffffff"
typography:
  meta:
    fontFamily: "system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.35
  caption:
    fontFamily: "system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  dialog-title:
    fontFamily: "system-ui, sans-serif"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.01em
rounded:
  sm: 6px
  btn: 7px
  panel: 8px
  dialog: 14px
  full: 999px
spacing:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  dialog: 20px
motion:
  control-hover:
    duration: 120ms
    delay: 0ms
    timingFunction: "ease"
  disclosure:
    duration: 150ms
    delay: 0ms
    timingFunction: "ease"
  accordion-slide:
    duration: 180ms
    delay: 0ms
    timingFunction: "ease-in-out"
components:
  button-primary:
    backgroundColor: "{colors.light.accent}"
    textColor: "{colors.light.on-accent}"
    rounded: "{rounded.btn}"
    typography: "{typography.label}"
  button-secondary:
    backgroundColor: "{colors.light.btn-bg}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.btn}"
    typography: "{typography.label}"
  button-success:
    backgroundColor: "{colors.action.success-bg}"
    textColor: "{colors.action.success-text}"
    rounded: "{rounded.btn}"
    typography: "{typography.label}"
  button-danger:
    backgroundColor: "{colors.action.danger-bg}"
    textColor: "{colors.action.danger-text}"
    rounded: "{rounded.btn}"
    typography: "{typography.label}"
  choice-pill:
    backgroundColor: "{colors.light.bg}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.full}"
    typography: "{typography.caption}"
  check-card:
    backgroundColor: "{colors.light.bg}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.sm}"
    typography: "{typography.caption}"
  meta-chip:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text-secondary}"
    rounded: "{rounded.full}"
    typography: "{typography.meta}"
  dialog:
    backgroundColor: "{colors.light.bg}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.dialog}"
    typography: "{typography.body}"
  accordion:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.panel}"
    typography: "{typography.label}"
  alert-banner:
    backgroundColor: "{colors.light.warn-bg}"
    textColor: "{colors.light.warn-text}"
    rounded: "{rounded.panel}"
    typography: "{typography.caption}"
---

# Restriction Manager (WME) Design System

## Overview

Restriction Manager (WME) is a compact, calm, high-contrast utility interface designed to operate inside Waze Map Editor's narrow ~290px sidebar and top-layer modal dialogs across **WME Standard and Beta**. It adapts automatically to Light, Dark, Full Black, and WME Studio themes while prioritizing safety-first clarity, scannable density, and zero technical jargon for volunteer map editors in 7 languages (`it`, `en`, `fr`, `es`, `de`, `pt`, `pt-BR`).

## Colors

All colors map 1:1 to `--rmg-*` CSS custom properties in `@alpha/Restriction_Manager_Guided_Alpha.user.js`. Every text/background pair in Light, Dark, and Full Black must maintain WCAG AA contrast (≥ 4.5:1), automatically checked by `tests/lib/theme-checks.cjs`.

- **No OS dark-mode fallback:** vanilla WME is always light; theme selection follows WME Studio → explicit DOM theme attributes → rendered sidebar/body luminance → Light.
- **WME Studio compatibility:** when `html[data-wme-studio="on"]` is active, `--wme-studio-*` tokens override surfaces, text, borders, accent, radii, and font — always with an explicit fallback value.
- **Semantic restriction kinds:** Red (`BLOCKED` / *Transito vietato*), Green (`ALLOWED` / *Transito consentito*), and Blue (`TOLL` / *Transito esente da pedaggio*) use matching border, tint, active, and text tokens across wizard cards, Hub cards, sidebar cards, and Copy/Paste inspector badges.
- **Destructive actions:** every single-segment and multi-segment delete confirmation uses `button-danger` (red), never `button-success` (green).

## Typography

A 5-step system-UI scale (`11px`, `12px`, `13px`, `14px`, `18px`) keeps the sidebar dense yet effortless to scan without downloading external fonts.

- Use `--rmg-font` (`system-ui, sans-serif`, mapped to `--ws-font` under WME Studio).
- Use unitless line-heights (`1.25–1.5`) so wrapped labels remain legible.
- Apply `text-wrap: balance` on headings and wrapped buttons so multi-segment labels (e.g. *«Modifica restrizione guidata (3 segmenti)»*) break evenly across two lines.

## Layout & Spacing

Built on a tight 4/6/8/12/16/20px rhythm tuned for WME's narrow sidebar and modal dialogs (`min(560px, 94vw)`).

- **Intrinsic button sizing:** never rely on fixed heights inside WME's `#edit-panel`. Injected buttons (`#rm-guided-alpha-native.rmg-btn`, `#rm-guided-alpha-root .rmg-btn`, `#rm-guided-alpha-native-cp .rmg-cp-mini-btn`) enforce `height: auto`, `block-size: auto`, `max-height: none`, `white-space: normal`, and `flex: 0 0 auto`.
- **Noise reduction:** keep secondary tools (Quick Copy/Paste, Presets, Calendars, Backup, Expirations) collapsed in `<details class="rmg-accordion">` panels with compact count badges.
- **Metadata chips:** group short read-only restriction attributes (kind, direction, lane scope, lane type, editability, expired) into wrapped `.rmg-meta-row` chip rows rather than vertical walls of `<p>` lines.
- **Single unified step bar:** in `EDIT` mode, render one `.rmg-progress` step bar where every step pill is directly clickable (`data-guided-edit-step`) instead of stacking a second button bar inside the mode banner.
- **Sticky dialog footers:** keep primary navigation and confirmation controls anchored inside `.rmg-dialog-footer` with trailing `margin-inline-start: auto` on *Next*.

## Elevation & Depth

- **Sidebar:** flat hairline `1px` borders on subtle tonal surfaces (`--rmg-bg` vs `--rmg-surface`) — no heavy drop shadows inside the panel.
- **Modals (`<dialog>`):** native top layer with dimmed `::backdrop`, `overscroll-behavior: contain`, `scrollbar-gutter: stable`, and a single soft elevation shadow (`0 24px 48px -12px rgba(15,23,42,.38)`).
- **Sticky footers:** separated by a `1px` top border matching `--rmg-border` and solid `--rmg-bg`.

## Shapes

- **Controls & chips (`6px`):** inputs, selects, checkbox chip cards, inline status boxes, and compact buttons (`--rmg-sm-radius`).
- **Standard buttons (`7px`):** primary/secondary/success/danger buttons (`--rmg-btn-radius`).
- **Cards & accordions (`8px`):** restriction cards, alert banners, progress bar, and sidebar accordions (`--rmg-panel-radius`).
- **Modal dialogs (`14px`):** top-layer `<dialog>` containers.
- **Pills & badges (`999px`):** choice pills, version pill, count badges, direction badges, and metadata chips.

## Motion & Micro-interactions

- Keep transitions subtle and responsive (`120ms` control hover/focus, `150ms` chevron rotation, `180ms` progressive `::details-content` slide where supported by `interpolate-size: allow-keywords`).
- Respect reduced motion universally via both `@media (prefers-reduced-motion: reduce)` and WME Studio's `[data-rmg-motion="reduced"]` attribute.

## Voice & Content Strategy

- Write concise, natural, action-oriented copy in all 7 supported languages (`it`, `en`, `fr`, `es`, `de`, `pt`, `pt-BR`).
- Never surface internal jargon (`SDK`, `API`, `localStorage`, `JSON`, `payload`, `enum`, `SAFE12`, `SAFE20`) in user-facing UI labels.
- Keep diagnostics and the Copy/Paste tabular inspector privacy-safe: never display or log pass IDs, raw license plate codes, or raw motorcycle engine payloads.

## Components

- **Buttons (`button-primary`, `button-secondary`, `button-success`, `button-danger`):** semantic variants plus compact `.rmg-btn-sm` and tinted `.rmg-btn-tint-*` helpers reusing `--rmg-*` tokens. Always set `type="button"` and keep `:focus-visible` outlines clear (`2px` accent, `2px` offset).
- **Choice Pills (`choice-pill`):** visible native `<input type="radio">` inside pill labels using `:has(input:checked)` and `:has(input:focus-visible)`.
- **Checkbox Chip Cards (`check-card`):** vehicle selection cards in Step 4 (Red, Green, Blue) with clear checked highlight, full-card click target, and `min-block-size: 34px`.
- **Metadata Chips (`meta-chip`):** compact wrapped pills inside `.rmg-meta-row` with optional `data-tone="warn"` (read-only) and `data-tone="danger"` (expired).
- **Modal Dialogs (`dialog`):** always created via `<dialog>` + `.showModal()`, labeled via `aria-labelledby` pointing to the dialog heading ID, isolating keyboard events from the WME map, and hiding floating tooltips on `close`.
- **Accordions (`accordion`):** native `<details>` + `<summary>` with right-hand rotating chevron (`summary > span:last-child`), accessible count badge (`.rmg-count-badge`), and clickable `?` help icon inside `<summary>` that calls `preventDefault()` and `stopPropagation()`.
- **Alert Banners (`alert-banner`):** left-accented tonal banners (`info`, `warn`, `danger`, `ok`) preserving `role="alert"` on blockers and warnings and `role="status"` on non-blocking updates.

## Do's and Don'ts

### Do
- Do reuse existing `--rmg-*` tokens in every new component rule so Light, Dark, Full Black, and WME Studio themes stay synchronized.
- Do enforce `aria-labelledby` on every `<dialog>` and `aria-label` on every icon-only button, `<select>`, and unlabelled search/name input.
- Do use `button-danger` for every delete confirmation action (single-segment and multi-segment).
- Do reset `dialog.scrollTop = 0` on both forward and backward wizard step transitions.
- Do keep inline Save-as-preset forms IME-safe on `Enter` (`!ev.isComposing`).

### Don't
- Don't invent new `--rmg-*` color variables without defining them in both Light and Dark theme blocks.
- Don't assign fixed pixel heights to injected buttons inside WME `#edit-panel` or the sidebar.
- Don't duplicate navigation bars in `EDIT` mode or rely on color alone without text/border cues.
- Don't add a second `Segments.updateSegment` call site, auto-Save, or mutate `hasToll`.
- Don't treat automated Node/CI checks as live WME acceptance.
