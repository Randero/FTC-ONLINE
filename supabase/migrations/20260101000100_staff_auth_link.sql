-- Staff sign in with Supabase Auth. One profile row per auth user.
ALTER TABLE public.users
  ADD CONSTRAINT users_auth_user_id_unique UNIQUE (auth_user_id),
  ADD CONSTRAINT users_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users (id) ON DELETE SET NULL;
