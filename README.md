<p align="center">
  <img src="public/logo.svg" width="128" height="128" alt="KinFill Emblem" />
</p>

<h1 align="center">KinFill</h1>

<p align="center">
  <strong>Zero-knowledge, local-vault form automation engine and multi-entity contacts manager for Manifest V3 browsers.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Chromium%20%7C%20Firefox-blue.svg?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Manifest-V3-success.svg?style=flat-square" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/Crypto-WebCrypto%20PBKDF2%20%2B%20AES--GCM--256-blueviolet.svg?style=flat-square" alt="WebCrypto" />
  <img src="https://img.shields.io/badge/Telemetry-Zero%20Network%20Calls-brightgreen.svg?style=flat-square" alt="Zero Telemetry" />
  <img src="https://img.shields.io/badge/Tests-35%20Passing-brightgreen.svg?style=flat-square" alt="Tests" />
  <img src="https://img.shields.io/badge/License-MIT-gray.svg?style=flat-square" alt="License" />
</p>

---

## 1. Architectural Overview

KinFill operates as a client-only browser extension engineered to solve the systemic failure modes of browser autofill on complex, asynchronous single-page applications (SPAs), non-standard compound forms, and multi-person booking portals (such as Indian Railways IRCTC).

The system architecture completely eliminates cloud backends, remote telemetry, and persistent external state. All profile data, official identification numbers, and custom field topologies are stored locally on the client machine inside an authenticated, encrypted WebCrypto envelope.

```mermaid
flowchart TD
    subgraph UI ["User Interface Layer"]
        Popup["Popup UI (React 19 / Preact)"]
        Options["Options Dashboard (Profile Manager)"]
        ShadowOverlay["In-Page Overlay (Closed Shadow DOM)"]
    end

    subgraph Platform ["Browser Runtime Boundary (MV3)"]
        BG["Background Service Worker / Event Page"]
        Alarm["Alarms Manager (Auto-lock Timer)"]
        SessionStore[("storage.session (Raw Key Cache)")]
        LocalStore[("storage.local (Ciphertext Envelope + Public Index)")]
    end

    subgraph Content ["Content Runtime (Injected On-Demand)"]
        Scanner["DOM Field Scanner & Visibility Auditor"]
        Matcher["Scored Multi-Signal Heuristic Matcher"]
        Transform["Atom Transform Engine"]
        Injector["Native Descriptor Setter & Event Dispatcher"]
        UndoBuffer["Snapshot Memory (1-Click Undo)"]
    end

    Popup -->|Internal IPC| BG
    Options -->|Internal IPC| BG
    BG -->|Derives & Clears Key| SessionStore
    BG -->|Atomic Commit| LocalStore
    BG -->|On-Action Injection| Content
    Scanner --> Matcher
    Matcher --> Transform
    Transform --> Injector
    Injector --> UndoBuffer
    Content --> ShadowOverlay
```

---

## 2. Technical Specifications

### 2.1 Component Specifications

| Component | Execution Context | Permissions / APIs | Primary Responsibilities |
|---|---|---|---|
| **Background Worker** | Chromium Service Worker / Firefox Event Page | `storage`, `alarms`, `contextMenus`, `commands` | Enforces vault session lifecycle, alarm-based auto-lock, cross-tab IPC dispatch, and secure fill resolution. |
| **Vault Storage Engine** | Background / Options | `storage.local`, `storage.session`, `crypto.subtle` | Derives cryptographic keys, handles envelope encryption/decryption, and guarantees atomic writes to prevent storage corruption. |
| **Content Script** | Isolated Host Page Sandbox | `activeTab`, `scripting` | Inspects DOM trees, extracts field descriptors, executes synthetic reactive events, and manages the in-memory undo buffer. |
| **Transform Engine** | DOM-Free Core Library | Pure TypeScript runtime | Executes string normalization, casing conversions, phone country-code pruning, date reformatting, and address overflow splitting. |
| **Matching Engine** | DOM-Free Core Library | Pure TypeScript runtime | Evaluates multi-signal heuristics (autocomplete tokens, labels, element IDs, attributes, placeholders) to map DOM fields to data atoms. |

---

## 3. Cryptography & Vault Storage Engine

KinFill enforces a strict zero-knowledge architecture. Sensitive records (such as PAN cards, Aadhaar IDs, passport numbers, and home addresses) cannot be decrypted without the master passphrase.

```mermaid
flowchart LR
    Pass["Master Passphrase"] --> KDF["PBKDF2 Derivation<br/>(100,000 Iterations, SHA-256)"]
    Salt["Cryptographic Salt<br/>(16 Random Bytes)"] --> KDF
    KDF --> Key["AES-GCM-256 Key"]
    Plaintext["Vault Data Payload<br/>(JSON Data Tree)"] --> Cipher["AES-GCM-256 Encryption"]
    Key --> Cipher
    IV["Initialization Vector<br/>(12 Random Bytes)"] --> Cipher
    Cipher --> Envelope["Encrypted Vault Envelope<br/>(Ciphertext + SHA-256 Checksum)"]
```

