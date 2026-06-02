# Workers AI + Durable Objects + D1 Chat Template

A stateful chat application built on Cloudflare that combines:

- **Workers AI** for LLM inference at the edge
- **Durable Objects** for per-session state and routing
- **D1** for long-term storage of conversation history

This template is a compact example of a **stateful AI app at the edge**, and a realistic test case for richer "Deploy + AI Co-Pilot" flows.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/saurabh-oss/cf-workers-ai-do-chat)

---

## What it does

| Endpoint | Method | Description |
|---|---|---|
| `/chat?session=<id>` | `POST` | Send a user message; returns AI reply |
| `/chat?session=<id>` | `GET` | Fetch full conversation history for a session |

If no `session` query param is provided, a new UUID session is generated automatically.

---

## Architecture

```
Client
  └─▶ Edge Worker (src/index.ts)
         └─▶ Durable Object — SESSION_DO (src/session-do.ts)
                ├─▶ Workers AI  (env.AI)      — LLM inference
                └─▶ D1 Database (env.DB)      — message persistence
```

- **Edge Worker** — accepts `/chat` requests, derives a session ID, routes to the correct Durable Object instance.
- **Durable Object** — one instance per session; handles `/message` (AI call + D1 write) and `/history` (D1 read).
- **D1** — `chat_messages` table stores `session_id`, `role`, `content`, `created_at` for every turn.
- **Workers AI** — runs `@cf/meta/llama-2-7b-chat-int8` via `env.AI.run(...)`.

---

## How the Deploy button works

`wrangler.toml` declares four resource types that Cloudflare detects automatically:

```toml
[ai]                         # Workers AI binding
[durable_objects]            # DO class + namespace
[[migrations]]               # DO migration tag
[[d1_databases]]             # D1 database
```

When someone clicks the Deploy button:
1. Cloudflare clones this repo to their GitHub/GitLab account.
2. Parses `wrangler.toml` to detect AI, DO, and D1 requirements.
3. Provisions all resources and updates `database_id` in the cloned config.
4. Configures Workers Builds so future pushes auto-deploy.

---

## Local development

```bash
npm install

# Create and migrate the local D1 database
npm run migrate:local

# Run locally (Miniflare emulates DO + D1 + AI)
npm run dev
```

```bash
# Send a message (generates a new session)
curl -X POST "http://127.0.0.1:8787/chat" \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello from Cloudflare Workers!"}'

# Continue in the same session (use X-Session-Id from previous response)
curl -X POST "http://127.0.0.1:8787/chat?session=<session-id>" \
  -H "Content-Type: application/json" \
  -d '{"message": "What can you do?"}'

# Fetch history
curl "http://127.0.0.1:8787/chat?session=<session-id>"
```

---

## Why this template is interesting

This repo is a concrete test case for a **"Deploy + AI Co-Pilot"** concept:

> An ideal co-pilot would read this topology — entry Worker → DO → D1 + Workers AI — and surface: cost projection, cold-start profile, latency expectations, and an "Edge Readiness Score" before final deploy.

It also stresses the Deploy button's handling of:
- Multiple advanced binding types in a single `wrangler.toml`.
- DO class migrations alongside D1 provisioning.
- AI binding requirements that need GPU allocation, not just namespace creation.
- Secrets / environment assumptions (external API keys, etc.) that the README documents but the button doesn't surface inline.

---

## About the author

Built by **Saurabh Srivastava** — architecting AI and edge-native systems, sharing the journey via open source and long-form posts.

- [GitHub](https://github.com/saurabh-oss) — this and related templates
- [LinkedIn](https://www.linkedin.com/in/saurabh-tcs) — architecture & executive perspectives
- [X / Twitter](https://x.com/sauvast) — Cloudflare Workers, AI & OSS
