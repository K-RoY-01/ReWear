# Test requirement map

Every test file in the repo, against the promise it protects.

A test file that cannot be matched to a requirement is either testing an implementation detail or
protecting something nobody wrote down. Both are worth knowing about.

**How to fill this in.** Replace *(fill in)* with the promise the application makes, in words a reader
of the SRS would recognise. Not what the test does mechanically — what it stops going wrong.

- Good: "A sale completes only when the buyer confirms receipt"
- Weak: "Tests the transaction service"
- Good: "A departed garment cannot be worn or listed again"
- Weak: "Guard tests"

If you cannot tell what a file protects without opening it, open it. That is the work of this issue.

## Accounts and sessions

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| Passwords are never stored or returned in the clear | `auth` | `backend/tests/auth.test.ts` |
| *(fill in)* | `google-auth` | `backend/tests/google-auth.test.ts` |
| *(fill in)* | `google-callback` | `backend/tests/google-callback.test.ts` |
| *(fill in)* | `login-page` | `tests/login-page.test.tsx` |
| *(fill in)* | `remember-me` | `tests/remember-me.test.ts` |
| *(fill in)* | `profile-email` | `tests/profile-email.test.ts` |
| *(fill in)* | `validation` | `tests/validation.test.ts` |
| *(fill in)* | `api-client` | `tests/api-client.test.ts` |

## Wardrobe and analyzer

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| *(fill in)* | `wardrobe-analysis` | `backend/tests/wardrobe-analysis.test.ts` |
| *(fill in)* | `uploads` | `backend/tests/uploads.test.ts` |
| *(fill in)* | `provider-image` | `backend/tests/provider-image.test.ts` |
| *(fill in)* | `ai-provider-failure` | `backend/tests/ai-provider-failure.test.ts` |
| *(fill in)* | `retry-policy` | `backend/tests/retry-policy.test.ts` |
| *(fill in)* | `analyzer-reuse` | `tests/analyzer-reuse.test.tsx` |
| *(fill in)* | `wardrobe-scope` | `tests/wardrobe-scope.test.ts` |
| *(fill in)* | `wardrobe-quick-filters` | `tests/wardrobe-quick-filters.test.ts` |
| *(fill in)* | `listing-form-link` | `tests/listing-form-link.test.tsx` |

## Outfits

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| *(fill in)* | `outfits` | `backend/tests/outfits.test.ts` |
| *(fill in)* | `outfit-preview-garments` | `backend/tests/outfit-preview-garments.test.ts` |
| *(fill in)* | `outfit-one-per-slot` | `tests/outfit-one-per-slot.test.ts` |
| *(fill in)* | `outfit-api-slot-repair` | `tests/outfit-api-slot-repair.test.ts` |
| *(fill in)* | `outfit-client-guard` | `tests/outfit-client-guard.test.ts` |
| *(fill in)* | `outfit-pending-item` | `tests/outfit-pending-item.test.ts` |
| *(fill in)* | `outfit-selection` | `tests/outfit-selection.test.ts` |

## Marketplace and handover

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| *(fill in)* | `marketplace` | `backend/tests/marketplace.test.ts` |
| *(fill in)* | `notifications` | `backend/tests/notifications.test.ts` |
| *(fill in)* | `transaction-handover` | `backend/tests/transaction-handover.test.ts` |
| *(fill in)* | `departed-garment-guards` | `backend/tests/departed-garment-guards.test.ts` |
| *(fill in)* | `sale-two-party-handover` | `tests/sale-two-party-handover.test.ts` |
| *(fill in)* | `resale-donation-handover` | `tests/resale-donation-handover.test.ts` |
| *(fill in)* | `exchange-swap` | `tests/exchange-swap.test.ts` |
| *(fill in)* | `departed-garment-guards` (frontend) | `tests/departed-garment-guards.test.ts` |
| *(fill in)* | `transaction-lifecycle` | `tests/transaction-lifecycle.test.ts` |
| *(fill in)* | `delivery-cod` | `tests/delivery-cod.test.ts` |
| *(fill in)* | `marketplace-currency` | `tests/marketplace-currency.test.ts` |
| *(fill in)* | `marketplace-location-filter` | `tests/marketplace-location-filter.test.tsx` |

## Sustainability and dashboard

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| *(fill in)* | `sustainability` | `backend/tests/sustainability.test.ts` |
| *(fill in)* | `sustainability-series` | `tests/sustainability-series.test.ts` |
| *(fill in)* | `sustainability-charts` | `tests/sustainability-charts.test.ts` |
| *(fill in)* | `month-labels` | `tests/month-labels.test.ts` |
| *(fill in)* | `dashboard-empty-state` | `tests/dashboard-empty-state.test.tsx` |

## Interface and design

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| *(fill in)* | `modal-focus` | `tests/modal-focus.test.tsx` |
| *(fill in)* | `field-error-a11y` | `tests/field-error-a11y.test.tsx` |
| *(fill in)* | `tailwind-spacing` | `tests/tailwind-spacing.test.ts` |

## End to end

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| *(fill in)* | `journey` | `backend/tests/journey.test.ts` |

## Not tests, listed so the count is honest

`backend/tests/global-setup.ts`, `backend/tests/helpers.ts` and `tests/setup.ts` are support files:
they prepare the test database and the DOM, and contain no assertions of their own.
