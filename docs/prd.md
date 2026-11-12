# KinFill — Product Requirements Document

> **Status:** Draft | **Last updated:** 2026-11-12 | **Owner:** Siddhant Shukla

## 1. Overview
KinFill (working title) is a Chrome and Firefox extension that works like a contacts app for web forms. It stores details for you and the people you fill forms for (sister, parents, family), keeps everything encrypted in the browser with no server, and fills forms correctly even when each site asks for the same information in a different shape. It matters now because built-in browser autofill still fails on split vs. combined names and addresses, custom dropdowns and single-page apps, and nothing handles "fill this for my mother" well.

## 2. Problem Statement
People re-type the same details constantly: name, address, phone, DOB, ID and card data. Browser autofill helps only when a form looks standard. It breaks when:
- an address is one line in the user's data but three fields on the form (the first line gets filled, city and pincode are missed);
- names are first/last on one site, full on another, with an extra middle name field on a third;
- phone fields differ in country code and format;
- dropdowns are custom components, not native selects (common on Angular/React sites such as IRCTC);
- the form is a single-page app where browser autofill writes values the framework never registers.

It is worst when filling for other people (family members), since browsers model one person per profile, and during time-pressured tasks like ticket booking. Existing extensions cover pieces of this (IRCTC-specific fillers, generic profile fillers), but none combines a person-centric model, form adaptation that learns, and IRCTC-grade dropdown handling, fully local.

## 3. Goals
- Make filling a form for any saved person a one-click action that gets the fields right on first try for most forms.
- Adapt to differences in form shape (name, address, phone, date, dropdown) without manual mapping, and learn from one correction.
- Keep all data on the user's device, encrypted, with easy export and import between browsers.
- Handle repeated passenger-style blocks so a family can be filled in one action.
- Work the same on Chrome and Firefox from one codebase.

## 4. Non-Goals
- No server, accounts, analytics or telemetry.
- No LLM or AI model in the extension.
- No bot behavior: no auto-submit, no captcha handling, no timing exploits, no bypassing site waits.
- Not a password manager (no login credential management in v1).
- Not a payment automation tool; card fill is a user-triggered convenience only.
- No mobile app.

## 5. Target Users / Personas
| Persona | Description | Primary need |
|---|---|---|
| Family organizer | Person who fills forms and books tickets for parents, siblings, relatives | Switch between people quickly and fill multiple people in one go |
| Frequent IRCTC traveler | Books trains regularly, often under time pressure | Fast, accurate passenger and journey fill with dropdowns handled |
| Student / job applicant | Fills many portals (college, scholarship, jobs) with the same details | Reusable templates and custom fields (roll number, PAN, etc.) |
| Privacy-conscious user | Does not want details on a server | Local, encrypted, inspectable data and exportable backups |

## 6. User Stories
*As a [persona], I want to [action], so that [benefit].*
- As a family organizer, I want to save my sister's and parents' details as separate people, so that I can fill any form for any of them in one click.
- As a family organizer, I want people at the same home to share one address object, so that I update it once.
- As a frequent IRCTC traveler, I want to pick a saved passenger group and have all passenger rows filled, so that I save time at booking.
- As any user, I want the extension to handle a single-line address on one form and split fields on another, so that I never fix city and pincode by hand.
- As any user, I want to see what will be filled before it happens and undo it, so that I stay in control.
- As a student, I want to add my own fields (roll number, PAN) and reuse them across sites, so that templates fit my life.
- As a privacy-conscious user, I want everything encrypted locally with a lock, so that nobody who opens my browser can read my IDs.
- As any user, I want to export my data and import it in another browser, so that I am not locked in.
- As any user, I want to teach the extension a field once on a site, so that it remembers next time.

## 7. Requirements
### 7.1 Functional Requirements
1. The system must store people, each with atomic fields (name parts, DOB parts, phone parts, email, gender, etc.) and derive composite values (full name, single-line address, age).
2. The system must support shared address objects linked to multiple people, and multiple labeled addresses per person.
3. The system must support name variants per person (for example as on Aadhaar, as on passport).
4. The system must provide templates: Identity, Contact, Address, Travel passenger, ID documents, Card.
5. The system must let users add custom fields (label, type, scope, sensitivity, match keywords, group) and promote them into templates.
6. The system must fill forms only after an explicit user action (button, hotkey or context menu); it must never fill on page load.
7. The system must match form fields to data using multiple signals with a confidence score, and show low-confidence matches for review.
8. The system must transform values to fit each field: name composition, phone format, address compose/split with maxlength overflow, date formats, age calculation, casing.
9. The system must show a preview of planned fills and support one-click undo of the last fill.
10. The system must let the user fill a single field from a picker and copy any value to the clipboard (auto-clearing).
11. The system must learn per-site field mappings from user corrections and apply them on later visits.
12. The system must fill native selects, custom overlay dropdowns and autocomplete inputs, using alias tables that the user can extend.
13. The system must detect repeated blocks (for example Passenger 1..N) and map selected people to them in a user-controlled order.
14. The system must provide passenger groups and journey templates.
15. The system must load versioned site packs and ship an IRCTC pack.
16. The system must encrypt sensitive data at rest, require unlock, and auto-lock after a timeout.
17. The system must export all data (including custom field schema) as an encrypted file and import it with conflict-aware merge.
18. The system must restrict sensitive fills (card, ID) to user-allowed domains and visible fields, and block cross-origin iframes by default.
19. The system must run on Chrome and Firefox from one codebase.

