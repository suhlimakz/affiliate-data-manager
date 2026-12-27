# Technical architecture — Affiliate Data Manager

[Português (Brasil)](architecture.pt-BR.md) · [Project README](../README.md)

## 1. Scope and architectural goals

Affiliate Data Manager is a local-first Chromium extension built with JavaScript, HTML and CSS, using Manifest V3. Its current adapter targets the Brazilian SHEIN affiliate dashboard. It is not a general-purpose crawler, a remote data platform or an official SHEIN integration.

Its design addresses four concerns: reliable collection and record identity, preservation of locally curated data, traceable commercial-value updates, and portable exports. The extension operates without an application server or external database. Browser storage and an authenticated page opened by the user define its operating boundary.

## 2. Component architecture

```mermaid
flowchart TD
    U["User"] --> P["Popup"]
    U --> G["Product discovery"]
    U --> M["Product manager"]
    U --> A["Analytics and variations"]
    U --> B["Backup and restore"]
    P -->|"User-requested capture"| E["Page extractor"]
    S["SHEIN affiliate page"] --> E
    E --> P
    P --> C["Core: normalize, merge, refresh"]
    P --> D["Discovery: search scope and filters"]
    G --> D
    G -->|"Selected products"| W["Service worker / batch runner"]
    G -->|"Alternative mode"| L["Clipboard capture"]
    W --> N["Temporary page response observer"]
    N --> S
    W --> C
    L --> C
    M --> C
    C --> T["chrome.storage.local"]
    D --> T
    W --> T
    T --> A
    T <--> B
    M --> X["CSV file"]
    B <--> Y["JSON backup file"]
```

| Component | Implementation | Responsibility |
| --- | --- | --- |
| Extension entry point | [manifest.json](../manifest.json), [background.js](../background.js) | Permissions, popup entry point, service worker, message validation and progress badge. |
| Capture | [popup/popup.js](../popup/popup.js), [src/extractor.js](../src/extractor.js) | Validate source, collect loaded DOM cards and dispatch capture or refresh. |
| Discovery | [src/prospect.js](../src/prospect.js), [garimpo/](../garimpo/) | Separate exploration dataset, search scopes, goals, filters and selection. |
| Domain core | [src/core.js](../src/core.js) | Record merging, normalization, local persistence, categorization, CSV and export tracking. |
| Batch processing | [src/batch.js](../src/batch.js), [src/background-batch.js](../src/background-batch.js), [src/network-share.js](../src/network-share.js) | Per-product progress, cancellation, link observation, timeouts and retry eligibility. |
| Product management | [dashboard/](../dashboard/) | Search, editing, selection, category management and export UI. |
| Filters | [src/filter-profiles.js](../src/filter-profiles.js) | Validation and persistence of reusable discovery settings. |
| Analytics | [src/analytics.js](../src/analytics.js), [analytics/](../analytics/) | Read-only calculations over a local collection snapshot. |
| Variations | [src/variations.js](../src/variations.js), [variations/](../variations/) | Read-only history filters and comparison metrics. |
| Backup | [src/backup.js](../src/backup.js), [backup/](../backup/) | Portable schema validation, restore planning and conflict checks. |
| Error handling | [src/errors.js](../src/errors.js) | User-facing capture error explanations and technical details. |

The source separates browser-facing UI, page extraction, domain functions and storage. Several domain modules also expose CommonJS exports for automated testing with Node.js.

## 3. Data acquisition and transformation

### 3.1 Capture modes

- **Direct collection:** the popup invokes the extractor on the active affiliate page. Valid cards are merged into the permanent collection; the optional selected-products filter restricts the input.
- **Discovery:** loaded cards are stored in a separate temporary dataset, with a search signature and target. Filters and selection do not mutate the permanent collection.
- **Update existing products:** a dedicated refresh matches visible IDs against existing records and only changes known price, base commission and extra commission values. It neither inserts records nor generates links.

The extractor reads the currently loaded DOM. It requires a valid product ID and non-empty name; incomplete cards are counted and skipped. Brazilian monetary text is converted into numeric values, unrecognized amounts remain null, and image URLs are restricted to the expected image host and normalized to HTTPS. The user scrolls manually.

### 3.2 Incremental merge and data quality

The record key is the observed product ID, represented as a string. A Map-based merge avoids duplicate entries. Existing links, categories, tags and publication status take precedence over newly captured records. Existing known monitored amounts are retained when an incoming value is missing or its observation is older.

Commercial-value changes are recorded only when both previous and new values are known, nonnegative finite numbers and differ. Capture and manual edits can generate variation events; the dedicated refresh does not rewrite unchanged records.

These rules improve consistency but do not guarantee source accuracy or establish a monetary transaction ledger.

## 4. Logical data model and persistence

The following is a logical model of the JSON records in browser storage, not a relational database schema. Legacy identifiers are retained intentionally for compatibility with existing installations and backups.

| Local storage key | Contents | Lifecycle |
| --- | --- | --- |
| `mm_products_v1` | Permanent product records and bounded value history | Durable |
| `sae_categories_v1` | Category catalog | Durable |
| `sae_csv_settings_v1` | Export column and formatting configuration | Durable |
| `sae_export_history_v1` | Detailed export events and per-product summary index | Durable |
| `sae_filter_profiles_v1` | Reusable discovery filters | Durable |
| `sae_capture_target`, `sae_capture_stay` | Capture goal and UI preference | Durable |
| `mm_prospect_v1`, `sae_capture_scope_v1` | Discovery records and current search scope | Temporary workflow |
| `sae_batch_v1`, `sae_batch_stop_v1` | Last batch progress and stop request | Temporary workflow |

