-- A Supabase anonymous session also has the authenticated Postgres role.
-- Require a signed-in, permanent administrator even on the private ledger.
alter policy shop_admin_history on shop_internal.runs
  to authenticated
  using (
    (select auth.uid()) is not null
    and (select auth.jwt() ->> 'is_anonymous') = 'false'
    and (select public.is_admin())
  );
