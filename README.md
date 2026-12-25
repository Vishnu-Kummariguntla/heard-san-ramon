# Heard San Ramon

An independent civic listening prototype adapted from [Heard SF](https://github.com/amith-2001/heard-sf). It does not send public comments or service requests to the City of San Ramon. Use [MySanRamon](https://www.sanramon.ca.gov/cms/one.aspx?pageId=11592808) for city services.

## Local preview

From the project folder, run `npm start` with Node.js 22 or newer. The preview server uses only built-in Node modules. Open [the dashboard](http://127.0.0.1:4173/) in the same browser as [the resident form](http://127.0.0.1:4173/share) and [the simulator](http://127.0.0.1:4173/simulator). Serving over HTTP gives all three pages the same browser storage.

- **Dashboard** shows local reports when this browser has any. Otherwise it opens with sample data. Select a topic, then a group and district tile to read the matching reports below the grid. The selected group follows district and topic changes. Shareable URLs preserve the filters, while local reports stay in this browser. Stripes indicate fewer than four reports.
- **Share your voice** opens with the selected filters when you follow **Add a report**. The preview saves text only with permission. Other reports count toward totals without showing their text. Reports without a district appear in citywide totals. Use **Clear my reports** to remove local entries.
- **Simulator** opens on [school buses](http://127.0.0.1:4173/simulator?file=7112) unless you follow a specific proposal link. Adjust the two inputs, then select **Run 5 years** to start at zero. Pause and resume, change playback speed, drag the timeline by quarter or select a year. **Reset settings** restores the proposal defaults and five-year estimate.
- **Map controls** let you pause or restart the vehicles. They move automatically when the map is visible, at half speed if your device requests reduced motion. Select a bus, van or patrol route to see its details. Use **Show all routes** to clear the selection. Bus estimates include ridership, car trips and net tailpipe CO₂. Low occupancy can raise emissions.
- **Community impact** uses a fixed sample size of 1,000 simulated residents. Select a count to filter the map, or select a dot to see an individual example. **New sample** generates another 1,000 residents. **How we calculate these estimates** lists assumptions and sources.

## Community impact assumptions

The six proposals have separate benefit and cost assumptions in `public/assets/community.js`. No holds current conditions constant. Yes applies both effects to the same people. A person can incur a cost, receive a benefit, experience both, or experience neither. The simulator computes each probability and size automatically from cumulative program activity and displays them as read-only estimates.

For each effect, divide activity to date by its default five-year total and cap the ratio at 2. Scale the hypothetical 25% probability and 3-point size by the square root of that ratio. This keeps expected impact proportional to activity up to the cap. At the default five-year settings the expected net change is zero. The sample can differ in either direction. The expected score equals the probability of a benefit times its size minus the probability of a cost times its size. The sample score averages individual differences. Amounts within half a hundredth of a point of zero display as no net change.

The sample distributes group and district labels roughly evenly. Neither label affects a person's chances or score. Map positions are sampled within the district. Differences between groups and districts reflect sampling variation and cannot establish who will experience an actual policy impact. Each scenario covers two potential effects and excludes other uses of funds.

## City data

- The [city’s council district GIS layer](https://gis.sanramon.ca.gov/server/rest/services/Infrastructure/City_Council_Districts/MapServer/0) supplies the geometry for both views. `npm run refresh:map` downloads the four boundaries and rebuilds `public/assets/geo.js`. Run `node scripts/geo2svg.js` to rebuild from the checked-in GeoJSON. Park names are landmarks selected from [City GIS](https://gis.sanramon.ca.gov/server/rest/services/Infrastructure/Parks/MapServer/0). Confirm addresses with the [district lookup](https://www.sanramon.ca.gov/findyourdistrict).
- `public/assets/map-data.js` contains simplified [street centerlines](https://gis.sanramon.ca.gov/server/rest/services/Infrastructure/StreetNames/MapServer/0), [signal intersections](https://gis.sanramon.ca.gov/server/rest/services/Infrastructure/TrafficSignal/MapServer/0) and selected TRAFFIX stops projected into the same 600 × 560 map. Source routes are [California High CA17 and CA17A](https://www.ridetraffix.com/schools/california-high-school-h-s/), [Coyote Creek CK14 and CK13](https://www.ridetraffix.com/schools/coyote-creek-elementary-school/) and [Pine Valley PV15 and PV13](https://www.ridetraffix.com/schools/pine-valley-middle-school/). The lines connect selected inbound stops in order. Vehicle motion, fleet allocation and route ridership are illustrative. Use TRAFFIX for directions and schedules. The other program locations and allocations represent scenarios. If map bounds change, reproject these layers before updating the map.
- **Council agenda** lists issues from the three most recent [published City Council agendas](https://sanramonca.portal.civicclerk.com/). The dashboard opens on the latest meeting. Choose a different meeting to see its items, count and official agenda link. The “Checked” time shows the last successful fetch in your local time.
- Once the city publishes an agenda, new issues, edits and removals appear on the next successful refresh. The importer uses CivicClerk item IDs to prevent duplicates. It skips cancelled meetings, unpublished agendas, section headings, deleted entries and the procedural “Changes and Additions to the Agenda” entry.
- The local dashboard requests data on load and every 30 minutes while open. The preview server caches results for 30 minutes and keeps the last successful result in memory if CivicClerk is unavailable. Hosted dashboards receive updates from the scheduled Firebase function. `npm run refresh:city` only updates the bundled offline copy in `public/assets/city.js`.
- **Simulate** appears on issues with a matching model in `public/assets/proposals.js`. The six existing models cover [November 10](https://sanramonca.portal.civicclerk.com/event/17), [November 24](https://sanramonca.portal.civicclerk.com/event/1197) and [December 8, 2026](https://sanramonca.portal.civicclerk.com/event/1201). Other models remain available under **More council simulations**. Program calculations and visuals live in `public/assets/impacts.js` and `public/assets/scenes.js`, keyed by proposal file or scene.
- Participation metrics use dashboard reports. The San Francisco service request and eviction feeds do not cover San Ramon.

## Optional hosted setup

The local preview requires no cloud account. The project has no default Firebase target. Use a separate San Ramon project with Hosting, Firestore and Cloud Functions enabled. The functions target Node 22.

1. Install the Firebase CLI and sign in. Create a Firestore database and register a web app in the intended project.
2. Run `npm ci --prefix functions`. Copy `functions/.env.example` to `functions/.env`. Set `RUNWARE_API_KEY` and verify the fast and synthesis model names for your account with `RUNWARE_FAST_MODEL` and `RUNWARE_SMART_MODEL`. The defaults come from the reference project. `GLASSER_API_KEY` enables optional public Reddit searches. `ADMIN_KEY` enables manual refresh via POST with an Authorization bearer token.
3. To deploy, run `firebase deploy --project YOUR_SAN_RAMON_PROJECT_ID` after replacing the placeholder. This provisions scheduled functions and may incur charges. The default Firebase Hosting domains enable cloud mode automatically. For custom Firebase domains set `window.SR_FIREBASE = true` before loading `common.js` on each page.
4. Verify processing, privacy, rate controls, billing and data retention in a test project before collecting resident feedback. The local smoke tests do not exercise paid providers or a live Firestore deployment.

Deploy the composite index in `firestore.indexes.json` before using the hosted report panel. It queries consented summaries by group, district and topic, independently of the recent citywide feed.

Firestore rules permit validated submission creation only. Browser clients cannot read raw submissions. Hosted submissions are stored in Firestore and sent to Runware for topic classification and summarization. Group, district, type, timestamp and topic can be public even when quoting is disabled. A consented AI summary can still contain identifying details. Configure review and retention policies before public launch. The backend refreshes agendas every 30 minutes and group briefs hourly. Local reports are never imported into Firestore.

## Verification

Run `node --test scripts/city.test.cjs` to check agenda imports offline. The browser suite also simulates a newly published meeting, an added issue and an unavailable feed across 30-minute refreshes.

With Chrome installed and the preview running, use `npm ci` and then `npm test` from a second terminal. For a timed animation check, set `$env:ANIMATION = '1'` in PowerShell before testing. The browser tests run in an isolated profile, covering both themes, all 256 tile selections, report permissions and pagination, six scenarios, bus emissions, both directions of impact, overlapping effects, outcome filters, reset, and mobile and desktop layouts.

Inter and Space Grotesk are bundled with their licenses under `public/assets/fonts`.
