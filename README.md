# Affiliate Data Manager
[![Continuous Integration](https://github.com/suhlimakz/affiliate-data-manager/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/suhlimakz/affiliate-data-manager/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/suhlimakz/affiliate-data-manager)](https://github.com/suhlimakz/affiliate-data-manager/releases/latest)

[English](README.md) · [Português (Brasil)](README.pt-BR.md)

<img src="icons/icon-128.png" alt="Affiliate Data Manager icon" width="88">

A local-first Chromium browser extension for extracting, organizing, analyzing, and exporting affiliate product data. The current implementation supports the Brazilian SHEIN affiliate dashboard.

**Independent, experimental project.** It is not an official SHEIN extension and is not affiliated with or endorsed by SHEIN. The interface is currently in Brazilian Portuguese.

## Overview

Affiliate product research often involves collecting product identifiers, prices, commissions, promotional links, and publication notes across multiple searches. Keeping this information consistent and avoiding duplicate records becomes increasingly difficult as the collection grows.

Affiliate Data Manager brings these activities into a single local workflow. It collects product cards that are already loaded in the browser, normalizes commercial values, deduplicates products by ID, and provides tools for data management, analysis, and configurable CSV export.

This project demonstrates practical data engineering principles in a browser-based environment: extraction, data transformation, record identity, incremental updates, data quality, state management, reproducible exports, and automated testing.

## Portfolio Highlights

- Data extraction and transformation
- Incremental data processing
- Data validation and deduplication
- Local data persistence and recovery
- Analytics and configurable data exports
- Automated testing and continuous integration

## Features

| Area | Capabilities |
| --- | --- |
| Data collection | Capture loaded product cards, deduplicate by product ID, maintain independent search sessions, and update existing products. |
| Product discovery | Filter by price, commission, estimated commission rate, discount, name and ID; save reusable filter profiles. |
| Affiliate links | Capture promotional links on request, normalize URLs, support batch processing, progress tracking, cancellation, and manual retries. |
| Data management | Edit products, create categories and tags, manage publication status, and apply bulk updates. |
| CSV export | Choose columns, headers, order, delimiters, decimal separators, UTF-8 BOM, and preview selected records. |
| Export tracking | Track export requests and identify products changed since their last recorded export. |
| Analytics | View collection indicators, category and status distributions, and commission-based rankings. |
| Change history | Track changes in known prices and commissions, including previous values, differences, and source. |
| Backup and restore | Export validated JSON backups and restore data by merging, replacing, or importing settings only. |

## Data processing workflow

```mermaid
flowchart LR
    A["Loaded affiliate product cards"] --> B["Extract fields"]
    B --> C["Normalize and deduplicate"]
    C --> D["Local product collection"]
    D --> E["Filter and organize"]
    D --> F["Analytics and change history"]
    E --> G["Configurable CSV export"]
    D --> H["JSON backup and restore"]
```

1. **Extract:** read product information from the affiliate page the user has opened.
2. **Transform:** normalize monetary values and affiliate URLs; keep unknown values separate from zero.
3. **Validate and consolidate:** identify records by product ID and avoid duplicates.
4. **Persist:** store records and configuration locally using browser extension storage.
5. **Analyze:** compute collection statistics and compare known commercial values over time.
6. **Export:** generate configurable CSV files or JSON backups for downstream use.

Affiliate links are collected separately through a user-requested operation. Existing categories, tags, publication status, and saved links are preserved during compatible product refreshes.

## Data model and quality

The product collection includes the observed product ID, name, price, discount, advertised base and extra commission, review text, image, favorite state, source, and collection date. Affiliate URLs, original promotional text, categories, tags, publication status, and update timestamps can be added to the local record.

- Product IDs serve as the deduplication key.
- Unknown commercial values are retained as missing, not converted to zero.
- `affiliate_url` contains the clean URL; `promotional_text` retains the original received text when available.
- Publication statuses are manual classifications: pending, published, and archived. They do not trigger external publishing.
- The default CSV contains 18 columns, uses UTF-8 with BOM and a semicolon delimiter, and uses a decimal point for numeric values. The format is customizable.
- Price and commission history retains up to 30 events per product. A newly known value is not treated as a price change, and older observations do not overwrite newer monitored values.
- Analytics use locally collected values. Commission totals estimate one hypothetical sale per product with a known value; base and extra commissions are displayed separately. These estimates are not confirmed earnings, sales, clicks, or payouts.

## Technical architecture

[Read the detailed technical architecture](docs/architecture.md)

| Component | Responsibility |
| --- | --- |
| `manifest.json` / `background.js` | Manifest V3 configuration and background service worker. |
| `popup/` | Page capture and collection navigation. |
| `garimpo/` | Product discovery, search scope, filters, and batch link capture. |
| `dashboard/` | Product management, editing, categories, and configurable CSV export. |
| `analytics/` and `variations/` | Read-only collection analytics and commercial value change history. |
| `backup/` | JSON backup and restore interface. |
| `src/` | Extraction, normalization, batch processing, filters, analytics, backup, and shared logic. |
| `tests/` | Automated tests for domain logic and simulated browser interfaces. |

### Technology stack

- JavaScript, HTML, and CSS.
- Chromium extension APIs, Manifest V3, service workers, and local extension storage.
- Web Locks for coordinating protected batch operations.
- CSV and JSON for portable data exchange.
- Node.js for automated testing.

No separate application server, external database, or Google Sheets integration is included in the current implementation.

## Screenshots

All screenshots use fictional demonstration data.

### Analytics Dashboard

![Analytics Dashboard](docs/screenshots/analytics-dashboard.png)

### Product Management

![Product Management](docs/screenshots/product-management.png)

### Price and Commission History

![Price and Commission History](docs/screenshots/price-commission-history.png)

### Additional Screenshots

- [CSV Export](docs/screenshots/csv-export.png)
- [Export History](docs/screenshots/export-history.png)
- [Backup and Restore](docs/screenshots/backup-restore.png)

## Installation

1. Clone or download this repository and extract it to a permanent directory.
2. Open `chrome://extensions` in Chrome or `brave://extensions` in Brave.
3. Enable **Developer mode**.
4. Select **Load unpacked** and choose the folder containing `manifest.json`.
5. Pin the extension from the browser's extensions menu if desired.

### Quick start

1. Sign in manually to your eligible affiliate account and open the Brazilian SHEIN affiliate dashboard at <https://m.shein.com/br/affiliate>.
2. Open the extension and collect loaded products using **Coletar produtos da página**, or start discovery with **Capturar para garimpo**.
3. Scroll manually and repeat the capture if needed. Only cards already available in the page are captured.
4. In discovery, set a search goal, apply filters, select products, and request the link collection. The source tab must remain open with the corresponding cards loaded.
5. Open **Gerenciar produtos** (Manage products) to review, edit, and organize records.
6. Select the records and use **Exportar selecionados** to download a CSV. Configure the export format if needed.
7. Open **Dashboard**, **Histórico de variações**, or **Gerenciar backup** to analyze, review changes, or back up the collection.

You can also copy the promotional text manually using SHEIN's **Ganhe** action, paste it into the matching product's edit form, and save it. Always verify the URL belongs to the selected product.

### Link collection modes

- **Background (experimental):** the service worker processes the requested batch while the source tab is open, inactive, and retains the loaded products. The extension temporarily observes the response to SHEIN's normal **Ganhe** action, without replaying the request or retaining authentication data. If a response is unavailable or cannot be associated with the selected product, the item fails.
- **Clipboard:** the alternative mode requires the discovery interface to remain open and the SHEIN source tab to be in focus. Processing pauses when the required tab is not available. Clipboard access occurs only during the requested save operation.

Progress is persisted; saved items are retained if the batch is interrupted. Failed and pending items can be retried manually, but interrupted batches do not restart automatically. The extension does not switch tabs or scroll the page automatically.

### Updating an existing installation

Back up your collection using the JSON backup tool and, if needed, a full default-format CSV. For an existing unpacked installation, replace the files in its original directory, keeping the same physical folder path and browser profile, then reload the extension. Do not uninstall the previous extension or rename its installed directory if you intend to retain its local data.

For a new installation, use the new project directory. Internal storage and backup format identifiers are retained for compatibility. Confirm the restored or updated data before continuing.

## Automated testing

Run the complete suite from the project root with Node.js:

```bash
node --test tests/*.cjs
```

At the rebranding validation stage, **27 test files passed with no failures**. Test scenarios include extraction and normalization, product deduplication, batch progress and error recovery, clipboard and network capture behavior, filters, bulk editing, CSV generation, backup and restore, analytics, and change tracking.

Tests use simulated DOM and browser APIs; they do not log in to SHEIN or verify live platform behavior. Browser-based validation remains necessary for release changes.

## Privacy, permissions, and limitations

The extension stores collection data in the browser profile and does not include a remote application backend. It does not request account passwords or cookies, log in for the user, modify favorites, or bypass access controls.

| Permission | Purpose |
| --- | --- |
| `activeTab` | Temporary access to the active tab after a user interaction. |
| `scripting` | Execute extraction and link-collection scripts in the relevant tab. |
| `storage` | Store local products, settings, batch state, and history. |
| `clipboardRead` | Support the alternative, user-requested clipboard capture mode. |
| `https://m.shein.com/*` | Permit interaction with the supported mobile affiliate domain. |

Important limitations:

- The supported collection is the Brazilian affiliate interface; compatibility depends on the platform's current page structure and behavior.
- The extension does not perform unattended price monitoring, automatic scrolling, account login, external publishing, or sales tracking.
- The discovery area is limited to 10,000 captured IDs or the browser storage quota; saved filter profiles are limited to 100.
- Export history records the most recent 100 download requests, not proof that a file was saved to disk.
- JSON backups are unencrypted and can contain affiliate links and promotional text. Store them securely. They exclude credentials, cookies, and temporary capture/batch state.
- Prices and commission estimates can become outdated; verify current offers and link destinations on the platform.
- Permission to perform automated collection has not been confirmed. Review the affiliate program's terms and applicable rules before using collection or automation.

## Roadmap

Potential next improvements, not part of the current implementation:

- Technical architecture documentation and a visual demonstration.
- Review of least-privilege permissions and optional clipboard access.
- Continuous integration for the automated test suite.
- Evaluate Google Sheets integration and additional affiliate platforms.
- Evaluate Chrome Web Store publication after compatibility and policy review.

## Copyright and License

Copyright © 2026 Suélen Lima. All rights reserved.

This repository is publicly available for portfolio review.
No open-source license is granted.

See [COPYRIGHT.md](COPYRIGHT.md) for details.
