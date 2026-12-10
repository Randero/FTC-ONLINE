-- Alerts between staff. Each alert is one row per person it is for: it shows in the bell and, when the person allows it
-- and the mail server is set up, is also sent by email. Each person controls their own alerts (notification_preferences).

create table if not exists public.notifications (
  id bigserial primary key,
  school_id bigint not null references public.schools (id),
  user_id bigint not null references public.users (id) on delete cascade,
  sender_id bigint references public.users (id) on delete set null,
  kind varchar(40) not null,
  priority varchar(10) not null default 'normal',
  title varchar(200) not null,
  body text,
  href varchar(300),
  patient_id bigint references public.patients (id) on delete set null,
  read_at timestamptz,
  email_status varchar(12),
  email_error text,
  created_at timestamptz not null default now(),
  constraint notifications_priority_check check (priority in ('normal', 'urgent'))
);

create index if not exists notifications_user_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);

create table if not exists public.notification_preferences (
  user_id bigint primary key references public.users (id) on delete cascade,
  email_enabled boolean not null default true,
  muted_until timestamptz,
  quiet_enabled boolean not null default false,
  quiet_start varchar(5) not null default '20:00',
  quiet_end varchar(5) not null default '07:00',
  urgent_bypass boolean not null default true,
  muted_app text[] not null default '{}',
  muted_email text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
revoke all on public.notifications, public.notification_preferences from anon, authenticated;
revoke all on sequence public.notifications_id_seq from anon, authenticated;