### 7.2 Non-Functional Requirements
- **Privacy:** no network requests from the extension; no data leaves the browser except by user-initiated export.
- **Security:** encryption with a passphrase-derived key (WebCrypto); no CVV storage; minimal permissions.
- **Performance:** fill of a typical form in under 500 ms after the click; popup opens in under 200 ms.
- **Reliability:** vault writes are atomic; a failed import never corrupts existing data.
- **Accessibility:** popup, options and overlays keyboard-operable and screen-reader friendly, targeting WCAG 2.1 AA.
- **Compatibility:** latest stable Chrome and Firefox; framework-driven pages (React, Angular, Vue) supported.
- **Maintainability:** site-specific logic lives in updatable site packs, not in core code.

## 8. Success Metrics
*Proposed metrics; for a personal project, measured on test corpora and self-use rather than analytics, since the extension collects none.*
| Metric | Target | Timeframe |
|---|---|---|
| Fields filled correctly on a 25-form test corpus (after at most one correction per site) | ≥ 90% | End of Phase 2 |
| IRCTC 3-passenger manual end-to-end test (to the payment step) passes | Pass | End of Phase 3 |
| Time to fill a typical form after click | < 500 ms | End of Phase 2 |
| Round-trip export/import between Chrome and Firefox loses no data | 100% fields | End of Phase 1 |
| Store review outcome | Both accepted | End of Phase 4 |

## 9. Constraints & Assumptions
- Constraint: one developer, part-time; scope must stay small per phase.
- Constraint: no server, no LLM, no telemetry.
- Constraint: Manifest V3 on both browsers; Chrome uses service workers, Firefox background/event pages.
- Assumption: IRCTC continues to use its current Angular/PrimeNG front end; selectors will need verification from a logged-in session and may change.
- Assumption: users accept entering a passphrase to unlock sensitive data.
- Assumption: filling forms on the user's own click is acceptable to the sites targeted; the extension does not automate submission.

## 10. Dependencies
- Browser extension APIs (storage, scripting, activeTab, commands, contextMenus, alarms).
- WebCrypto for encryption.
- A cross-browser extension framework and test tooling (see architecture.md).
- Chrome Web Store and Firefox Add-ons review processes.
- Access to a logged-in IRCTC session for verifying selectors (during development, by the developer).

## 11. Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Target sites change DOM and break site packs | High | Med | Keep logic in versioned packs; per-site learned rules; quick pack updates |
| Sites reject or ignore programmatic fills (framework state not updated) | Med | High | Native setter plus input/change events; test on React/Angular/Vue pages; copy fallback |
| Sensitive data exposed via malicious page (hidden fields, lookalike domains) | Med | High | Fill only visible fields, on user action; domain allowlist for sensitive templates; block cross-origin iframes by default |
| Forgotten passphrase means unrecoverable data | Med | Med | Clear warning at setup; encourage encrypted exports; no hidden recovery path |
| Site terms of service restrict extensions on booking portals | Med | Med | No auto-submit, no captcha or wait bypass; user-triggered fill only |
| Store review rejection due to permissions | Med | Med | Minimal permissions (activeTab, scripting); clear privacy policy |
| Scope creep from site-specific features | Med | Med | Phase gating; additional sites only via packs after Phase 4 |

## 12. Open Questions
- [ ] Final product name.
- [ ] Can `activeTab` plus `scripting` cover per-field menus and cross-frame fills, or are broader host permissions needed?
- [ ] Should the vault have one passphrase for everything or a separate lock for the encrypted tier only?
- [ ] How should middle names be handled by default when a form has only first and last name?
- [ ] Which IRCTC pages and fields are in scope for the first site pack (search, passenger, contact, payment preference)?
- [ ] Should address "overflow" across lines be configurable per site?
