-- UP Web Tech
-- Migration 07: Secure atomic project-to-worker assignment.
-- Apply after migrations 01-06. This does not enable payments.

CREATE OR REPLACE FUNCTION public.assign_project_worker(
  target_project_id UUID,
  target_worker_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  previous_worker_id UUID;
BEGIN
  IF COALESCE(public.current_app_role()::TEXT, '') NOT IN ('SUPER_ADMIN', 'ADMIN') THEN
    RAISE EXCEPTION 'Only staff can assign project workers';
  END IF;

  SELECT assigned_worker_id INTO previous_worker_id
  FROM public.projects WHERE id = target_project_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found';
  END IF;

  IF target_worker_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.workers
    WHERE id = target_worker_id AND status = 'ACTIVE' AND user_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Choose an active worker with a linked login account';
  END IF;

  UPDATE public.projects
  SET assigned_worker_id = target_worker_id, updated_at = NOW()
  WHERE id = target_project_id;

  IF previous_worker_id IS NOT NULL AND previous_worker_id IS DISTINCT FROM target_worker_id THEN
    DELETE FROM public.project_members
    WHERE project_id = target_project_id AND worker_id = previous_worker_id;
  END IF;

  IF target_worker_id IS NOT NULL THEN
    INSERT INTO public.project_members (project_id, worker_id, role)
    VALUES (target_project_id, target_worker_id, 'Assigned Worker')
    ON CONFLICT (project_id, worker_id) DO UPDATE SET role = EXCLUDED.role;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_project_worker(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_project_worker(UUID, UUID) TO authenticated;
