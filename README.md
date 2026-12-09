# ResearchMate AIUB

**Live app** · [researchmate.shanzidemon.com](https://researchmate.shanzidemon.com)

ResearchMate is an independent, mobile-first project that helps AIUB students find teammates for a thesis or research project. Anyone can browse opportunities. Students sign in with a one-time code sent to their `@student.aiub.edu` email to post, ask questions, or apply.

## How it works

- **Explore** — Search in English or Bangla. Filter by academic field, open places, or how well a project fits your skills and weekly availability.
- **Post** — Describe your research idea, the roles you need, your supervisor status, and the application deadline.
- **My Activity** — Follow applications and private questions in one place. When a team accepts an applicant, both sides can see the contact addresses they agreed to share.

Built with Next.js 16, React 19, TypeScript, Supabase Auth, and PostgreSQL 17.

## Run locally

Install Node.js 24 and npm 11. From the project directory, run `npm ci`, then choose a setup below.

### Apple Silicon Mac

```sh
npm run local
```

This starts the app, database, authentication service, and local email inbox. To add sample opportunities, run `npm run local:seed` in a second terminal. Press `Ctrl+C` in the first terminal to stop the stack.

### Docker

With Docker running, start Supabase and display its local connection settings.

```sh
npm exec -- supabase start
npm exec -- supabase status
```

Copy [.env.example](.env.example) to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` to the local API URL and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the local publishable or anon key. Then run `npm run dev`. To stop Supabase, run `npm exec -- supabase stop`.

### Try the local app

Open the [local app](http://127.0.0.1:3000). To try the student flow, sign in with a test address such as `demo@student.aiub.edu`, copy the six-digit code from the [local email inbox](http://127.0.0.1:54324), and complete your profile.

## Testing

| Command | What it checks |
| --- | --- |
| `npm run lint` and `npm run typecheck` | Lint rules and TypeScript types |
| `npm test` | Profile matching, search, deadlines, and sign-in redirects |
| `npm run test:db` | Database permissions and concurrent applications in a disposable PostgreSQL instance |
| `npm run test:e2e` | Browsing, mobile layouts, accessibility, and the student application flow |
| `npm run build` | Production build |

Browser tests expect the app and sample opportunities on the local stack. For the Mac setup, use `npm run local:seed`. For Docker, load [the test data](tests/local-fixtures.sql) with `npm exec -- supabase db query --file tests/local-fixtures.sql`. Install the browsers once with `npm exec -- playwright install chromium firefox webkit`.

## Deployment

1. Sign in with `npm exec -- supabase login`. Replace `PROJECT_REF` with your Supabase project reference and preview the [database migrations](supabase/migrations) with `npm exec -- supabase db push --remote=PROJECT_REF --dry-run`. Run it again without `--dry-run` to apply them.
2. Expose only the `public` schema in the Supabase Data API. Enable the **Before User Created** hook using `public.student_signup`. The student domain allowlist is stored in `rm.allowed_domains`.
3. Enable email sign-in and confirmation. Configure SMTP and set **Site URL** to the live app URL. Use the [sign-up template](supabase/templates/confirmation.html) and [sign-in template](supabase/templates/code.html) with the subjects and six-digit code settings in [supabase/config.toml](supabase/config.toml).
4. In Vercel, select the Next.js preset and Node.js 24. Set the two variables from [.env.example](.env.example) to the hosted Supabase URL and publishable key before deploying.

## License

[MIT License](LICENSE)
