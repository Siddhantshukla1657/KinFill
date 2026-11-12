# KinFill — Design Document

> **Status:** Draft | **Last updated:** 2026-11-12

## 1. Design Principles
- **People first.** The first thing the user sees is who they are filling for; everything else follows from that choice.
- **Never surprise the user.** Fills happen only on a click or hotkey, always show what will change, and always offer undo.
- **Show confidence, hide machinery.** Matched fields look normal; uncertain ones are flagged for review; the scoring details stay out of sight.
- **Correct once, remembered forever.** Every correction can become a rule, alias or custom field with one extra click.
- **Calm and fast under pressure.** Booking happens against a clock, so the main path is few clicks, big targets and no modal chains.

## 2. User Flows

### 2.1 First run and vault setup
```mermaid
flowchart LR
    A[Install] --> B[Welcome]
    B --> C[Create passphrase]
    C --> D[Warning: no recovery]
    D --> E[Add yourself]
    E --> F[Fill Identity, Contact, Address]
    F --> G[Done - try on a form]
```
The welcome screen explains in two lines that everything stays on the device. Passphrase setup states plainly that a forgotten passphrase cannot be recovered and suggests making an encrypted export. "Add yourself" uses a short guided form (name, DOB, phone, email, address) and everything else can be added later.

### 2.2 Fill a form for a person
```mermaid
flowchart LR
    A[Open form page] --> B[Click icon or hotkey]
    B --> C{Vault locked?}
    C -->|Yes| D[Unlock]
    D --> E[Scan fields]
    C -->|No| E
    E --> F[Preview overlay]
    F --> G{Everything right?}
    G -->|Yes| H[Confirm]
    G -->|No| I[Edit or untick fields]
    I --> H
    H --> J[Filled + Undo toast]
```
The popup header shows the active person; switching person is one click. The preview lists each field with value and confidence; low-confidence rows are highlighted and sorted first.

### 2.3 Teach a field (correction becomes a rule)
```mermaid
flowchart LR
    A[Unmatched or wrong field] --> B[Click field in preview]
    B --> C[Pick value or Save as new field]
    C --> D[Remember for this site?]
    D --> E[Rule saved]
```
Choosing "Save as new field" opens a small form with the label and keywords pre-filled from the page; the user types the value and picks the person scope.

### 2.4 Fill a group (booking)
```mermaid
flowchart LR
    A[Booking page] --> B[Fill group]
    B --> C[Pick people or saved group]
    C --> D[Order passengers]
    D --> E{Enough rows?}
    E -->|No| F[Add rows via site pack]
    E -->|Yes| G[Preview per block]
    F --> G
    G --> H[Confirm]
    H --> I[All rows filled]
```
Blocks are previewed one passenger at a time with tabs, so the user can check each person quickly. The user then continues the booking manually; KinFill does not submit or touch captchas.

### 2.4b Export and import
Options page → Data → Export (choose passphrase) → file saved. Import → choose file → passphrase → conflict list (keep mine / use imported / keep both) → summary of changes → confirm.

## 3. Key Screens / Views

### 3.1 Popup
- **Purpose:** Quick access to fill for the active person.
- **Key elements:** person switcher (avatar initials plus name), primary "Fill this page" button, "Fill group" button, lock indicator, small links to Options and the field picker.
- **States:** empty state — "Add your first person" with a button; loading — skeleton of the person row; error — inline message (for example "No fillable fields found on this page"); populated — person, buttons, and last-fill summary.

### 3.2 Preview overlay (on the page)
- **Purpose:** Confirm or adjust a fill before it happens.
- **Key elements:** list of fields with checkbox, label, planned value (editable), confidence chip, warning icon (truncation, missing value), "Remember for this site" toggle, Confirm and Cancel; Undo toast after applying.
- **States:** empty state — "Nothing to fill here" with tips; loading — scanning indicator; error — field-level failure reasons with a copy button; populated — grouped by section, low-confidence first.

### 3.3 Options: People
- **Purpose:** Manage people and their data.
- **Key elements:** left list of people, right editor with template tabs (Identity, Contact, Addresses, Travel, IDs, Card, Custom), "Add field" button, name variants panel.
- **States:** empty state — onboarding prompt; loading — skeletons; error — validation messages inline; populated — filled sections with "missing" markers for empty slots.

### 3.4 Options: Addresses
- **Purpose:** Manage shared addresses and who links to them.
- **Key elements:** address cards with linked people chips, edit drawer, single-line preview of the composed address.
- **States:** empty state — "Add a home address"; populated — cards; error — pincode warnings.

