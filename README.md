# Roy’s Reserve

[Read the guide](https://roys-reservevercelapp.vercel.app) · [Restaurant index](https://roys-reservevercelapp.vercel.app/restaurants) · [Research & sources](https://roys-reservevercelapp.vercel.app/sources)

This is a **public source backup**. It includes the approved website dataset, static page generator, workbook importer and tests. Keep the workbook, evidence, inbox, local environment and validation reports separately in private storage. No live credentials or personal notes are needed to run this copy.

## Run the public guide

Use Node 24 and npm. The site retains its existing static Node build, browser modules, service worker, Vercel hosting and private Vercel Blob contact function. No browser framework, paid API, sign-in or database server is required.

```sh
npm ci
npm run build
npm run lint
npm test
PORT=3101 node server.mjs
```

Open http://localhost:3101/restaurants/rubirosa#order. Local contact submissions append to `inbox.jsonl` or `LOCAL_INBOX`. The Vercel function uses the existing private Blob store. Tally remains a separate Ask Roy link.

## How V3 fits together

| File | Role |
|---|---|
| `scripts/contract.py` | Required headers for all 15 sheets, category mapping, revision fingerprints |
| `scripts/import.py` | ID joins, approval checks, validation, private normalized tables and a public allowlist |
| `scripts/venues.json` | Public identity, slugs and legacy navigation metadata for each restaurant |
| `scripts/reports.py` | Per-restaurant coverage, pricing, booking, conflicts, links and exclusions |
| `data/edition.json` | Generated public items, venue information, quantities and cost assumptions |
| `data/edit.json` and `data/guides.json` | Editorial groupings and articles with stable references |
| `lib/pages.js`, `lib/profile.js` and `lib/guides.js` | Server-generated HTML, share metadata and page structure |
| `public/discovery.js` and `public/app.js` | Literal search, filters, menu preference, navigation, calendar, local saves and update detection |
| `public/logic.js` and `public/table.js` | Price arithmetic, schedule conversion, party size, quantities, drink rounds and reset |
| `build.mjs` and `vercel.json` | Static clean routes, sitemap, structured data, versioned assets, security headers and build output |

The old Rubirosa profile rendered just two public drinks. Its approved record had no food, dessert or table orders. The old seven-sheet importer could not represent the expanded workbook. V3 uses the item and order sheets directly. Both menu listings and order controls use the same IDs. The website never fetches a spreadsheet or a second menu JSON file. The application version hashes page output, code, styles, logo and public data. The footer month derives from reviewed content dates.

## Prepare a private editorial update

Use Python 3.12 and the supplied **updated V3 workbook**. Keep the old and new copies with access controls. Work on a copy before replacing `private/ordering.xlsx`. A raw intake spreadsheet without V3 approval columns can be audited but cannot republish prior decisions.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r scripts/requirements.txt
mkdir -p private
npm run import -- private/ordering.xlsx --audit
```

1. Verify the official listing, serving unit, price and dietary policy. Check editorial support independently. Record source URL, scope and date in Source Log. Track corrections in Change Log. Use actual review dates. Do not refresh dates for a build.
2. Keep stable `RR-###` keys. Add a new public identity and slug to `scripts/venues.json` when expanding the directory. Maintain the restaurant in Editorial Guide, Restaurant Coverage and the compatibility sheets. Reuse the exact restaurant name. Keep one Item ID per serving variant, including different sizes. Use plain values in canonical inputs. Formulas are appropriate in calculator and coverage columns.
3. Edit the **Item Database**. Supply the exact category, dietary assessment, rank, official price/menu URL and Last reviewed. Use `Listed by restaurant` only with evidence. Keep notes, legacy claims and internal caveats separate from Public description. Verified USD prices require `Verified on official menu`, a numeric value, supported price basis and a Price checked date matching review. Leave missing prices empty. Specify a menu variant for pizza. Use the draft editorial rank to record the approved display order after reconciling prior overrides.
4. The accepted vegetarian values are `Vegetarian as served`, `Vegan as served`, `Vegetarian by request` and `Vegan by request`. Only use these when supported. Exclude uncertain stocks, cheese, gelatin and similar ingredients from vegetarian orders. A mocktail must be listed as nonalcoholic. Do not infer alcohol content from the name.
5. In **Curated Orders** record the guests, vegetarian and nonvegetarian counts, one example round of cocktails and mocktails, mandatory service and a short Public order note. Set Taxable service to No only when appropriate. Link each row in **Order Line Items** by restaurant, order and item ID, cost category and positive integral quantity. Include food, beverages and any suitable dessert. Review portions individually for 2, 4 and 6. For each order add Dining Cost Calculator rows for 0, 1 and 2 drinks per guest. Extend formula ranges if adding rows. The importer recomputes subtotals independently.
6. In **Editorial Guide**, maintain public text, official menu, booking link, policy URL, phone, local release hour, window and verification dates. Use `rolling`, `matching_month`, `monthly_batch`, `weekly`, `phone`, `walk_in`, `irregular` or `unknown`. Enter a booking note for non-rolling schedules. Calendar downloads require a verified rolling or matching-month rule with an hour. A missing date in the previous month has no inferred release. For Roy’s Pick use only expressly approved firsthand text in Approved personal note.
7. After human review set **Public approval** on an item, **Approval** on an order or **Website approval** on a profile to `Approved`. Run the audit again. Inspect `private/audit/validation.json` and `private/audit/revisions.json`. Copy only the reviewed record’s fingerprint into its **Approval revision** cell as plain text. A changed, previously approved profile can stop the audit after writing the new fingerprints. Review the changes before applying a new revision. Order fingerprints also include all item revisions and quantities. The fingerprint detects accidental changes and is not an access-control mechanism. Return anything unverified to Hold.
8. Preserve manual edits in the workbook. Review public copy separately from research notes. Summary (wide) and Recommendations (long) are compatibility views. V3 never publishes from them. The research dashboards and legacy publication statuses describe earlier review stages. Consult the new audit for live coverage.

## Compile and validate

```sh
npm run import
npm run links
python scripts/reports.py
npm run test:workbook
npm run build
npm run review
npm run lint
npm test
```

The compiler checks required sheets, joins and approvals before replacing `data/edition.json`. The previous public edition is copied to `private/previous` when data changes. It refuses a workbook with no approved profiles. `--audit` confines outputs to `private/audit`. Inspect `failure.json` after a failed import. `normalized-v3.json`, `revisions.json`, `validation.json`, `quality.json`, `Audit.xlsx` and `summary.md` stay private. Read the diagnostics even when there are no structural errors. Every held item remains in the internal tables. A successful link check establishes an HTTP response only. Verify the actual reservation policy and menu directly. If `private/ordering-original.xlsx` is present, the workbook tests also reconcile the original 90 cost scenarios.

In a separate shell with the local server on port 3101, install test tools outside the application. Tests use Chromium at `/usr/bin/chromium`. Update the executable path for other systems. The regression suite checks the current release’s known records. Review expected values after genuine editorial changes.

```sh
npm install --prefix /tmp/rr-qa playwright-core@1.66.0 lighthouse@13.8.0
export NODE_PATH=/tmp/rr-qa/node_modules
export PATH=/tmp/rr-qa/node_modules/.bin:$PATH
npm run test:browser
npm run test:profiles
```

## Publish and maintain

1. Keep the existing Vercel project, production domain, Blob integration and environment. No private workbook belongs in a Vercel or GitHub checkout. Publish only after reviewing the dataset diff and tests. Vercel uses `npm ci` and `npm run build` on the validated export.
2. Stage with `vercel deploy --prod --skip-domain`. Record the previous production ID for rollback. Check the build with `vercel inspect DEPLOYMENT_ID` and use an authorized signed-in session for protected previews. Keep deployment protection enabled. After acceptance and authorization use `vercel promote DEPLOYMENT_ID`.
3. Check the public version with `npm run smoke`. Run the two browser commands with `TEST_URL=https://roys-reservevercelapp.vercel.app` exported to avoid sending test messages. Run `bash qa/lighthouse.sh` to measure mobile and desktop pages. A propagation delay can briefly produce different versions. Verify again before signing off. Roll back with `vercel rollback PREVIOUS_ID` if a critical regression persists.
4. Use `npm run review` at least monthly and after a restaurant changes policies. Stale release guidance falls back to official links after 30 days. Prices expire together when a unit becomes stale. Availability, booking-provider behavior, hosting limits and restaurant changes require ongoing checks. The app checks for new editions on reconnect, foregrounding and at five-minute intervals, while protecting active forms. Offline support is limited to cached content.
5. `npm run backup` creates a public-only ZIP and Git bundle under `shared/downloads`. The allowlist excludes private notes, the workbook, inbox, local environment, dependencies and build history. `npm run backup -- --github` uses the authenticated GitHub CLI and a normal non-forced push from the existing local backup history. For a fresh clone, use the clone’s existing Git history and review the staged file list before a normal push. Keep an encrypted private backup of the workbook and contact records separately.

## Scope and calculations

The directory includes listings at different research stages. Menu highlights and bar selections are separate from complete group orders. A matched official listing alone does not establish universal critical support. No claim of a visit is implied. A publicly priced à la carte selection needs the nine primary scenarios and compatible verified prices for every published item, including drinks. Tasting prices are per guest and separate from table estimates. Dinner calculations use integer cents, NYC tax of 8.875% and an optional 20% pretax gratuity. A recorded mandatory service charge replaces the suggested tip. Unrecorded charges and optional extras can change the actual bill. The restaurant remains the authority on current prices, availability and dietary accommodations.
