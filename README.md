# The Rose Room — frontend

A multi-page HTML/CSS/vanilla JavaScript website, with original photos saved from the business Instagram account. No build step or package installation required.

## Run

From this folder, run `python3 -m http.server 8080`, then open http://localhost:8080.
Use a consistent localhost port so the same browser storage is available across pages. Opening index.html directly displays the site, but HTTP is recommended for consistent storage.

Pages: index.html, about.html, bouquets.html, pricing.html, order.html, gallery.html, policy.html, contact.html, owner.html, dashboard.html.

## Preview workflow

1. Open order.html, choose roses, colours, add-ons and a date. Use sample contact data. Save a demo request.
2. Open Owner login in the footer, then Open demo dashboard. There is intentionally no real password or authentication yet.
3. In Submissions, view the request and select Add to calendar. Confirm its price and save. A request cannot be added twice.
4. Add past or future orders manually, edit status/price/time/details, or delete an entry with confirmation.
5. Choose any month and Print calendar. The print layout includes the calendar and full order details on subsequent pages. Use landscape / Save as PDF. Long descriptions flow to additional pages.

The preview starts empty. Data persists in this browser's localStorage (`rose-room-preview-v1`) and does not synchronize between devices. It is not secure storage. No customer request is actually transmitted and no payment is collected. Clear site data to reset the demo. Do not use real customer details in the preview.

## Pricing

7/$20, 9/$25, 12/$35, 15/$40, 20/$45, 30/$60 CAD.
Crowns $3 each, butterflies $1 each, writing $5, glitter $0.75 per normal rose, gems $0.50 per normal rose, dahlias/plumerias $5 per additional flower.
Custom counts outside the price list require a quote, never an invented price. Special flowers are added to the selected normal rose count. Glitter/gems toggles cover all normal roses; partial coverage can be requested in notes. Special wrapping and delivery have no supplied prices and are excluded from the estimate. Confirm these assumptions with the owner before launch.

## Supabase phase two

The data boundary is Rose.store in js/app.js; domain logic is in js/model.js. Replace the demo repository with an asynchronous Supabase adapter and update callers to await operations and show loading/error states. Do not merely insert keys into this demo and assume it is secure.

- Supabase Auth: invite Aikam's actual email; sign in with email/password, password reset, session handling, sign-out. Do not hardcode owner credentials.
- Create submissions and orders tables. Orders should have a unique nullable submission_id for duplicate protection and preserve copied order details if a submission is removed.
- Use database row-level security with an explicitly provisioned owner role. Only the owner can read/update/delete submissions or access orders. A hidden page or client-side redirect is not authorization.
- Public submission creation needs server-side validation, canonical price calculation, rate limiting and spam controls. Anonymous clients must not read submissions. Prefer a validated Edge Function for intake, with database writes restricted appropriately.
- Add server-generated IDs/timestamps, validated numeric/date fields, transactions, and recoverable deletion/retention decisions.
- Only public project URL and publishable/anon key may appear in client config; never service-role keys. Owner authorization belongs in policies/server code.
- Replace demo notices and disabled login only after authentication, RLS and public submission delivery are verified on separate signed-out/owner sessions and devices.

No Supabase project, database, credentials, policies or integration have been created yet, as requested.

## Content and assets

Prices, colours, business copy and pickup intersection are from the user's supplied content. Instagram: https://www.instagram.com/the_rose_.room/?hl=en . The Google Maps link locates the supplied intersection; it is not an exact pickup address.

Source Instagram profile linked to https://theroseroom.art, which displayed an expired-domain page during review on December 25, 2026. No CNAME is installed; confirm the renewed/desired domain at deployment.

The policy page contains only supplied ordering information and a deposit requirement visible in the profile bio; no refund, cancellation or deposit amount was invented. Obtain exact owner policies before launch. The original attachment files could not be materialized, so this rebuild uses the supplied text and directly retrieved Instagram photos instead. Signature descriptions are retained separately from the actual photo captions.

Photo mapping, all from @the_rose_.room:
- 7673d8c875e8a2c8.jpg — pink Love of My Life bouquet (post DUtkDSgFKXW)
- 11b6f283a387f8f3.jpg — red initial A bouquet (post DWXyd25DOZJ)
- 26d682eab13578ab.jpg — pink Valentine bouquet (post DUlOp5ODoV4)
- 4ffa9f368c0c6117.jpg — blue/white bouquet (post Dgl1pE2GPtw)
- 7fb07ff9feb5ca83.jpg — burgundy birthday bouquet (post DfqT4rzFEOK)
- ea3b10aa1d54fba2.jpg — red initial N bouquet (post DcEJvZcjkoq)

Photos are local files, not expiring Instagram hotlinks. External services: Google Fonts (with Georgia/Arial fallbacks), Google Maps iframe on contact page, outbound Instagram link. No analytics or tracking scripts are installed.

## Checks

Run `node tests/model.test.cjs` and `node tests/workflow.test.cjs` for price calculation, custom quotes, date/calendar boundaries, XSS escaping, and persistence failure handling. Responsive layouts support mobile navigation, accessible native inputs/dialogs, visible focus, reduced motion, filtered gallery/lightbox and long calendar order lists. Calendar mobile view scrolls horizontally to preserve legibility.

Verification performed: model and controller tests passed; all 10 HTML pages were checked for missing local links/assets, duplicate IDs, and missing image alt text. The controller tests use DOM doubles, not a rendering engine. Browser rendering, mobile appearance and print pagination still need a visual review: the execution environment blocked a local HTTP server and did not permit opening local file URLs.
