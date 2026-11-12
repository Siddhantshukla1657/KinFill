# KinFill — Architecture

> **Status:** Draft | **Last updated:** 2026-11-12

## 1. System Overview
KinFill is a Manifest V3 browser extension for Chrome and Firefox, built from one codebase. There is no server: all data lives in extension storage on the user's device, with sensitive records encrypted by a key derived from the user's passphrase. The extension has four runtime parts: a popup (fast actions), an options page (full editor), a thin background worker (lock timer, commands, context menu, messaging), and an on-demand content script (field scanning, matching, filling, preview overlay).

Core logic (transform engine, matching engine, vault, alias tables) is written as plain, DOM-free TypeScript modules so it can be unit tested in Node and shared by every part. Site-specific behavior lives in versioned JSON site packs, not in core code.

## 2. Architecture Diagram

```mermaid
graph TD
    Popup[Popup UI] --> BG[Background worker]
    Options[Options page] --> BG
    BG --> Vault[Vault module]
    Vault --> Store[(extension storage.local)]
    BG --> Session[(storage.session - unlock key)]
    BG -->|inject on user action| CS[Content script]
    CS --> Match[Matching engine]
    CS --> Transform[Transform engine]
    CS --> Drop[Dropdown engine]
    CS --> Overlay[Preview overlay]
    Match --> Packs[Site packs]
    Match --> Rules[Learned rules]
    Drop --> Alias[Alias tables]
    CS -->|request values| BG
```

## 3. Tech Stack
| Layer | Technology | Rationale |
|---|---|---|
| Language | TypeScript | Shared types across popup, options, background, content script; catches schema mistakes |
| Extension framework | WXT (recommendation) | One codebase, builds for Chrome and Firefox, handles MV3 differences and manifest generation; alternative is plain Vite plus a manifest script |
| UI | Preact or Svelte (recommendation) | Small bundles for popup and options; Shadow DOM-friendly for the overlay |
| Storage | `storage.local` (data), `storage.session` (unlock key) | Local only, no server; session storage clears on browser close |
| Crypto | WebCrypto (PBKDF2 + AES-GCM) | Built into both browsers, no dependency |
| Data validation | Zod or similar schema library | Validate vault, imports and site packs |
| Testing | Vitest (unit), Playwright (Chrome integration), web-ext (Firefox run/lint) | Covers pure logic and real-browser fills |
| CI | GitHub Actions | Lint, test, build both targets, produce store zips |
| Hosting | None (store-distributed) | Chrome Web Store and Firefox Add-ons |
| Auth | Local passphrase only | No accounts by design |

## 4. Component Breakdown

### 4.1 Background worker
- **Responsibility:** Own the vault session, lock timer (alarms), keyboard commands, context menu, and message routing. Chrome runs it as a service worker; Firefox as an event/background page, so it holds no long-lived state beyond `storage.session`.
- **Interfaces:** Message API: `getActivePerson`, `getValuesFor(request)`, `unlock`, `lock`, `saveRule`, `saveAlias`.
- **Depends on:** Vault module, storage APIs.

### 4.2 Vault module
- **Responsibility:** Read/write people, addresses, schema, rules, aliases; encrypt/decrypt sensitive records; atomic writes; schema migrations; import/export.
- **Interfaces:** `open(passphrase)`, `get/put` per entity, `export(passphrase)`, `import(file, strategy)`.
- **Depends on:** WebCrypto, storage, schema validators.

### 4.3 Content script
- **Responsibility:** Scan visible fields, ask the matching engine for candidates, request values, call the dropdown engine, write values with framework-safe events, render the overlay. Injected only on user action (activeTab + scripting), so there is no always-on script on pages.
- **Interfaces:** `scan()`, `plan(person)`, `apply(plan)`, `undo()`.
- **Depends on:** Matching, transform and dropdown engines; background worker for data.

