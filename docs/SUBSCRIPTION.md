# Polar.sh Subscription Integration

This document explains how the Polar.sh payment system works for Gemfolders.

## Overview

- **Polar.sh**: payment processing
- **Supabase**: database and user authentication
- **Edge Function `polar-webhook`**: turns Polar events into `user_access` rows

## Plans

| Plan     | Price       | Polar product (production)              |
| -------- | ----------- | --------------------------------------- |
| Lifetime | $29.99 once | `62a9e785-13d9-4423-9387-4f0bdc86cbc9`  |
| Monthly  | $3.99/month | `0d78b032-6adb-4f12-8f47-91347d6a42d2`  |
| Yearly   | retired (product archived in Dec 2026; still handled by the webhook) | `f1e5edfa-6537-4943-a360-bc914b894953` |

Checkout links live in `src/types/subscription.ts` (production and sandbox; switch with `PLASMO_PUBLIC_POLAR_ENV=sandbox`).
`buildCheckoutUrl()` adds `reference_id=<supabase user id>` (Polar copies it into the order/subscription `metadata`) and prefills `customer_email`.

## Database

`public.user_access` (one row per user, written only by the service role; users can only read their own row):

| Column | Notes |
|---|---|
| `user_id` | PK, FK to `auth.users` |
| `access_status` | enum `access_level`: `free`, `premium` (legacy, read as `pro`), `pro` (monthly), `yearly`, `lifetime` |
| `polar_order_id` | lifetime order |
| `polar_subscription_id` | subscription that grants access |
| `current_period_end` | access end for subscriptions; `null` for lifetime/free |
| `last_polar_event_at` | timestamp of the last applied Polar event (out-of-order protection) |

`public.find_user_id_by_email(text)`: `security definer`, executable by `service_role` only.

## Webhook

Endpoint: `https://<project-ref>.supabase.co/functions/v1/polar-webhook` (same URL for the production and sandbox Polar endpoints).

Subscribed events: `order.paid`, `subscription.created`, `subscription.updated`, `subscription.active`, `subscription.canceled`, `subscription.revoked` (plus optionally `subscription.uncanceled`).

### User resolution
1. `metadata.user_id` / `metadata.reference_id` / `customer.external_id`, verified with `auth.admin.getUserById`
2. otherwise lower-cased customer email via `find_user_id_by_email`

(`auth.admin.listUsers()` is not used: with supabase-js 2.93 / auth-js 2.93.2 it sends an empty `per_page`, so GoTrue returns only its default page of 50 users.)

### Rules (`supabase/functions/polar-webhook/resolveAccess.ts`, unit tested)
- **Lifetime** only on `order.paid` for a lifetime product. `order.created` is ignored.
- Orders for subscription products are ignored (subscription events handle them).
- `subscription.created/updated/active/canceled` with status `active`/`trialing` → `yearly` or `pro` + `current_period_end`. `canceled` means cancel at period end, so access stays until `current_period_end`.
- `subscription.revoked` → `free`, `current_period_end = null`, only for the subscription the row is tied to.
- Lifetime is never changed by a subscription event.
- Events older than `last_polar_event_at` for the same subscription are ignored. Handling is idempotent.

Logs contain only event type, webhook id and resolved `user_id`.

### Sandbox
The sandbox Polar endpoint posts to the same function, which writes to the production database. Sandbox events are signed with `POLAR_SANDBOX_WEBHOOK_SECRET` and only apply to users listed in `SANDBOX_ALLOWED_USER_IDS`.

### Environment variables (Supabase secrets)

| Variable | Description |
|---|---|
| `POLAR_WEBHOOK_SECRET` | production endpoint secret (required: unsigned requests are rejected) |
| `POLAR_SANDBOX_WEBHOOK_SECRET` | sandbox endpoint secret |
| `POLAR_LIFETIME_PRODUCT_ID`, `POLAR_YEARLY_PRODUCT_ID`, `POLAR_MONTHLY_PRODUCT_ID` | production product ids (optional; defaults in code; comma-separated lists allowed) |
| `POLAR_SANDBOX_LIFETIME_PRODUCT_ID`, `POLAR_SANDBOX_YEARLY_PRODUCT_ID`, `POLAR_SANDBOX_MONTHLY_PRODUCT_ID` | sandbox product ids (optional; defaults in code) |
| `SANDBOX_ALLOWED_USER_IDS` | comma-separated Supabase user ids allowed to get access from sandbox purchases |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | set automatically |

Deploy: `supabase functions deploy polar-webhook --no-verify-jwt`.

## Client

`SubscriptionContext` reads `user_access` (with realtime updates). Access counts as paid when `access_status = 'lifetime'`, or when `current_period_end > now()`.

## Troubleshooting

- **User not found**: the buyer was not signed in when opening checkout and used an email with no account. Find the order in Polar and set `user_access` manually.
- **Deliveries failing**: check Polar → Webhooks → deliveries and the function logs (`[polar-webhook] … write-error=<code>`).
