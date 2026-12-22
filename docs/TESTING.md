# Acceptance checks and ongoing operations

## What the automated tests cover

Run `npm test` from the project root on Node 24 or later. This starts with a fresh build, imports the built Worker and runs Node's test runner. Each integration test gets a fresh SQLite database using the actual SQL migration. Test keys are randomly generated at runtime. Paystack, R2 and Resend are simulated, so nothing is charged or sent. Do not pass real keys to these tests.

- Check all 14 HTML routes, CSS, images, internal link targets, anchors, page language, primary headings, image alternatives, crawler controls and selected security headers.
- Exercise all 256 quiz paths, invalid input, ties, highest scores and every single priority house.
- Require consent, enforce server amounts in USD cents, restrict test checkout, reject a different checkout host and fail closed if required settings or files are missing.
- Start and verify both deposit and balance, require approval, reuse a pending balance, refuse a paid balance and confirm a total of 24,900 cents.
- Verify standalone purchase, receipt access, recovery, session scope, expiry, paid assets and revocation.
- Reject inconsistent emails, amounts, references, environments and currencies. Handle pending payment, invalid or stale signatures, duplicate delivery and provider failure.
- Verify contact form validation, source attribution, rate limits, notification retries and scheduled reconciliation.

## Staging checklist

Use a public HTTPS Workers staging address with test credentials and sample objects only. Check the entire journey before routing a domain to the Worker. Confirm with a real phone and email inbox.

- [ ] At 320, 390, 768, 1024 and desktop widths, check headings, menus, proof examples, links, tap targets, horizontal overflow and 200% zoom. Test Safari and Android Chrome. Use Tab, Shift+Tab, Enter, Space and Escape. Run Lighthouse and a real screen reader. Desktop emulation cannot establish full accessibility.
- [ ] Use the homepage link tagged with ?utm_source=x. Open all three concepts. Test the example enquiry. It should send no request or personal details.
- [ ] On /quiz, choose answers 4, 3, 1, 4. Community should be the focus with 8/12. Try Back, a tie, all fourth answers, retake and print. No email is required.
- [ ] Submit a review, a Sprint request and a general question. Check each saved row, name, type, profile, source and owner email. Reply manually. Confirm no newsletter is sent. Test the project brief with checkout off.
- [ ] Open /start?offer=audit in test mode. Check the visible amount and Paystack amount are both $100 USD. Pay with an official test card. Confirm delivery of the sample PDF and .md file and that the customer and merchant messages arrive. Check the sender, reply-to address and spam folder. Check the webhook delivery status.
- [ ] Copy only the receipt URL with a reference to a private window without its email fragment. Download access must be absent there. The emailed link must work. Verify a wrong email gets no file. Try the recovery form with the original reference and correct email.
- [ ] Repeat payment with a failed test card. Confirm no paid access. Cancel checkout and check the pending record. Check your Paystack transaction before retrying a charge.
- [ ] Start a $249 page order. Confirm the first charge is $124.50, the included audit can be downloaded immediately, and no balance button is shown. Use a test approval only on the test order. Pay the $124.50 balance. Verify the paid amount totals $249. Check the deposit receipt shows full payment and cannot charge a second balance.
- [ ] Close the tab during a successful test payment. Confirm the webhook alone marks the order paid. Resend the same event in Paystack and ensure a single order and one pair of notifications. Check logs for retries. Confirm actual refund and dispute event payloads map to the order and disable access.
- [ ] Confirm /audit-unlocked.html and /four-houses-BA-v1.pdf return 404 on the new host. Confirm the old Notion publication is closed separately. Verify no public bucket endpoint exists.
- [ ] Check /robots.txt, /sitemap.xml, page titles, shared image and HTTPS. Ensure the correct origin is used in the final production configuration and links. Check page contact email and X handle manually.
- [ ] Test the approved live merchant flow with a legitimate, authorised transaction. Confirm the amount, webhook, purchase email, real files, payout and fulfilment. Do not submit real card data to test mode or use a real charge just to check a preview.

## Daily operations

Open Cloudflare, select Storage & databases, D1 SQL database, four-houses, then Console. Run one statement at a time from metrics.sql. For enquiry details use the leads table in the data viewer. For paid work open orders and filter state to paid, product to deposit and mode to live. Your access to D1 is administrative. Enable MFA and limit account access to the people who need it.

The counters table holds aggregate event totals by UTC day and source, not unique visitors. Count enquiries from leads and payments from orders. A balance is the second payment on one project, not another customer. Paid order totals are gross amounts, not profit. Refunds and disputes need reconciliation with Paystack. Never export raw buyer details to a public spreadsheet.

The mail table does not contain the actual private link. A job marked sent means Resend accepted the message. Check delivery and bounces inside Resend. New lead and sale messages are attempted in the background. A ten-minute Cron Trigger retries deferred jobs within five days, with a maximum of 20 attempts. If an email was accepted but lost, send the buyer to /receipt to request another. Check unresolved jobs in the dashboard every day. Do not use a public admin endpoint.

The scheduled Worker rechecks up to four outstanding authorisations per run, with attempts targeted at 15 minutes, one hour and one day. It also removes old rate-limit rows, unanswered leads after 365 days, pending initial orders after 30 days and sent mail jobs after 30 days. Paid briefs and profile links are cleared after one year. Manually review retained transaction records, dispute holds, backups and copies in email each year. Keep records only as needed for obligations you have confirmed.

## Failure handling

- A paid customer with a pending order needs a Paystack dashboard verification of the exact email, USD amount, reference, mode and payment status. Resend the signed event. Never mark an order paid based on a screenshot or callback link.
- A pending balance containing a valid authorisation URL is reused. If its link is expired or initialisation failed, pause and reconcile it in Paystack before issuing any new invoice. An operator can arrange the outstanding payment separately after cancelling the old request and recording it in their accounting records. Do not ask for a second deposit.
- A processed refund or opened dispute with a recognised reference suspends related access. Some event variants may omit the expected reference. Check the provider and manually suspend where necessary. Access cannot recall files already saved. Review partial refunds individually.
- To suspend a purchase manually after verification, use a bound reference from the owner dashboard. Replace both sample strings in the following SQL with the original deposit or standalone audit reference, then verify the rows.

```sql
UPDATE orders SET state='revoked', authorization_url=NULL
WHERE reference='PASTE_ORIGINAL_REFERENCE' OR parent='PASTE_ORIGINAL_REFERENCE';
```

- If card verification or product delivery fails, change CHECKOUT_MODE to off in wrangler.toml, run npm run deploy, and leave the webhook and existing credentials active for outstanding transactions. Existing paid receipts still work. Correct configuration, replay pending events, re-test, then reopen.
- On a bad deploy, use Workers & Pages, four-houses, Deployments, then roll back to the last good Worker version. Database migrations are not rolled back by code deployment. Keep backups and use forward migrations. Never restore the old public unlock page.
- Rotate any disclosed credentials in their provider dashboards. Rotate ACCESS_SECRET to invalidate all active download links and cookies, then direct customers to /receipt. Keep analytics, logs and support messages free of full access URLs, secrets and card data.
