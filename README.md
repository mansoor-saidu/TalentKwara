# TalentKwara

An editorial career noticeboard and conversational Career Desk for Kwara and Nigerian jobseekers: truthful fact-confirmed profiles, explainable job matching, social/flyer vacancy verification, selectable-text A4 PDF CVs, skill-gap learning paths, and safe application preparation.

## Highlights

- **Editorial Front Door (`/`):** Built around a local Kwara community noticeboard aesthetic (`Hepta Slab` + `Geist Sans`) that opens directly into one-question-at-a-time conversational onboarding alongside live shared vacancies.
- **Conversational Career Desk (`/app`):** Five guided, chat-style flows that ask one focused question per step while keeping every fact editable:
  1. **Build Profile (`?flow=profile`):** Upload a `.pdf`, `.docx`, or `.txt` CV—or paste rough notes—formalize informal shop/community work, and explicitly confirm every fact.
  2. **Import & Verify Vacancy (`?flow=import`):** Extract roles from pasted posts, X status URLs, public YouTube recruitment videos, readable HTTPS job pages, or uploaded flyers/videos, preserving evidence quotes and timestamps before publishing to your personal board.
  3. **Tailor CV (`?flow=tailor`):** Reorder confirmed experience and skills for a target vacancy without inventing employers, metrics, or credentials, then export an A4 PDF, LinkedIn text, or cover letter.
  4. **Prepare Application (`?flow=apply`):** Draft an honest outreach message, check required attachments, review anti-fee safety checks, and track stages (`saved`, `preparing`, `applied`, `interview`, `offer`, `archived`).
  5. **Learn Missing Skills (`?flow=learn`):** Turn unevidenced job requirements into concrete YouTube and Udemy learning steps without altering profile claims automatically.
- **Supabase-First Backend (~80% Supabase / ~20% Next.js Node Runtime):**
  - **Supabase Auth, Postgres RLS, Private Storage, Edge Functions, Realtime & `pg_cron`** handle multi-device accounts, row-isolated data, private CV/flyer storage, AI/discovery Edge Functions (`tk-ai`, `tk-discover`), live workspace updates, and hourly vacancy expiry maintenance.
  - **Next.js 16 Node Runtime** handles binary `.pdf`/`.docx` parsing (`pdf-parse`, `mammoth`), real selectable-text A4 PDF generation (`@react-pdf/renderer`), DNS-pinned SSRF-safe HTML retrieval, and a seamless guest/offline SQLite + `localStorage` preview mode that syncs into Supabase upon sign-in.

---

## Quick Start

**Prerequisites:** Node.js **22.13+** (Node 24 LTS recommended) for built-in `node:sqlite`.

```sh
git clone https://github.com/mansoor-saidu/TalentKwara.git
cd TalentKwara
npm ci
cp .env.example .env.local
npm run dev
```

Open <http://127.0.0.1:3000> (or pass `-- --port 3015` to run on port `3015`).

The app works out of the box even before provider keys are added: start a conversational flow on `/`, explore visibly labelled illustrative sample vacancies, confirm a profile, export a real PDF CV, and track applications.

---

## Environment Variables

Configure `.env.local` for Next.js (never commit `.env.local` or put secret keys in `NEXT_PUBLIC_` variables):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser & Server | Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser & Server | Supabase publishable client key (RLS enforces row & bucket access) |
| `GEMINI_API_KEY` | Server / Edge Secret | Structured CV parsing, bullet polish proposals, multimodal flyer/video extraction |
| `GEMINI_MODEL` | Server / Edge Secret | Gemini model identifier (e.g. `gemini-2.5-flash`) |
| `OPENAI_API_KEY` | Server / Edge Secret | Optional fallback provider for text extraction & bullet wording when Gemini is unset |
| `OPENAI_MODEL` | Server / Edge Secret | Defaults to `gpt-4o-mini` |
| `TAVILY_API_KEY` | Server / Edge Secret | Live web job discovery and YouTube/Udemy skill-learning search |
| `X_BEARER_TOKEN` | Server / Edge Secret | Official X post lookup and recent hiring-post discovery |
| `DATABASE_PATH` | Server (Node) | Local SQLite fallback path for unauthenticated guest sessions (`./data/talentkwara.sqlite`) |
| `COOKIE_SECURE` | Server (Node) | Set `true` behind HTTPS in production; keep `false` on local HTTP |

---

## Supabase Setup (`supabase/`)

All database schemas, Row-Level Security policies, Storage buckets, cron jobs, seed vacancies, and Deno Edge Functions live under `supabase/`:

```text
supabase/
├── migrations/
│   ├── 20261219020000_core_schema.sql            # Tables, FK indexes, RLS policies, atomic RPCs, Realtime
│   ├── 20261219020500_storage_cron_and_seed.sql  # Private Storage buckets/RLS, pg_cron job, 8 sample roles
│   └── 20261219021000_harden_rate_limit_rpc.sql  # Locks SECURITY DEFINER rate-limit RPC to service_role
└── functions/
    ├── _shared/                                  # CORS, JWT caller verification, rate-limit & AI helpers
    ├── tk-ai/index.ts                            # settings, parse_profile, improve_cv, extract_opportunities
    └── tk-discover/index.ts                      # search_jobs, search_x, learning, import_url
```

To provision a fresh Supabase project with the Supabase CLI:

