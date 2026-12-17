-- UP Web Tech
-- Migration 16: keep the client-safe progress RPC outside the exposed public API schema.
-- The view remains invoker-secured; authenticated users can use the private function
-- only through the view. No payment functionality is enabled.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.get_client_task_progress()
RETURNS TABLE (
  id UUID,
  project_id UUID,
  title TEXT,
  status public.task_status,
  updated_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    t.id,
    t.project_id,
    t.title,
    t.status,
    t.updated_at,
    CASE WHEN t.status = 'DONE' THEN t.completed_at ELSE NULL END
  FROM public.tasks AS t
  WHERE EXISTS (
    SELECT 1
    FROM public.projects AS p
    JOIN public.clients AS c ON c.id = p.client_id
    WHERE p.id = t.project_id
      AND c.user_id = public.current_app_profile_id()
      AND c.status = 'ACTIVE'
  )
$function$;

REVOKE ALL ON FUNCTION private.get_client_task_progress() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_client_task_progress() TO authenticated;

CREATE OR REPLACE VIEW public.client_task_progress
WITH (security_barrier = true, security_invoker = true)
AS
SELECT id, project_id, title::VARCHAR(255) AS title, status, updated_at, completed_at
FROM private.get_client_task_progress();

REVOKE ALL ON public.client_task_progress FROM PUBLIC, anon;
GRANT SELECT ON public.client_task_progress TO authenticated;

DROP FUNCTION IF EXISTS public.get_client_task_progress();

COMMENT ON FUNCTION private.get_client_task_progress() IS
  'Private client-safe progress source. Returns only the active authenticated client profile project task progress.';
