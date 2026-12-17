-- UP Web Tech
-- Migration 14: restrict helper SECURITY DEFINER RPCs to signed-in callers.
-- These helpers are used by RLS policies and trusted trigger/function paths;
-- anonymous API clients do not need to invoke them directly.
-- Payment processing remains disabled.

REVOKE EXECUTE ON FUNCTION public.current_app_profile_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_app_profile_id() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.current_app_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_app_role() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.current_user_is_project_worker(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_is_project_worker(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

-- Auth signup trigger only; never expose this trigger function as an RPC.
REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