### 3.1 Cryptographic Parameters
* **Key Derivation Function (KDF):** PBKDF2 (`crypto.subtle.deriveKey`)
  * **Hash Primitive:** SHA-256
  * **Iteration Count:** 100,000 iterations
  * **Salt:** 16 bytes cryptographically secure pseudo-random numbers (`crypto.getRandomValues`)
* **Cipher Primitive:** AES-GCM (Authenticated Encryption)
  * **Key Length:** 256 bits
  * **Initialization Vector (IV):** 12 bytes unique per write operation
  * **Authentication Tag:** 128-bit integrated GCM tag
* **Integrity Validation:** SHA-256 digest calculated across raw ciphertext prior to serialization, verifying envelope integrity prior to decryption attempts.

### 3.2 Tiered Storage Topology
To guarantee instant popup initialization (<50ms) without compromising cryptographic boundaries:
1. **Public Unencrypted Index (`storage.local`):**
   * Stores profile metadata summaries: `{ id, displayName, relationship, isSelf }`.
   * Never contains sensitive attributes, addresses, phone numbers, or official identification values.
2. **Encrypted Envelope (`storage.local`):**
   * Contains complete person profiles, custom field schemas, shared address registries, and name variant mappings.
   * Stored strictly as Base64-encoded ciphertext.
3. **Session Key Cache (`storage.session`):**
   * Derived CryptoKey exported as raw bytes and maintained in memory-only session storage.
   * Cleared automatically upon browser closure, manual user lock, or timeout via `chrome.alarms` (configurable from 1 to 1440 minutes).

---

## 4. DOM Injection & Reactive Framework Compatibility

Standard browser autofill and naive `.value = "..."` assignments fail on modern Single Page Applications (SPAs) built with React, Angular, Vue, and Svelte because internal state bindings hook into the prototype setters rather than DOM attributes.

KinFill bypasses this restriction through direct prototype descriptor interception:

```typescript
const prototype = element instanceof HTMLTextAreaElement
  ? window.HTMLTextAreaElement.prototype
  : window.HTMLInputElement.prototype;

const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');

if (descriptor && descriptor.set) {
  descriptor.set.call(element, resolvedValue);
} else {
  element.value = resolvedValue;
}

// Dispatch complete event cascade to trigger synthetic listeners
element.dispatchEvent(new InputEvent('input', {
  bubbles: true,
  inputType: 'insertReplacementText',
  data: resolvedValue,
}));
element.dispatchEvent(new Event('change', { bubbles: true }));
element.dispatchEvent(new Event('blur', { bubbles: true }));
```

### 4.1 Anti-Harvesting Visibility Verification
Content scripts evaluate visibility prior to scheduling injection targets to defeat hidden-field phishing:
* Confirms computed bounding box dimensions (`rect.width > 0 && rect.height > 0`).
* Executes native `checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })`.
* Discards fields with `hidden`, `disabled`, or `readonly` attributes.

---

## 5. Multi-Signal Scored Matching

Field descriptors extracted from host documents are scored against canonical data definitions using a weighted confidence model:

| Signal Source | Heuristic Weight | Matching Mechanism |
|---|---|---|
| **HTML5 `autocomplete`** | `1.00` | Exact canonical token lookup (`given-name`, `family-name`, `tel`, `address-line1`, etc.). |
| **Associated `<label>`** | `0.85` | Normalized substring and token intersection matching with canonical label. |
| **`aria-label` / `aria-labelledby`** | `0.82` | Semantic accessibility attribute inspection. |
| **Label Keyword Match** | `0.80` | Keyword matching against field definition synonym dictionary. |
| **Element `name` Match** | `0.70` | Regex and keyword matching against input name parameter. |
| **Element `id` Match** | `0.65` | Regex and keyword matching against input DOM identifier. |
| **`placeholder` Text** | `0.60` | Pattern inspection for instructive placeholders (e.g., "12-digit Aadhaar"). |
| **Input Type Suitability** | `+0.05` | Positive reinforcement for explicit types (`tel`, `email`, `date`). |

---

## 6. Project Directory Structure

