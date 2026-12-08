import { defineConfig } from 'drizzle-kit';

// The SQL files in supabase/migrations are the source of truth for the database.
// This config only introspects a database built from them to (re)generate the typed schema:
//   DATABASE_URL=postgresql://... npm run db:pull
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/db/schema.ts',
  out: './src/lib/db/_pull',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