```sh
supabase link --project-ref <your-project-ref>
supabase db push
supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-flash TAVILY_API_KEY=... X_BEARER_TOKEN=...
supabase functions deploy tk-ai
supabase functions deploy tk-discover
```

### Database & Storage Security Summary

- **Tables (`public`):** `profiles`, `experiences`, `leads`, `jobs`, `applications`, `cv_exports`, `conversations` — all protected by RLS (`(select auth.uid()) = user_id` / `owner_id`), with `anon` table privileges revoked on private tables and `jobs` allowing public read only for shared rows (`owner_id is null`).
- **Atomic RPCs:** `save_profile`, `publish_lead`, `reset_workspace` (authenticated user scope), and `consume_rate_limit` (`service_role` only).
- **Private Storage Buckets:** `user-cvs`, `vacancy-media`, and `cv-exports` enforce folder-scoped RLS so users can only access files under `<auth.uid()>/...`.

---

## Architecture & Endpoints

```text
src/
├── proxy.ts                     # Next.js 16 SSR Supabase session refresh proxy
├── app/
│   ├── page.tsx                 # Editorial home page & compact conversational Career Desk
│   ├── _home/                   # Design tokens, editorial typography & home surface styles
│   ├── app/                     # Full operational workspace (/app)
│   ├── login/                   # Email OTP, magic link & password sign-in (/login)
│   ├── auth/callback/route.ts   # OAuth / magic-link PKCE & OTP callback exchange
│   ├── offline/page.tsx         # Offline fallback view + PWA manifest
│   └── api/                     # Node runtime routes (PDF/DOCX, SSRF-pinned fetch, dual backend)
├── components/                  # ConversationDesk, Workspace, ProfileEditor, CVStudio, Jobs, etc.
└── lib/
    ├── supabase/                # Typed browser/SSR clients, mappers, Realtime & draft migration
    ├── agents/                  # Observable career workflow agents (parser, matcher, interview, skills)
    ├── kwara/                   # Kwara informal work -> professional CV skill & bullet translator
    ├── export/                  # LinkedIn summary & fact-locked cover letter generators
    ├── offline/                 # Offline mutation queue with automatic reconnect replay
    └── server/                  # @react-pdf/renderer A4 PDF, pdf-parse/mammoth, DNS-pinned fetch, SQLite
```

### HTTP Routes Summary

| Route | Methods | Purpose |
| --- | --- | --- |
| `/`, `/app`, `/login`, `/offline` | `GET` | Editorial landing page, Career Desk workspace, Supabase Auth, offline page |
| `/auth/callback` | `GET` | Exchanges Supabase Auth code or OTP token hash into SSR cookies |
| `/api/workspace` | `GET`, `PATCH`, `DELETE` | Load workspace, save profile/application stage, delete leads, or reset data |
| `/api/workspace/stats` | `GET` | Recorded CV exports, tracked applications, interviews, offers, and time-saved estimate |
| `/api/profile/parse` | `POST` | Upload `.pdf`/`.docx`/`.txt` (stored in `user-cvs` when signed in) or parse raw notes |
| `/api/cv` | `POST` | Generate tailored A4 `%PDF-` CV, archive to `cv-exports`, and re-download snapshots |
| `/api/cv/improve` | `POST` | Propose fact-preserving bullet wording edits or guided follow-up questions |
| `/api/opportunities` | `POST`, `PATCH` | Import vacancy text/URL/flyer/video into `leads` and publish reviewed jobs |
| `/api/learning` | `POST` | Fetch or build YouTube & Udemy learning paths for unevidenced job skills |
| `/api/kwara` | `POST` | Translate local Kwara work phrases, extract skills, formalize bullets, categorize roles |
| `/api/export` | `POST` | Export confirmed profile as `pdf`, `linkedin`, `cover-letter`, or `all-in-one` bundle |
| `/api/agents` | `GET`, `POST`, `DELETE` | Run observable career agents (`cv_parser`, `job_matcher`, `skill_analyst`, `interview_preparer`, `learning_recommender`) |
| `/api/jobs/search`, `/api/jobs/x` | `POST` | Live web (Tavily) and X vacancy lead discovery |

---

## Product Integrity & Safety Rules

- **No fabricated claims:** Profile confirmation is explicit candidate attestation. AI wording suggestions preserve numbers and facts and require individual acceptance.
- **Honest sample labelling:** Seeded jobs are clearly marked illustrative samples and cannot be mistaken for verified live openings. Imported vacancies keep `unknown` availability until verified at the source.
- **Candidate-controlled applications:** TalentKwara prepares tailored CVs, cover letters, and checklists—it never auto-submits applications or messages employers behind the scenes.
- **Network & browser defenses:** External URL imports validate public DNS answers, pin resolved IPs, re-check redirects, and reject private/loopback networks (SSRF protection). State-changing API routes enforce same-origin `Origin`/`Host` checks.

---

## Verification

```sh
npm run typecheck
npm test
npm run build

# Start the server on port 3015 and run the 26-check disposable-workspace smoke suite:
npx next start --hostname 127.0.0.1 -p 3015
TEST_URL=http://127.0.0.1:3015 npm run test:smoke
```

## Docker (Standalone Node Runner)

```sh
docker build -t talentkwara .
docker run --rm -p 3000:3000 --env-file .env.local -v talentkwara_data:/app/data talentkwara
```

Set `COOKIE_SECURE=true` when running behind TLS/HTTPS in production.
