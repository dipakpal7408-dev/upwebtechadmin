-- UP Web Tech
-- Migration 05: Only SUPER_ADMIN may mutate application user profiles/roles.
-- Apply after migrations 01-04. This closes role-escalation through the browser client.

DROP POLICY IF EXISTS users_staff_manage ON public.users;
DROP POLICY IF EXISTS users_super_admin_manage ON public.users;

CREATE POLICY users_super_admin_manage ON public.users
  FOR ALL TO authenticated
  USING (public.current_app_role() = 'SUPER_ADMIN')
  WITH CHECK (public.current_app_role() = 'SUPER_ADMIN');

-- Staff can still read profiles through users_read_self_or_staff.
-- No browser user can promote themselves or another account to staff.
