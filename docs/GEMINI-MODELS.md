# Which Gemini model to use

Checked against Google's model and pricing pages in December 2026. Model names change often — this
file records what is true now and, more importantly, how to check it against your own key.

## The short answer

| Use | Model string | Why |
| --- | --- | --- |
| **Development and the demo** | `gemini-3.5-flash-lite` | ~15 requests/minute and **500 requests/day** on the free tier. Vision capable |
| A single showcase-quality run | `gemini-3.8-flash` | newest Flash, best descriptions — but only ~**20 requests/day** free |
| Entry Gemini 4 | `gemini-4-hydrogen` | free tier, stronger model, tighter limits |
| Never | `gemini-2.5-flash`, `gemini-2.5-pro` | deprecated 1 December 2026; routed to other models, closed to new projects |

## Why the app kept saying "rate limited"

The alias `gemini-flash-latest` follows whatever Google last released — currently a 3.8 Flash class
model, whose free tier is roughly **5 requests per minute and 20 per day**. Twenty analyses is one
afternoon of testing, and each retry spends another request. That is the 429 you hit: not a fault, an
allowance of twenty.

The Flash-**Lite** models carry a much larger free allowance — around **500 requests per day** — which
is why they are the right choice while you are testing.

## Configure it

`backend\.env`:

```
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
OPENAI_MODEL=gemini-3.5-flash-lite
OPENAI_API_KEY=<your key>
OPENAI_TIMEOUT_MS=30000
AI_FALLBACK_ON_ERROR=true
```

Restart the backend, then confirm:

```
curl http://localhost:5000/api/health
```

Expect `"ai": "openai:gemini-3.5-flash-lite"`.

## Check what your key can actually use

Model availability is per project, so ask your own key rather than trusting a table:

```
curl "https://generativelanguage.googleapis.com/v1beta/models?key=YOUR_KEY_HERE"
```

Every entry with `"generateContent"` in `supportedGenerationMethods` can be called. Look for
`models/gemini-3.5-flash-lite` in that list before setting it.

A one-line live test that bypasses ReWear entirely:

```
curl -s https://generativelanguage.googleapis.com/v1beta/openai/chat/completions -H "Authorization: Bearer YOUR_KEY_HERE" -H "Content-Type: application/json" -d "{\"model\":\"gemini-3.5-flash-lite\",\"messages\":[{\"role\":\"user\",\"content\":\"Reply with one word: ready\"}]}"
```

If that returns a completion, the key, the model name and the network are all fine and any remaining
problem is inside the app.

## Reading the failures

| What you see | Meaning | Action |
| --- | --- | --- |
| `429` — *per-minute limited* | Too many requests in one minute | Wait ~60 s; the app retries once automatically |
| `429` — *daily allowance used up* | The free requests for today are spent | Switch to a Flash-Lite model, or wait for the midnight Pacific reset |
| `404` — model not found | The name is retired or not enabled for this project | Ask the key what it offers (above) and use that name |
| `400` — could not read that image | A text-only model was configured | Use a Flash or Flash-Lite model; all are multimodal |
| *"result we could not validate"* | The model replied in prose instead of JSON | Retry, or move to a model that follows JSON better |

The app prints the provider's own wording alongside the reason, so `curl` is rarely needed to find out
which of these happened.

## Two practical notes

**Quotas are per project, not per key** — several keys in the same Google Cloud project share one
allowance. A second *project* doubles it, which is the cheapest way to have a spare for the showcase.

**Daily quotas reset at midnight Pacific time**, which is midday in Dhaka. If you exhaust the free
allowance in a morning session, it will not be restored in the evening.
