-- UP Web Tech
-- Recovered verbatim from the applied Supabase migration history (20261216170032).
-- This file restores reproducible setup for a fresh environment.

ALTER TABLE public.workers ADD COLUMN IF NOT EXISTS full_name VARCHAR(255) NOT NULL DEFAULT '';

-- Notices
CREATE TABLE IF NOT EXISTS public.notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL CHECK (char_length(btrim(title)) > 0),
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 5000),
  category TEXT NOT NULL DEFAULT 'ANNOUNCEMENT' CHECK (category IN ('ANNOUNCEMENT','SPRINT','MAINTENANCE','PAYMENT','POLICY','URGENT')),
  audience TEXT NOT NULL DEFAULT 'ALL' CHECK (audience IN ('ALL','WORKER','CLIENT')),
  priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL','URGENT')),
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  tags TEXT[] NOT NULL DEFAULT '{}',
  author_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notices TO authenticated;
CREATE POLICY notices_read_audience ON public.notices FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR audience = 'ALL'
    OR (audience = 'WORKER' AND public.current_app_role() = 'WORKER')
    OR (audience = 'CLIENT' AND public.current_app_role() = 'CLIENT')
  );
CREATE POLICY notices_staff_insert ON public.notices FOR INSERT TO authenticated
  WITH CHECK (public.is_staff() AND author_id = public.current_app_profile_id());
CREATE POLICY notices_staff_update ON public.notices FOR UPDATE TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY notices_staff_delete ON public.notices FOR DELETE TO authenticated
  USING (public.is_staff());

-- Sprint time logs
CREATE TABLE IF NOT EXISTS public.sprint_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  duration_minutes INT NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 2000),
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sprint_logs_worker_created ON public.sprint_logs(worker_id, created_at DESC);
ALTER TABLE public.sprint_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sprint_logs FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.sprint_logs TO authenticated;
CREATE POLICY sprint_logs_read_own_or_staff ON public.sprint_logs FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
  );
CREATE POLICY sprint_logs_worker_insert_own ON public.sprint_logs FOR INSERT TO authenticated
  WITH CHECK (
    worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id() AND status = 'ACTIVE')
    AND (task_id IS NULL OR EXISTS (
      SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.assigned_worker_id = sprint_logs.worker_id
    ))
  );
CREATE POLICY sprint_logs_staff_delete ON public.sprint_logs FOR DELETE TO authenticated
  USING (public.is_staff());

-- Activity logging with the actor pinned to the caller.
CREATE OR REPLACE FUNCTION public.log_activity(p_action TEXT, p_entity_type TEXT, p_entity_id UUID, p_description TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor UUID := public.current_app_profile_id();
BEGIN
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  INSERT INTO public.activity_logs (user_id, action, entity_type, entity_id, description)
  VALUES (actor, LEFT(COALESCE(p_action, 'ACTION'), 100), LEFT(COALESCE(p_entity_type, 'General'), 100), p_entity_id, LEFT(COALESCE(p_description, ''), 1000));
END;
$$;
REVOKE ALL ON FUNCTION public.log_activity(TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_activity(TEXT, TEXT, UUID, TEXT) TO authenticated;

-- Clients may approve only their own project, and only while it awaits client review.
CREATE OR REPLACE FUNCTION public.client_approve_project(p_project_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  project_row public.projects%ROWTYPE;
BEGIN
  SELECT p.* INTO project_row
  FROM public.projects p
  JOIN public.clients c ON c.id = p.client_id
  WHERE p.id = p_project_id AND c.user_id = public.current_app_profile_id()
  FOR UPDATE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found';
  END IF;
  IF project_row.status <> 'CLIENT_REVIEW' THEN
    RAISE EXCEPTION 'Approval is available once the project is ready for your review';
  END IF;

  UPDATE public.projects SET status = 'APPROVED', updated_at = NOW() WHERE id = p_project_id;
  INSERT INTO public.activity_logs (user_id, action, entity_type, entity_id, description)
  VALUES (public.current_app_profile_id(), 'CLIENT_APPROVE', 'Project', p_project_id, 'Client approved project deliverable: ' || project_row.name);
END;
$$;
REVOKE ALL ON FUNCTION public.client_approve_project(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_approve_project(UUID) TO authenticated;

-- SUPER_ADMIN links a registered account to a worker profile and grants the WORKER role.
CREATE OR REPLACE FUNCTION public.assign_worker_login(p_worker_id UUID, p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target public.users%ROWTYPE;
BEGIN
  IF public.current_app_role() IS DISTINCT FROM 'SUPER_ADMIN' THEN
    RAISE EXCEPTION 'Only a super admin can link worker logins';
  END IF;

  SELECT * INTO target FROM public.users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND OR target.auth_user_id IS NULL OR target.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Choose an active registered account';
  END IF;
  IF target.role NOT IN ('CLIENT', 'WORKER') THEN
    RAISE EXCEPTION 'Staff accounts cannot be linked as workers';
  END IF;
  IF EXISTS (SELECT 1 FROM public.workers WHERE user_id = p_user_id AND id <> p_worker_id) THEN
    RAISE EXCEPTION 'This account is already linked to another worker';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.workers WHERE id = p_worker_id) THEN
    RAISE EXCEPTION 'Worker not found';
  END IF;

  UPDATE public.workers SET user_id = p_user_id, email = target.email, updated_at = NOW() WHERE id = p_worker_id;
  UPDATE public.users SET role = 'WORKER', updated_at = NOW() WHERE id = p_user_id;

  -- Remove the empty self-signup client record so the account has a single workspace.
  DELETE FROM public.clients c
  WHERE c.user_id = p_user_id
    AND NOT EXISTS (SELECT 1 FROM public.projects p WHERE p.client_id = c.id)
    AND NOT EXISTS (SELECT 1 FROM public.invoices i WHERE i.client_id = c.id)
    AND NOT EXISTS (SELECT 1 FROM public.service_requests s WHERE s.client_id = c.id);

  INSERT INTO public.activity_logs (user_id, action, entity_type, entity_id, description)
  VALUES (public.current_app_profile_id(), 'LINK_WORKER_LOGIN', 'Worker', p_worker_id, 'Linked login ' || target.email || ' to a worker profile');
END;
$$;
REVOKE ALL ON FUNCTION public.assign_worker_login(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_worker_login(UUID, UUID) TO authenticated;
