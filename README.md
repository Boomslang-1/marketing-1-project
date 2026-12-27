# Four Houses

A consultant landing page studio. The main offer costs $249 USD, split into a $124.50 deposit and a $124.50 balance after written preview approval. The deposit includes the Brand & Growth Audit. The same audit sells separately for $100. The Sprint is by enquiry.

## Run locally

Install Node.js 24 or newer and Git. Open a terminal in the folder containing this README and run

```sh
node --version
npm test
npm run dev
```

Visit [the local site](http://localhost:5173). Press Ctrl+C to stop. Restart after editing. The preview uses a local SQLite database under .local, can save test enquiries, and has no credentials. It will never charge you or send email. It also provides [a local view of four responsive widths](http://localhost:5173/_qa). This test route is absent in the production Worker. Do not use the Node preview server as a public host.

## Deploy

Read [the full launch guide](docs/LAUNCH.md) first. It covers GitHub, Cloudflare, test payments, DNS, Paystack, private products, Resend, analytics, deployment and rollback. [Testing and operations](docs/TESTING.md) contains the acceptance checks. The [metrics queries](docs/metrics.sql) run in the D1 dashboard. The Worker is the only production entry point. GitHub Pages alone cannot run it.

No npm packages are required for building, running the local preview or testing. Deployment commands use the Cloudflare Wrangler v4 CLI via npx. The Cloudflare configuration template is wrangler.example.toml. Create your own untracked wrangler.toml with npm run configure. Set secrets with Wrangler, never in static files. No card details pass through this app.

## Project map

| Path | Responsibility |
| --- | --- |
| public/*.html | Page bodies for the offer, work, checkout, forms, legal drafts and order access |
| public/style.css, public/script.js, public/quiz.js | Responsive layout, interactions and scoring |
| public/assets | Local DM Sans fonts and licence, concept images and share artwork |
| views, pages.json | Shared layout, routes and SEO metadata |
| worker/security.js | Request bounds, signature checks, sessions, form validation and rate limits |
| worker/commerce.js | Order state, Paystack verification, payments, R2 access and Resend delivery |
| worker/index.js | HTTP routing, security headers and scheduled job |
| drizzle | Ordered D1 schema migrations |
| scripts | Build, SQLite preview, environment setup and staff approval command |
| tests | Offline automated tests against the built Worker |
| .env.example | Configuration inventory with empty secret fields |

The build composes the three Worker files and embeds only allowlisted public assets and registered HTML pages into dist/server/index.js. It copies the migrations separately. No dynamic source evaluation, browser payment SDK, externally hosted fonts or third-party tracking scripts are required. The fictional portfolio examples use generated imagery. The paid files must be uploaded separately to private object storage.

## Before enabling orders

Confirm you can deliver the stated scope, lead times and revision. Review the legal drafts, founder and operator details, email, domain ownership, international payment eligibility, unit economics and credentials. Set checkout to off while preparing the account. If you change the price, update the server price map, D1 constraints in a new migration, visible amounts, tests, terms and emails together. Avoid editing migrations after they are applied.
