# Barcode scan sweep

## App code on the first screen and mandatory account link

- [x] First screen shows the phone's ID (copy / send by email) and the code field; only the admin signs in with an account (user answer); any other account without a code on the phone is put out with a message; sign-up page sends to the first screen.
- [x] Admin generates a code from the admin panel by email + phone ID; a new email gets an account with the one-day trial; longer periods activate the account until the code ends.
- [x] Code is checked on the phone without internet, refused on another phone, and the app opens with the account's ID.
- [x] Mandatory centered Google/Apple link screen for phones opened by a code; shown also without internet and the app stays behind it (user answer: link first), cannot be closed, refuses a different account.
- Checked in a browser: first screen, generating a code for an existing account, refusal on another phone, opening the app with the code, link screen shown/hidden with the connection. Not checked: creating an account for a new email, the real Google/Apple round trip, a real phone or APK.

## POS Offline document repair

- [x] Reproduce a stale cached Offline response surviving online preparation and blocking POS offline navigation.
- [x] Refresh and validate saved app documents without deleting working pages on failed downloads; include POS and products in readiness checks.
- [x] Run regression tests and verify signed-in offline POS reload, product search, products direct open, and navigation from home after repairing the stale page. No transactions saved; tested in Chromium with the corrected preparation module against the published site, not on a physical phone/APK.
- Rule: a saved page must be a working app document, never a bare Offline response; refresh it when internet returns without deleting the last working copy.
- Read the common document path for home, POS, products, customer payments, sync log, cash, sales, purchases/new, customers, suppliers, inventory, stock adjustments/movements, expenses, finance, profits, reports, settings, printer, account, trucks/inventory and driver. They share the same document cache repair; previously visited purchase/sale/truck details and edits are included through saved cache keys. Read route guards for account/driver and parent app: device-session protection stays unchanged.
- Read initial preparation and online reconnect in the root, manual re-preparation in sync log, worker navigation/assets rules, Android start URL, both data-sync loops, and the shared auth hook. Added document preparation on reconnect and stopped manual retry from unregistering a working worker. Data queues, snapshot reads, server/database operations, subscription permissions and settled records are not involved in document serving and were left unchanged.

## Products and POS direct opening

- [x] Prevent direct opening or reloading of signed-in pages from redirecting to home because the server cannot read the device session.
- [x] Verify products and POS by clicking, direct opening, and reloading with the signed-in account; retain signed-out and biometric-lock protection. Product draft and POS product search checked without saving transactions; no page errors.
- Rule: opening a chosen page while signed in must keep that page, not send the user through login back to home.
- Reviewed route declarations: home, products, POS, inventory, stock adjustments/movements, sales/detail/print, purchases/new/edit, customers/payments, suppliers, expenses, cash, finance, profits, reports, settings, printer, trucks/detail/inventory, sync log, activation, account, driver, and in-app admin inherit the corrected `/app` gate. Account and driver saved-session guards and sale layouts were read. Standalone `/admin` used the same browser-session guard outside that parent and now also skips server rendering; role checks unchanged.
- Also ran direct opens for account, driver, inventory, sales, and purchases. Reviewed dashboard redirect, login destinations, native OAuth return, shared auth hook, and offline warm-up page list; these need no change. No database function or background mutation chooses these page destinations; no records, account permissions, or service-worker settings changed.
- Published/physical-phone behavior is not verified in this check; publish the update to apply it there.

## Supplier alignment and sale scanner

- [x] Place supplier names at the right edge with separate balance and edit/delete controls; verified at 320, 360, 430, and 1280px.
- [x] Verify the existing red new-sale scanner opens and decodes 00123456 using a simulated camera in the signed-in account without saving a sale. No scanner code change was needed; physical Android permission remains dependent on the updated APK.

## Mobile editor layout

## Inventory typography

- [x] Separate product name, reference, price, and stock with readable mobile typography; give header tools their own mobile row so the title and logo remain readable.
- [x] Verify signed-in inventory search and long values at 320–430px and desktop widths without changing data.

- [x] Fit product and package fields, sale modes, images, and barcode controls inside narrow phone screens.
- [x] Verify new product/package drafts at 320, 360, 390, 430, and 1280px widths, plus the existing product editor at 360px, in the signed-in account without saving data. Confirm no horizontal overflow and inspect mobile screenshots. Existing package-edit save behavior is unchanged and was not exercised.

- [x] Reuse camera scanning in purchases, POS, product editors, and package editors.
- [x] Verify Android camera declaration across GitHub and local build paths.
- [x] Test barcode lookup, scanner lifecycle, and signed-in mobile flows without saving transactions.

## Reviewed surfaces

- New/edit purchases: shared editor already opens the camera; repeated decoding verified against the signed-in account with an unknown barcode.
- New/edit sales: replaced manual-only scan button with the camera and kept the existing add-entry/stock checks; camera decoding verified without saving a sale.
- New/edit products: wired inactive camera button to update the draft; continuous mode keeps scanning, latest code is shown, and closing releases tracks. Verified on mobile and desktop.
- New/edit packages: wired inactive camera button to update the draft; shared scanner appears above nested editors. Verified adding a package draft without saving. Existing package-edit save path was read, not exercised.
- Manual entry and search: read product/package/POS/purchase paths; retained manual entry and substring search, while scanner lookup remains exact.
- Database definitions: read product/package barcode text columns and their update trigger; no camera or barcode-decoding job/function exists in the searched migrations. No stored data changed.
- Offline: POS already loads cached products/packages containing their barcode; scanner has no network decode call. First-time offline loading was not exercised.
- Android: read Capacitor video permission handler and template manifest; added missing CAMERA declaration through the shared script in GitHub/Linux/macOS/Windows build paths. Script tests passed; APK building and physical-phone camera consent remain unverified.

## External follow-up

- Publish web changes, then build/install a new APK for its added camera declaration. Physical phone and Windows/macOS build execution require the user's device.
## Offline

- [x] Replace the hand-written offline worker with a generated one that stores every page's code; verified signed-in on a local production build with the network off (home, sale, products, inventory, new purchase, sync log open).
- [ ] Page data is stored only for pages opened once online; a first-time offline launch still needs internet. Not changed.
- [x] Copy the account's tables to the device after sign-in and on reconnect so pages never opened online show data offline; verified signed-in with the backend cut (suppliers, inventory, home counts) and the refresh message on reconnect. Reports with joins (profits) still need a prior online visit.
- [x] Bare "Offline" screen on a phone still running the previous worker: its stored pages were removed before the new worker finished installing. Old files are now kept until the new worker is active, and the install no longer downloads images (7 MB → about 2 MB).
- [x] POS still showed "Offline" on the phone: the previous worker stayed in charge (the new one never finished installing) and held only the sign-in page. The app now stores every current page and its code where that worker reads them and frees its older files; verified on a local production build simulating that phone, signed in, POS and products opened offline. Not tried on a real phone.
- [x] "Something went wrong" on the phone: a page whose code file is not on the device reaches the router as an empty module and shows the default error screen (reproduced on a local production build by blocking the POS code file). The previous worker's pages were being swapped to the new version before its code finished downloading; code is now stored first and pages swapped only when complete, pictures are no longer dropped, and the error screen is Arabic, shows the error text and reloads on retry. Verified in a simulated interrupted download; not tried on a real phone.
- [x] Account signed out on reopening: the app now keeps the account saved on the phone open offline and on weak networks; a locked app asks for the fingerprint right away (user chose: ask for fingerprint on return).
- [x] Full data refresh when internet returns or the app is reopened (copy older than 2 minutes), with data-only pages redrawn.
