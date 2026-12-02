# Architecture rules

- Keep the existing `/app` layout and standalone `/admin` route client-rendered (`ssr: false`) because their account guards need device sessions; server rendering otherwise redirects direct page opens to login and loses the requested page.

- Reuse the camera scanner in purchases, POS, and product/package editors with a dynamically imported ZXing reader and release tracks on close; this avoids SSR camera access and leaves the camera available afterward.
- Resolve sale and purchase barcodes by exact product/package barcode in the shared lookup helper; this preserves leading zeros and prevents partial matches from adding the wrong item.
- In editor continuous-scan mode keep the camera open and update the draft's single barcode to the last scan; the schema stores one barcode and existing records must not be rewritten automatically.
- Run the shared Android camera manifest step after Capacitor sync in every APK build path; WebView video capture needs the manifest declaration as well as the user's runtime consent.
- Mount the full-screen product editor in a body portal so its nested package editor is above the POS header; the page main area creates a lower stacking context that otherwise blocks editor buttons.
- Use the shared EditorRow grid for product/package fields and expand complex controls to a full mobile row; constrained minmax tracks prevent fixed-width inputs and image tools from overflowing phones.
- In PosLayout, place page actions in a separate mobile header row when present and retain a single desktop row; titles and the brand logo must not compete with dense toolbars.- Ban and delete accounts only through the admin server functions that re-check the caller's role and use the privileged client; blocking sign-in and removing an auth user cannot be done from the browser.
- Generate the offline service worker with vite-plugin-pwa and register it only from `src/lib/register-sw.ts`; a hand-written worker missed lazily loaded page code and stored redirected pages that browsers refuse to open offline.
- Keep a per-account copy of each business table on the device (`src/lib/offline-snapshot.ts`), refreshed after sign-in, after queued changes are sent and on reconnect; exact-URL response caching alone left pages never opened online empty when offline.
- Delete the previous hand-written worker's caches only after the generated worker is active, and keep images out of the precache list; an aborted install on a weak connection otherwise left the old worker with nothing to serve but a bare "Offline" page.
- Inside `/app` pages read the signed-in user from the saved session (`getSession`), leaving the network check to the `/app` route guard; a network user lookup in a child page sends it back to sign-in when offline.
- Remove a registered offline worker only through `shouldDropStuckWorker` in `src/lib/register-sw.ts`; a worker that still has stored pages is the phone's only way to open offline until its replacement is active.
- Register the generated offline worker as `/sw.js?g=1` and treat only that script address as "the new worker"; the previous hand-written worker shares the file name, and guessing from cache names made the app delete the old worker's pages on every launch.
- Refresh saved navigation documents online and validate their HTML module entry before reporting offline readiness; a cached successful response may actually be the previous worker's bare Offline page. Retain working documents when refresh fails.
