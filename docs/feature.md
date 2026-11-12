# KinFill — Feature List

> **Status:** Draft | **Last updated:** 2026-11-12

## Feature Summary
| # | Feature | Category | Phase | Priority | Status |
|---|---|---|---|---|---|
| 1 | People & Profiles | Data | Phase 1 | Must-have | Planned |
| 2 | Template Fields & Atomic Data Store | Data | Phase 1 | Must-have | Planned |
| 3 | Shared Addresses | Data | Phase 1 | Must-have | Planned |
| 4 | Name Variants | Data | Phase 1 | Should-have | Planned |
| 5 | Custom Fields (Editor) | Data | Phase 1 | Must-have | Planned |
| 6 | Encrypted Vault & Lock | Security | Phase 1 | Must-have | Planned |
| 7 | Import / Export | Data | Phase 1 | Must-have | Planned |
| 8 | Transform Engine | Fill | Phase 1 | Must-have | Planned |
| 9 | Fill on User Action | Fill | Phase 1 | Must-have | Planned |
| 10 | Scored Field Matching Engine | Fill | Phase 2 | Must-have | Planned |
| 11 | Fill Preview & Undo | Fill | Phase 2 | Must-have | Planned |
| 12 | Per-Field Picker & Copy Fallback | Fill | Phase 2 | Should-have | Planned |
| 13 | Learned Site Rules | Fill | Phase 2 | Must-have | Planned |
| 14 | Dropdown Engine & Alias Tables | Fill | Phase 2 | Must-have | Planned |
| 15 | Create & Promote Custom Fields from Forms | Data | Phase 2 | Should-have | Planned |
| 16 | Sensitive-Fill Guardrails | Security | Phase 2 | Must-have | Planned |
| 17 | Repeating Blocks & Multi-Person Fill | Booking | Phase 3 | Must-have | Planned |
| 18 | Journey Templates & Passenger Groups | Booking | Phase 3 | Should-have | Planned |
| 19 | Site Pack Format | Site packs | Phase 3 | Must-have | Planned |
| 20 | IRCTC Site Pack | Site packs | Phase 3 | Must-have | Planned |
| 21 | Site Pack Sharing & Versions | Site packs | Phase 4 | Should-have | Planned |
| 22 | Multilingual Label Dictionaries | Fill | Phase 4 | Should-have | Planned |

*Priority: Must-have / Should-have / Nice-to-have. Status: Planned / In progress / Done.*

---

## 1. People & Profiles
**Category:** Data
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Lets the user create, edit, duplicate and delete people (self, sister, mother, etc.), each with their own fields, and choose which person is active.

**User story:**
As a family organizer, I want to save my sister's and parents' details as separate people, so that I can fill any form for any of them in one click. *(PRD story 1)*

**How it works:**
1. Trigger: user opens options or popup and chooses "Add person".
2. Logic: a person gets an id, display name, optional relationship label, and empty template slots. One person is marked as "self". The active person is stored in settings and shown in the popup header.
3. Result: person appears in the switcher; deleting asks for confirmation and removes only that person's data (shared addresses stay if other people link to them).

**Inputs:** Display name, relationship label, field values.

**Outputs:** Person records in the vault; active person setting.

**Edge cases & error handling:**
- Edge case: two people with the same name → allowed; disambiguated by relationship label.
- Edge case: deleting the active person → active person falls back to "self".
- Error case: vault locked → editing prompts unlock first.

**Dependencies:** Features 2, 6.

---

## 2. Template Fields & Atomic Data Store
**Category:** Data
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Stores data as atomic fields grouped into templates: Identity, Contact, Address, Travel passenger, ID documents, Card.

**User story:**
As any user, I want a single place that holds each detail once, so that every form can reuse it. *(PRD story 4)*

**How it works:**
1. Trigger: user fills a template in the person editor.
2. Logic: fields are saved atomically (first, middle, last name; DOB day/month/year; phone country code and number; email; gender; etc.). Derived fields (full name, age, initials, single-line address) are computed, never stored. Built-in fields can be hidden but not deleted.
3. Result: values are available to the transform engine and to fill.

**Inputs:** User-entered values; template schema.

**Outputs:** Field values per person; derived values on demand.

