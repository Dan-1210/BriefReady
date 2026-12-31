# BriefReady

BriefReady is a client requirement clarification tool for freelancers and small development teams. It turns vague or incomplete client project requests into evidence-backed requirement classifications, ambiguity flags, prioritised clarification questions, an editable project brief, and a deliverables checklist.

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express (`server.ts`) and Vercel serverless handlers (`api/`)
- **AI Analysis:** Google Gemini API (`@google/genai` SDK, server-side only, `gemini-3.5-flash-lite`)
- **Validation:** Custom backend JSON schema, verbatim quote matching, HTML entity decoding, anti-invention checks, and cross-section reconciliation (`server/validation.ts`)
- **Draft Storage:** Browser Local Storage (stored in the current browser only; not synchronised across devices)

## Local Development Setup

### Prerequisites

- Node.js 20+ (tested on Node.js 22)
- npm
- A Google Gemini API key

### Installation

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file based on `.env.example`:

   ```env
   GEMINI_API_KEY="your_actual_gemini_api_key"
   ```

3. Start the local server (Express backend + Vite dev middleware on port 3000):

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000`.

### Available Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `dev` | `tsx server.ts` | Start Express backend with Vite middleware on port 3000 |
| `build` | `vite build` | Build production frontend bundle to `dist/` |
| `lint` | `tsc --noEmit` | Run TypeScript type checking |
| `start` | `node server.ts` | Start server in production mode (`NODE_ENV=production`) |
| `preview` | `vite preview` | Preview built frontend static assets only (no `/api/*` backend) |
| `clean` | `rm -rf dist server.js` | Remove generated build artifacts |

## Environment Variables

| Variable | Required | Where Used | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server only (`server/analyzer.ts`) | Google Gemini API key. Never prefix with `VITE_` or expose to the browser. |
| `PORT` | No | Server only (`server.ts`) | HTTP port for Express server (defaults to `3000`). |
| `NODE_ENV` | No | Server only (`server.ts`) | Set to `production` to serve built assets from `dist/`. |

## API Architecture

Both the local Express server (`server.ts`) and Vercel serverless routes (`api/`) share the same backend modules (`server/analyzer.ts` and `server/validation.ts`).

### `GET /api/status`

Checks backend configuration without exposing any secret values.

Response (`200 OK`):

```json
{
  "configured": true,
  "maxInputChars": 30000,
  "minInputChars": 20
}
```

### `POST /api/analyze`

Analyses a client project request using Gemini (`store: false`), validates and normalises the structured JSON response, and returns an evidence-backed `AnalysisResult`.

Request body:

```json
{
  "requestText": "Client project request text (20 to 30,000 characters)"
}
```

Error responses include structured JSON (`{ error, code, retryable, details? }`) with HTTP status codes:

- `400` (`INVALID_INPUT`, `INPUT_TOO_SHORT`, `INPUT_TOO_LONG`)
- `403` (`AUTH_ERROR` — invalid or unauthorized `GEMINI_API_KEY`)
- `413` (`INPUT_TOO_LONG` — request payload exceeds `100kb`)
- `429` (`RATE_LIMITED` — Gemini API quota or rate limit reached)
- `502` (`INVALID_AI_OUTPUT`, `SERVER_ERROR` — malformed/empty AI output or upstream failure)
- `503` (`API_KEY_MISSING`, `NETWORK_ERROR`)
- `504` (`TIMEOUT` — request exceeded 60s timeout)

BriefReady never fabricates placeholder analysis results when an error occurs.

## API Usage & Availability

- BriefReady uses Google's Gemini API (`gemini-3.5-flash-lite`).
- The application currently uses the Gemini API Free Tier.
- API requests are subject to Google's rate limits and daily quotas.
- Available capacity depends on the configured Google Cloud project's quota.
- AI analysis may temporarily become unavailable if limits are reached.
- BriefReady does not generate fabricated placeholder results when API requests fail.
- For current quota and rate-limit details, see the [Gemini API Rate Limits documentation](https://ai.google.dev/gemini-api/docs/rate-limits).

### Validation & Consistency Pipeline (`server/validation.ts`)

1. **Plain-text entity decoding (`src/lib/text.ts`):** Safely decodes numeric and common named HTML entities into plain UTF-8 text without DOM `innerHTML` or unsafe HTML rendering.
2. **Ambiguity validation:** Verifies flagged ambiguous phrases appear verbatim in the decoded original request.
3. **Requirement classification:** Strips evidence from `Missing` items; downgrades `Confirmed` items to `Unclear` when quotes are missing/unmatched, rely on subjective/unmeasurable phrasing (*modern*, *attractive*, *easy to use*, *load quickly*) or non-date urgency (*ASAP*, *as soon as possible*), overlap a flagged ambiguity, or mention unsupported concepts absent from the original request.
4. **Project Brief accuracy:** Removes unsupported, vague, or conflicting items from confirmed brief sections; requires explicit ownership phrasing for `responsibilities` and source support for `technicalRequirements`; converts non-date timelines to `"To be confirmed"`; removes unsupported sentences from `overview` or rebuilds it from verified `Confirmed` requirements only; separates optional non-confirmed recommendations into `suggestions`.
5. **Deliverables checklist validation:** Checks both `title` and `description` against source quotes, unsupported assumptions, ambiguities, and `Unclear`/`Missing` requirements.

## Security & Privacy

- `GEMINI_API_KEY` is read exclusively on the backend.
- Pasted client text is treated strictly as untrusted data inside per-request plain-text boundary markers (`=== BEGIN CLIENT REQUEST [nonce] ===`).
- Calls to Gemini pass `store: false` and the backend does not log pasted client request text or raw AI responses.
- All pasted text and AI outputs are rendered strictly as React text nodes (no raw HTML injection).
- Express sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, disables `x-powered-by`, and caps JSON bodies at `100kb`.

## Vercel Deployment Instructions

This repository includes `vercel.json` and serverless handlers in `api/status.ts` and `api/analyze.ts`.

1. Push the repository to GitHub.
2. Import the repository into Vercel.
3. Confirm build settings:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Add `GEMINI_API_KEY` under **Project Settings → Environment Variables**.
5. Deploy.

> Note: Vercel deployment has **not** been executed yet. Test `/api/status` and `/api/analyze` after deploying to confirm your serverless runtime resolves relative `.ts` imports cleanly.

## Known Limitations

- **Browser Local Storage only:** Saved drafts and workspace edits live solely in the current browser and are not synchronised across devices or browsers. Clearing site data permanently removes drafts.
- **Heuristic validation coverage:** Vague-term and unsupported-assumption guards are curated English pattern lists that complement Gemini; subtle paraphrases, non-English inputs, or uncommon domain assumptions still benefit from human review.
- **Live AI variability:** Results come directly from the live Gemini API (`gemini-3.5-flash-lite`), so phrasing and item granularity may vary between runs.
- **No committed automated test suite:** Verification currently uses `tsc --noEmit`, `vite build`, standalone `tsx` checks, and `curl` endpoint checks rather than an automated Vitest/Playwright suite in `package.json`.
- **Single-page overview fallback:** If `overview` is completely replaced due to unsupported content, the regenerated overview is intentionally concise and factual (listing verified `Confirmed` requirement titles) for the user to refine.
