# Roy’s Reserve

[Read the guide](https://roys-reservevercelapp.vercel.app) · [Restaurant index](https://roys-reservevercelapp.vercel.app/restaurants) · [Research & sources](https://roys-reservevercelapp.vercel.app/sources)

This is the **V4 release candidate**. The public site stays on the prior release until its promotion gates clear. It includes the approved website dataset, static page generator, workbook importer and tests. Keep the workbook, evidence, inbox, local environment and validation reports separately in private storage. No live credentials or personal notes are needed to run this copy.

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

## How V4 fits together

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

Use Python 3.12 and the supplied **private V4 workbook**. Keep the old and new copies with access controls. Work on a copy before replacing `private/ordering.xlsx`. A raw intake spreadsheet without V4 approval columns can be audited but cannot republish prior decisions.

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
6. In **Editorial Guide**, maintain public text, official menu, booking link, policy URL, phone, local release hour, window and verification dates. Use `rolling`, `matching_month`, `monthly_batch`, `weekly`, `phone`, `walk_in`, `irregular` or `unknown`. Enter a booking note for non-rolling schedules. Calendar files require a complete, dated rule and Eastern hour. For a monthly batch supply a single day and month offset. Weekly rules use an explicit release weekday and minimum lead time. A missing date in the previous month has no inferred release. For Roy’s Pick use only expressly approved firsthand text in Approved personal note.
7. After human review set **Public approval** on an item, **Approval** on an order or **Website approval** on a profile to `Approved`. Run the audit again. Inspect `private/audit/validation.json` and `private/audit/revisions.json`. Copy only the reviewed record’s fingerprint into its **Approval revision** cell as plain text. A changed, previously approved profile can stop the audit after writing the new fingerprints. Review the changes before applying a new revision. Order fingerprints also include all item revisions and quantities. The fingerprint detects accidental changes and is not an access-control mechanism. Return anything unverified to Hold.
8. Preserve manual edits in the workbook. Review public copy separately from research notes. Summary (wide) and Recommendations (long) are compatibility views. V4 never publishes from them. The research dashboards and legacy publication statuses describe earlier review stages. Consult the new audit for live coverage.

## Compile and validate

```sh
npm run import
npm run build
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
npm run test:engines
npm run test:sharing
```

## Dietary and order checks

Keep the 15 worksheets and use the V4 columns on the private canonical copy. Never put the workbook in source control. The historical filename `private/normalized-v3.json` remains the compatibility path for compiler output. It is regenerated on each successful import.

* Each item needs independent Vegetarian suitability and Vegan suitability values. Use `as_served`, `modified`, `no` or `unknown`. Verify every course, including drinks, desserts and garnishes. An affirmative record needs a matching assessment and Diet source. Record the Modification when needed. Set Substantial main only for a plate that can anchor a meal. Sharing, Serves and Service period describe the actual variant. Independent evidence is required for Essential. Menu options may appear as listings without implying endorsement.
* Use Dining format V4, Maximum party, Operating status and Mixed suitable on Editorial Guide. Diet type accepts Exceptional, Excellent, Good, Limited, Not accommodated or Not assessed. The last is internal. Missing evidence is never a negative verdict. Mixed suitability requires review of the actual full meal.
* Review each composition on its own. All-vegetarian orders exclude any unknown, including the drink example. A balanced mixed order requires a substantial vegetarian main. The standard options have zero, half or all guests vegetarian. Add distinct approved orders for other counts. No generic scaling or substitutions. Use one per-person unit for a full-table tasting. The billing engine applies the guest count once.
* Party size changes load the selected diet’s standard composition. Changing composition keeps compatible custom drinks for the same size. Switching restaurants clears the draft. Reset restores the reviewed order. The dessert control restores previously selected portions within the same order. Share order creates a text summary and a restaurant link. Its fragment carries the table composition, public item IDs, quantities and change fingerprints. Anyone with the link can see the order. The browser validates those values, recalculates totals from the current edition, reports changes and keeps the recipient’s stored preference intact. Reset loads the restaurant’s original order for that composition. Share again after making changes.
* Use the matching date one calendar month ahead for The Polo Bar. Suppress the reminder when that date does not exist. For closures or corrections, record evidence and the prior value in Change Log, withdraw affected approvals, audit all dependent orders, then review the new revision. Remove a closed venue from the release through editorial review before promotion.

## Bill and price review

All displayed prices for one restaurant require a complete compatible set, with either a reviewed order or a supported menu experience. A restaurant may have a priced order for just one diet. Never infer an unsupported order from that price. The set expires after day 30 to prevent totals changing depending on the order selected. Scheduled builds do not reset age. Check `Price checks` and `Pricing` in the audit before expiry.

Enter Mandatory service rate as a decimal. Record Taxable service, Fixed fee, Booking fee per guest, Fee taxable, Gratuity included, Additional gratuity and Tip basis. Deposit and Prepayment each have treatment, amount and nonrefundable fields. Use Credited, Additional or None. Amounts are for the whole party. Verify tax treatment on the individual policy. The example estimate uses 8.875% sales tax and 20% pretax gratuity unless already included. A mandatory service fee alone does not cancel the suggested tip. Recorded mandatory gratuities use a conservative taxable assumption when the distribution terms are unknown. Check the actual bill. Credited deposits reduce the balance. Nonrefundable payments can set a floor on the amount spent. The workbook’s legacy formulas are comparisons only. The website uses integer cents and a separate reference test.

Budget bands use a comparable meal for two, excluding dessert and including estimated tax, applicable mandatory fees and tip. Vegetarian and mixed preferences use two or one vegetarian guests respectively. Other preferences use the meat and seafood order. Select zero, one or two drinks per guest. Only verified meals and matching drink rounds qualify. The same comparison supports searches such as `under $150`. A query like `4 guests` finds restaurants with a reviewed four-person order. Searching for `4` still only matches a displayed name.

## Preview checkpoints

Keep the working ledger and workbook in the private workspace. Record the baseline, new evidence and outstanding reviews before each handoff. After validation, use `npm run backup -- --github --preview` for the allowlisted candidate. This command verifies the remote branch after pushing. The backup tool targets only `v4-preview`. Restore a checkpoint with `git clone -b v4-preview Roys-Reserve-V4.bundle restored`. The GitHub production branch needs a separate release decision.

## Release and monthly maintenance

Run `npm run check` from a clean checkout. This builds the site, checks release integrity, runs lint and unit tests, inspects the generated routes, and reports upcoming expiry. Use `TEST_URL=http://localhost:3101 npm run test:routes` against the running server. Install Playwright’s WebKit and Firefox builds for the matching version before `npm run test:engines`. Use `OLD_DIST=/private/path/to/v3/dist npm run test:upgrade` to install a real older worker in an isolated Chromium session. The browser tests intercept sharing and contact submissions. For Lighthouse set TEST_URL to the desired origin and run `bash qa/lighthouse.sh`.

Keep the private test logs under `private/v4-tests` as `browser.log`, `profiles.log` and `engines.log` for the scorecard. Run `npm run scorecard` after tests. The workbook and JSON cover the whole directory, counting absent standard combinations separately from the behavior of existing orders. Use `npm run gate:editorial` to fail on open editorial work or incomplete QA. A verified exception belongs in Restaurant Coverage with its evidence URL. Review coverage logic when introducing a new exception. Final editorial review and Final review date must be signed off by the editor in that sheet. Never use a passing build as an approval signal.

Schedule `npm run check` weekly in existing CI or a private scheduler. Run `npm run links` monthly and look at each destination, including redirected venue name, city and service. Check every price and platform policy monthly, and urgently review alerts, service changes and correction emails. Preserve known-good data until a human confirms new evidence. The checks only report issues. Keep backups of the workbook and inbox in private storage.

1. Keep the existing Vercel project and Blob connection. Save the prior deployment ID, Git SHA and workbook before a release. Review the staging file list. Use `npm run backup` to create a public source ZIP and Git bundle from allowlisted paths. `npm run backup -- --github --preview` targets the v4-preview branch. A clean clone of the remote reproduces the approved public data without the workbook.
2. Create a Vercel preview from the clean candidate with `vercel deploy --build-env RELEASE_SHA=$(git rev-parse HEAD)`. Inspect build output and compare version.json, edition.json hash, app, stylesheet, service worker and pages. Run the route and browser checks on the real preview with approved access. Do not disable deployment protection. The manifest exposes only release identifiers and hashes.
3. Only after the gates and explicit production authorization, build for the production environment with `vercel deploy --prod --skip-domain` and the same RELEASE_SHA. Check the staged artifact, then promote the reviewed deployment. Run `npm run smoke` and the route checks on production. Fast-forward the backup main branch only to the reviewed source.
4. Roll back with `vercel rollback PREVIOUS_DEPLOYMENT_ID` and verify the public version. Recover locally with `git clone Roys-Reserve-V4.bundle restored` or clone the backup branch, then use `npm ci` and `npm run build`. Older price sets can expire between builds. Compare the source hash first and respect expiry. A changed public dataset requires a new workbook import.

Use the bundled scheduler entry point from a private checkout. An example weekly crontab line is `15 9 * * 1 /bin/sh /path/to/checkout/scripts/maintenance.sh`. The first Monday also runs destination checks. Point failed-job alerts at the editor. This script does not deploy or modify approvals.

When the private workbook is present, the job audits the input, runs the workbook tests and regenerates the scorecard from the last approved import. After an edit, import explicitly before relying on the public counts. A build or expiry warning still allows the remaining checks to run. Set `TEST_URL` only when checking a running copy of the same release. Leave it unset to check a checkout offline apart from the monthly destination crawl.

For a local check, run `TEST_URL=http://localhost:3101 npm run smoke` after starting the server. The smoke test requests the specified host and validates production canonical links, the complete sitemap, the versioned application and stylesheet, the worker, the public dataset, private-path denials and the contact route without writing a note. A redirect to login is a failed smoke check. For older-worker regression tests, build a separate private copy of the archived V2 or V3 source, then pass its absolute dist directory as `OLD_DIST`. Keep historical assets out of new deployments.
