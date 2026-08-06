drop policy if exists app_users_insert_own on public.app_users;
drop policy if exists app_users_update_own on public.app_users;

create policy app_users_update_admin
on public.app_users
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());