### 4.4 Matching engine (pure module)
- **Responsibility:** Score field descriptors against data atoms using autocomplete, name/id, label, placeholder, aria-label, type, maxlength, pattern, nearby text and shape; apply learned rules and site pack overrides first; output mapping with confidence.
- **Interfaces:** `match(fields, context) → Mapping[]`.
- **Depends on:** Synonym tables, rules, packs.

### 4.5 Transform engine (pure module)
- **Responsibility:** Convert atoms into field-shaped values (names, phone, address compose/split with overflow, dates, age, casing) honoring maxlength/pattern.
- **Interfaces:** `transform(atom, constraints, options) → { value, warnings }`.
- **Depends on:** Data model only.

### 4.6 Dropdown engine
- **Responsibility:** Handle three control kinds: native select, overlay widgets (open, wait for panel via MutationObserver, pick option), autocomplete (type, wait, pick). Uses alias tables for normalization and ARIA roles (`combobox`, `listbox`, `option`) as a generic fallback.
- **Interfaces:** `setControl(el, value, hints) → Result`.
- **Depends on:** Alias tables, site pack handlers.

### 4.7 Site pack loader
- **Responsibility:** Validate and register packs; resolve which pack applies to a URL; expose selectors, aliases, handler types and flow steps to matching and dropdown engines.
- **Interfaces:** `getPackFor(url)`, `importPack(json)`.
- **Depends on:** Schema validation, storage.

### 4.8 Popup and options UI
- **Responsibility:** Popup: person switcher, fill, fill group, lock state. Options: people, addresses, templates, custom fields, rules, aliases, packs, guardrails, import/export.
- **Depends on:** Background worker messages.

## 5. Data Model
All entities are stored as JSON documents in `storage.local` under a versioned root. Sensitive fields are stored as AES-GCM ciphertext.

```mermaid
erDiagram
    PERSON ||--o{ FIELD_VALUE : has
    PERSON ||--o{ NAME_VARIANT : has
    PERSON }o--o{ ADDRESS : links
    FIELD_DEF ||--o{ FIELD_VALUE : defines
    TEMPLATE ||--o{ FIELD_DEF : groups
    PASSENGER_GROUP }o--o{ PERSON : includes
    JOURNEY }o--|| PASSENGER_GROUP : uses
    SITE_RULE }o--|| FIELD_DEF : targets
    PERSON {
        string id
        string displayName
        string relationship
        bool isSelf
        string defaultAddressId
    }
    FIELD_DEF {
        string id
        string label
        string type
        string scope
        bool sensitive
        string[] keywords
        string templateId
    }
    FIELD_VALUE {
        string personId
        string fieldId
        string value
    }
    ADDRESS {
        string id
        string label
        string line1
        string line2
        string area
        string city
        string state
        string pincode
    }
    NAME_VARIANT {
        string personId
        string label
        string first
        string middle
        string last
    }
    SITE_RULE {
        string domain
        string pathPattern
        string signature
        string target
    }
    ALIAS {
        string group
        string canonical
        string[] variants
    }
```

Other stored items: settings (active person, lock timeout, preview default), allowlist (domains for sensitive fill), site packs, schema version.

## 6. API Design
There is no network API. Internal message contract between UI/content script and the background worker:

| Message | Purpose | Auth required |
|---|---|---|
| `vault.unlock` | Derive key from passphrase, store in session storage | Passphrase |
| `vault.lock` | Clear session key | No |
| `person.list` / `person.get` | Read people (non-sensitive fields) | No |
| `values.resolve` | Return transformed values for a fill plan (sensitive ones only if unlocked and domain allowed) | Unlock for sensitive |
| `rule.save` / `alias.save` | Persist learned rule or alias | No |
| `data.export` / `data.import` | Backup and restore | Passphrase |
| `pack.list` / `pack.import` | Manage site packs | No |

## 7. Infrastructure & Deployment
- **Environments:** local dev (unpacked builds in Chrome and Firefox), CI builds, store releases. No backend environments.
- **CI/CD:** GitHub Actions: lint, type check, unit tests, build `chrome` and `firefox` targets, run Playwright against Chrome with the extension loaded, run `web-ext lint` for Firefox, upload store-ready zips as artifacts.
- **Release:** manual store submission after tagging; Firefox requires a source archive for review if code is bundled, so keep the build reproducible and documented.
- **Versioning:** semantic version for the extension; separate schema version for stored data and for site packs.

