# nxgai

AI chat web app built with Next.js and the Vercel AI SDK.

## Project location

The Next.js app lives at the repository root. Vercel's **Root Directory** should remain `.` (repository root).

## AI provider configuration

Set these environment variables in the Vercel project (Production, Preview, and Development):

- `AI_API_KEY` — secret API key from the chosen AI provider.
- `AI_BASE_URL` — optional OpenAI-compatible API base URL. Set this when the provider is not the default OpenAI API.
- `AI_MODEL` — exact model identifier supported by that provider.

The chat route uses an explicit OpenAI-compatible provider. An `AI_GATEWAY_API_KEY` variable by itself is not used by this route.

Never commit API keys to this repository.
