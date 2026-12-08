# School Clinic Online

TypeScript rebuild of the School Clinic Management System: **Next.js + Tailwind + Supabase, deployed on Vercel**. No PHP.

The working PHP system (repository `FTC`, git tag `local-php-v1`) is the specification. Read in this order:

1. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): decisions, folder layout, phases
2. [`docs/PARITY.md`](docs/PARITY.md): every screen of the PHP system, ticked off as it is rebuilt
3. [`docs/DOMAIN-RULES.md`](docs/DOMAIN-RULES.md): the business rules that are ported first, with tests

## Develop
```bash
npm install
cp .env.example .env.local      # fill in your Supabase values
npm run dev                     # http://localhost:3000
npm run typecheck && npm run lint && npm test && npm run build
```

## Rules of the repository
- Never commit secrets: `.env*` is ignored (only `.env.example` is tracked).
- The browser never touches the database. Supabase's data API is closed (row level security, no policies); the server checks permissions in every page, action and route.
- Every change is a commit; `main` must always pass typecheck, lint, tests and build.