## 8. Security Considerations
- **Encryption at rest:** PBKDF2 (high iteration count, random salt) derives an AES-GCM key; per-record random IVs; only sensitive tiers (IDs, cards, encrypted custom fields) are encrypted, while non-sensitive data stays readable for fast popup display. The user can choose to encrypt everything.
- **Key handling:** derived key kept only in `storage.session` (cleared on browser close and on lock); auto-lock via alarms; no key persisted.
- **No CVV storage**, ever.
- **Fill guardrails:** user-action only; visible, enabled fields only; sensitive fill requires unlock, HTTPS and an allowlisted origin; cross-origin iframes blocked by default.
- **Permissions:** `activeTab`, `scripting`, `storage`, `alarms`, `contextMenus`, `commands`; avoid broad host permissions where possible. Host permissions only if cross-frame fills prove impossible without them.
- **Content script isolation:** values are never written to page-readable globals; messages go only through the extension runtime; overlay lives in a closed Shadow DOM to avoid page script access.
- **Clipboard:** copy fallback clears after a short timeout.
- **Supply chain:** pinned dependencies, minimal dependency count, lockfile reviewed in CI.
- **Threats highlighted:** hidden-field harvesting by malicious pages, lookalike domains, malicious imported site packs (packs cannot bypass guardrails), forgotten passphrase (unrecoverable by design).

## 9. Scalability & Performance
- **Load:** a single user with tens of people and a few hundred fields; storage size is small (well under storage quotas).
- **Hot paths:** field scanning and matching on a page with up to a few hundred inputs; target under 500 ms from click to filled.
- **Techniques:** scan only visible, enabled fields; cache descriptors per fill; matching engine is pure and synchronous; dropdown waits use MutationObserver with timeouts, not polling; popup reads a cached, non-sensitive snapshot.
- **Bundle size:** keep the content script lean since it is injected on demand; lazy-load the preview UI.

## 10. Key Technical Decisions & Tradeoffs
| Decision | Alternatives considered | Why this choice |
|---|---|---|
| Fill only on user action, inject on demand | Always-on content script with load-time fill | Safer (no passive harvesting), fewer permissions, matches site expectations |
| Rule-based, scored matching | LLM-based field understanding | Deterministic, offline, free, fast; user explicitly excluded LLMs |
| Atomic fields plus derived values | Store full strings per form shape | Avoids duplication; same data fits any form shape |
| Site packs as JSON | Hard-coded per-site logic in core | Updateable without a release; isolates fragile code |
| Learned rules per site | Global mapping only | One correction fixes a site permanently |
| WebCrypto, passphrase-derived key | Browser-managed secrets, third-party crypto lib | No dependency, works in both browsers; honest tradeoff is that forgotten passphrases are unrecoverable |
| Single MV3 manifest for both browsers via a framework | Separate MV2/MV3 builds | Chrome removed MV2; Firefox supports MV3; less divergence |
| Native value setter plus input/change events | Direct `.value` assignment | Required for React, Angular and Vue state to register |
| Closed Shadow DOM overlay | Page-DOM overlay | Style and script isolation from the host page |

## 11. Open Technical Questions
- [ ] WXT versus plain Vite: confirm WXT handles Firefox event page and Chrome service worker differences cleanly for this project.
- [ ] Is `activeTab` enough for the per-field context menu and group fills across frames, or are optional host permissions needed?
- [ ] How to fill in same-origin versus cross-origin iframes (booking and payment widgets) within permission limits.
- [ ] Encrypt everything by default or only the sensitive tier?
- [ ] Key derivation parameters (PBKDF2 iterations) that stay responsive on low-end laptops, and whether Argon2 via WASM is worth the added size.
- [ ] Firefox review requirements for bundled code and how to document the build.
