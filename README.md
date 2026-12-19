# TalentKwara

Live website: **https://talentkwara.mtechit.xyz**

TalentKwara helps people in Kwara turn their experience into a clear CV, find relevant job openings, and decide what to learn next.

Talent is in Kwara. Opportunity should be too.

A shop assistant who manages stock and customers already has useful experience. TalentKwara helps them describe it clearly, find relevant openings, and choose what to learn next. It brings scattered CV notes, vacancy posts, and learning resources into one practical career journey.

## What you can do

| Page | What happens there |
| --- | --- |
| `/upload-resume` | Upload a PDF, DOCX, or TXT CV, confirm the extracted facts, and tailor its emphasis for a role. |
| `/get-resume` | Start from an older CV or answer guided questions. Optional browser voice input helps capture experience; review the facts and export an A4 PDF. |
| `/close-skill-gap` | Compare confirmed experience with a role’s requirements and find learning resources for skills that need more evidence. |
| `/jobs` | Browse live Lever, Ashby, and Remotive listings with source attribution and original application links. |
| `/post-job` | Submit a public job link, text, flyer, or supported video without creating an account. Review extracted details; openings can require admin review before public listing. |
| `/install` | Install TalentKwara as a web app on iPhone, Android, or desktop, and configure the iPhone Share Sheet Shortcut handoff. (`/add-to-ios` redirects here.) |
| `/app` | Sign in to save a cloud workspace, revisit profiles and CV exports, and track applications. |

The public career journeys and job-link submission do not require signup. Tailoring and PDF download happen on the public page, including when you arrive from a live job listing. Enter a job title and its required skills if you have not chosen a listing. Saving across devices uses email verification and Supabase accounts. CV tailoring keeps the candidate’s actual experience; it does not add credentials or achievements they have not confirmed. An application note is prepared for the candidate to review and send themselves.

## A clearer career journey

The saved workspace has four main destinations: **My CV**, **Jobs**, **Follow-ups**, and **Learn skills**. Profile details, the full CV editor, vacancy import, and progress tools remain under **More tools**. Guided steps and the full editor appear separately so the same form is not repeated twice.

CV tailoring shows the relevant skills and a document preview before export. Role requirements stay separate from the candidate’s confirmed experience: matching can reorder evidence, but it does not add unearned skills. Live feed jobs can be saved as private account snapshots for follow-ups, with their original source preserved.

Learning is three decisions: choose a role, choose one skill, then choose practice time. Each plan includes a small piece of work to make. Direct course search links are labelled separately from returned resource recommendations; they are not presented as verified courses.

## Install & share a job from your phone or computer

**Install app** in the public navigation opens `/install` (`/add-to-ios` redirects there), covering web-app installation on **iPhone & iPad** (Safari Home Screen), **Android** (Chrome PWA install), and **desktop** (Chrome, Edge, and macOS Safari Add to Dock). Public pages no longer expose native Xcode/Gradle development instructions; developer companion setup remains in [native/README.md](native/README.md).

On **Android Chrome**, an installed HTTPS TalentKwara PWA can appear in the system Share menu for job links and text (`share_target` -> `POST /share`), opening a review draft on **Post a job**.

On **iPhone**, Home Screen web apps do not register a native iOS Share Extension, so `/install` documents a **zero-token Apple Share Sheet Shortcut** (and supports an optional `NEXT_PUBLIC_APPLE_SHORTCUT_URL` signed iCloud Shortcut link). The Shortcut URL-encodes the shared link or post and opens `/share?to=bookmarks&text=...` in Safari: the server stores a 10-minute `HttpOnly`, `SameSite=Lax` draft cookie and redirects to `/app?shared=1` (or `/login?next=%2Fapp%3Fshared%3D1` first if signed out), using the user’s own browser session rather than embedding anyone’s login token inside a Shortcut file. Apple requires downloadable `.shortcut` files to be signed with an Apple ID (`shortcuts sign` / iCloud link), so no unsigned `.shortcut` binary is bundled in the repository.

The repository also includes developer companion source under `native/` (an **Xcode project with an iOS SwiftUI companion, embedded Share Extension, App Group offline queue, and SaveJob App Intent**, plus an **Android Gradle project with an ACTION_SEND receiver**). Native project/plist checks pass, while full Xcode and Android signing remain separate release steps documented in [native/README.md](native/README.md).

