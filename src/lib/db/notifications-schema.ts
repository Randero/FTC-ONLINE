/** Tables added after the first rebuild (see supabase/migrations/…_staff_notifications.sql). */
import { bigint, bigserial, boolean, index, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const notifications = pgTable(
  'notifications',
  {
    id: bigserial({ mode: 'number' }).primaryKey().notNull(),
    schoolId: bigint('school_id', { mode: 'number' }).notNull(),
    userId: bigint('user_id', { mode: 'number' }).notNull(),
    senderId: bigint('sender_id', { mode: 'number' }),
    kind: varchar({ length: 40 }).notNull(),
    priority: varchar({ length: 10 }).default('normal').notNull(),
    title: varchar({ length: 200 }).notNull(),
    body: text(),
    href: varchar({ length: 300 }),
    patientId: bigint('patient_id', { mode: 'number' }),
    readAt: timestamp('read_at', { withTimezone: true, mode: 'string' }),
    emailStatus: varchar('email_status', { length: 12 }),
    emailError: text('email_error'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (t) => [index('notifications_user_created_idx').on(t.userId, t.createdAt)],
);

export const notificationPreferences = pgTable('notification_preferences', {
  userId: bigint('user_id', { mode: 'number' }).primaryKey().notNull(),
  emailEnabled: boolean('email_enabled').default(true).notNull(),
  mutedUntil: timestamp('muted_until', { withTimezone: true, mode: 'string' }),
  quietEnabled: boolean('quiet_enabled').default(false).notNull(),
  quietStart: varchar('quiet_start', { length: 5 }).default('20:00').notNull(),
  quietEnd: varchar('quiet_end', { length: 5 }).default('07:00').notNull(),
  urgentBypass: boolean('urgent_bypass').default(true).notNull(),
  mutedApp: text('muted_app').array().default(sql`'{}'::text[]`).notNull(),
  mutedEmail: text('muted_email').array().default(sql`'{}'::text[]`).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});
