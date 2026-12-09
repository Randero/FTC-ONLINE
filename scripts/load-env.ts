import { existsSync } from 'node:fs';

/**
 * Reads .env.local (then .env) when present, so `npm run migrate` and `npm run seed` work on a developer's machine.
 * Values already in the environment win, and on CI or Vercel the files do not exist, which is fine.
 */
export function loadEnv(): void {
  for (const file of ['.env.local', '.env']) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
  // a Supabase connection string is copied with the password in [brackets]; they are never part of the password
  if (process.env.DATABASE_URL) {
    process.env.DATABASE_URL = process.env.DATABASE_URL.replace(/:\[([^\]]*)\]@/, ':$1@');
  }
}
