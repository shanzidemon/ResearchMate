# ResearchMate AIUB

A mobile-first campus noticeboard for **AIUB** students to find partners for thesis or independent research projects. Guests can browse public project summaries, while verified students can publish opportunities, discover profile-fit matches, ask private post-specific questions, apply to join teams, and exchange consented contact emails upon acceptance.

> **Note:** ResearchMate AIUB is an independent student project.

---

## Key Features

- **Verified Student Identity:** Passwordless 6-digit email OTP verification restricted to allowed campus domains (default `student.aiub.edu`), enforced at both the Supabase Auth signup hook and the PostgreSQL data boundary.
- **Structured Opportunity Posts:** Supports **Thesis** and **Research** tracks (*Topic decided* or *Open to ideas*), academic domains and subdomains, team capacity tracking, required roles, skill tags, weekly hour commitment, supervisor status, and `Asia/Dhaka` deadlines.
- **Explainable Profile Fit:** Highlights matching skills and compatible weekly availability (*"Fits my profile"*) without external AI APIs, with full support for English, Bangla, and mixed-language content.
- **Private Q&A & Safe Decisions:** Post-specific 1-on-1 question threads, concurrency-safe application acceptance inside PostgreSQL transactions, and private contact email sharing strictly between accepted teammates.
- **Database-Enforced Privacy:** Private tables live in an unexposed `rm` schema protected by Row-Level Security (RLS) and tightly scoped `public` RPC functions, plus built-in hourly rate limits and post reporting.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Actions), React 19, TypeScript 6
- **Auth & Database:** Supabase Auth (`@supabase/ssr`), PostgreSQL 17 (RLS + transactional RPCs)
- **Typography & UI:** Self-hosted DM Sans, IBM Plex Mono, and Noto Sans Bengali (Fontsource), Lucide Icons
- **Testing:** Node.js test runner (unit + disposable PostgreSQL integration suite), Playwright E2E + Axe accessibility checks

---

## Project Structure

```text
├── app/                  # Next.js App Router pages, layouts, and server actions
├── components/           # UI components (Board, PostForm, Activity, DetailActions, Shell)
├── lib/                  # Domain model, fit matching, types, and Supabase SSR helpers
├── scripts/              # Native macOS arm64 local stack & fixture seed scripts
├── supabase/
│   ├── config.toml       # Local Supabase CLI configuration
│   ├── migrations/       # Ordered PostgreSQL schema, RLS, and RPC migrations
│   └── templates/        # 6-digit OTP verification email HTML template
├── tests/                # Unit tests, PostgreSQL integration tests, and Playwright E2E specs
└── proxy.ts              # Next.js request proxy for SSR session refresh & cache headers
```

---

## Getting Started

### Prerequisites

- **Node.js** `24.x` (`.nvmrc` pins `24.23.0`)
- **npm** `11.x`

### Option A: Native Local Stack (macOS Apple Silicon — No Docker Required)

On Apple Silicon (`darwin-arm64`), the repository includes a self-contained local runner that downloads checksum-pinned Supabase Auth, PostgREST, and Mailpit binaries into `.local/` and manages an embedded PostgreSQL 17 instance:

```sh
nvm install
nvm use
npm ci
npm run local
```

- **Web App:** http://127.0.0.1:3000
- **Local Verification Inbox (Mailpit):** http://127.0.0.1:54324

To sign in locally, enter any `@student.aiub.edu` address, open Mailpit at `http://127.0.0.1:54324` to copy the 6-digit OTP code, and complete your profile. Press `Ctrl+C` to stop all local services.

*(Optional)* To load sample opportunities into a disposable local stack:

```sh
npm run local:seed
```

### Option B: Docker + Supabase CLI (Cross-Platform)

On Linux, Windows, or Intel macOS with Docker running:

```sh
npm ci
npm exec -- supabase start
npm exec -- supabase status
cp .env.example .env.local
```

Update `.env.local` with the local API URL and publishable (`anon`) key printed by `supabase status`, then start Next.js:

```sh
npm run dev
```

- **Web App:** http://localhost:3000
- **Local Verification Inbox:** http://localhost:54324
- **Stop Services:** `npm exec -- supabase stop`

---

## Environment Variables

The Next.js app only requires two public variables (see `.env.example`). All mutations execute with the authenticated student's session—no service-role key is exposed to or required by the web server.

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project API URL (or `http://127.0.0.1:54321` locally) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable / `anon` key |

---

## Hosted Deployment (Supabase + Vercel)

1. **Database Migrations:** Push the ordered migrations in `supabase/migrations/` to your hosted Supabase project:
   ```sh
   npm exec -- supabase login
   npm exec -- supabase db push --remote=PROJECT_REF --dry-run
   npm exec -- supabase db push --remote=PROJECT_REF
   ```
2. **Data API Exposure:** Keep `rm` **unexposed** in Supabase Data API settings; expose only `public`.
3. **Allowed Student Domains:** `rm.allowed_domains` is seeded with `student.aiub.edu`. Adjust rows in `rm.allowed_domains` if additional campus domains are needed.
4. **Auth & Signup Hook:**
   - Enable Email OTP sign-in (6-digit OTP, 600s expiry, 60s resend interval) and disable anonymous/unused providers.
   - Copy `supabase/templates/code.html` into **Confirm signup** and **Magic link** email templates.
   - Enable **Authentication → Hooks → Before User Created → Postgres → `public.student_signup`**.
   - Configure custom SMTP and set **Site URL** to your exact production HTTPS origin.
5. **Vercel:** Import the repository with the Next.js preset, set **Node.js Version** to `24.x`, configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and deploy.

### Moderation

Signed-in students can report inappropriate posts. Project operators can inspect reports and hide a post via the Supabase SQL Editor:

```sql
select r.post_id, p.title, r.reason, r.created_at
from rm.reports r
join rm.posts p on p.id = r.post_id
order by r.created_at desc;

update rm.posts
set hidden = true, updated_at = now()
where id = 'REVIEWED-POST-UUID';
```

---

## Verification & Testing

```sh
npm run lint        # ESLint (zero warnings allowed)
npm run typecheck   # Next.js route typegen + TypeScript strict check
npm test            # Unit tests (fit matching, Bangla search, deadlines, mailto encoding)
npm run test:db     # Disposable PostgreSQL 17 integration & concurrency tests
npm run build       # Production Next.js build
```

For end-to-end Playwright browser tests (run only against a dedicated local development stack):

```sh
npm exec -- playwright install chromium firefox webkit
npm run test:e2e
```

---

## License

Released under the [MIT License](LICENSE).
