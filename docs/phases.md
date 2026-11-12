# KinFill — Phases

> **Status:** Draft | **Last updated:** 2026-11-12

*KinFill is a working title: a contacts app for forms. A Chrome + Firefox extension that stores people (you, your sister, your family) and fills any web form correctly, entirely locally.*

## Roadmap Summary
| Phase | Name | Goal | Target duration |
|---|---|---|---|
| Phase 1 | Local Vault & Basic Fill | Store people, templates and custom fields in an encrypted local vault and fill simple forms on click | ~3 weeks |
| Phase 2 | Smart Matching & Dropdowns | Make fills correct on messy real-world forms: scoring, preview/undo, learned rules, dropdowns | ~4 weeks |
| Phase 3 | Booking & IRCTC | Fill repeated passenger blocks from family members and ship the first site pack (IRCTC) | ~3 weeks |
| Phase 4 | Hardening & Release | Localization, site pack sharing, accessibility, tests and store submission | ~3 weeks |

*Durations are proposed estimates for one developer working part-time alongside studies; adjust after Phase 1.*

---

## Phase 1: Local Vault & Basic Fill
**Goal:** A user can create people, store their details locally with encryption, export/import them, and fill a simple form with one click.

**Scope:**
- Cross-browser extension skeleton (one codebase, Chrome and Firefox builds)
- Data model: people, atomic fields, templates (Identity, Contact, Address, Travel passenger, ID documents, Card)
- Shared address objects linked to people
- Name variants (as on Aadhaar, as on passport, short name)
- Custom field editor (add your own fields in the profile editor)
- Encrypted vault with passphrase lock and auto-lock
- Encrypted export and merge-aware import (JSON)
- Transform engine: names, phone, address compose/split, dates, age, casing
- Fill on user action only (popup button, hotkey, context menu) with a baseline matcher (autocomplete attribute, name/id/label synonyms)

**Out of scope for this phase:**
- Scored fuzzy matching, preview overlay, learned rules
- Custom dropdowns, autocomplete widgets
- Sensitive-fill (card, ID) on pages; those templates can be stored but not filled yet
- Site packs, IRCTC, repeated blocks

**Deliverables:**
- Installable unsigned builds for Chrome and Firefox
- Popup + options page for managing people, addresses, templates and custom fields
- Encrypted export/import
- Working fill on a set of simple static test forms

**Dependencies:** Decisions on tech stack (see architecture.md) and a local test page set.

**Exit criteria:** On at least 10 simple test forms, the extension fills name, phone, address and date fields correctly from a chosen person; data survives browser restart; an exported file imports cleanly into a fresh install on the other browser.

---

## Phase 2: Smart Matching & Dropdowns
**Goal:** Fills are correct on messy real-world forms and the user stays in control of what gets filled.

**Scope:**
- Scored field matching engine (autocomplete, name/id, label, placeholder, aria-label, type, maxlength, nearby text, field shape)
- Fill preview overlay and one-click undo
- Per-field picker (click a field, choose a person/value) and copy-to-clipboard fallback
- Learned site rules (user corrects once, saved per site and field signature)
- Dropdown engine: native select, custom overlay (PrimeNG-style), autocomplete; alias tables (gender, state, class, station)
- Create and promote custom fields from forms
- Sensitive-fill guardrails: domain allowlist, visible-only fields, cross-origin iframe rules, card fill enabled behind them
- Framework-safe value setting (native setter plus input/change events) and SPA handling (MutationObserver, no load-time autofill)

**Out of scope for this phase:**
- Repeated passenger blocks, journey templates, IRCTC pack
- Hindi/Marathi label dictionaries
- Site pack import/export

**Deliverables:**
- Matching engine with unit tests against a corpus of real-form field samples
- Preview/undo UI
- Dropdown handlers with an alias table editor
- Guardrail settings page

**Dependencies:** Phase 1 data model and baseline fill.

**Exit criteria:** On a test corpus of at least 25 real forms (including React, Angular and Vue pages), at least 90% of fields that the user expects to be filled are filled correctly after at most one correction per site; dropdowns of all three kinds are handled on test pages.

---

## Phase 3: Booking & IRCTC
**Goal:** A user can fill several passengers at once from saved family members and use a ready-made IRCTC site pack.

**Scope:**
- Repeating block detection (Passenger 1..N) and person-to-block mapping with reordering
- Passenger groups ("Family trip") and journey templates (route, class, quota)
- Site pack format (versioned JSON: selectors, aliases, dropdown handlers, flow steps)
- IRCTC site pack: search page, passenger page, contact details; PrimeNG dropdown/autocomplete handlers; "+ Add Passenger" handling
- Multi-step flow support: fill-this-page hotkey, remembered person per site

**Out of scope for this phase:**
- Auto-submitting, captcha handling, timing tricks, or any bypass of site waits
- Packs for other booking sites (future)
- Pack sharing UI

**Deliverables:**
- Passenger group and journey template editors
- Site pack loader and IRCTC pack v1
- Documented process for updating a pack when a site changes

**Dependencies:** Phase 2 matching, dropdown engine and guardrails; verified IRCTC selectors from a logged-in session.

**Exit criteria:** For a saved group of 3 passengers, the extension fills the IRCTC search and passenger pages correctly in a manual end-to-end test (up to, not including, payment), with every action triggered by the user.

---

## Phase 4: Hardening & Release
**Goal:** The extension is polished, tested, accessible, localized and published to both stores.

**Scope:**
- Hindi and Marathi label dictionaries; Indian-form synonym tables
- Site pack management: import/export, versions, enable/disable per site
- Accessibility pass on popup, options and overlays
- Automated tests (unit, integration with Playwright on Chrome, web-ext on Firefox)
- Security review of vault, permissions and content script behavior
- Store listings, privacy policy, screenshots, submission to Chrome Web Store and Firefox Add-ons

**Out of scope for this phase:**
- Cloud sync, accounts or any server component
- Mobile browsers beyond what the same build supports

**Deliverables:**
- Store-ready builds, privacy policy, user guide
- Test suite running in CI

**Dependencies:** Phases 1–3 complete.

**Exit criteria:** Both store submissions accepted (or ready to submit with no open blockers); test suite green; no known data-loss or data-leak bugs.

---

## Future / Not Yet Scheduled
Ideas explicitly deferred beyond the current roadmap, so they aren't lost but also aren't scope for any active phase.
- Optional sync through browser sync storage, labeled as the browser vendor's cloud
- QR-based device-to-device transfer
- Expiry reminders for ID documents and cards
- Last-used tracking and cleanup suggestions for unused fields
- Opt-in LLM fallback for unrecognized fields (explicitly off the table for now)
- Site packs for other booking and government portals
