# Test requirement map

Every test file in the repo, against the promise it protects.

A test file that cannot be matched to a requirement is either testing an implementation detail or
protecting something nobody wrote down. Both are worth knowing about.

The left column names what the application promises, in the words a reader of the SRS would recognise.
It deliberately does not describe the mechanics of the test: "A sale completes only when the buyer
confirms receipt" is a requirement, "tests the transaction service" is a file name written twice.

## Accounts and sessions

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| Passwords are never stored or returned in the clear, and a failed login never reveals whether an email exists | `auth` | `backend/tests/auth.test.ts` |
| A consent link whose state does not match the signed cookie is refused, and Google sign-in cannot be started without credentials | `google-auth` | `backend/tests/google-auth.test.ts` |
| A Google callback either lands the user signed in with a real session or returns them to the login screen with a reason | `google-callback` | `backend/tests/google-callback.test.ts` |
| Sign-in refuses an empty or malformed form, and shows the server's own message when the password is rejected | `login-page` | `tests/login-page.test.tsx` |
| A remembered session survives a browser restart, an unremembered one does not, and signing out clears both | `remember-me` | `tests/remember-me.test.ts` |
| Changing the email address saves the normalised new address, and refuses one that belongs to another account | `profile-email` | `tests/profile-email.test.ts` |
| Every form rejects what the product cannot accept before it ever reaches the API | `validation` | `tests/validation.test.ts` |
| One place unwraps the response envelope and attaches the session, so no screen has to | `api-client` | `tests/api-client.test.ts` |

## Wardrobe and analyzer

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| A photo the server did not store cannot be analysed, one user cannot touch another's garment, and a wear counts once per garment per day | `wardrobe-analysis` | `backend/tests/wardrobe-analysis.test.ts` |
| Only images, of an allowed type and size, can be uploaded, and only by a signed-in user | `uploads` | `backend/tests/uploads.test.ts` |
| Images we host are inlined for the AI provider, which cannot be pointed at files outside the storage directory | `provider-image` | `backend/tests/provider-image.test.ts` |
| When the AI provider fails, the user gets a labelled sample result that names the reason instead of a bare error | `ai-provider-failure` | `backend/tests/ai-provider-failure.test.ts` |
| A rate limit is worth retrying; a timeout and a request the provider will reject again are not | `retry-policy` | `backend/tests/retry-policy.test.ts` |
| Re-analysing an item keeps its identity, and a draft with no image can never render a broken review | `analyzer-reuse` | `tests/analyzer-reuse.test.tsx` |
| A sold, swapped, donated or recycled garment leaves the current wardrobe, appears once under past pieces, and is still wearable if the user owns it | `wardrobe-scope` | `tests/wardrobe-scope.test.ts` |
| Each wardrobe filter selects exactly what its badge promises, and its count matches what it shows | `wardrobe-quick-filters` | `tests/wardrobe-quick-filters.test.ts` |
| The listing form always offers a way to attach a wardrobe item, even when the wardrobe is empty | `listing-form-link` | `tests/listing-form-link.test.tsx` |

## Outfits

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| An outfit contains only garments the user owns, and the same combination is never saved twice | `outfits` | `backend/tests/outfits.test.ts` |
| A garment not in the wardrobe can be previewed, at most three, and never becomes real by accident | `outfit-preview-garments` | `backend/tests/outfit-preview-garments.test.ts` |
| One garment per body slot, and a dress covers the top and the bottom at once | `outfit-one-per-slot` | `tests/outfit-one-per-slot.test.ts` |
| A model response that repeats a body slot is repaired into something wearable, rather than shown as-is or thrown away | `outfit-api-slot-repair` | `tests/outfit-api-slot-repair.test.ts` |
| Outfits that omit the garment the user selected are never displayed | `outfit-client-guard` | `tests/outfit-client-guard.test.ts` |
| A previewed garment may appear in a recommendation but can never be saved into an outfit | `outfit-pending-item` | `tests/outfit-pending-item.test.ts` |
| A recommendation is built around what the user selected, and never around a garment they no longer own | `outfit-selection` | `tests/outfit-selection.test.ts` |