| Product field group | Examples | Notes |
| --- | --- | --- |
| Identity | `id`, `name` | ID determines record identity. |
| Commercial observations | `price`, `discount`, `commission`, `extra_commission` | Numeric or null for unknown values. |
| Source and metadata | `reviews`, `image_url`, `chosen`, `source`, `collected_at` | Observed information; timestamps use ISO 8601. |
| Affiliate content | `affiliate_url`, `promotional_text` | Clean URL and original text when available. |
| Local classification | `category`, `tags`, `status`, `updated_at` | User-managed attributes and modification timestamp. |
| Change history | `value_history` | Up to 30 events per product, describing time, source and changed values. |

The CSV exposes 18 default fields including a derived store label; variation history remains in the product record and JSON backup. Discovery holds up to 10,000 captured IDs, filter profiles up to 100 entries, and the export log up to 100 detailed events. The export summary index retains counts beyond the detailed event window. Actual capacity also depends on the browser storage quota.

## 5. Affiliate link capture and concurrency

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Processing: selected item
    Processing --> Waiting: required tab state unavailable
    Waiting --> Processing: tab state restored
    Processing --> Success: valid link saved or already present
    Processing --> Failed: validation or capture error
    Processing --> Pending: stop before completion
    Failed --> Pending: user requests retry
    Success --> [*]
```

**Experimental background path:** the discovery UI submits selected IDs to the extension service worker. The worker checks the source tab and runs a temporary observer in the page's main JavaScript context. The site performs its normal share action; the observer matches the product ID and validates a returned HTTPS referral URL. It restores wrapped network functions when the observation ends. It does not replay requests, persist authentication headers or read the clipboard.

**Alternative clipboard path:** the discovery UI remains open and the source page must be focused. The requested share action and clipboard read are performed only for the selected product. If the required tab state is unavailable, processing pauses.

The batch runner persists per-item state and supports cooperative stopping and manual retry. Previously saved records remain available after interruption; an uncertain action is not automatically repeated. The badge reflects persisted progress while the popup is closed.

Web Locks coordinate protected collection mutations and batch jobs. Separate locks exist for export history, discovery capture, filter profiles and backup preferences. Restore acquires its relevant locks and checks a snapshot fingerprint before writing. These mechanisms reduce concurrent-update conflicts; they do not constitute ACID database transactions or a guarantee of service-worker availability.

## 6. Outputs and analytical semantics

- **CSV:** configured column projection, header names and order, delimiter, decimal format and optional BOM. Text values beginning with spreadsheet formula characters receive a protective prefix; values and headers receive CSV escaping where required.
- **Export tracking:** each requested download records timestamp, suggested filename, product IDs and column count. Comparing last modification with last recorded export identifies products updated since export; it is not a byte-level comparison or proof of completed downloads.
- **Analytics:** read-only snapshot of the permanent collection, not the temporary discovery dataset. Includes product counts, link coverage, category/status/export distributions and ranking by advertised base commission. Unknown values are omitted from known-value totals and rates. Rate is base commission divided by a positive price; averages are simple means of known rates. Totals model one hypothetical sale per item, not realized revenue.
- **Variations:** read-only views of recorded commercial-value changes, source and period. Differences are new minus previous; percentage changes are unavailable when the previous value is zero. The latest-only view selects the latest change per field before applying filters.

## 7. Backup and recovery

Backups use a versioned JSON envelope with a format identifier, schema number, application version, creation timestamp and allowed durable data. The existing format identifier and schema 1 are retained for compatibility.

- Import validates structure, IDs, numerical fields, timestamps, URLs, and limits; files over 12 MiB are rejected.
- Merge retains current product values for matching IDs and combines compatible categories, profiles and distinct history entries.
- Replace overwrites the included durable dataset; the UI requires confirmation and a safety backup.
- Settings-only restore updates preferences and merges categories without replacing product records or export history.
- The preview does not write data. Restore rechecks the original snapshot, then saves the planned data through a single storage call.
- Backups exclude temporary discovery and batch state, tab IDs, credentials and cookies. They are not encrypted and can contain personal referral links and promotional text.

## 8. Security boundary and limitations

The manifest restricts host access to `https://m.shein.com/*`, with active-tab, scripting, storage and clipboard-read permissions. Capture scripts validate affiliate paths before acting; the service worker validates message origin and selected IDs. There is no automatic login, external publishing, automatic scrolling or request replay.

There is no application backend, automatic price monitoring, sales attribution or Google Sheets integration in the current implementation. DOM and share-response contracts can change without notice, browser storage is limited, and a service worker can be suspended. A clean referral URL does not prove its final destination; the user must verify it. Platform authorization for automated collection has not been established.

## 9. Testing strategy and evolution

Run from the repository root:

```bash
node --test tests/*.cjs
```

At the rebranding validation stage, 27 test files passed without failures. Tests cover domain functions and simulated browser interfaces, including extraction, deduplication, missing and stale observations, batch handling, CSV formatting, backup conflicts, filtering, analytics and change history. They do not log into the affiliate platform or prove live compatibility.

The next technical priorities are CI, browser-based regression checks, least-privilege review, and evaluation of a separate adapter boundary for additional affiliate platforms. These are proposed improvements, not implemented capabilities.
