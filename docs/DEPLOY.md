# Deploying

The app runs on Vercel (functions in Frankfurt, `fra1`, next to the Supabase database in eu-central-1).
Live address: https://ftc-online.vercel.app (Vercel project `ai-cyber/ftc-online`).

## Settings Vercel needs (Production)

| Name | What it is | Secret |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | no |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the publishable key (`sb_publishable_…`) | no |
| `SUPABASE_SERVICE_ROLE_KEY` | the secret key (`sb_secret_…`), server only | **yes** |
| `DATABASE_URL` | Transaction pooler, port 6543, no `[ ]` around the password | **yes** |
| `SUPABASE_STORAGE_BUCKET` | storage bucket name (`clinic`) | no |
| `CLINIC_TIMEZONE` | e.g. `Africa/Lagos` | no |
| `NEXT_PUBLIC_APP_URL` | the live address, no trailing slash | no |
| `NEXT_PUBLIC_TRAINING` | `true` shows a training notice; set `false` for real use | no |

Change one in the Vercel dashboard (Project, Settings, Environment Variables) or with
`vercel env add NAME production`. A change only takes effect on the next deploy.

## Deploy from this computer

```powershell
npx vercel@latest login        # once; approve the link in the browser
npx vercel@latest deploy --prod --yes
```

`vercel.json` pins the region. `.vercel/` and `.env.local` are git-ignored and never uploaded.

## Database changes

Run `npm run migrate` from this computer (it reads `.env.local`) **before** deploying code that needs a new migration.
Migrations in `supabase/migrations/` are applied once each and recorded in `public.app_migrations`.

## First-time setup of a new database

```powershell
npm run migrate
npm run seed                   # CLINIC_PRESET=clinic for a general clinic; default is a school
# one staff account at a time (set USER_EMAIL, USER_NAME, USER_ROLE, USER_PASSWORD first)
npm run create-user
```

## Deploy on every push (not connected yet)

Vercel could not reach the GitHub repository (the Vercel GitHub app is not installed for the `Randero` account).
To connect: install the Vercel app on that GitHub account (it works for private repositories too), then in the
Vercel project open Settings, Git, and connect `Randero/FTC-ONLINE`. Until then, deploy with the command above.

## After deploying

- Open the live address, check the sign-in page shows the right name.
- Replace the practice passwords of the first accounts. The app forces a change on first sign-in unless the account
  was created with `USER_KEEP_PASSWORD=1`.
- Keep the GitHub repository private.
