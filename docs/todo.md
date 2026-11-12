# KinFill — Todo

> **Last updated:** 2026-11-12. Check items off as they're completed; keep this file in sync with actual progress.

## Phase 1: Local Vault & Basic Fill
- [x] Decide final name and create the repository
- [x] Set up the project (TypeScript, WXT or Vite, lint, formatting, Vitest)
- [x] Produce Chrome and Firefox builds from one manifest and confirm both load unpacked
- [x] Define data model types and Zod schemas (person, field def, field value, address, name variant, template, settings, schema version)
- [x] Build the vault module
  - [x] Storage layer with atomic writes and schema migrations
  - [x] Passphrase key derivation (PBKDF2) and AES-GCM encrypt/decrypt
  - [x] Session key in `storage.session`, lock/unlock, auto-lock alarm
- [x] Implement built-in templates: Identity, Contact, Address, Travel passenger, ID documents, Card (no CVV)
- [x] Implement people and profiles (create, edit, duplicate, delete, active person, "self")
- [x] Implement shared address objects with person links and defaults
- [x] Implement name variants (as on Aadhaar, as on passport, short name)
- [x] Implement the custom field editor (label, type, scope, sensitivity, keywords, group, promote to template)
- [x] Build the transform engine
  - [x] Name composition and casing options
  - [x] Phone formats (+91, leading 0, digits only, maxlength-aware)
  - [x] Address compose with overflow and split to city/state/pincode
  - [x] Date formats and separate day/month/year, age calculation
  - [x] Unit tests for every rule with edge cases
- [x] Build the baseline matcher (autocomplete attribute, name/id, label synonyms)
- [x] Build the content script fill path (visible fields, native setter, input/change events)
- [x] Add fill triggers: popup button, hotkey, context menu
- [x] Build popup (person switcher, Fill, lock state) and options page (people, addresses, templates, custom fields)
- [x] Build encrypted export and merge-aware import with conflict choices
- [x] Create a set of 10 simple local test forms and check fills in both browsers
- [x] Round-trip test: export on Chrome, import on Firefox, verify no data loss

## Phase 2: Smart Matching & Dropdowns
- [ ] Collect a test corpus of 25 or more real form samples (static, React, Angular, Vue)
- [ ] Build the scored matching engine (autocomplete, name/id, label, placeholder, aria-label, type, maxlength, pattern, nearby text, field shape)
  - [ ] Synonym tables for common labels and abbreviations
  - [ ] Confidence thresholds and review band
  - [ ] Tie-breaking for Mobile vs Alternate mobile and similar pairs
- [ ] Build the preview overlay in a closed Shadow DOM (edit, untick, confidence chips, warnings)
- [ ] Implement one-click undo with snapshots
- [ ] Implement the per-field picker and copy-to-clipboard fallback with auto-clear
- [ ] Implement learned site rules (save, apply, list, delete, stale detection)
- [ ] Build the dropdown engine
  - [ ] Native select handler with fuzzy option matching
  - [ ] Overlay handler (open, MutationObserver wait, click option)
  - [ ] Autocomplete handler (type, wait, pick best match)
  - [ ] ARIA role fallback (combobox, listbox, option)
- [ ] Build alias tables (gender, states, classes, stations) with a user editor and "pick once and remember"
- [ ] Add "Save as new field" and "promote to template" from the form
- [ ] Implement sensitive-fill guardrails (allowlist, HTTPS, visible-only, cross-origin iframe block, unlock check)
- [ ] Enable card and ID fill behind guardrails
- [ ] Handle SPA behavior (re-scan on demand, MutationObserver, no load-time fill)
- [ ] Measure accuracy on the corpus and tune until at least 90% after one correction per site
- [ ] Measure fill time and keep it under 500 ms on typical forms

## Phase 3: Booking & IRCTC
- [ ] Verify IRCTC selectors and component types from a logged-in session (search, passenger, contact pages) and document them
- [ ] Implement repeating block detection and person-to-block mapping with reorder
- [ ] Implement passenger groups ("Family trip") with per-person overrides
- [ ] Implement journey templates (from/to with codes, class, quota)
- [ ] Define the site pack JSON schema and validator
- [ ] Build the site pack loader and URL matching
- [ ] Write the IRCTC pack v1
  - [ ] Search page: station autocomplete, date, class, quota
  - [ ] Passenger page: rows, "+ Add Passenger", name variant, age, gender, berth, nationality, meal
  - [ ] Contact details fields
  - [ ] Missing-element detection and "possibly outdated" banner
- [ ] Support multi-step flows (fill this page hotkey, remembered person per site)
- [ ] Confirm nothing auto-submits and nothing touches captchas or waits
- [ ] Manual end-to-end test with a 3-passenger group up to the payment step
- [ ] Document how to update a pack when IRCTC changes

## Phase 4: Hardening & Release
- [ ] Add Hindi and Marathi label dictionaries and Indian abbreviations
- [ ] Build site pack management UI (import, export, version, enable/disable)
- [ ] Accessibility pass (keyboard, focus, ARIA, contrast, reduced motion) on popup, options and overlay
- [ ] Write integration tests with Playwright (Chrome) and run `web-ext lint` and a smoke run on Firefox
- [ ] Set up CI (lint, type check, unit tests, both builds, store-ready zips)
- [ ] Security review (vault, permissions, content script, guardrails, pack trust)
- [ ] Reduce permissions to the minimum and verify the extension makes no network requests
- [ ] Write the privacy policy and user guide
- [ ] Prepare store listings, screenshots and icons
- [ ] Prepare Firefox source archive and build instructions for review
- [ ] Submit to Chrome Web Store and Firefox Add-ons

## Backlog / Unscheduled
- [ ] Optional sync via browser sync storage (clearly labeled as vendor cloud)
- [ ] QR-based device-to-device transfer
- [ ] Expiry reminders for ID documents and cards
- [ ] Last-used tracking and cleanup suggestions for unused fields
- [ ] Site packs for other booking and government portals
- [ ] As-of-travel-date age calculation
- [ ] Decide on Firefox for Android support
