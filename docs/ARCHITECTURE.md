# School Clinic Online: architecture

A TypeScript rebuild of the working PHP clinic system (git tag `local-php-v1` in the FTC repository, which is the specification).
Same screens, same rules, same permissions. Different engine: it runs on **Vercel** and stores everything in **Supabase**, with no PHP.

```
browser --https--> Vercel (Next.js: pages, server actions, route handlers) --> Supabase Postgres (Drizzle, server only)
                                  |                                       --> Supabase Auth     (staff sign-in, sessions)
                                  |                                       --> Supabase Storage  (logos, photos, documents, exports)
GitHub (push to main) ----------- automatic deploy
```

## Decisions

| Area | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js 16** (App Router), React 19, **TypeScript strict** | Vercel runs it natively; server components and server actions keep data access on the server |
| Styling | **Tailwind CSS 4**, tokens ported from the Fusaha design (brand blue, dark mode default, Plus Jakarta Sans, Bricolage Grotesque, Fraunces for the school name) | Same look as the PHP system |
| Database | **Supabase Postgres**. SQL migrations in `supabase/migrations` are the source of truth. Typed access with **Drizzle ORM** from the server only | The schema is the PHP system's schema, generated from its migrations (71 tables) |
| Data API | **Closed.** Row level security is on for every table with no policies, and `anon` / `authenticated` have no privileges | Health records must never be readable through Supabase's public API. Only the server reaches the data, and it checks permissions itself |
| Sign-in | **Supabase Auth** (e-mail and password) through `@supabase/ssr`; `public.users.auth_user_id` links to the staff profile (role, status, lock-out, assigned class and house) | Passwords are never stored by us |
| Authorization | `requirePermission("patients.view")` in every page, server action and route handler; 52 permission keys and 9 roles exactly as in the PHP system; super admin bypass; restricted visit categories | Same model as the PHP gates |
| Validation | **Zod** at every boundary (forms, actions, route handlers) | One schema gives types and errors |
| Forms | react-hook-form + Zod | |
| Files | Supabase Storage, private bucket; every file is served through an authenticated route handler. Logos through a public handler | Same rule as PHP: photos need sign-in |
| PDF / Excel / QR | `@react-pdf/renderer`, `exceljs`, `qrcode`, all server side | Work inside Vercel functions |
| Verification QR | `/verify/[code]`, public, no medical details; same fingerprint rules as PHP | Parity |
| Audit | `audit.record()` for every view, change, print and export; table is append-only | Parity (NDPA) |
| Time | Stored as `timestamptz` (UTC), shown in `Africa/Lagos` | Vercel and Supabase run in UTC |
| Tests | **Vitest** for domain rules and server logic against a real local Postgres built from the migrations; **Playwright** for end-to-end flows; typecheck, lint and build in GitHub Actions | The rules (allergy checks, FEFO, vital ranges, restricted access) must never regress |
| Deploy | Vercel from GitHub; environment variables in the Vercel dashboard; Vercel Cron for reminders and follow-ups | |

## What does not carry over (and what replaces it)
| PHP system | Online system |
| --- | --- |
| In-app database backup and guided restore | Supabase daily backups and point-in-time recovery, plus an "Export data" action (JSON per table, zipped) for the super admin. A restore online is done in the Supabase dashboard, never from the website |
| Windows launcher, WAMP, start-up scripts | Not needed |
| Training mode (practice copy) | A second Supabase project and Vercel preview deployment with `NEXT_PUBLIC_TRAINING=true` |
| Task Scheduler backup | Vercel Cron |

## Folder layout
```
src/app/                 routes (App Router): (auth)/login, (app)/..., verify/[code], api/...
src/components/          ui primitives and shared pieces (cards, tables, badges, patient chip, charts)
src/lib/db/              Drizzle client and generated schema
src/lib/auth/            session, permissions, lock-out, idle timeout
src/lib/supabase/        server, browser and admin clients
src/lib/domain/          pure business rules (vitals, prescription safety, stock, numbering, reports): no I/O, fully tested
src/lib/audit.ts         audit trail
supabase/migrations/     SQL migrations (source of truth)
supabase/seed/           reference data exported from the PHP system (ICD-10, vaccines, lab tests, drugs, ...)
docs/                    this file, PARITY.md, DOMAIN-RULES.md, parity/*.json (the specification, as data)
tests/                   unit and integration tests; e2e/ for Playwright
```

## Working method
1. **Specification as data.** `docs/parity/` holds the PHP system's routes, permissions, lists and defaults, and `supabase/seed/` its reference data. Nothing is retyped from memory.
2. **Vertical slices.** One module at a time: schema check, domain rules with tests, server actions, pages, permission checks, audit, e2e test. A route in `docs/PARITY.md` is ticked only when all of that is done.
3. **Rules first.** The rules listed in `docs/DOMAIN-RULES.md` are written as pure functions with tests that reproduce the PHP system's behaviour before any screen uses them.
4. **Security first.** No table is reachable by the browser. No secret reaches the client (`server-only` guards). Every mutation checks permission, validates input and writes the audit trail.
5. **Safe to change.** Every change is a commit on a branch, merged to `main` only when typecheck, lint, tests and build pass. Vercel previews every branch.

## Phases
| Phase | Content | Who |
| --- | --- | --- |
| 0 Foundation | Repo, tooling, design system, layout and navigation, Supabase and Drizzle clients, auth and permissions, audit, settings, test harness, CI | lead chat |
| 1 Core | Patients, guardians, consents, documents, import; visits and queue; triage and vitals; consultation; excuse slips, incidents, parent contact | lead chat |
| 2 Clinical services | Pharmacy and prescriptions; laboratory; sick bay; referrals; emergencies; immunisations | can run in parallel chats, one module each |
| 3 Reporting | The 11 reports, PDF, Excel, print, QR verification, dashboards, search, alerts | parallel |
| 4 Administration | Staff, roles, settings, master lists, audit viewer, privacy, roster, export | parallel |
| 5 Hardening | Security review, performance, accessibility, data import from the PHP system, training environment, go-live checklist | lead chat |

Parallel chats each own separate folders (`src/app/(app)/<module>`, `src/lib/domain/<module>`, `tests/<module>`). Shared files (schema, navigation, permissions) are changed only by the lead chat, so branches never collide.

## Go-live prerequisites (accounts the owner creates)
GitHub private repository, Supabase project (Pro plan; region approved by the data protection officer), Vercel project linked to the repository. Details in `docs/DEPLOY.md` once Phase 0 is finished.