Web endpoints: `GET`/`POST /share` receives OS or Shortcut shares (`?to=bookmarks` routes to `/app?shared=1`, otherwise `/post-job?shared=1`) and stores a temporary review draft cookie; `POST /api/jobs/ingest` accepts URL/text through the existing cookie-scoped importer.

## Try a short demo

1. Open **Get a resume**, choose **No, start fresh**, and describe a real piece of work, volunteering, or informal experience. Type, paste, or use voice input where the browser supports it.
2. Review the extracted facts, complete missing details, and download the PDF.
3. Browse **Jobs** and inspect a listing’s source and requirements. Use **Close skill gap** to turn a missing requirement into a learning step.
4. Open **Post a job**, paste a vacancy link, and inspect the extracted details before saving the lead. On an installed Android PWA, try sharing the link from your browser instead.
5. Sign in when you want to keep the work in your cloud account.

The useful result is concrete: a CV to send, a source to check, or a skill to practise. We have not yet measured placement outcomes or salary improvements.

## Run locally

Use Node.js **22.13+** for the built-in `node:sqlite` guest store, plus npm.

```sh
git clone https://github.com/mansoor-saidu/TalentKwara.git
cd TalentKwara
npm ci
cp .env.example .env.local
npm run dev
```

Open <http://127.0.0.1:3000>. To use another port, run `npm run dev -- --port 3015`.

Guest drafts, basic local extraction, and PDF export are available without AI keys. The cloud workspace requires a configured Supabase project; Gemini/OpenAI extraction, web discovery, media understanding, and email delivery require their respective services. Live job feeds require internet access. Public jobs do not silently fall back to sample vacancies.

For a production build:

```sh
npm run build
npm start
```

## AI agents and tools

### Agents inside TalentKwara

The [agent orchestrator](src/lib/agents/orchestrator.ts) runs focused tasks with visible status, progress steps, results, and errors. These are bounded workflows: some call an AI model, while others use explainable application logic.

| Agent | Job | How it works |
| --- | --- | --- |
| `cv_parser` | Extract profile facts and follow-up questions from supplied CV text. | Gemini or optional OpenAI; basic local extraction when no model is connected. |
| `job_matcher` | Explain which job requirements a confirmed profile meets. | Deterministic matching with evidence, missing requirements, and a score breakdown. |
| `skill_analyst` | Separate evidenced requirements from gaps in the CV. | Shares the matcher’s evidence rules. Missing evidence is not treated as proof of missing ability. |
| `learning_recommender` | Find resources for a selected skill required by a job. | Learning search through configured providers, with explicit search shortcuts when results are unavailable. |
| `interview_preparer` | Prepare practice questions tied to the role and confirmed experience. | Structured AI output, or guided questions in local mode. |

Gemini also supports structured profile extraction, suggested CV wording, and flyer/video understanding. OpenAI is an optional text provider when Gemini is not configured. Model suggestions remain editable, and profile confirmation belongs to the candidate. The agents do not apply to employers or rewrite saved facts without review.

### Tools used to build the project

- **OpenAI Codex** assisted with implementation, debugging, refactoring, and verification in the repository.
- **Hallmark** and **Impeccable** design skills informed the public-page redesign, typography, mobile spacing, and visual review.
- **React Bits** supplied the spring and path-drawing motion patterns adapted for the three homepage actions. The effects use lightweight SVG/CSS and respect reduced-motion preferences.
- **TypeScript, Vitest, Next.js build checks, and browser screenshots** were used to check behavior, integration, and responsive presentation.
- **Supabase tooling** supports database migrations and cloud services. **Wrangler** manages the Cloudflare email Worker.

### Runtime services

Next.js and React deliver the interface and server routes. Supabase provides authentication, Postgres, row-level security, private storage, Edge Functions, and Realtime for cloud accounts. A local SQLite store supports guest drafts. Node routes parse documents and generate PDFs. Cloudflare Email Sending delivers branded transactional mail when configured. Tavily and the X API support optional discovery; Lever, Ashby, and Remotive supply public job-feed data.

## Production domain and environment

The public origin is `https://talentkwara.mtechit.xyz`. `NEXT_PUBLIC_SITE_URL` controls the metadata base, email callback destination, and production auth redirects; it is also a Docker build argument. iOS and Android companion defaults point to the same origin. Supabase’s API URL and the verified Cloudflare email sender remain separate service settings.

