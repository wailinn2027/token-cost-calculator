# Token Cost Calculator

Estimate and compare what AI APIs will cost you before you build. Pick a usage pattern, set your caching and batch options, and see the bill side by side for OpenAI, Anthropic, Google, DeepSeek, xAI and 400+ other models.

**[Live demo → app.token-cost-calc.workers.dev](https://app.token-cost-calc.workers.dev)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img alt="Token Cost Calculator: usage controls, sliders and a four-model cost comparison" src="docs/screenshot-light.png">
</picture>

## Why

Provider pricing pages list a rate per million tokens, but a real bill depends on how much of each prompt is cached, how long prompts are, whether you use the Batch API, and how much retry and reasoning overhead you add. This tool puts all of those in one place and shows how each choice changes the total.

## Features

**Two ways to describe usage**
- **Total tokens:** a lifetime volume with an input/output split.
- **Per request:** requests per day × input and output tokens per request × days. Presets for chatbot, RAG, coding agent and summarization also set typical cache rates.
- A token counter estimates prompt size from pasted text, including dense scripts such as Myanmar and CJK.

**Pricing that matches how providers bill**
- Cache reads, cache writes and normal input are priced separately.
- Long-context tiers switch on automatically when a prompt crosses the provider's threshold (for example OpenAI above 272K, Grok above 200K).
- Batch discounts apply only to models that support batch.
- Missing prices are flagged as unavailable, never counted as $0.

**Compare and plan**
- Four models side by side, each slot swappable.
- **Budget planner:** how many tokens or requests per day a fixed budget buys on each model.
- **All models:** a searchable, filterable table of 450+ models with CSV export. The Free filter adds notes on rate limits and open-weight hosting.
- **Share link:** the URL holds the whole estimate, so anyone who opens it sees the same numbers.

**Sources you can check**
- Official rates for OpenAI, Anthropic, Google Gemini, DeepSeek and xAI are copied from each provider's pricing page, with the date each was checked.
- Everything else comes from OpenRouter's live catalogue and is labelled as an aggregator price.
- An in-app methodology section explains each step of the calculation and what is not included.

**Interface**
- Dark and light themes, themed sliders with gliding animations, and a token slider that turns into a step control past 2B tokens.
- Help tooltips in English and Myanmar.
- Respects reduced-motion settings.

## Tech stack

| | |
| :--- | :--- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4, lucide-react icons |
| Charts | Recharts |
| Validation | Zod |
| Tests | Vitest, Testing Library (61 tests) |
| Hosting | Cloudflare Workers via the OpenNext adapter |

## How the pricing data works

```
OpenRouter /api/v1/models ──┐
                            ├─▶ /api/pricing ──▶ merge + dedupe ──▶ browser
Official snapshot (by hand) ┘   (server cache: 6 h, 5 min after a failed fetch)
```

- Official rates always win over aggregator rates for the same model.
- If the live feed is down, the app falls back to the official snapshot and shows a warning.
- Visitors cannot force an upstream refetch; the server decides when to refresh.

## Run locally

Requires Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

An OpenRouter API key is optional; the public catalogue endpoint works without one. To use one, put it in `.env.local`:

```
OPENROUTER_API_KEY=your-key
```

```bash
npm test        # unit and component tests
npm run lint    # ESLint
npm run build   # production build
```

## Deploy to Cloudflare

```bash
npx wrangler login
npm run deploy
```

`npm run deploy` builds with OpenNext and uploads the worker. It moves local `.env` files aside during the build, because OpenNext would otherwise bundle them (and any keys in them) into the worker. Set the public site URL in `.env.production`:

```
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

## Project layout

```
src/
├── app/
│   ├── api/pricing/route.ts   # Cached, merged pricing catalogue
│   ├── opengraph-image.tsx    # Social preview image
│   └── page.tsx               # Main page
├── components/                # Panels, sliders, comparison, table, modals
├── lib/
│   ├── calculator.ts          # Cost engine, long-context tiers, input sanitizing
│   ├── shareState.ts          # Estimate ⇄ URL encoding
│   ├── tokenEstimate.ts       # Token count from pasted text
│   ├── csv.ts                 # CSV export (formula-injection safe)
│   └── pricing/
│       ├── officialSnapshot.ts  # Hand-checked official rates
│       ├── openrouter.ts        # OpenRouter adapter
│       └── service.ts           # Cache, merge, fallback
└── types/pricing.ts
```

## Limitations

- Estimates are for planning. They are not a quote and do not replace provider invoices.
- Not included: taxes, volume or enterprise discounts, image/audio/tool-call fees, off-peak pricing and free-tier quotas.
- Reasoning models bill hidden thinking as output tokens; the Extra Usage slider approximates that overhead.
- Official rates are updated by hand, so check the provider's page before committing to a budget.