```
Kinfill/
├── .output/                      # Production extension builds
│   ├── chrome-mv3/               # Unpacked Chromium target
│   └── firefox-mv2/              # Unpacked Gecko target
├── docs/                         # Engineering specifications & roadmap
│   ├── architecture.md           # System design and component interactions
│   ├── design.md                 # UI/UX interaction standards & tokens
│   ├── feature.md                # Exhaustive feature matrix
│   ├── phases.md                 # 4-Phase implementation lifecycle
│   ├── prd.md                    # Product requirements document
│   └── todo.md                   # Workstream tracking ledger
├── entrypoints/                  # WXT extension entrypoints
│   ├── background.ts             # Background service worker & alarm scheduler
│   ├── content.ts                # On-demand content script injector
│   ├── options/                  # Options dashboard (React 19)
│   └── popup/                    # Action hub & profile switcher (React 19)
├── public/                       # Static distribution assets
│   ├── icon/                     # Generated bitmap icons (16, 32, 48, 96, 128px)
│   └── logo.svg                  # Vector master emblem
├── scripts/                      # Build & generation utilities
│   └── generate_icons.ts         # High-resolution raster icon generator
├── src/                          # Core implementation modules
│   ├── common/                   # Shared type definitions and Zod schemas
│   ├── content/                  # DOM scanning & native injection drivers
│   └── core/                     # Platform-agnostic core libraries
│       ├── matcher/              # Scored matching engine
│       ├── resolver/             # Fill plan compilation pipeline
│       ├── templates/            # Canonical data models & built-in definitions
│       ├── transform/            # Name, phone, address, and date transforms
│       └── vault/                # WebCrypto implementation and storage drivers
├── tests/                        # Automated testing suites
│   ├── fixtures/forms/           # 10 Benchmark static HTML forms
│   └── unit/                     # Unit & integration test suites
├── package.json                  # Dependencies and build targets
├── tsconfig.json                 # TypeScript compiler configuration
└── wxt.config.ts                 # Dual-target Web Extension configuration
```

---

## 7. Verification & Benchmarks

The repository includes a comprehensive automated test harness executing under Vitest:

```bash
# Execute full test suite
npm test
```

### 7.1 Verified Test Matrix (35 Tests Passing)
* **`tests/unit/crypto.test.ts`**: WebCrypto PBKDF2 derivation, AES-GCM-256 encryption, tamper detection via checksum mismatch, and session key raw export/import.
* **`tests/unit/transform.test.ts`**: Name casing (`uppercase`, `titlecase`, `first_last`), phone number normalization (`+91`, digits only, leading zero), address composition and word-boundary splitting, date format standardization, and exact chronological age calculations.
* **`tests/unit/matcher.test.ts`**: Autocomplete attribute mapping, explicit label resolution, name/id keyword parsing, and placeholder heuristics.
* **`tests/unit/resolver.test.ts`**: Integration test resolving multi-attribute fill plans from mock vault data.
* **`tests/unit/benchmark_forms.test.ts`**: Automated verification against 10 diverse production form fixtures (Registration, E-commerce Checkout, Job Application, College Admission, Passport Service, Banking Account, Event Booking, Hotel Reservation, Medical Consultation, Personal Loan Inquiry).
* **`tests/unit/export_import.test.ts`**: Full cryptographic export/import round-trip validating zero data loss across cross-browser migration scenarios.

---

## 8. Build & Installation

### 8.1 Prerequisites
* Node.js: `>= 20.0.0`
* npm: `>= 10.0.0`

### 8.2 Installation & Build Pipeline

```bash
# Clone the repository
git clone https://github.com/Siddhant/Kinfill.git
cd Kinfill

# Install dependencies
npm install

# Build production bundle for Chromium (Chrome, Edge, Brave, Opera)
npm run build

# Build production bundle for Mozilla Firefox
npm run build:firefox
```

### 8.3 Loading Unpacked Extension

#### Chromium Browsers
1. Navigate to `chrome://extensions/`.
2. Enable **Developer mode** via the top-right toggle.
3. Click **Load unpacked**.
4. Select the `.output/chrome-mv3` directory.

#### Mozilla Firefox
1. Navigate to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `.output/firefox-mv2/manifest.json`.

---

## 9. Threat Modeling & Security Posture

* **Zero Network Surface:** The extension manifest requests zero host permissions (`<all_urls>` is not requested for background communication) and contains no background network fetch logic. Zero outbound network packets are transmitted.
* **Strict Non-Automation Boundary:** KinFill operates strictly upon manual user invocation (`activeTab`, keyboard shortcut `Alt+Shift+F`, or context menu selection). It strictly prohibits automated form submission, captcha solving, or timing exploit scripts.
* **No CVV Storage:** The card schema explicitly rejects CVV/CVC attributes to enforce compliance with secure payment handling principles.
* **DOM Sandboxing:** In-page preview overlays are isolated inside closed Shadow Roots (`attachShadow({ mode: 'closed' })`) preventing host page scripts from reading preview values or tampering with extension controls.

---

## 10. License

KinFill is open-source software licensed under the [MIT License](LICENSE).
