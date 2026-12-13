# Deployment: Vidya Vinodah

The Render web service runs the main FastAPI app and Resource Management API in one container. The Knowledge Tracker uses Cloudflare Workers with D1 and KV, so it must be deployed separately and its Worker URL configured on Render.

## Render setup

Create a Render Web Service from this repository and select the repository root as the root directory. Choose the Docker runtime; Render reads `Dockerfile` and `render.yaml`. Set these required environment values in Render:

- `KNOWLEDGE_TRACKER_URL`: the public URL of the deployed Knowledge Tracker Worker, without a trailing slash.
- `GEMINI_API_KEY`, `YOUTUBE_API_KEY`, and `TAVILY_API_KEY`: valid provider keys. Add optional `*_API_KEYS` values only if you have additional keys for failover.

The Render health check is `/api/health`. `RESOURCE_MANAGEMENT_URL` is configured for the Resource Management process running inside the same container.

## Cloudflare Knowledge Tracker

From `integrated-platform/knowledge-tracker`, install dependencies and deploy the Worker using the checked-in Wrangler configuration. Before deployment, confirm the configured D1 database and KV namespace belong to the intended Cloudflare account, then apply remote D1 migrations and deploy the Worker. Set any required AI provider secrets with Wrangler secrets; do not place secrets in source files. Copy the Worker URL into Render as `KNOWLEDGE_TRACKER_URL`.

## Secrets and persistence

Never commit `.env` or paste API keys into source files. The repository `.gitignore` excludes populated environment files and generated caches. The free Render filesystem is ephemeral; local topic caches are not durable across restarts. D1 is the persistent store for Knowledge Tracker data.
