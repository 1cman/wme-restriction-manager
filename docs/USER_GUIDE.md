# User Guide — Restriction Manager for Waze Map Editor

> Reference version: **4.0.9** (stable). Works on **WME Standard** and **WME Beta**, in 7 languages (Italian, English, French, Spanish, German, European Portuguese, Brazilian Portuguese). Button and message names below are the English ones; with WME in another language the script shows them in that language.
> Community project, not an official Waze product. · 🇮🇹 [Versione italiana](GUIDA_UTENTE.md)

Restriction Manager helps editors in four ways:
- create, edit and delete **segment and lane restrictions** with a step-by-step guided wizard;
- reuse them with **presets**;
- describe complex schedules with **advanced calendars**;
- keep an eye on **expiration dates**.

**Golden rule:** the script never saves anything to Waze on its own. Every change is applied as a **pending edit** in WME. You can then:
- review it;
- undo it with **Ctrl+Z**;
- save it yourself with WME's **Save** button.

---

## Contents

1. [Installation and updates](#1-installation-and-updates)
2. [Where to find the script in WME](#2-where-to-find-the-script-in-wme)
3. [Creating a guided restriction](#3-creating-a-guided-restriction)
4. [Existing restrictions: edit, delete, delete and recreate](#4-existing-restrictions-edit-delete-delete-and-recreate)
5. [Several segments at once (up to 20)](#5-several-segments-at-once-up-to-20)
6. [Local presets](#6-local-presets)
7. [Advanced calendars](#7-advanced-calendars)
8. [JSON backup](#8-json-backup)
9. [Expirations, notifications and Google Sheet](#9-expirations-notifications-and-google-sheet)
10. [Light/dark theme and WME Studio](#10-lightdark-theme-and-wme-studio)
11. [Safety limits and blocking messages](#11-safety-limits-and-blocking-messages)
12. [FAQ and troubleshooting](#12-faq-and-troubleshooting)

---

## 1. Installation and updates

1. Install the **Tampermonkey** extension in your browser.
2. Open the install link <https://github.com/1cman/wme-restriction-manager/releases/latest/download/Restriction_Manager.user.js> and confirm **Install**.
3. Open [WME Standard](https://www.waze.com/editor) or [WME Beta](https://beta.waze.com/editor).

**Updates**
- Tampermonkey updates the script automatically. To force a check: Tampermonkey icon → *Check for updates*.
- Presets, calendars, expirations and backups are kept.
- The first time WME loads after an update, the notice *"Restriction Manager updated to version …"* appears **once**:
  - in the WME notification bell, or in a box in the script tab;
  - its **What's new** button opens the release notes.

**Network permissions.** The script only goes online when you ask it to:
- `nagerholidays.com` — to download public holidays (*Load holidays* button);
- `script.google.com` — only if you connect your own Google Sheet for expirations.

The first time, Tampermonkey asks you to allow the domain: choose *Always allow* (or *Allow domain*).

> Tip: export a **JSON Backup** (chapter 8) before a major update.

---

## 2. Where to find the script in WME

There are two entry points.

**The "Restriction Manager" tab** in WME's left sidebar contains:
- the selection status (*"Select one or more segments on the map (max 20)."*); with one segment selected, a line also shows its street, city and country (e.g. *"📍 Via Roma, Milano · Country: Italy"*);
- the **Create guided restriction** button (or **Edit guided restriction** if the segment already has restrictions);
- the list of existing restrictions with their edit buttons;
- the collapsible sections **Local presets**, **Advanced calendars**, **JSON Backup**, **Expirations & Google Sheet**: the **▾** arrow next to the title shows they open and close with a click (it turns when the section is open).

**The WME segment panel:** a **Create guided restriction** / **Edit guided restriction** button appears next to WME's native *Add/Edit restrictions* command.

The **?** button next to section titles shows a short help text. WME's native button always remains available.

**Segment country.** The script reads the country from the segment's address, not from the editor language. The country decides which permits are offered and whether license plate rules are available.

---

## 3. Creating a guided restriction

Select **one segment** (or several, see chapter 5) and click **Create guided restriction**. The wizard opens:
- at the top you see the segment's street, city and country, and the **"Step X of Y"** progress bar; steps already visited are clickable to jump straight back;
- at the bottom the **Close / Back / Next** buttons always stay visible, even when the content is long and scrolls.

There are 5 or 6 steps depending on the restriction type:

| Type | Steps |
|---|---|
| 🔴 No entry (no motorcycles) | Where → Type → Vehicles → Dates & times → Summary |
| 🔴 No entry with motorcycles | Where → Type → Vehicles → **Conditions** (engine) → Dates & times → Summary |
| 🟢 Access allowed | Where → Type → **Rules** (vehicles & `OR`/`AND` conditions) → Dates & times → Summary |
| 🔵 Toll-free exemption | Where → Type → **Rules** (vehicles & `OR`/`AND` conditions) → Dates & times → Summary |

### 3.1 Where it applies

One screen with three questions: each answer is a button to click (the chosen one is highlighted) and is already set to the most common value. If the segment already has restrictions, the **"Existing segment restrictions"** box also appears here; if it has none, the box is not shown.

If you have saved at least one preset (chapter 6), a **"Use a saved preset"** box appears at the top (from version 4.0.4): pick the preset and click **Preview and apply** to apply it right away, or carry on with the questions below to create a new restriction. From the preview, **← Back to the guided wizard** returns to this step.

- **Which direction?**
  - *A to B*, *B to A* or *Both directions*;
  - on a one-way segment only the existing direction is offered.
- **What does it apply to?**
  - *Entire segment*, *Left lane*, *Center lane* or *Right lane* (relative to the driving direction);
  - with *Entire segment* a warning reminds you that it can have a major impact on routing.
- **Requested lane type:**
  - *None* (normal), or a special lane: **HOV**, **Toll-free carpool** (HOT), **Express**, **Public transport**, **Fast**.

### 3.2 Restriction type

Three colored cards, each with a short description of what it does:

- 🔴 **No entry (with optional exceptions)** — blocks passage.
- 🟢 **Access allowed (authorized traffic only)** — everything is blocked except the vehicles/rules you choose.
- 🔵 **Toll-free passage exemption** — the stretch is tolled, except for the vehicles/rules you choose (with the same conditions as green rules).

### 3.3 Vehicles (and rules)

All **five** writable WME vehicle categories are selectable:
- **Private cars**;
- **Electric vehicles**;
- **Motorcycles**;
- **Public transportation**;
- **Taxis**.

Legacy read-only WME vehicle categories already present on a segment (e.g. trucks, RVs, hybrids) are preserved untouched and are not selectable for new restrictions.

What a selection means depends on the type:

- 🔴 **No entry:**
  - **no selection = ALL vehicles prohibited**;
  - with one or more vehicles selected, the ban applies **only to those**; the others remain allowed.
- 🟢 **Access allowed** (*Who can drive (rules)*): define **one or more rules** for authorized traffic (specific vehicle types or **Any vehicle** with conditions); all others remain blocked.
- 🔵 **Toll-free** (*Who is toll-exempt (rules)*): define **one or more rules** for exempt traffic (specific vehicle types or **Any vehicle** with conditions); all others pay the toll.

### 3.4 Rules and conditions

**🟢 Access allowed & 🔵 Toll-free exemption — multi-row `OR` / `AND` rules.**
From version `4.0.7`, vehicles and conditions share a single unified screen (Step 4) matching native WME rules:

- **Multiple alternative rules (`OR`):** click **➕ Add another rule (OR)** to add as many rows as you need (including multiple rows for the same vehicle type, for instance one row for *2+ occupants only* and a separate row for *permit only*). Click **Remove rule** to delete a row.
- **Who each row applies to:**
  - **Specific vehicle types** — tick one or more of the 5 available categories;
  - **Any vehicle (with conditions)** — applies to every vehicle matching that row's conditions (does not require picking a vehicle type, but **requires at least one active condition**).
- **Conditions within the same row (`AND` — all required together):**
  - **Minimum occupancy:** pick *No minimum*, *At least 2 occupants*, *At least 3 occupants*, or *At least 4 occupants*.
  - **Permit:** search the permit by typing its name (alphabetical list for the segment's country) and select one or more; a permit chosen for *Private cars* does **not** automatically apply to *Electric vehicles*.
  - **License plate rule:** only available in the countries enabled by Waze (Brazil, Colombia, Costa Rica, Ecuador, Philippines, Indonesia, Mexico, Peru), as *ends with even digit*, *odd digit*, or *ends with* a given digit.
- If you combine a permit and occupancy (and/or plate) on the **same row**, **all** of them are required (`AND`).
- Leaving all conditions empty on a row with specific vehicle types allows/exempts those vehicles directly.

> Typical HOV example: **Row 1:** *Any vehicle* + *At least 2 occupants* **OR** **Row 2:** *Any vehicle* + *permit* **OR** **Row 3:** *Motorcycles* **OR** **Row 4:** *Taxis* **OR** **Row 5:** *Public transportation*. Or a single row with *Private cars* + *At least 2 occupants* + *permit*.

**🔴 No entry with Motorcycles — engine conditions (optional).** Keeps its dedicated step. Tick *Limit the prohibition by engine* to ban only some motorcycles:

- **Fuel powered** — engine size in **cc**: *All*, *Less than (<)* or *Less than or equal to (≤)* a threshold.
- **Fully electric** — power in **kW**, with the same options.

Without engine conditions, all motorcycles are banned.

### 3.5 Dates & times

- **Start date** and **End date** (both optional):
  - without dates the restriction is *Always active (no date limit)*;
  - with an end date you can get a warning before it expires (chapter 9).
- **Repeat every year** — from version `4.0.7`, enabled when **both** start and end dates are set (clearing either date automatically disables and unchecks it). Treated conservatively by conflict checks.
- **Days of the week**, with the *All*, *Mon–Fri* and *Weekend* shortcuts.
- **Time ranges:**
  - *From* / *To*, or *All day*;
  - **Add time range** adds more ranges, for example morning and afternoon;
  - **overnight ranges** are allowed (e.g. 22:00–06:00): the range starts on the chosen days and ends the next day;
  - legacy single-digit WME hour strings (e.g. `6:00` or `9:00`) are automatically read and normalized to `06:00` / `09:00`.
- **Set different schedules for A→B and B→A** — if the restriction applies in both directions, each direction can have its own schedule. *Copy A→B schedule to B→A* starts from the same values.
- **Or use a saved calendar:**
  - pick an advanced calendar (chapter 7) and the time frames are taken from it;
  - **➕ Create advanced calendar** creates one on the fly without leaving the wizard.
- **Additional info (optional)** — a descriptive note, like the WME field of the same name. It does not change routing.

**SAFE20 limit:** at most **20 time frames** and **20 restrictions** per segment, existing ones included (each time frame becomes one restriction in WME). If you exceed it, *Next* stays disabled and a message explains what to reduce.

### 3.6 Summary and apply

The summary shows a colored card in plain language (*Where*, *Rule*, *Period*, days and times) and the **Before/After summary**, collapsed at first (click its title or the ▾ arrow to open it). The time zone used for dates and times is shown only once, in the **"Pre-apply check"** box.

- **Before** — the segment's current restrictions;
- **After** — what will remain, with the new restriction highlighted;
- **Kept restrictions** — the other restrictions stay untouched.

To apply it:
1. Review the preview.
2. Tick **"I reviewed the Before/After preview and want to apply this pending edit in WME."**
3. Click **Apply pending edit in WME**.

The script applies the change and **checks it again right away**:
- if everything matches, you see *"Pending edit applied in WME and verified"*;
- if something does not match, it **undoes the change automatically**.

4. Check the segment in WME and click **Save** (or **Ctrl+Z** to undo).

---

## 4. Existing restrictions: edit, delete, delete and recreate

If the segment already has restrictions, the script warns you immediately: *"Warning: existing restrictions on this segment"*. Each restriction is displayed in a **compact color-coded card** (Red, Green, or Blue accent border) with pill metadata chips for direction, lane, rule, protection/expiry status, dates, days, and vehicles (native conditional `FREE` rules applying to all vehicles are shown as **Any vehicle**).

Each editable restriction has these buttons:

- **Guided edit:**
  - opens the wizard with the values already loaded (including *Repeat every year*, multi-row `OR`/`AND` rules and legacy times normalized to `HH:MM`);
  - the **single top navigation bar** (*Where, Type, Rules* — or *Vehicles / Conditions* for Red — *Dates & times, Summary & apply*) jumps straight to the section you want to change, and *Back* resets scroll to the top.
- **Delete:**
  - shows a Before/After preview with a **red danger confirmation button** that removes **only** that restriction;
  - then you confirm and click *Apply pending deletion in WME*.
- **Delete and recreate** — removes the restriction and guides you to create a new one in its place, in a single operation.
- **💾 Save as preset** — saves that single restriction as a reusable preset (from `4.0.7` this is **also** available on protected read-only restrictions; press **Enter** in the name field to save quickly).
- **Edit in native WME panel** — opens WME's native panel.

**What is never touched:**
- restrictions **protected by WME** (not editable): they are marked as such and kept as they are (only **💾 Save as preset** stays available so you can copy them in read-only mode to other segments where you have edit permissions);
- restrictions with data the script cannot interpret: they are kept as they are and must be edited in the native panel.

**Conflicts.** You cannot add a new restriction that overlaps or may conflict with an existing one. That covers the same direction, lane and times, or data that cannot be checked. In that case creation is blocked. You can either:
- edit or delete the existing restriction first;
- or choose a separate direction, lane or schedule.

---

## 5. Several segments at once (up to 20)

Select up to **20 segments**:
- if **none** have restrictions, the button reads **Create guided restriction (N segments)**;
- if **at least one** segment already has restrictions (or unreadable data), from `4.0.9` the button consistently reads **Edit guided restriction (N segments)** in the sidebar, the native WME panel, and the dialog header.

- The wizard is the same as for one segment, with two differences:
  - only directions common to all segments are offered;
  - the permit list is only available if all segments are in the same country.
- The conflict check runs on **every** segment: one conflicting segment is enough to block the addition.
- The SAFE20 limit applies **to each segment** (at most 20 restrictions and 20 time frames, existing ones included), not to the sum: for example, 20 time frames on 20 segments is fine. The *SAFE20 estimate per segment (busiest segment)* updates as you fill in the wizard and also shows the total.
- **Apply pending edits in WME (all segments)** applies and checks one segment at a time:
  - if one fails, **all** edits of the group are undone automatically;
  - to undo by hand after a success, press Ctrl+Z once per segment.

**Multi-segment Guided Edit & “Existing restrictions” Hub (from `4.0.9`):**
- If all selected segments share **a single** editable, preloadable restriction, the wizard opens directly in preloaded **Guided edit** mode with all active options (plus quick *Delete this restriction* and *+ Add new restriction* actions).
- If there are **2 or more restrictions**, partial/differing rules across segments, duplicates on the same segment, or protected (`editable: false`) rows, the **“Existing restrictions” Hub** opens showing grouped cards (common vs partial badges), *Edit on N segments* / *Edit on #id*, *Delete and recreate*, targeted *Delete* (leaving sibling and protected rules untouched), *+ Add new restriction*, and *Delete editable (X)*. Identical duplicate rows on the same segment in multi-segment mode remain safely blocked.

**Bulk delete.** With several segments selected, **🗑 Delete editable restrictions** removes the editable restrictions on all of them:
- it first shows a summary of what will be removed and which protected restrictions remain;
- the deletion is applied as a pending edit.

### 5.1 Quick Copy/Paste and directional Quick Delete

From version `4.0.8`, you can copy restrictions into session memory (without creating a preset first) and quickly apply or clear them on 1–20 segments:

- **Copying:** click **📋 Copy** in the compact inline bar below *Create/Edit guided restriction*, in the **📋 Quick Copy / Paste** sidebar section, on any individual rule row, or press **`Alt+Shift+C`**. Copying also works from **read-only segments and protected (`editable: false`) restrictions**, automatically normalizes legacy times (`6:00` → `06:00`), and preserves motorcycle engine conditions (cc/kW).
- **4 controlled paste modes (with Before/After preview):** *Replace A→B*, *Replace B→A*, *Replace all (Exact)*, and *Append (Merge)*. You can switch mode right inside the preview dialog, review the SAFE20 budget, and confirm with the mandatory checkbox. Symmetric `A→B` + `B→A` clones are deduplicated automatically; overlapping mixed-direction rules, `BOTH` conflicts, `APPEND` overlaps, unavailable one-way directions, `TOLL` on global toll roads, and `editable: false` target rows stay safely blocked.
- **WME-style tabular inspector & Save as preset:** the **📋 Quick Copy / Paste** section shows copied rules in a scrollable table (`VIETATO`/`BLOCKED`, `CONSENTITO`/`ALLOWED`, `NO PEDAGGIO`/`TOLL-FREE`) respecting Light/Dark/Full Black/WME Studio themes in all 7 languages. For privacy, it never shows pass IDs, raw plate codes, raw engine JSON, or console logs. Click **Save clipboard as preset** to keep the clipboard permanently under local presets.
- **Keyboard shortcuts:** **`Alt+Shift+C`** (Copy), **`Alt+Shift+V`** (Replace A→B preview), **`Alt+Shift+B`** (Replace B→A preview). Shortcuts are ignored while typing in text fields or when a dialog is open.
- **Directional Quick Delete:** click **🗑 Clear…** in the inline bar or **🗑 Delete editable restrictions** in the sidebar (works on **1 segment** as well as 2–20 segments). When mixed directions exist, choose *All directions*, *Only A→B*, or *Only B→A* inside the preview modal; protected restrictions and the opposite direction stay intact.

---

## 6. Local presets

A preset is a set of restrictions saved in your browser. You can re-apply it **identically (1:1)** in one click on 1–20 segments (including multi-row `OR`/`AND` rules, *Any vehicle*, all 5 vehicle types, conditional toll-free rules, and *Repeat every year*).

**Creating a preset:**
- **Save from segment** — select one segment that has restrictions, type a name and save. All its restrictions are saved (from `4.0.7` this works on **read-only segments** too and automatically normalizes legacy times such as `6:00` → `06:00`).
- **💾 Save as preset** — in the list of existing restrictions, saves a single restriction (also available on protected `editable: false` rows).
- **Save this configuration as a local preset** — in the wizard summary, type a name and click *Save preset*.

**Using a preset:**
1. Select one or more segments where you have edit permissions.
2. Pick the preset from the list and click **Preview and apply** (the same list also appears in the first step of *Create guided restriction*, chapter 3.1).
3. Review the preview, confirm and apply as pending, then **Save** in WME.

How presets behave:
- On one-way segments the direction is **inverted automatically** (A→B ↔ B→A) when needed, with a warning.
- If the preset conflicts with existing restrictions, applying it is blocked (including conservative checks for presets with **Repeat every year** or alternating days on the same direction and lane).
- Presets copied from read-only segments still require edit permissions on the target segment when applied.
- **Rename** and **Delete** manage your presets.
- You can **link an advanced calendar** to a preset (chapter 7). When the preset is applied, dates and times come from the calendar.

⚠️ Presets are stored **only in the current browser**: clearing browsing data or changing browser or PC can lose them. Until they are saved to Google Sheet, the section reminds you with a warning. To protect them:
- export the **JSON Backup** regularly (chapter 8);
- or, from version 4.0.3, turn on **automatic preset saving to Google Sheet** (chapter 9.4). When it is on, the section shows *"Automatic preset backup to Google Sheet is on"* with the time of the last save and a **Save to Sheet now** button.

---

## 7. Advanced calendars

An advanced calendar describes *when* a restriction is active, even in complex cases. Examples:
- national or regional holidays;
- school holidays;
- patron saint days;
- markets on the 2nd Monday of the month;
- Easter.

The script turns it automatically into WME time frames (20 at most).

### 7.1 Creating a calendar: the 6-step wizard

In the **Advanced calendars** section click **New calendar**. You can also start from the *Dates & times* step of the wizard with **➕ Create advanced calendar**.

The **"Step X of 6"** bar shows where you are. *Next* stays disabled until the step is complete, and what is missing is written under the buttons.

**Step 1 — Type: "When should the restriction be active?"**

| Choice | Examples | What it prepares |
|---|---|---|
| **Every week, on fixed days and times** | Limited traffic zone Mon–Fri 8–18, schools, weekly markets | Weekly time ranges |
| **On holidays only** | Road closed at Christmas, Easter and on public holidays | Holidays active, every day all day |
| **On special recurring dates** | Market on the 2nd Monday of the month, on the 15th, at Easter | A sample recurrence to adapt |

**Step 2 — Name and period**
- **Calendar name:** use something recognizable, e.g. *Old town LTZ*, *Local market*.
- **Limit to an exact date range:**
  - set a start and an end date;
  - with an end date you will get a warning before it expires;
  - dates are mandatory for *On holidays only*.
- **Repeat yearly** — weekly type only.
- **Time zone (advanced)** — usually no need to change it (e.g. `Europe/Rome`).

**Step 3 — Days and times** (weekly and holidays types)
- Each range has its own days (*All*, *Mon–Fri*, *Weekend* or single days) and *From/To* times, or *All day*.
- **Add time range** adds more ranges, for example morning and afternoon.
- In the *On holidays only* type this step comes **after** the holidays:
  - the **Every day · All day** button sets the most common choice;
  - ranges apply only to holidays falling on the chosen weekdays (e.g. *Mon–Fri* = only weekday holidays).

**Step 3 — Recurrences** (special recurring dates type)

Add one or more recurrences with **+ Recurrence**:

| Recurrence | Example |
|---|---|
| *Monthly: Nth weekday* | 2nd Monday of the month, last Sunday |
| *Monthly: day of month (1–31)* | the 15th of every month |
| *Yearly: Nth weekday* | 1st Sunday of May |
| *Easter (± days)* | Easter = 0, Easter Monday = +1 |

- For monthly recurrences, set the **start month** (YYYY-MM) and the **number of months** (1–20).
- For yearly ones and Easter, set the **years**.

**Step 4 — Holidays**
- Choose the **Country** (ISO code, e.g. `IT`). The list offers 249 countries with autocomplete.
- Optionally choose the **Region** (e.g. `IT-25`) and locality.
- Click **Load holidays**. The holidays for the period are downloaded from Nager.Holidays and stored in the calendar, so there is no need to download them again.
- **Weekly or special type:** tick **Exclude public holidays** if the restriction must **not** be active on holidays.
- **On holidays only type:** the loaded holidays are the **only** active days. Consecutive holidays (Easter + Easter Monday, 25–26 December) become a single time frame.
- If you change country, region or period after loading, the script asks you to load the holidays again.

**Step 5 — Exclusions** (optional)
- **Custom excluded periods** (*+ Exclusion*):
  - for example school holidays or closures, with a reason;
  - the restriction is **not** active in these periods, whatever the type.
- **Local annual holidays** (*+ Local holiday*), e.g. a patron saint day:
  - in the weekly and special types they are excluded like the other holidays;
  - in the *On holidays only* type they are **added** to the active days.
- **Additional special dates (advanced)** — adds recurrences to a weekly calendar too.

**Step 6 — Summary**
- A card sums up:
  - **Type**;
  - **Period**;
  - **Days and times** (or *Recurrences*);
  - **Holidays**: *Not used*, *Excluded (IT, n days)* or *Holidays only (IT, n days)*;
  - **Exclusions**.
- Below it, the **Generated time frames preview (SAFE20)** lists the frames that will be created in WME.
- Click **Save calendar**. The calendar is saved in your browser.

### 7.2 Using a calendar

- **In the guided wizard:** at the *Dates & times* step, pick the calendar under **Or use a saved calendar**.
- **Apply calendar only:**
  - select one or more segments, choose the calendar and click the button;
  - **only dates and times** of the existing editable restrictions are updated; vehicles and conditions stay untouched;
  - a preview is shown before applying.
- **Link to preset / Unlink from preset:** the selected preset will use the calendar's dates and times.

### 7.3 Editing, renewing, deleting

- **Edit:**
  - opens the calendar directly on the **Summary**;
  - use the step bar to go to the part you want to change;
  - **Save calendar** is available on every step.
- **Renew:**
  - for calendars with monthly recurrences, prepares the window of the following months;
  - **🔄 Prepare monthly renewal** in the *Dates & times* step does the same.
- **Delete:** any linked presets are unlinked.
- **Expiry warnings:** expired or expiring calendars are marked *Expired* / *Expiring soon* in the section and appear in the notifications (chapter 9).

⚠️ Calendars too are stored **only in the browser you are using**: if you clear browsing data or change browser or PC, they can be lost. Until they are saved to Google Sheet, the section reminds you with a warning. To protect them:
- export the **JSON Backup** regularly (chapter 8);
- or, from version 4.0.3, turn on **automatic calendar saving to Google Sheet** (chapter 9.4). When it is on, the section shows *"Automatic calendar backup to Google Sheet is on"* with the time of the last save and a **Save to Sheet now** button.

---

## 8. JSON backup

⚠️ Presets and calendars are stored **only in the browser**: without a backup they can be lost if you clear browsing data or change browser or PC. The section reminds you with a warning that names only what is not saved to Google Sheet, and disappears when both presets and calendars are saved there. Instead or as well, you can turn on automatic saving to Google Sheet (chapter 9.4).

In the **JSON Backup** section:

- **⬇️ Export JSON** downloads `wme-restrictions-calendars.json` with **all** presets and calendars.
- **⬆️ Import JSON** loads a backup:
  - items with the same name or ID are overwritten; the others stay untouched;
  - if the file contains invalid data, the import is cancelled **without changes**.

The backup is compatible with version 3.2.0 backups.

⚠️ An *On holidays only* calendar imported into a version older than 4.0.1 would be read as *exclude holidays*.

Use it to:
- keep a safety copy before an update;
- move presets and calendars to another browser or PC;
- share them with other editors.

---

## 9. Expirations, notifications and Google Sheet

The **Expirations & Google Sheet** section tracks restrictions that have an **end date**.

### 9.1 Expiration register

- Restrictions created with the wizard and an end date are registered automatically. They stay *Waiting for WME Save* until you click **Save** in WME.
- **Track from segment** adds the restrictions with an end date already on the selected segment.
- Each entry has three buttons:
  - **Go to segment**;
  - **Mark renewed**;
  - **Remove**.
- **🔄 Refresh notifications now** recalculates the warnings.

### 9.2 Notifications in WME

- Warnings start **30 days** before expiry by default; you can set this from 1 to 180 days.
- They appear in the **WME notification bell** with a pop-up message, through *WME Alert System*. If the bell is not available, an internal card is shown instead.
- Nearby expirations are grouped by **zone**.
- Clicking **Update** in a notification:
  1. moves the map to the segments;
  2. selects them;
  3. opens the renewal screen (dates and times, or the calendar).
- When a zone is done, a button takes you to the **next zone**.

### 9.3 Google Sheet (optional)

Expirations already work in the browser. The Google Sheet is only a backup and a way to sync them across several PCs.

1. Click **Set up Google Sheet**.
2. Open a new Google Sheet → *Extensions → Apps Script*.
3. Click **Copy Apps Script code** and paste it into the Apps Script editor. The code already contains your personal security key.
4. *Deploy → New deployment → Web app*, access *Anyone*, then copy the URL ending in `/exec`.
5. Paste the URL into the script and click **Test & save**.

After that:
- **Sync now** sends confirmed expirations and downloads those added from other browsers (and sequentially syncs presets and calendars if enabled). While syncing, the button shows **"in progress…"** and displays a highlighted result box right below the buttons with the exact `HH:MM:SS` timestamp;
- **Disconnect Google Sheet** goes back to local storage only.

> Never share your Sheet URL, security key, license plate values or permit identifiers when asking for help or reporting a problem.

### 9.4 Automatic saving of presets and calendars to Google Sheet (optional, from version 4.0.3)

The same Google Sheet used for expirations can also keep your **presets**, in a separate sheet called **"Preset"**, and your **advanced calendars**, in a separate sheet called **"Calendari"**. The two options are independent.

1. Open **Set up Google Sheet** and tick one or both boxes:
   - **Also save presets automatically to the "Preset" sheet of this Google Sheet**;
   - **Also save advanced calendars automatically to the "Calendari" sheet of this Google Sheet**.
2. **If you linked the Sheet with an earlier version** (`4.0.4` or earlier, or an Alpha prior to `4.0.10-alpha.1`), update the Apps Script code (from `4.0.5` it keeps expiration dates as plain text, avoids duplicate apostrophes in `Preset`/`Calendari`, and locks concurrent syncs):
   - click **Copy Apps Script code** and paste it into the Apps Script editor over the old code;
   - *Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy*;
   - the URL stays the same: no need to change it in the script.
3. Click **Test & save**.

How it works (same for presets and calendars):
- every preset or calendar you create, edit, rename or delete is saved to the Sheet a few seconds later;
- when WME opens, the script downloads items created or changed in other browsers linked to the same Sheet;
- if the same item was changed in two browsers, the most recent change wins;
- the **first time** you turn it on in a browser, if the Sheet already has a preset with the same name (or a calendar with the same ID), the Sheet copy wins;
- **Sync now** (Expirations section) and **Save to Sheet now** (Presets and Advanced calendars sections) force an immediate save with an **"in progress…"** state and a highlighted confirmation box with exact `HH:MM:SS` time;
- a preset or calendar too large for one Sheet cell stays only in the browser and is reported.

If the Apps Script code is from an older version, a message asks you to update it; expirations keep working.

> The "Preset" and "Calendari" sheets hold the full data, including any permits and license plate rules: do not share them. The JSON Backup is still useful as a separate safety copy.

---

## 10. Light/dark theme and WME Studio

- The script follows **WME's theme**, not the operating system's:
  - with WME light it is light;
  - with a dark theme script (e.g. *WME Dark Mode*) or a WME dark theme it turns dark;
  - it switches immediately, without reloading.
- **WME Studio** is officially supported:
  - name and icon on the script bar;
  - Light, Dark and Full Black themes;
  - Studio colors and corners;
  - reduced motion and floating mode.

---

## 11. Safety limits and blocking messages

The script prefers to **block** rather than risk damaging existing data. The most common blocks:

| Message | What to do |
|---|---|
| *Additional restriction blocked: potential conflict / overlap* | Edit or delete the existing restriction first, or choose a separate direction, lane or schedule. |
| *Existing restrictions could not be read from WME* | Check the native panel; reload WME if needed. |
| *SAFE20 limit exceeded* | Reduce time ranges or recurrences (max 20 restrictions and 20 time frames per segment, existing ones included) or the selected segments (max 20). |
| *Insufficient segment permissions* | Your editor level does not allow editing that segment. |
| *Road type is non-drivable* | Vehicle restrictions do not apply to that road type. |
| *This road is already set to "toll" for all vehicles* | 🔵 exemptions cannot be added while the global *Toll road* option is on in the WME panel. |
| *License plate rules are not enabled in this segment's country* | Plate rules only work in the 8 countries enabled by Waze. |
| *With “Any vehicle”, set at least one condition (occupants, pass, or license plate).* | On an *Any vehicle* row choose at least one condition (2+/3+/4+ occupants, pass, or license plate), or switch to *Specific vehicle types*. |
| *Selection changed. Close and reopen the wizard.* | You changed segment or the restrictions changed: reopen the wizard. |
| *Mismatch or error after apply: the edit was automatically undone* | No harm done: the edit was withdrawn. Try again or use the native panel. |

**Guarantees:**
- no automatic saving to Waze;
- no change to the global *Toll road* option;
- protected and uninterpretable restrictions are never altered.

---

## 12. FAQ and troubleshooting

**I applied the restriction but it is not on Waze.**
It is pending: click **Save** in WME.

**I want to undo what I just applied.**
Press **Ctrl+Z** in WME before saving, once per segment.

**The *Next* button is grey.**
What is missing is written under the buttons. Examples:
- no vehicle chosen for 🟢 or 🔵;
- *Any vehicle* selected with no active condition;
- inverted dates;
- a time range without days;
- holidays not loaded.

**Can I set minimum occupants and a pass as separate OR rules (or both together)?**
Yes, both work:
- **Both together (`AND`):** pick both *occupants* and *pass* on the **same row**.
- **Separate (`OR`):** click **➕ Add another rule (OR)** and put *occupants* on Row 1 and *pass* on Row 2 (even with the same vehicle type or *Any vehicle*).

**Can I save a preset from a read-only segment and apply it elsewhere?**
Yes: from `4.0.7`, both **Save from segment** and **💾 Save as preset** on each row remain available on segments without edit permissions and on protected (`editable: false`) restrictions, copying all rules faithfully. Applying the preset still requires edit permissions on the target segment.

**What about older WME restrictions displaying times like `6:00` or `9:00`?**
From `4.0.7`, single-digit hour times are automatically read and normalized to `06:00` / `09:00`, so you can save them as presets, edit them, and verify them without false WME validity notices or *“Shape to verify”* errors.

**The guided buttons (Create/Edit/Delete/Apply) are disabled and dimmed.**
You lack editing permission on one or more selected segments (an alert banner is shown above the buttons). Read-only actions such as viewing existing restrictions and *Save as preset* / *Save from segment* remain enabled.

***Load holidays* does not work.**
Allow `nagerholidays.com` in Tampermonkey and check your connection.

**I cannot find the permit I need.**
Permits are read live from WME for the selected segment's country (nothing is hardcoded in the script), so any new permits added in WME appear automatically once WME reloads country data. If a permit is still missing, check the native WME panel.

**I see a "Browser local storage is full" warning.**
Your browser's `localStorage` quota for WME is full: export a **JSON Backup** first, delete unneeded presets, calendars or old expiry entries, or clear excess site data in browser settings.

**Can I change the cc/kW thresholds of an existing motorcycle restriction?**
Yes:
1. Open the restriction with **Guided edit**.
2. Go to the *Conditions* step.
3. Tick *Limit the prohibition by engine* and enter the new thresholds.

If you leave the box unticked, the existing engine conditions are **kept** as they are.

**I changed PC or browser and cannot see my presets and calendars.**
They are stored in the browser. Export the **JSON Backup** from the old browser and import it into the new one.

**How do I report a problem?**
Open an issue at <https://github.com/1cman/wme-restriction-manager/issues/new/choose>, with:
- the script version;
- WME Standard or Beta;
- your browser and Tampermonkey versions;
- the steps to reproduce;
- what you expected.

Do not include license plates, permit identifiers, Google Sheet URLs or keys.