## Marketplace and handover

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| Each listing type carries its own required fields, only the owner can change a listing, and a deactivated one disappears from the public feed | `marketplace` | `backend/tests/marketplace.test.ts` |
| A request notifies the listing owner, and nobody reads or deletes another person's notifications | `notifications` | `backend/tests/notifications.test.ts` |
| A sale or donation moves the garment only after both sides have done their part, and a declined order returns it | `transaction-handover` | `backend/tests/transaction-handover.test.ts` |
| An exchange cannot complete with one side empty, and a departed garment cannot be worn or listed again | `departed-garment-guards` | `backend/tests/departed-garment-guards.test.ts` |
| A sale is closed by the buyer confirming receipt, never by whoever clicks first | `sale-two-party-handover` | `tests/sale-two-party-handover.test.ts` |
| A completed sale or donation leaves the giver without a wearable duplicate of what they handed over | `resale-donation-handover` | `tests/resale-donation-handover.test.ts` |
| An exchange gives each person the other's garment and retires both originals | `exchange-swap` | `tests/exchange-swap.test.ts` |
| The same guards hold in the demo adapter, so demo mode cannot do what the API refuses | `departed-garment-guards` (frontend) | `tests/departed-garment-guards.test.ts` |
| A completed transaction leaves the garment in the right state: exchanged, donated, resold, or back in the wardrobe after repair | `transaction-lifecycle` | `tests/transaction-lifecycle.test.ts` |
| Cash on delivery records an exact address and the amount to collect, and reserves the listing so it cannot be sold twice | `delivery-cod` | `tests/delivery-cod.test.ts` |
| Prices are stored and shown in taka, including listings created before the currency fix | `marketplace-currency` | `tests/marketplace-currency.test.ts` |
| Typing part of an area name filters the marketplace, and a partial match is enough | `marketplace-location-filter` | `tests/marketplace-location-filter.test.tsx` |

## Sustainability and dashboard

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| A new account starts at zero, no carbon, water or waste figure is ever reported, and the score follows its published formula and caps | `sustainability` | `backend/tests/sustainability.test.ts` |
| The cumulative chart is a running total across the window and never falls | `sustainability-series` | `tests/sustainability-series.test.ts` |
| Progress to the next level is measured against the real thresholds and never drawn outside the bar | `sustainability-charts` | `tests/sustainability-charts.test.ts` |
| A month label can never be read as a day of the month, and an action after midnight belongs to the new month | `month-labels` | `tests/month-labels.test.ts` |
| An empty workspace is told it is empty and offered the next step, instead of showing invented counts | `dashboard-empty-state` | `tests/dashboard-empty-state.test.tsx` |

## Interface and design

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| A dialog puts the caret in the first field, keeps it there while typing, and returns focus where it was when it closes | `modal-focus` | `tests/modal-focus.test.tsx` |
| A rejected field announces why it was rejected when the user tabs back into it | `field-error-a11y` | `tests/field-error-a11y.test.tsx` |
| Only spacing steps that exist in the config are used, so nothing silently renders unstyled | `tailwind-spacing` | `tests/tailwind-spacing.test.ts` |

## End to end

| Requirement it protects | Covered by | Where |
| --- | --- | --- |
| A user can go from a photo to a completed exchange, and the dashboard tells the truth about what happened, with the documented API contract and error envelope | `journey` | `backend/tests/journey.test.ts` |

## Not tests, listed so the count is honest

`backend/tests/global-setup.ts`, `backend/tests/helpers.ts` and `tests/setup.ts` are support files.
They prepare the test database and the DOM and contain no assertions of their own, so they are counted
in the file total but have no requirement to protect.
