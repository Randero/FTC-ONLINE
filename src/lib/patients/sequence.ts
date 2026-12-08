import 'server-only';
import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { sequences } from '@/lib/db/schema';
import { formatSequence } from '@/lib/domain/patients/rules';

// any drizzle transaction or database handle
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Tx = Pick<PgDatabase<PgQueryResultHKT, any>, 'insert'>;

/**
 * The next gap-free number for a school ("CLN-00042"). One atomic statement, so two people registering at the same
 * moment can never get the same number (the PHP version locked the row; Postgres does it in the upsert itself).
 */
export async function nextSequence(tx: Tx, schoolId: number, name: string, prefix: string, pad = 5): Promise<string> {
  const [row] = await tx
    .insert(sequences)
    .values({ schoolId, name, value: 1 })
    .onConflictDoUpdate({ target: [sequences.schoolId, sequences.name], set: { value: sql`${sequences.value} + 1` } })
    .returning({ value: sequences.value });
  return formatSequence(prefix, row!.value, pad);
}