Use `deploy.env.example` as the production environment template and populate credentials in your hosting platform. Rebuild after changing any `NEXT_PUBLIC_` variable. Use secure cookies behind the domain’s HTTPS proxy (`COOKIE_SECURE=true`). `.env.local` remains private for local development.

In **Supabase → Authentication → URL Configuration**, set **Site URL** to `https://talentkwara.mtechit.xyz` and add `https://talentkwara.mtechit.xyz/auth/callback` to **Redirect URLs**. The app now requests that callback explicitly. These hosted Auth settings must be applied in the correct Supabase account; committing an environment file does not change them remotely.

### Dokploy

Use the repository’s `Dockerfile`, build context `.`, and container port `3000`. Attach `talentkwara.mtechit.xyz` as an HTTPS domain. In the application Environment panel, merge production values from `deploy.env.example` with existing credentials; preserve any other deployed variables. Under Build Arguments, set `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` before rebuilding. Mount persistent storage at `/app/data` for guest drafts.

For this workspace, `.env.dokploy.local` and `.env.dokploy-build-args.local` can hold the prepared runtime values and build arguments. They are ignored by Git and excluded from Docker contexts. Do not upload either file to the repository or use server secrets as build arguments. Save the environment and trigger a new deployment; source changes alone do not edit Dokploy’s stored configuration.

## Environment Variables

Configure `.env.local` for Next.js (never commit `.env.local` or put secret keys in `NEXT_PUBLIC_` variables):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Browser & Server | Public app origin; defaults to `https://talentkwara.mtechit.xyz` |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser & Server | Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser & Server | Supabase publishable client key (RLS enforces row & bucket access) |
| `GEMINI_API_KEY` | Server / Edge Secret | Structured CV parsing, bullet polish proposals, multimodal flyer/video extraction |
| `GEMINI_MODEL` | Server / Edge Secret | Gemini model identifier (e.g. `gemini-2.5-flash`) |
| `OPENAI_API_KEY` | Server / Edge Secret | Optional fallback provider for text extraction & bullet wording when Gemini is unset |
| `OPENAI_MODEL` | Server / Edge Secret | Defaults to `gpt-4o-mini` |
| `TAVILY_API_KEY` | Server / Edge Secret | Live web job discovery and YouTube/Udemy skill-learning search |
| `X_BEARER_TOKEN` | Server / Edge Secret | Official X post lookup and recent hiring-post discovery |
| `EMAIL_WORKER_URL` | Server (Node) | Deployed Cloudflare Email Worker URL (`https://talentkwara-email.<subdomain>.workers.dev`) |
| `EMAIL_WORKER_SECRET` | Server & Worker Secret | Shared bearer secret authenticating `/api/email` requests to the Cloudflare Email Worker |
| `SEND_EMAIL_HOOK_SECRET` | Worker Secret only | Signing secret for the Supabase Send Email Hook; set with Wrangler, never in browser variables |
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

## Cloudflare email and one-time codes

The Worker serves two separate paths: transactional `welcome`, `cv_ready`, and `application_pack` messages use the existing bearer-protected endpoint; `/auth/send-email` accepts signed Supabase Auth events and sends TalentKwara-branded codes through the Cloudflare `EMAIL` binding. Supabase continues to verify codes and manage sessions. The custom hook replaces its default email delivery once enabled.

```sh
npx wrangler login
npx wrangler email sending list
npm run email:types
npm run email:check

# First deployment: put both secret values in a private .dev.vars file
# EMAIL_WORKER_SECRET=<random shared secret; use the same in the Next.js server>
# SEND_EMAIL_HOOK_SECRET=<signing secret from the Supabase hook settings>
npm run email:deploy -- --secrets-file .dev.vars

# To replace the hook secret on an existing Worker:
npx wrangler secret put SEND_EMAIL_HOOK_SECRET
```

The configured sender is `welcome@talentkwara.biztools.com.ng`; its domain must be enabled and verified for Cloudflare Email Sending. Change `EMAIL_FROM` in `wrangler.json` for your own verified sender.

In Supabase **Authentication → Hooks → Send Email**, create an HTTPS hook pointing to `https://<your-worker-host>/auth/send-email`. Generate its signing secret and store that exact value as `SEND_EMAIL_HOOK_SECRET` using the command above. Deploy the Worker before enabling the hook, then request a code from `/login` and verify both inbox delivery and sign-in. Keep Supabase’s Email auth provider enabled. See the [Supabase hook guide](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook).

