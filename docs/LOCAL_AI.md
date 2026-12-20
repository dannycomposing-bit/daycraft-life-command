# Local AI (Ollama only)

Daycraft sends Life OS context **only** to a local Ollama instance. Cloud inference APIs are blocked in the client.

## Quick start

1. Install [Ollama](https://ollama.com) on Windows or WSL2.
2. Pull a recommended model (8GB VRAM):

   ```bash
   ollama pull qwen2.5:7b-instruct
   ```

3. Run the app locally (`npm run dev`).
4. Open **Assistant** → **Ollama (local)** → **Test connection**.

Default model: `qwen2.5:7b-instruct`. Alternatives: `llama3.1:8b-instruct`, `mistral:7b-instruct`.

## Dev proxy (avoids CORS)

During `npm run dev`, Vite proxies `*/api/ollama/*` → `http://127.0.0.1:11434`. The default base URL points at that proxy on your dev origin.

## WSL2 + Windows browser

If Ollama runs in WSL:

- Set `OLLAMA_HOST=0.0.0.0:11434` so Windows can reach port 11434.
- Or run Ollama on Windows natively and use `http://127.0.0.1:11434/v1`.

If you skip the dev proxy, set CORS on Ollama, e.g. `OLLAMA_ORIGINS=http://localhost:5173`.

Optional override in `.env.local`:

```env
VITE_OLLAMA_BASE_URL=http://127.0.0.1:11434/v1
```

## GitHub Pages

Static deploys on `github.io` **cannot** call your machine’s Ollama. Use local dev or serve the built app on the same PC where Ollama runs.

## Features using Ollama

- AI Coach (tool-calling agent + write approvals)
- Day planner
- Brain dump analysis
- Weekly review narrative

Life OS data, chat history, and AI settings remain in the browser (`localStorage`). No Supabase or auth required for AI.