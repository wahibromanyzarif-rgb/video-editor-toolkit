# Payments — EasyKash

The site can sell premium resources and a subscription through EasyKash. Everything is
switched off until two environment variables are set, so the site behaves exactly as
before when they are missing.

Sources: EasyKash's own API documentation,
<https://easykash.gitbook.io/easykash-apis-documentation> (Pay API, Callback Service,
Callback response verification, Payment Inquiry), read on 20 December 2026.

---

## What EasyKash's documentation actually says

### 1. Create a payment link

```
POST https://back.easykash.net/api/directpayv1/pay
Header: authorization: <API key from Integration Settings>
```

| Body field | Required | Notes from the docs |
|---|---|---|
| `amount` | yes | Number, "in the currency being sent and NOT in EGP"; the buyer is charged in EGP at the exchange rate at payment time |
| `currency` | yes | One of EGP USD SAR EUR GBP QAR AED KWD |
| `paymentOptions` | no | Array of option ids (1 cash/Aman, 2 card, 4 wallet, 5 Fawry, 6 Meeza, 17 ValU, 31 Apple Pay, …). Omit to offer everything enabled on the account |
| `cashExpiry` | no | Hours the cash voucher stays valid; defaults to 3 |
| `name`, `email`, `mobile` | yes | Buyer details |
| `redirectUrl` | yes | Where the buyer comes back to |
| `customerReference` | yes | Our reference for the payment |

Response: `{ "redirectUrl": "https://www.easykash.net/DirectPayV1/{productCode}" }`. The
buyer must be sent to that link. The last path segment is the product code.

### 2. The buyer comes back

EasyKash appends to the `redirectUrl`: `status` (`success`, `pending`, `failed` — one
example in the docs shows `NEW`), `providerRefNum`, `customerReference`, and `voucher`
for cash payments.

The docs themselves say these are "basic results… for custom messages" and that the
detailed result comes from the callback or the inquiry API. So the return page here never
grants anything on its own.

### 3. Callback

EasyKash posts JSON to the Callback URL configured in Integration Settings:

```
ProductCode, PaymentMethod, ProductType, Amount, BuyerEmail, BuyerMobile, BuyerName,
Timestamp, status ("PAID"), voucher, easykashRef, VoucherData, customerReference,
signatureHash
```

### 4. Signature

HMAC-SHA512, hex digest, keyed with the **HMAC Secret Key** from Integration Settings,
over these values concatenated in this exact order:

```
ProductCode + Amount + ProductType + PaymentMethod + status + easykashRef + customerReference
```

Compare with `signatureHash` in the body.

### 5. Inquiry

```
POST https://back.easykash.net/api/cash-api/inquire
Header: authorization: <API key>
Body: { "customerReference": "…" }
```

Returns `PaymentMethod`, `Amount`, `BuyerName`, `BuyerEmail`, `BuyerMobile`, `status`
(`NEW`, `PAID`, `DELIVERED`, `FAILED`, `EXPIRED`, `CANCELED`, `REFUNDED`), `voucher`,
`easykashRef`.

---

## What is built here

| Piece | Where |
|---|---|
| EasyKash client, signature check, order and entitlement logic | `src/payments.js` |
| `POST /api/checkout` (JSON) and `POST /checkout/start` (plain form) | `src/api.js`, `src/server.js` |
| `POST /api/easykash/callback` — verifies the HMAC, marks the order paid | `src/api.js` |
| `GET /checkout/return` — confirms with the inquiry API, then unlocks | `src/server.js` |
| `/access` page, `POST /access/restore`, `GET /access/logout` | `src/pages.js`, `src/server.js` |
| Buy panel on a premium resource, download behind `/go/<id>` | `src/pages.js`, `src/server.js` |
| Orders tab with revenue, `GET /api/admin/orders` | `src/pages.js`, `src/api.js` |
| `orders` and `entitlements` tables, `resources.premium*` columns | `db/schema.*.sql`, `src/migrate.js` |

The flow:

1. Admin ticks **Sell this on the site** on a resource and gives it a price.
2. The resource page shows the price and a form instead of a download button. The real
   download URL is never printed in the page for a non-owner: downloads go through
   `/go/<id>`, which checks the entitlement first.
3. Submitting the form creates an `orders` row (`pending`) and asks EasyKash for a link.
4. The buyer pays on EasyKash and comes back to `/checkout/return`.
5. EasyKash also posts the callback to `/api/easykash/callback`. The HMAC is checked
   against the seven fields above before anything is trusted.
6. `markPaid()` flips the order to `paid`, stores the EasyKash reference, and writes one
   `entitlements` row (lifetime for a resource, `subscription_days` for a subscription).
7. Access is a signed, HttpOnly cookie (`vet_access`, 180 days) tied to the buyer's email.
   `/access` restores it from the email address if the browser is different.

Nothing is granted by the redirect alone: the return route asks the inquiry API for the
real status first, and the callback path requires a valid signature.

## Configuration

| Variable | Meaning |
|---|---|
| `EASYKASH_API_KEY` | API key from Integration Settings |
| `EASYKASH_HMAC_SECRET` | HMAC secret from Integration Settings |
| `EASYKASH_BASE_URL` | Defaults to `https://back.easykash.net`; only changed for tests |
| `EASYKASH_CURRENCY` | Fallback currency (default `EGP`) |
| `SITE_URL` | Optional absolute base for the return URL; otherwise taken from the request |

Subscription settings live in **Admin → Settings → Payments** (enabled, price, currency,
days). They are stored in the database, not in code.

## What he still needs from his EasyKash dashboard

1. **Direct Payment enabled on the business account.** The docs say to contact EasyKash
   support for that; it is not self-service.
2. **API key** — Integration Settings → copy it.
3. **HMAC Secret Key** — same page. Both go into the host's environment variables.
4. **Callback URL** — set it to `https://editvault-toolkit.vercel.app/api/easykash/callback`.
   It must be a working URL: EasyKash posts to it after every successful payment.
5. **Which payment options are on** for the account (card, wallet, Fawry, instalments…).
   Whatever is enabled appears on the EasyKash page; the site does not restrict them.
6. **Currency**: an individual account in Egypt will normally settle in EGP. The site
   sends the resource's currency as it is set on the resource.

## Open questions and TODOs (not in the docs, deliberately not invented)

- **Recurring subscriptions.** The Pay API has no subscription or recurring parameter.
  What is built here is a one-off payment that grants time-limited access
  (`subscription_days`). Auto-renewal would need an API that the docs do not describe.
- **Refunds.** No refund endpoint is documented. Admin can mark an order `refunded`
  (revenue drops, access stays until it expires) — doing it at EasyKash is manual.
- **Callback retries and source IPs.** The docs do not describe retries or a signature
  over the timestamp, so the site accepts a callback whenever the HMAC matches and does
  not pin source addresses. Replays are harmless: `markPaid` is idempotent.
- **Currency of the callback.** `Amount` is the value sent in the request; the callback
  does not echo the currency, so the order keeps the currency it was created with.
- **`ProductType` values.** The callback example lists "Physical Product/Invoice/Event/
  Quick Payment/…"; the site does not depend on the value.
- **Cash vouchers.** `voucher` is stored when present but the site does not show a
  "pay this voucher at Fawry" page; the buyer sees EasyKash's own page.
