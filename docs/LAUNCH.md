# Four Houses launch guide

Start with the website code ZIP and the separate owner ZIP. Extract both onto a computer. Keep the owner folder outside the GitHub repository. The website works as a single Cloudflare Worker with a D1 database, a private R2 bucket and Resend for transactional email. It is designed to accept USD on Paystack in Nigeria once your account is eligible.

## 1. Close the old delivery route first

- Open the original audit page in Notion. Select **Share**, **Publish**, then **Unpublish**. In **Share**, set general access to **Only people invited**. Check parent pages, child pages, shared databases and duplicate published sites. Confirm a signed-out browser cannot open the old URL. See [Notion publishing](https://www.notion.com/help/public-pages-and-web-publishing) and [sharing permissions](https://www.notion.com/help/sharing-and-permissions).
- In the old Paystack store, pause the old product or remove its public fulfilment redirect. Record open orders and make arrangements to honour existing buyers. Do not use the old shop link for new orders.
- Remove the public unlock file from the current host and purge any cached copy. Retire old previews and public exports. Git history can still contain the old URL, so revoke the underlying publication even if you remove the HTML. A public link already copied by others cannot be recalled.
- The new product is a fresh printable PDF and editable Markdown import. Review them in the private owner folder. Do not republish the old template or put any buyer files in public, GitHub, README files, analytics or environment-variable examples.

## 2. Check the offer and costs

| Item | Decision |
| --- | --- |
| Primary buyer | Independent consultants selling a service, initially those with offers worth $500 or more |
| Main purchase | $249 USD, split into two charges of $124.50 |
| Delivery | A first preview within five business days after deposit and confirmed brief, one revision, then deployment and source handover after final payment |
| Included extra | Brand & Growth Audit, available when the deposit is verified |
| Standalone audit | $100 USD paid once |
| Other services | A free three-point review and a separately quoted 30-Day Growth Sprint |

Confirm the name Johnmark Ekeh, contact address hello@fourhouses.casa and X account @fourhouses0000. Replace or adjust these details if needed. The terms, privacy notice and refund policy are drafts. Review the legal operator, contact and address requirements, cancellation terms, taxes, cross-border processing, data retention and provider agreements before accepting orders. The code treats the displayed amounts as the full USD charge. It does not calculate tax or exchange rates. Verify your delivery partner and costs before accepting a deposit.

Cloudflare Workers Free currently includes 100,000 requests per day with a 10 ms CPU allowance per invocation. Assets here are served by the Worker. D1 and standard R2 have separate free allowances. R2 includes 10 GB-month of standard storage within the monthly free tier. R2 may require billing setup. The optional paid Workers plan starts at $5 per month. Resend Free currently allows 100 transactional emails per day and 3,000 per month. Each successful payment usually triggers two emails. Allow for domain renewal, mailbox charges and any excess usage. Set billing alerts and monitor limits.

Paystack currently lists 3.9% for Nigerian USD Visa, Mastercard and Verve transactions. At that rate the illustrative fee for $249 is about $9.71 before per-charge rounding, tax or other costs. The $100 audit fee would be $3.90. Verify your own account terms. Nigerian USD payouts currently require Paystack approval and a Zenith Bank USD domiciliary account. If USD isn’t enabled, keep checkout off and capture enquiries. Do not switch the currency code to NGN without redesigning the price and verification rules.

## 3. Update the GitHub repository safely

Install [Git](https://git-scm.com/downloads) and [Node.js 24 or newer](https://nodejs.org/en/download). On Windows use Git Bash for these commands. On Linux or macOS use Terminal. In your file manager, open the folder containing the extracted four-houses folder and choose Open in Terminal. Verify that four-houses contains package.json, public, worker and a hidden .gitignore. If extraction added an extra directory, move the inner four-houses folder up first.

The current main branch used for review was 8ff3683. Check whether another contributor has changed the five original files. If so, compare and preserve those edits first. A branch keeps main intact while you test the replacement.

```sh
git clone https://github.com/Boomslang-1/marketing-1-project.git
cd marketing-1-project
git status
git log -1 --oneline
git switch -c four-houses-launch
git rm audit-unlocked.html favicon.svg index.html script.js style.css
cp -R ../four-houses/. .
node --version
npm test
npm run dev
```

Open [localhost](http://localhost:5173) while the terminal is running. Try the menu, portfolio, quiz and form. The preview saves test leads locally. Stop it with Ctrl+C. It does not send email or process payments.

The originals are replaced by the shared HTML views, public assets and Worker. Stage only the code. Check that no actual .env, .dev.vars, private ZIP, paid Markdown, workbook, local database, credential or wrangler.toml appears.

```sh
git add .gitignore .env.example README.md pages.json package.json wrangler.example.toml public views worker scripts tests docs drizzle
git diff --cached --stat
git status --short
git commit -m "Build Four Houses consultant offer and verified delivery"
git push -u origin four-houses-launch
```

Sign in to GitHub when prompted. In [the repository](https://github.com/Boomslang-1/marketing-1-project), choose **Pull requests**, **New pull request**, base **main**, compare **four-houses-launch**, then **Create pull request**. Review **Files changed**. Wait to merge until the new host is ready, especially if the current host deploys main automatically. The original public unlock route should already be disabled at the source. GitHub instructions are in [adding files](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository).

## 4. Set up Cloudflare

Sign in at [Cloudflare](https://dash.cloudflare.com/). Enable multi-factor authentication. Open **Workers & Pages** and note the short subdomain under **Your subdomain**. Register it if prompted. If your subdomain is studio-example.workers.dev, enter only studio-example in the setup command. Open **R2 Object Storage** and complete the R2 subscription prompt if required. Review the billing terms.

Stay inside marketing-1-project for all commands. Allow npx to install Wrangler v4 from npm when prompted. Sign into Cloudflare in the browser it opens and select the correct account.

```sh
npx wrangler@4 login
npx wrangler@4 whoami
npx wrangler@4 d1 create four-houses
npx wrangler@4 r2 bucket create four-houses-private
npm run configure
```

Copy the database_id from the D1 create output into the setup prompt. Enter the short subdomain. If you already created these resources, retrieve their details in the dashboard instead of creating duplicates. The helper writes wrangler.toml once. Open it in your editor and check the database ID, bucket name, URL, sender and receiving inbox. Keep CHECKOUT_MODE off and PUBLIC_SITE no. These are separate settings. The former enables charges and the latter controls indexing. A workers.dev link is reachable by anyone with the URL unless you restrict it.

```sh
npm run migrate
npm run deploy
```

Confirm the intended database when prompted. The migration creates orders, leads, counters, mail and limits. The deploy command runs the tests first. Open the HTTPS address printed by Wrangler. It should match SITE_URL exactly without a trailing slash. If it differs, edit wrangler.toml and deploy again. Do not open public/index.html as a standalone page or point a static host at public.

## 5. Upload the private products

In Cloudflare, open **R2 Object Storage**, **Overview**, **four-houses-private**, then **Settings**. Keep the public development URL disabled and attach no public custom domain. The Worker reads files through its BUCKET binding. No R2 API key or CORS permission is needed.

Open **Objects**, then **Upload**. Upload the two files in paid-product directly to the bucket root. Create a folder called test. Inside it upload the two files from test-files. Check the exact capitalisation.

| Object key | Expected content |
| --- | --- |
| Four-Houses-Audit.pdf | The real 10-page workbook |
| Four-Houses-Audit.md | Editable, self-scored Notion import |
| test/Four-Houses-Audit.pdf | Harmless test document |
| test/Four-Houses-Audit.md | Harmless test import |

Never put the paid files in the test folder. Test mode reads only test-prefixed objects. The readiness check requires both files for the active mode to exist and to be between 1,000 bytes and 15 MiB each. It does not examine their quality. Open each locally and verify the correct contents before uploading.

To use your own updated Notion content, export a private copy to Markdown, inspect it for links back to public or private resources and remove any unrelated data. Use the same filename. A plain Markdown import does not preserve live Notion formulas, permissions or relations. The supplied version is self-scored. Verify an import on a clean Notion workspace via **Settings**, **Import**, **Text & Markdown**. A buyer can save or copy downloaded files. Expiry protects future server access only.

## 6. Set up email

Create a real receiving inbox or forwarding destination for hello@fourhouses.casa at your email provider. Send it a message from a different account first. Resend handles outbound delivery and does not automatically create this inbox.

Open [Resend Domains](https://resend.com/domains), choose **Add Domain** and enter send.fourhouses.casa. Choose a region. Add the exact DKIM and SPF-related records Resend shows at your active DNS provider. Preserve existing root MX records. In Cloudflare, email-related records should be DNS only where applicable. Return to Resend and choose **Verify DNS Records**. Turn off click and open tracking for this transactional domain so private links are not rewritten. Select **API Keys**, **Create API Key**, give it sending access limited to the verified domain and copy the key to your password manager.

Run the following commands one at a time. The first prompts for the Resend key. For ACCESS_SECRET use a unique, randomly generated password of at least 32 characters, ideally 64 random hex characters from a password manager. Save it there. TEST_BUYER_EMAIL should be an inbox you control. This is the only buyer address accepted in test mode.

```sh
npx wrangler@4 secret put RESEND_API_KEY
npx wrangler@4 secret put ACCESS_SECRET
npx wrangler@4 secret put TEST_BUYER_EMAIL
```

Paste values only into the interactive secret prompts. Do not enter them in source code, GitHub issues or chat. Set EMAIL_FROM and OWNER_EMAIL in wrangler.toml to the verified sender and your monitored inbox. Submit a test enquiry. Confirm it appears in D1 and in your inbox. If email delivery fails, leads are still stored in D1. Monitor the mail table and Resend dashboard.

## 7. Configure Paystack test mode

In [Paystack](https://dashboard.paystack.com/), switch to **Test Mode**. Find **Developers**, **API configuration**, or **Settings**, **API Keys & Webhooks** depending on your dashboard version. Use the test section only. The backend uses the secret key, never the public key. Use a secret key with access to initialise and verify transactions. Do not enable outbound transfers for a key if you can restrict permissions.

- Set the webhook URL to your deployed HTTPS origin followed by `/api/webhooks/paystack`. For the final domain it will be `https://fourhouses.casa/api/webhooks/paystack`.
- Set the callback URL, if requested, to the same origin followed by `/receipt`. The Worker also passes this when starting each charge.
- If the dashboard allows subscriptions, select charge.success, refund.processed and charge.dispute.create. Preserve other applications’ webhook endpoints. Use a separate endpoint if the account already serves another business.
- Generate the test webhook signing secret. Save the whole value including the whsec_ prefix. The preferred handler checks the timestamp and signature on the raw request body. The test API key begins with sk_test_.

```sh
npx wrangler@4 secret put PAYSTACK_SECRET_KEY
npx wrangler@4 secret put PAYSTACK_WEBHOOK_SECRET
```

If your account still sends only x-paystack-signature and has no signing-secret option, omit PAYSTACK_WEBHOOK_SECRET and set ALLOW_LEGACY_WEBHOOK to yes for that mode. Legacy signatures use the API secret with no timestamp. Verify the dashboard actually uses this format. With a signing secret configured, the Worker never falls back after a signature failure. Prefer the timestamped mode and switch legacy off when available.

Edit wrangler.toml to set CHECKOUT_MODE = "test". Leave PUBLIC_SITE = "no". Run `npm run deploy`. Go to /api/availability on the staging host. The result should have ready true and mode test. A ready response checks configuration and file metadata only. It does not prove that the provider credentials are valid or that USD is enabled.

Follow [the complete acceptance checklist](TESTING.md). Use only [official Paystack test details](https://paystack.com/docs/v2/developer-tools/integration/test-payments). Test both orders and real email delivery with the allowed test email. If the provider rejects USD, resolve the account issue before taking payments. Confirm callback and webhook both work over HTTPS. A private preview protected by sign-in cannot receive public Paystack webhooks.

## 8. Release the final balance after approval

The client gets the audit with the verified first payment. Confirm scope, collect assets and send a preview directly to that buyer. Record their written approval after any agreed revision. Open D1, four-houses, orders. Locate the paid deposit with the correct buyer and environment. Copy its full FH- reference. Replace the example reference below. Test this on your test order first.

```sh
npm run approve -- FH-PASTE_THE_DEPOSIT_REFERENCE_HERE --client-approved
```

Check the returned row for the expected reference, paid state and approval timestamp. No row means no approval. This owner-only Wrangler command opens the balance option and queues a link to the buyer. The scheduled task processes it on the next ten-minute run. The buyer may also use their deposit receipt. They pay $124.50 on Paystack. Verify both order rows have state paid before handing over the website and source. The Sprint is quoted and managed separately.

## 9. Connect fourhouses.casa and go live

1. In Paystack, finish business activation and request international payments. Go to **Settings**, **Accounts**, **Add USD account**. Supply your eligible USD account details directly to Paystack. Wait for approval. Confirm Live Mode can accept USD and check transaction charges.
2. Check the policy drafts with someone familiar with your business and applicable law. Update public/privacy.html, public/terms.html and public/refunds.html. Update the policy version in worker/security.js when changing the agreement. Confirm your business name, email and every claim. Run `npm test`.
3. Before changing DNS, save current records and the previous hosting configuration. If the domain is not in Cloudflare, choose **Add a domain**, enter fourhouses.casa and select the appropriate plan. Compare all imported records, including mail, verification, subdomain and DNSSEC settings. Follow Cloudflare’s nameserver migration steps at your registrar. Preserve existing mail delivery. Wait until the zone is active.
4. Switch CHECKOUT_MODE to off and deploy. In Cloudflare open **Workers & Pages**, **four-houses**, **Settings**, **Domains & Routes**, **Add**, **Custom Domain**. Enter fourhouses.casa and choose **Add Custom Domain**. Review any conflict with an existing website record before replacing it. Retain the old DNS values for rollback. Wait for the TLS certificate. If you use www, set a permanent redirect to the apex domain using Cloudflare Redirect Rules.
5. Edit wrangler.toml. Set SITE_URL = "https://fourhouses.casa" and workers_dev = false. To retain the domain on later deployments, put the following line at the top level, above [vars], and deploy. Do not put it inside [vars].

```toml
routes = [{ pattern = "fourhouses.casa", custom_domain = true }]
```

6. In Paystack Live Mode save webhook `https://fourhouses.casa/api/webhooks/paystack` and callback `https://fourhouses.casa/receipt`. Generate a separate live signing secret. With checkout still off, run both secret put commands from step 7 again using the live key and live signing secret. Do not mix test and live settings. Set ALLOW_LEGACY_WEBHOOK appropriately. Check Resend, R2 privacy and the real order files.
7. Set CHECKOUT_MODE = "live" and PUBLIC_SITE = "yes". Run `npm run deploy`. Open [the homepage](https://fourhouses.casa) signed out on a phone. Verify the address, amount, working enquiries and private delivery. Confirm a legitimate authorised live payment and settlement before promoting the store. Switch checkout off if any step fails. Follow the rollback steps in TESTING.md.
8. Merge your reviewed GitHub pull request after the previous hosting automation has been disconnected or updated. Keep wrangler.toml private and backed up in a secure location. Git pushes alone do not deploy this project. After each future change run tests, review any new migrations, run `npm run migrate` where necessary, then `npm run deploy`.
9. Add the domain in Google Search Console, verify ownership using its DNS record and submit `https://fourhouses.casa/sitemap.xml`. Test the share preview. Use `https://fourhouses.casa/?utm_source=x` in the X profile. Run the queries in docs/metrics.sql in the D1 console to see visits, leads and payments. Supported source tags are x, linkedin, email, instagram, referral and direct. No tracking account or analytics key is needed.

## Official references

- [Paystack international payments, eligibility and fees](https://support.paystack.com/en/articles/2130690), [API keys](https://support.paystack.com/en/articles/2123458), [initialisation](https://paystack.com/docs/payments/accept-payments/), [verification](https://paystack.com/docs/payments/verify-payments/) and [webhook signatures](https://paystack.com/docs/payments/webhooks/)
- [Worker pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/) and [Resend pricing](https://resend.com/pricing)
- [Cloudflare D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [R2 uploads](https://developers.cloudflare.com/r2/objects/upload-objects/), [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [DNS onboarding](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) and [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction), [idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys) and [Notion import formats](https://www.notion.com/help/import-data-into-notion)
- [NDPC](https://ndpc.gov.ng/), [FCCPC consumer rights](https://fccpc.gov.ng/consumers/consumer-rights-responsibilities/rights-responsibilities/) and [OWASP third-party payment integration](https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Payment_Gateway_Integration_Cheat_Sheet.html)