**Edge cases & error handling:**
- Edge case: missing middle name → composed names skip it without extra spaces.
- Edge case: DOB invalid (31 Feb) → validation error at entry.
- Error case: unknown schema version on load → migration runs; on failure vault stays read-only with a clear message.

**Dependencies:** Feature 6 for sensitive tiers.

---

## 3. Shared Addresses
**Category:** Data
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Treats an address as its own object that multiple people can link to; each person can have several labeled addresses (Home, Office).

**User story:**
As a family organizer, I want people at the same home to share one address, so that I update it once. *(PRD story 2)*

**How it works:**
1. Trigger: user adds an address and links it to one or more people.
2. Logic: address stores line 1, line 2, landmark, area, city, district, state, pincode, country. People hold references and a default address id.
3. Result: editing the address updates all linked people; fills use the person's chosen address label.

**Inputs:** Address fields; person links.

**Outputs:** Address records and links.

**Edge cases & error handling:**
- Edge case: deleting an address still linked → warn with the list of linked people.
- Edge case: pincode not 6 digits (India) → warn but allow (other countries).

**Dependencies:** Features 1, 2.

---

## 4. Name Variants
**Category:** Data
**Phase:** Phase 1
**Priority:** Should-have

**What it does:**
Stores alternative name forms per person (as on Aadhaar, as on passport, short name) and lets fills choose which to use.

**User story:**
As a frequent IRCTC traveler, I want the name exactly as on my ID used on booking forms, so that tickets match my ID.

**How it works:**
1. Trigger: user adds a variant in the Identity template.
2. Logic: each variant has its own first/middle/last parts. A default variant is used unless a template, site rule or journey picks another.
3. Result: fills use the selected variant; the preview shows which variant is used.

**Inputs:** Variant label and name parts.

**Outputs:** Variant records.

**Edge cases & error handling:**
- Edge case: variant missing parts → falls back to the default variant for missing parts and flags it in preview.

**Dependencies:** Feature 2.

---

