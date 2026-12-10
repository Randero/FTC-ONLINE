import 'server-only';
import { z } from 'zod';

/** A setting that may be left empty in the environment: "" counts as not set. */
const blank = <T extends z.ZodType<string>>(inner: T) => z.preprocess((v) => (v === '' ? undefined : v), inner.optional());

/** Server-side settings, validated once. A missing value fails loudly here instead of deep inside a page. */
const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is not set'),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_STORAGE_BUCKET: z.string().default('clinic'),
  CLINIC_TIMEZONE: z.string().default('Africa/Lagos'),
  NEXT_PUBLIC_APP_URL: z.url().default('http://localhost:3000'),
  // Outgoing mail for staff alerts. All optional: without SMTP_HOST the alerts still show in the bell, just no email.
  SMTP_HOST: blank(z.string()),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  SMTP_USER: blank(z.string()),
  SMTP_PASSWORD: blank(z.string()),
  SMTP_FROM: blank(z.string()),
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function env(): ServerEnv {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Invalid environment settings: ${problems}`);
    }
    cached = parsed.data;
  }
  return cached;
}
