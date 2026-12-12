# Using a local AI model with Ollama

ReWear talks to any **OpenAI-compatible** chat endpoint, so a model running on your own machine can
replace the hosted provider entirely. That removes the free-tier rate limits that otherwise make the
analyzer fall back to the sample engine, and it keeps working with no internet connection — useful
during a demonstration.

The cost is speed: a vision model on a CPU takes roughly 20–90 seconds per image, where a hosted model
takes 3–10.

---

## 1. Install Ollama

```
winget install --id Ollama.Ollama
```

If `winget` is unavailable, download the installer from `https://ollama.com/download` and run it.
Ollama starts itself and listens on `http://127.0.0.1:11434`. Confirm it is running:

```
curl http://localhost:11434/api/version
```

Expect `{"version":"0.x.x"}`. If it fails, launch **Ollama** from the Start menu and try again.

## 2. Download a vision model

The analyzer sends a photograph, so the model must accept images. Pick by your machine's memory:

| Model | Download | RAM needed | Notes |
| --- | --- | --- | --- |
| `moondream` | ~1.8 GB | 4 GB | Fastest; good at colour and shape, weak on fine detail |
| `llava:7b` | ~4.7 GB | 8 GB | The usual choice; reasonable descriptions, sometimes vague on material |
| `qwen2.5vl:7b` | ~6 GB | 8–12 GB | Best at the structured attributes ReWear asks for |
| `llama3.2-vision:11b` | ~7.9 GB | 12–16 GB | Best quality, slowest on CPU |

Start with `llava:7b` unless you know you have 12 GB or more:

```
ollama pull llava:7b
```

Then confirm the tag:

```
ollama list
```

Use the **exact** tag from that list in the configuration below — `llava:7b`, not `llava`, if that is
what appears.

## 3. Point ReWear at it

Edit `backend\.env`:

```
OPENAI_BASE_URL=http://localhost:11434/v1
OPENAI_MODEL=llava:7b
OPENAI_API_KEY=local
OPENAI_TIMEOUT_MS=90000
AI_FALLBACK_ON_ERROR=true
```

Notes on those lines:

- `OPENAI_API_KEY` cannot be empty — the server treats an empty key as "no provider configured" and
  uses the sample engine. Any text works, because Ollama does not check it.
- `OPENAI_TIMEOUT_MS` must rise with a local model. Keep it **below** the browser's budget.
- `AI_FALLBACK_ON_ERROR=true` means a slow or failed local call still produces a labelled sample
  result rather than an error.

Then raise the browser's patience too. Edit `.env` in the **repository root** (create it from
`.env.example` if it does not exist):

```
VITE_AI_TIMEOUT_MS=180000
```

Restart the backend:

```
cd /d C:\Users\siman\Downloads\ReWear\rewear\backend
```
```
npm run build
```
```
npm start
```

and rebuild/restart the frontend if you run it separately, because `VITE_*` values are baked in at
build time.

## 4. Prove the backend sees it

```
curl http://localhost:5000/api/health
```

Look for:

```json
"ai": "openai:llava:7b"
```

`"demo-fallback"` means the key or base URL is missing or the server was not restarted.

## 5. Test the model outside ReWear first

This separates "the model cannot describe images" from "ReWear is misconfigured":

```
curl http://localhost:11434/v1/chat/completions -H "Content-Type: application/json" -d "{\"model\":\"llava:7b\",\"messages\":[{\"role\":\"user\",\"content\":\"Reply with the single word: ready\"}]}"
```

You should get JSON back with `"ready"` in it. The first call after a restart is slow — the model is
being loaded into memory (10–30 s); later calls are much faster.

## 6. Run an analysis in the app

Open the Clothing Analyzer, choose a photo, and expect:

| Time | What is happening |
| --- | --- |
| 20–90 s, first run | Model loading, then inference on a CPU |
| 3–20 s, later runs | Model already in memory |
| Badge says **"Backend AI result"** | Success — the local model answered |
| Badge says **"Demo sample result"** | Read the reason under it; see the troubleshooting table |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Label says *"The AI service did not respond in time"* | Model slower than `OPENAI_TIMEOUT_MS` | Raise it (e.g. 120000) **and** `VITE_AI_TIMEOUT_MS` above it |
| Label says *"rejected the server credentials"* | `OPENAI_API_KEY` empty | Set it to any non-empty text (`local`) |
| Label says *"could not read that image"* | The model does not accept images | You pulled a text-only model; pull a vision one and fix `OPENAI_MODEL` |
| Label says *"a result we could not validate"* | Model replied with prose instead of JSON | Try `qwen2.5vl:7b`; it follows the JSON instruction more reliably |
| `ECONNREFUSED` in the backend log | Ollama not running | Start Ollama, re-check `curl http://localhost:11434/api/version` |
| 404 from the provider | Base URL is missing `/v1` | Use `http://localhost:11434/v1` |
| Very slow, machine swapping | Model larger than your RAM | Use `moondream` or `llava:7b` |
| Backend in Docker cannot reach Ollama | `localhost` inside the container is the container | Use `http://host.docker.internal:11434/v1` |

## Honest limits of a local model

A 7B vision model is visibly worse than a hosted frontier model at reading a photograph: it will
sometimes confuse a cardigan for a jacket, and it hedges on material because it genuinely cannot tell.
That is acceptable here because the product is built around review — every field carries a confidence
value, the user corrects anything wrong before saving, and the response is labelled with the model
name that produced it.

For an assessed demonstration that is a defensible position: it runs offline, it has no quota, and
nothing it produces is presented as more certain than it is.

## Switching back to a hosted provider

Change two lines in `backend\.env` and restart:

```
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
OPENAI_MODEL=gemini-flash-latest
OPENAI_API_KEY=<your key>
```

and set `VITE_AI_TIMEOUT_MS=60000` (or delete the line) so the browser does not wait longer than it
needs to.