## 5. Custom Fields (Editor)
**Category:** Data
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Lets users add their own fields (PAN, roll number, GSTIN, father's name) with label, type, scope, sensitivity, match keywords and group.

**User story:**
As a student, I want to add my own fields and reuse them across sites, so that templates fit my life. *(PRD story 6)*

**How it works:**
1. Trigger: user clicks "Add field" in a person or template editor.
2. Logic: validates label uniqueness (warns on collision with built-ins), stores definition (type: text, number, date, phone, email, choice, long text; scope: per-person or shared; sensitivity: normal or encrypted; keywords; group) and values.
3. Result: field appears in the editor and becomes available to matching and fill.

**Inputs:** Field definition; values.

**Outputs:** Schema entries and values in the vault.

**Edge cases & error handling:**
- Edge case: label collides with a built-in field → warn and suggest rename or link.
- Edge case: type changed after values exist → values re-validated; invalid ones flagged.

**Dependencies:** Features 2, 6.

---

## 6. Encrypted Vault & Lock
**Category:** Security
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Encrypts sensitive data at rest with a passphrase and locks the vault after inactivity.

**User story:**
As a privacy-conscious user, I want everything encrypted locally with a lock, so that nobody who opens my browser can read my IDs. *(PRD story 7)*

**How it works:**
1. Trigger: first run (set passphrase), or an unlock prompt when sensitive data is needed.
2. Logic: key derived from the passphrase (PBKDF2 via WebCrypto with a random salt and a high iteration count); sensitive records encrypted with AES-GCM and per-record IVs; the derived key is held only in memory-only session storage; an alarm locks after the configured timeout.
3. Result: locked state blocks sensitive reads and fills; unlock restores them.

**Inputs:** Passphrase; timeout setting.

**Outputs:** Encrypted blobs; lock state.

**Edge cases & error handling:**
- Edge case: browser restart → vault locks.
- Edge case: forgotten passphrase → data unrecoverable; setup screen states this plainly and recommends encrypted exports.
- Error case: decryption fails (corruption) → read-only error with an option to import from backup; nothing overwritten.

**Dependencies:** Feature 2.

---

## 7. Import / Export
**Category:** Data
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Exports everything (people, addresses, templates, custom field schema, rules) to an encrypted JSON file and imports it with merge and conflict handling.

**User story:**
As any user, I want to export my data and import it in another browser, so that I am not locked in. *(PRD story 8)*

**How it works:**
1. Trigger: user chooses Export or Import in options.
2. Logic: export bundles vault data with a version number and encrypts it with a passphrase (can be the vault passphrase or a separate one). Import decrypts, validates the schema, then diffs against current data; conflicts (same id, different content) are listed with keep-mine / use-imported / keep-both.
3. Result: data is merged atomically; a failure changes nothing.

**Inputs:** Export passphrase; import file.

**Outputs:** `.json` export; merged vault.

**Edge cases & error handling:**
- Edge case: file from a newer version → refuse with an upgrade message.
- Error case: wrong passphrase or corrupt file → error, vault untouched.

**Dependencies:** Features 2, 5, 6.

---

## 8. Transform Engine
**Category:** Fill
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Converts stored atoms into whatever shape a field wants: names, phone, addresses, dates, age, casing.

**User story:**
As any user, I want the extension to handle a single-line address on one form and split fields on another, so that I never fix city and pincode by hand. *(PRD story 4)*

**How it works:**
1. Trigger: the fill pipeline asks for a value for a matched field with its constraints (type, maxlength, pattern).
2. Logic:
   - Name: first + middle + last with single spaces; when only first and last exist, middle joins first (configurable per person); casing as stored, UPPERCASE or Title Case.
   - Phone: with/without +91, with/without leading 0, digits only; format chosen from maxlength and pattern.
   - Address compose: line 1, line 2, area, city, state, pincode joined with commas; overflow goes to the next address field at maxlength; warn if no overflow field. Address split: city, state and pincode go to their own fields and are omitted from street lines.
   - Date: DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, or separate day/month/year (month as number or name); date inputs get ISO.
   - Age: from DOB as of today (optionally as of travel date later).
3. Result: a string value plus a note if anything was truncated or skipped.

**Inputs:** Atomic values; field constraints.

**Outputs:** Formatted value; warnings.

**Edge cases & error handling:**
- Edge case: value longer than maxlength with no overflow field → do not silently cut; flag in preview.
- Edge case: unsupported date format → fall back to ISO and flag.

**Dependencies:** Features 2, 3.

---

## 9. Fill on User Action
**Category:** Fill
**Phase:** Phase 1
**Priority:** Must-have

**What it does:**
Fills the current page's form for the active person when the user clicks the popup button, presses a hotkey or uses the context menu; never on page load.

**User story:**
As any user, I want one-click fill for any saved person, so that I stop retyping. *(PRD story 1)*

**How it works:**
1. Trigger: user action (button, hotkey, context menu).
2. Logic: content script is injected into the tab on demand; collects visible, enabled input/select/textarea fields; baseline matcher maps fields by `autocomplete` attribute, name/id and label synonyms; transform engine produces values; values are written with the native value setter and `input`/`change` events so framework state updates.
3. Result: fields are filled; a short toast reports counts filled and skipped.

**Inputs:** Active person; page DOM.

**Outputs:** Filled fields; fill report.

**Edge cases & error handling:**
- Edge case: field already has user-typed content → skipped by default, optional overwrite.
- Edge case: page inside an iframe → handled per Feature 16 rules.
- Error case: vault locked → unlock prompt, then fill continues.

**Dependencies:** Features 2, 6, 8.

---

## 10. Scored Field Matching Engine
**Category:** Fill
**Phase:** Phase 2
**Priority:** Must-have

**What it does:**
Replaces the baseline matcher with a scored, multi-signal engine that reports confidence per field.

**User story:**
As any user, I want the extension to find the right data for odd-looking fields, so that most forms fill correctly the first time. *(PRD story 4)*

**How it works:**
1. Trigger: any fill.
2. Logic: for each field, compute a weighted score per candidate data atom from: `autocomplete`, name/id, label text, placeholder, aria-label, input type, `maxlength`, pattern, nearby text, and field shape (6 digits numeric → pincode). Pick the best above a threshold; mark scores between thresholds as "review".
3. Result: matches with confidence feed preview and learned rules.

**Inputs:** Field descriptors; synonym tables; learned rules.

**Outputs:** Field → atom mapping with confidence.

**Edge cases & error handling:**
- Edge case: two fields tie (Mobile and Alternate mobile) → order and label hints break ties; otherwise flagged for review.
- Edge case: unlabeled field → positional cues and neighbors; else left unmatched and listed.

**Dependencies:** Features 2, 9, 13.

---

## 11. Fill Preview & Undo
**Category:** Fill
**Phase:** Phase 2
**Priority:** Must-have

**What it does:**
Shows an overlay of planned fills before they happen and allows one-click undo of the last fill.

**User story:**
As any user, I want to see what will be filled before it happens and undo it, so that I stay in control. *(PRD story 5)*

**How it works:**
1. Trigger: user action starts a fill (preview mode default).
2. Logic: overlay lists each field with the planned value, confidence and warnings; user can untick, edit, or confirm. On confirm, the previous values are snapshotted for undo.
3. Result: fill applied; "Undo" restores snapshots.

**Inputs:** Match results.

**Outputs:** Applied fill; undo snapshot (kept in memory only).

**Edge cases & error handling:**
- Edge case: page changes between preview and confirm → re-scan and re-preview.
- Edge case: undo after the user typed more → only restores untouched fields.

**Dependencies:** Features 9, 10.

---

## 12. Per-Field Picker & Copy Fallback
**Category:** Fill
**Phase:** Phase 2
**Priority:** Should-have

**What it does:**
Lets the user click one field, choose a person and value, and fill just that field; any value can be copied to the clipboard for stubborn sites.

**User story:**
As any user, I want to fill a single odd field from any person, so that weird forms still work.

**How it works:**
1. Trigger: user opens the field menu (context menu or hotkey on the focused field).
2. Logic: shows people and matching values for that field type; selecting fills with the transform engine, or copies.
3. Result: one field filled, or value on the clipboard cleared after a short timeout.

**Inputs:** Focused field; people and values.

**Outputs:** Filled field or clipboard content.

**Edge cases & error handling:**
- Edge case: clipboard API unavailable → fallback copy method with a notice.
- Edge case: sensitive value → requires unlock and domain allowance (Feature 16).

**Dependencies:** Features 8, 16.

---

## 13. Learned Site Rules
**Category:** Fill
**Phase:** Phase 2
**Priority:** Must-have

**What it does:**
Remembers corrections per site: when a user fixes or assigns a field, the extension saves the mapping and uses it next time.

**User story:**
As any user, I want to teach the extension a field once on a site, so that it remembers. *(PRD story 9)*

**How it works:**
1. Trigger: user edits a preview entry or assigns an atom to an unmatched field.
2. Logic: rule stored with domain, path pattern, field signature (name/id/label/position hash) and target atom/variant; rules outrank scores; rules can be viewed and deleted in options.
3. Result: next fill applies the rule automatically.

**Inputs:** User correction; field signature.

**Outputs:** Site rule records.

**Edge cases & error handling:**
- Edge case: field signature changes after a site update → rule marked stale and the user is prompted.
- Edge case: same signature on multiple pages → scope by path pattern.

**Dependencies:** Features 10, 11.

---

## 14. Dropdown Engine & Alias Tables
**Category:** Fill
**Phase:** Phase 2
**Priority:** Must-have

**What it does:**
Fills native selects, custom overlay dropdowns and autocomplete inputs, normalizing values through user-extendable alias tables.

**User story:**
As a frequent IRCTC traveler, I want dropdowns and station fields to fill correctly, so that I do not click through them by hand. *(PRD story 3)*

**How it works:**
1. Trigger: the fill pipeline meets a select-like control.
2. Logic:
   - Native select: fuzzy match option text/value against the normalized value, set it, dispatch `change`.
   - Overlay (for example PrimeNG): click the trigger, wait with a MutationObserver for the panel (often appended to `<body>`), find the option by normalized text, click it.
   - Autocomplete: type with proper events, wait for suggestions, click the best match (code or name).
   - Alias tables map values (M ↔ Male, MH ↔ Maharashtra, SL ↔ Sleeper, station codes ↔ names); unmatched options prompt the user to pick once and the alias is saved.
3. Result: control shows the chosen value and the framework registers it.

**Inputs:** Value; control element; alias tables.

**Outputs:** Selected option; new aliases.

**Edge cases & error handling:**
- Edge case: option list loads lazily → wait up to a timeout, then flag.
- Edge case: multiple fuzzy matches → pick highest score, flag in preview.
- Error case: panel never opens → report the field as failed with a copy fallback.

**Dependencies:** Features 8, 10.

---

## 15. Create & Promote Custom Fields from Forms
**Category:** Data
**Phase:** Phase 2
**Priority:** Should-have

**What it does:**
Lets users create a custom field directly from an unmatched form field and promote custom fields to template slots for everyone.

**User story:**
As a student, I want to add a field the moment a form asks for it, so that I do not leave the page. *(PRD story 6)*

**How it works:**
1. Trigger: user chooses "Save as new field" on an unmatched field, or toggles "add to template" in the editor.
2. Logic: label and keywords are pre-filled from the form's label and name/placeholder; user types the value; the field is created per person; promotion adds the slot to all people (empty values are shown as missing and skipped at fill).
3. Result: field is stored and usable immediately.

**Inputs:** Form field info; value.

**Outputs:** Custom field definition and value; template slot.

**Edge cases & error handling:**
- Edge case: label collides with an existing field → offer to link instead.
- Edge case: sensitive-looking field (ID, PAN) → default to encrypted tier.

**Dependencies:** Features 5, 10, 13.

---

## 16. Sensitive-Fill Guardrails
**Category:** Security
**Phase:** Phase 2
**Priority:** Must-have

**What it does:**
Controls where sensitive data (card, ID numbers, encrypted custom fields) can be filled: allowed domains, visible fields only, and no cross-origin iframes by default.

**User story:**
As a privacy-conscious user, I want sensitive data to fill only on sites I allow, so that lookalike pages cannot harvest it. *(PRD story 7)*

**How it works:**
1. Trigger: any fill that includes sensitive data.
2. Logic: check the page origin against the allowlist (HTTPS required); check each target is visible and enabled; check frame origin; otherwise prompt "Allow on this site?" once. Fills never run on page load.
3. Result: allowed fills proceed; blocked ones are listed with the reason.

**Inputs:** Origin; frame info; allowlist.

**Outputs:** Allow/deny decision; allowlist entries.

**Edge cases & error handling:**
- Edge case: payment iframe on another origin → blocked by default; user may allow that frame origin explicitly.
- Edge case: HTTP page → sensitive fill refused.

**Dependencies:** Features 6, 9.

---

## 17. Repeating Blocks & Multi-Person Fill
**Category:** Booking
**Phase:** Phase 3
**Priority:** Must-have

**What it does:**
Detects repeated blocks (Passenger 1..N) and fills them from several people in a chosen order.

**User story:**
As a family organizer, I want to select my family and fill all passenger rows at once, so that booking is fast. *(PRD story 3)*

**How it works:**
1. Trigger: user chooses "Fill group" in the popup.
2. Logic: engine groups fields by structural repetition and labels/indices; user picks people (or a saved group) and order; each block is filled by running the single-person pipeline for that person; if more people than blocks, the site pack or user is asked to add rows (for example "+ Add Passenger").
3. Result: all blocks filled with a preview per block.

**Inputs:** Selected people; page blocks.

**Outputs:** Filled blocks; unfilled/overflow report.

**Edge cases & error handling:**
- Edge case: more people than rows and no add-row control → fill what fits and report the rest.
- Edge case: blocks reorder after an add → re-scan before continuing.

**Dependencies:** Features 9, 10, 11.

---

## 18. Journey Templates & Passenger Groups
**Category:** Booking
**Phase:** Phase 3
**Priority:** Should-have

**What it does:**
Saves reusable journeys (route, class, quota) and passenger groups ("Family trip").

**User story:**
As a frequent IRCTC traveler, I want saved routes and groups, so that repeat trips take seconds.

**How it works:**
1. Trigger: user creates a template or group in options.
2. Logic: journey holds from/to (names and codes), class, quota, preferences; group holds ordered people with per-person overrides (berth preference, meal).
3. Result: popup offers them as one-click choices on supported pages.

**Inputs:** Route/class/quota values; people.

**Outputs:** Journey and group records.

**Edge cases & error handling:**
- Edge case: person deleted while in a group → group shows a warning and skips that person.

**Dependencies:** Features 1, 14, 17.

---

## 19. Site Pack Format
**Category:** Site packs
**Phase:** Phase 3
**Priority:** Must-have

**What it does:**
Defines a versioned JSON format for site-specific knowledge: selectors, aliases, dropdown handlers and flow steps.

**User story:**
As the developer, I want site-specific logic outside the core, so that site changes do not need a full release.

**How it works:**
1. Trigger: extension loads packs at startup and when the user enables one.
2. Logic: a pack declares match patterns, pages (with field selectors and atom mappings), dropdown handler types, alias additions and optional steps (such as add-row). Core validates the schema; invalid packs are ignored with an error log.
3. Result: pages matching a pack use its definitions before the generic engine.

**Inputs:** Pack JSON.

**Outputs:** Registered pack definitions.

**Edge cases & error handling:**
- Edge case: pack and learned rule conflict → learned rule wins.
- Error case: schema mismatch → pack disabled with an explanation.

**Dependencies:** Features 10, 13, 14.

---

## 20. IRCTC Site Pack
**Category:** Site packs
**Phase:** Phase 3
**Priority:** Must-have

**What it does:**
Ships a pack for IRCTC covering the search page, passenger page and contact details, including its PrimeNG dropdowns and autocompletes.

**User story:**
As a frequent IRCTC traveler, I want a fill that understands IRCTC's forms, so that passengers and journey details are correct. *(PRD story 3)*

**How it works:**
1. Trigger: user clicks fill (or fill group) on an IRCTC page.
2. Logic: pack identifies the page; search page fills from/to (autocomplete by station code), date, class and quota via overlay handlers; passenger page fills N passenger rows (name variant, age, gender, berth, nationality, meal) using "+ Add Passenger" when needed; contact fields from the active person. No submit, no captcha handling.
3. Result: pages are filled and wait for the user's next action.

**Inputs:** Journey template; passenger group; selectors verified from a logged-in session.

**Outputs:** Filled IRCTC pages; fill report.

**Edge cases & error handling:**
- Edge case: IRCTC changes selectors → pack marked possibly outdated when expected elements are missing; fall back to generic matching plus copy.
- Edge case: session timeout or login page → no action, message to log in.

**Dependencies:** Features 14, 17, 18, 19.

---

## 21. Site Pack Sharing & Versions
**Category:** Site packs
**Phase:** Phase 4
**Priority:** Should-have

**What it does:**
Lets users import and export site packs, see versions, and enable or disable packs per site.

**User story:**
As the developer or a power user, I want to update or share a pack as a file, so that fixes do not wait for a store release.

**How it works:**
1. Trigger: user opens "Site packs" in options.
2. Logic: import validates schema and shows what the pack touches; export writes a signed-by-hash JSON; versions are compared (newer replaces older after confirmation).
3. Result: pack list shows name, version, status.

**Inputs:** Pack files.

**Outputs:** Installed pack list.

**Edge cases & error handling:**
- Edge case: untrusted pack → warn that packs can read forms on matched sites; sensitive fill still obeys guardrails.

**Dependencies:** Feature 19.

---

## 22. Multilingual Label Dictionaries
**Category:** Fill
**Phase:** Phase 4
**Priority:** Should-have

**What it does:**
Adds Hindi and Marathi label synonyms and common Indian-form abbreviations to the matching engine.

**User story:**
As an Indian user, I want forms in Hindi or Marathi to match correctly, so that fills work on government and regional portals.

**How it works:**
1. Trigger: any fill on a page with non-English labels.
2. Logic: label text is normalized (script detection, transliteration where useful) and matched against dictionaries (नाम, पिन कोड, मोबाइल, S/O, Mob, DOB, etc.).
3. Result: higher matching scores on those forms.

**Inputs:** Label text; dictionaries.

**Outputs:** Improved matches.

**Edge cases & error handling:**
- Edge case: mixed-script labels → each token matched separately.

**Dependencies:** Feature 10.

---

## Deferred / Future Features
Features considered but not currently planned for any phase, so they're captured without inflating current scope.
- Optional sync via browser sync storage — adds a vendor cloud; deferred until the local-first product is solid.
- QR-based device-to-device transfer — useful, but export/import covers the need for now.
- Expiry reminders for ID documents and cards — needs notifications permission and scheduling.
- Last-used tracking and cleanup suggestions — nice polish after core features.
- Opt-in LLM fallback for unrecognized fields — explicitly excluded by decision; revisit only if requirements change.
- Packs for other booking and government portals — after IRCTC pack proves the format.