Set `EMAIL_WORKER_URL` and `EMAIL_WORKER_SECRET` in the Next.js server environment for transactional messages. The Auth hook uses its own signing secret and does not need those Next.js variables. The code-only template contains HTML and plain text, and no Supabase confirmation link. Delivery errors are returned rather than reported as successful sends. Paste buttons read the clipboard only when pressed and offer keyboard instructions if clipboard access is denied.

The project Worker is deployed at `https://talentkwara-email.mansursaidu007.workers.dev`; its health endpoint is responding. Supabase hook activation and an inbox-to-sign-in check are still required to verify live OTP delivery. Deployment alone does not activate the hook. Secrets remain in ignored local files and Cloudflare secret bindings.

## Architecture & Endpoints

```text
src/
├── proxy.ts                     # Next.js 16 SSR Supabase session refresh proxy
├── app/
│   ├── page.tsx                 # Public home linking to dedicated career pages
│   ├── _home/                   # Design tokens, editorial typography & home surface styles
│   ├── app/                     # Full operational workspace (/app)
│   ├── login/                   # Email OTP & password sign-in (/login)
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
| `/`, `/app`, `/login`, `/offline` | `GET` | Public homepage, signed-in cloud Career Desk, Supabase Auth, offline page |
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
| `/share`, `/api/jobs/ingest` | `POST` | Receive system shares or import job URL/text into the review queue |
| `/api/jobs/search`, `/api/jobs/x` | `POST` | Live web (Tavily) and X vacancy lead discovery |

---

## Product Integrity & Safety Rules

- **No fabricated claims:** Profile confirmation is explicit candidate attestation. AI wording suggestions preserve numbers and facts and require individual acceptance.
- **Honest sample labelling:** Seeded jobs are clearly marked illustrative samples and cannot be mistaken for verified live openings. Imported vacancies keep `unknown` availability until verified at the source.
- **Candidate-controlled applications:** TalentKwara prepares tailored CVs, cover letters, and checklists—it never auto-submits applications or messages employers behind the scenes.
- **Network & browser defenses:** External URL imports validate public DNS answers, pin resolved IPs, re-check redirects, and reject private/loopback networks (SSRF protection). State-changing API routes enforce same-origin `Origin`/`Host` checks.

---

## Verification

The latest local checks passed: 55 tests across 14 files, application type checking, Worker type checking, and a production build. The tests cover signed auth events, invalid or expired signatures, email delivery failures, safe share intake, role-target validation, fact-preserving tailoring, and private feed-job snapshots. A disposable guest check also exercises profile confirmation → tailored PDF export and share → review, without signing in. This is not a substitute for testing real inbox delivery after hook activation.

```sh
npm run typecheck
npm test
npm run email:check
npm run build

# Start the server on port 3015 and run the 26-check disposable-workspace smoke suite:
npx next start --hostname 127.0.0.1 -p 3015
TEST_URL=http://127.0.0.1:3015 npm run test:smoke
```

## Docker (standalone Node runner)

The multi-stage Dockerfile builds with Node 24 and runs the standalone Next.js server as the non-root `node` user. Guest SQLite data is written to `/app/data`; mount a volume to keep it across container replacements.

Next.js embeds public Supabase connection values during compilation. Pass the public URL and publishable key as build arguments, then supply server-only credentials at runtime through your deployment environment. Never pass Gemini keys, email secrets, or service-role keys as build arguments.

```sh
docker build \
  --build-arg NEXT_PUBLIC_SITE_URL=https://talentkwara.mtechit.xyz \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here \
  -t talentkwara .
docker run --rm -p 3000:3000 --env-file .env.local \
  -v talentkwara_data:/app/data talentkwara
