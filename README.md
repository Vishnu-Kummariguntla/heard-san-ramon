# Heard San Ramon

An independent civic listening prototype adapted from [Heard SF](https://github.com/amith-2001/heard-sf). It does not send public comments or service requests to the City of San Ramon. Use [MySanRamon](https://www.sanramon.ca.gov/cms/one.aspx?pageId=11592808) for city services.

## Local preview

From the project folder, run `npm start` with Node.js 22 or newer. The preview server uses only built-in Node modules. Open [the dashboard](http://127.0.0.1:4173/) in the same browser as [the resident form](http://127.0.0.1:4173/share) and [the simulator](http://127.0.0.1:4173/simulator). Serving over HTTP gives all three pages the same browser storage.

- **Dashboard** opens with fictional sample counts, quotes and group briefs. Pick a topic to update the map and the eight-by-four grid. Select a district to highlight its column. Stripes mark cells with fewer than four reports. The listening gap identifies the lowest participation for the selected topic. It cannot measure unmet need.
- **Share your voice** lets you pick a group, optional district and topic. The preview saves the text only if you check the quote box. The dashboard’s **My reports** tab shows browser-local reports separately from the sample. The citywide total includes reports without a district. Use **Clear my reports** to remove preview data.
- **Simulator** runs two five-year scenarios for 100 to 1,000 fictional residents. Both use the same seeded events. See **What this model assumes** for each scenario. Effects are hypothetical and mostly beneficial by construction. The model excludes funding tradeoffs and cannot predict the impact of a vote.

## City data

- The [city’s council district GIS layer](https://gis.sanramon.ca.gov/server/rest/services/Infrastructure/City_Council_Districts/MapServer/0) supplies the geometry for both views. `npm run refresh:map` downloads the four boundaries and rebuilds `public/assets/geo.js`. Run `node scripts/geo2svg.js` to rebuild from the checked-in GeoJSON. Park names are landmarks selected from [City GIS](https://gis.sanramon.ca.gov/server/rest/services/Infrastructure/Parks/MapServer/0). Confirm addresses with the [district lookup](https://www.sanramon.ca.gov/findyourdistrict).
- The server reads [published council meetings](https://sanramonca.portal.civicclerk.com/) through CivicClerk. The agenda count excludes section headers and changes to the agenda. The browser requests a refresh every 30 minutes. `npm run refresh:city` updates the bundled fallback meeting.
- `public/assets/proposals.js` links six hand-modeled proposals from [November 10](https://sanramonca.portal.civicclerk.com/event/17), [November 24](https://sanramonca.portal.civicclerk.com/event/1197) and [December 8, 2026](https://sanramonca.portal.civicclerk.com/event/1201). The scenario list stays fixed when new meetings appear. Add a scenario only after reviewing its agenda item and effect assumptions.
- Participation metrics use dashboard reports. The San Francisco service request and eviction feeds do not cover San Ramon.

## Optional hosted setup

The local preview requires no cloud account. The project has no default Firebase target. Use a separate San Ramon project with Hosting, Firestore and Cloud Functions enabled. The functions target Node 22.

1. Install the Firebase CLI and sign in. Create a Firestore database and register a web app in the intended project.
2. Run `npm ci --prefix functions`. Copy `functions/.env.example` to `functions/.env`. Set `RUNWARE_API_KEY` and verify the fast and synthesis model names for your account with `RUNWARE_FAST_MODEL` and `RUNWARE_SMART_MODEL`. The defaults come from the reference project. `GLASSER_API_KEY` enables optional public Reddit searches. `ADMIN_KEY` enables manual refresh via POST with an Authorization bearer token.
3. To deploy, run `firebase deploy --project YOUR_SAN_RAMON_PROJECT_ID` after replacing the placeholder. This provisions scheduled functions and may incur charges. The default Firebase Hosting domains enable cloud mode automatically. For custom Firebase domains set `window.SR_FIREBASE = true` before loading `common.js` on each page.
4. Verify processing, privacy, rate controls, billing and data retention in a test project before collecting resident feedback. The local smoke tests do not exercise paid providers or a live Firestore deployment.

Firestore rules permit validated submission creation only. Browser clients cannot read raw submissions. Hosted submissions are stored in Firestore and sent to Runware for topic classification and summarization. Group, district, type, timestamp and topic can be public even when quoting is disabled. A consented AI summary can still contain identifying details. Configure review and retention policies before public launch. The backend refreshes agendas every 30 minutes and group briefs hourly. Local reports are never imported into Firestore.

## Verification

With Chrome installed and the preview running, use `npm ci` and then `npm test` from a second terminal. For a timed animation check, set `$env:ANIMATION = '1'` in PowerShell before testing. The browser tests run in an isolated profile, covering both themes, all topics, the report form with and without quote permission, the six scenarios, reset, and mobile and desktop layouts.

Inter and Space Grotesk are bundled with their licenses under `public/assets/fonts`.
