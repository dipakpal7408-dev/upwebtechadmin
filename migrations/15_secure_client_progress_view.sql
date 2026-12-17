-- UP Web Tech
-- Migration 15: make client task progress view invoker-secured.
-- The narrowly-scoped SECURITY DEFINER function returns only client-safe
-- progress fields and always filters against the caller's verified profile.
-- No payment functionality is enabled.

CREATE OR REPLACE FUNCTION public.get_client_task_progress()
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

REVOKE ALL ON FUNCTION public.get_client_task_progress() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_client_task_progress() TO authenticated;

CREATE OR REPLACE VIEW public.client_task_progress
WITH (security_barrier = true, security_invoker = true)
AS
SELECT id, project_id, title::VARCHAR(255) AS title, status, updated_at, completed_at
FROM public.get_client_task_progress();

REVOKE ALL ON public.client_task_progress FROM PUBLIC, anon;
GRANT SELECT ON public.client_task_progress TO authenticated;

COMMENT ON FUNCTION public.get_client_task_progress() IS
  'Returns only safe task progress for the authenticated active client profile; no worker notes, submission URLs, or review feedback.';
COMMENT ON VIEW public.client_task_progress IS
  'Invoker-secured client-safe project task progress view.';