```

`.dockerignore` excludes environment files, Worker secrets (`.dev.vars`), local databases, design harnesses, and native build projects. Set `COOKIE_SECURE=true` when the app is behind HTTPS. The Cloudflare email Worker is deployed separately from the web container.

The **Docker build** GitHub Actions workflow runs on pushes to `main`, pull requests, and manual dispatch. It runs tests, checks Worker types, builds the image, starts it, and checks its manifest, non-root user, and guest SQLite workspace. Configure repository **Actions variables** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for a cloud-connected image. Without them, the build can still validate the guest application; cloud sign-in will remain unavailable. This workflow builds and checks the image without publishing it to a registry.

## Live public job sources

`/jobs` combines real shared listings with Lever, Ashby and Remotive public API data. It does not fall back to demonstration jobs. Default employer boards are Aleph and Caliza (Lever), plus Farel and M-KOPA (Ashby). Configure `LEVER_JOB_BOARDS` and `ASHBY_JOB_BOARDS` as comma-separated `slug:Company` pairs to change the employer selection. API responses are cached for six hours; each feed reports availability independently. Remote jobs require an explicit Nigeria, Africa/EMEA or worldwide hiring zone; a remote flag by itself is insufficient.

Every imported listing carries its provider icon/name, original URL and last-checked date. Published salary text retains its currency and pay period; missing pay stays undisclosed. Remotive links lead back to Remotive without sign-in, with attribution and the provider's 24-hour delay notice. Feed jobs are available for public browsing and source applications. Saving one for follow-up creates a private account snapshot; it does not publish a shared job or automatically submit an application.

Where a feed supplies only free-text descriptions or tags, detected skill mentions guide tailoring and learning; they are not promoted to explicit employer requirements or used to claim a complete fit score.

Provider icons are hosted locally; provenance is recorded in `public/sources/README.md`. Normalizer tests cover country restrictions, unlisted jobs, salary units and attribution URLs.


## Open-source and third-party credits

TalentKwara builds on existing libraries rather than reimplementing document parsing, PDF rendering, authentication, or webhook verification. Exact installed versions are recorded in `package-lock.json`.

| Code used | Purpose | Upstream license |
| --- | --- | --- |
| [Next.js](https://github.com/vercel/next.js), [React](https://github.com/facebook/react) / React DOM | Application framework and UI | MIT |
| [Supabase JS](https://github.com/supabase/supabase-js), [Supabase SSR](https://github.com/supabase/ssr) | Auth and database clients | MIT |
| [React PDF](https://github.com/diegomura/react-pdf) | Selectable-text CV PDFs | MIT |
| [Mammoth](https://github.com/mwilliamson/mammoth.js) | DOCX extraction | BSD-2-Clause |
| [pdf-parse](https://github.com/mehmet-kozan/pdf-parse) | PDF text extraction | Apache-2.0 |
| [Lucide](https://github.com/lucide-icons/lucide) | Interface icons | ISC |
| [Zod](https://github.com/colinhacks/zod), [Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks) | Data validation and signed webhook verification | MIT |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss), [Vitest](https://github.com/vitest-dev/vitest) | Styling tooling and tests | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript) | Type checking | Apache-2.0 |
| [Wrangler](https://github.com/cloudflare/workers-sdk) | Cloudflare Worker tooling | MIT OR Apache-2.0 |

The homepage micro animations adapt [React Bits Folder Float](https://reactbits.dev/micro/folder-float) and [Status Mark](https://reactbits.dev/micro/status-mark) into SVG/CSS. React Bits uses **MIT + Commons Clause**, a source-available license with additional restrictions; the retained [upstream notice](src/components/REACT_BITS_LICENSE.md) explains them. The original components’ physics and animation packages were not added to the app.

Cormorant Garamond and IBM Plex Sans are loaded through `next/font`; both use the SIL Open Font License. The Kwara State and KWASAA websites were visual references, not copied templates. Job-provider logos and feed data belong to their providers; [asset provenance](public/sources/README.md) is recorded separately from code licensing. Public job feeds use provider APIs rather than claiming scraped or independently verified employer data.

## Current limits and next steps

This is a hackathon prototype with working career flows, not a guarantee of employment. Job availability can change after a feed refresh; users should check the original listing. Employer salary data is shown only when the source supplies it, with currency and pay period preserved. A comprehensive salary benchmark dataset is not included.

Voice input depends on browser support. AI and discovery quality depend on configured providers and the quality of the supplied evidence. Unverified vacancy submissions need review before public publication. Wider use will need sustained moderation, delivery monitoring, accessibility testing with jobseekers, and outcome research with local candidates and employers.

## Keeping this README current

Update the relevant sections whenever a flow, agent, service, setup command, dependency, or deployment requirement changes. Keep implemented behavior separate from planned work, retain third-party credits, and report verification honestly. Do not commit API keys, webhook secrets, CVs, or one-time codes to documentation.