### 3.5 Options: Sites and rules
- **Purpose:** See and edit learned rules, aliases and site packs.
- **Key elements:** table of rules (site, field, target, status), alias editor (canonical value with variants), site pack list with version and toggle, stale-rule badges.
- **States:** empty — "Rules appear here when you correct a fill"; populated — searchable tables.

### 3.6 Options: Security and data
- **Purpose:** Lock settings, allowlist and backups.
- **Key elements:** auto-lock timeout, change passphrase, allowed domains for sensitive fill, export/import buttons, last export date.
- **States:** locked — prompt to unlock; populated — settings; error — import failure details.

## 4. Component Library / Style Guide
*Proposed tokens; refine after first usability test.*
| Token | Value | Usage |
|---|---|---|
| Primary color | #2F6FED | Primary actions, active person |
| Success | #1F9D63 | Confident matches, confirmations |
| Warning | #D98B00 | Low-confidence matches, truncation warnings |
| Danger | #D64545 | Errors, destructive actions |
| Surface (light / dark) | #FFFFFF / #16181D | Backgrounds |
| Text (light / dark) | #1B1F27 / #E8EAF0 | Body text |
| Font — heading | System UI stack, 600 weight | Headings |
| Font — body | System UI stack, 400 weight | Body and fields |
| Font — mono | System monospace | Values like IDs and card numbers |
| Spacing scale | 4, 8, 12, 16, 24, 32 px | Padding and gaps |
| Radius | 8 px (cards), 6 px (inputs) | Surfaces |
| Overlay z-index | Max safe value, closed Shadow DOM | Preview overlay on pages |

## 5. Interaction Patterns
- **Fill feedback:** filled fields get a brief highlight outline that fades in about one second; the toast summarizes counts ("12 filled, 2 skipped") with Undo.
- **Validation:** inline on blur in the editor; invalid DOB, phone length and pincode show hints but never block saving unless the data cannot be stored.
- **Keyboard:** hotkey to fill (default Alt+Shift+F), arrow keys to switch person in the popup, Enter to confirm preview, Esc to cancel.
- **Sensitive values:** masked by default with a reveal button; revealing requires unlock; the clipboard copy clears after 30 seconds.
- **Destructive actions:** delete person, address or rule uses a confirm with a short summary of what is affected, plus a brief Undo toast where possible.
- **Learning prompts:** "Remember for this site?" appears only after a manual correction, defaults on, and can be dismissed permanently.

## 6. Accessibility
- Target WCAG 2.1 AA: text contrast at least 4.5:1 in light and dark themes.
- Every popup, options and overlay control reachable by keyboard with visible focus rings.
- Overlay uses ARIA roles (`dialog`, `list`, `checkbox`), announces fill results through a polite live region.
- Confidence is shown by icon and text, not color alone.
- Respect `prefers-reduced-motion` (no highlight animation) and `prefers-color-scheme`.

## 7. Responsive / Platform Behavior
- **Popup:** fixed width about 360 px, scrollable content; works at browser zoom up to 200%.
- **Options page:** two-column layout on wide windows; collapses to a single column with a people dropdown below about 720 px.
- **Overlay:** anchors to the right edge on desktop, becomes a bottom sheet on narrow viewports.
- **Browsers:** identical UI in Chrome and Firefox; Firefox for Android is a later consideration, not a target in this roadmap.

## 8. Edge Cases & Error States
- Edge case: no fillable fields on the page → popup message with suggestions (scroll to the form, check iframes).
- Edge case: form inside a cross-origin iframe → message explaining the block and offering the field picker or copy fallback.
- Edge case: person missing a required value (no middle name, no email) → row marked "missing" and skipped, never filled with blanks over user text.
- Edge case: value too long for field → warning chip with the proposed overflow target, never silent truncation.
- Edge case: field already contains user-typed text → skipped by default, with "Overwrite" option in preview.
- Error state: vault locked → inline unlock prompt in the popup or overlay, then fill continues.
- Error state: dropdown failed to open or no option matched → row marked failed with "Pick option" and "Copy value" buttons.
- Error state: import failed (wrong passphrase, corrupt, newer version) → specific message; current data untouched.
- Error state: site pack outdated (expected elements missing) → banner "This site may have changed; using generic matching".

## 9. Open Design Questions
- [ ] Final name, logo and icon.
- [ ] Should preview be the default for every fill, or only when any field is low-confidence?
- [ ] Is a field picker in the page context menu enough, or should there be a small floating icon next to focused fields (risks looking like page clutter)?
- [ ] How to present people: avatars with initials, colors per person, or plain text list?
- [ ] Dark theme only follows the system, or add a manual toggle?
