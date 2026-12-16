-- UP Web Tech
-- Migration 03: Supabase Auth linkage and least-privilege Row Level Security.
-- Apply only after Migration 01. Do NOT apply the demo seed migration in production.
-- All privileged writes must go through trusted server-side code using the service role key.

-- Link application profiles to Supabase Auth identities. Existing demo records remain unlinked.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE;

-- A self-registered client needs a CRM row so client-scoped project policies can work.
-- Phone is optional at sign-up and can be completed later from the client profile.
ALTER TABLE public.clients ALTER COLUMN phone DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_user_id_unique
  ON public.clients(user_id) WHERE user_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  registered_name TEXT;
BEGIN
  registered_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
    split_part(NEW.email, '@', 1)
  );

  INSERT INTO public.users (auth_user_id, email, full_name, role, status)
  VALUES (NEW.id, LOWER(NEW.email), registered_name, 'CLIENT', 'ACTIVE')
  ON CONFLICT (auth_user_id) DO UPDATE
    SET email = EXCLUDED.email,
        updated_at = NOW();

  INSERT INTO public.clients (user_id, company_name, contact_name, email, phone)
  SELECT id, registered_name, registered_name, LOWER(NEW.email), NULL
  FROM public.users
  WHERE auth_user_id = NEW.id
  ON CONFLICT (user_id) WHERE user_id IS NOT NULL DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_upwebtech ON auth.users;
CREATE TRIGGER on_auth_user_created_upwebtech
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_auth_user();

-- Never accept role or status from user-editable auth metadata.
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.users
  WHERE auth_user_id = auth.uid()
    AND status = 'ACTIVE'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_app_profile_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.users
  WHERE auth_user_id = auth.uid()
    AND status = 'ACTIVE'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_app_role() IN ('SUPER_ADMIN', 'ADMIN'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.current_user_is_project_worker(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.project_members pm
    JOIN public.workers w ON w.id = pm.worker_id
    WHERE pm.project_id = target_project_id
      AND w.user_id = public.current_app_profile_id()
  );
$$;

-- Enable RLS on every table containing operational or customer data.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Remove broad legacy policies if this migration is reapplied.
DO $$
DECLARE policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = ANY (ARRAY[
        'users','clients','workers','services','projects','project_members','tasks',
        'milestones','requirements','revisions','files','invoices','payments',
        'expenses','messages','notifications','activity_logs'
      ])
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
  END LOOP;
END $$;

-- Profiles: users can read their own profile; staff can read all. No browser-side role writes.
CREATE POLICY users_read_self_or_staff ON public.users
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_staff());

CREATE POLICY users_staff_manage ON public.users
  FOR ALL TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- Client and worker directory rows are visible only to their owner or staff.
CREATE POLICY clients_read_owner_or_staff ON public.clients
  FOR SELECT TO authenticated
  USING (user_id = public.current_app_profile_id() OR public.is_staff());
CREATE POLICY clients_staff_manage ON public.clients
  FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY workers_read_self_or_staff ON public.workers
  FOR SELECT TO authenticated
  USING (user_id = public.current_app_profile_id() OR public.is_staff());
CREATE POLICY workers_staff_manage ON public.workers
  FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY services_authenticated_read ON public.services
  FOR SELECT TO authenticated USING (status = 'ACTIVE' OR public.is_staff());
CREATE POLICY services_staff_manage ON public.services
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY projects_read_scope ON public.projects
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR client_id IN (SELECT id FROM public.clients WHERE user_id = public.current_app_profile_id())
    OR assigned_worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
    OR public.current_user_is_project_worker(id)
  );
CREATE POLICY projects_staff_manage ON public.projects
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY project_members_read_scope ON public.project_members
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
    OR project_id IN (SELECT p.id FROM public.projects p JOIN public.clients c ON c.id = p.client_id WHERE c.user_id = public.current_app_profile_id())
  );
CREATE POLICY project_members_staff_manage ON public.project_members
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY tasks_read_scope ON public.tasks
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR assigned_worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
    OR project_id IN (
      SELECT p.id FROM public.projects p JOIN public.clients c ON c.id = p.client_id
      WHERE c.user_id = public.current_app_profile_id()
    )
    OR public.current_user_is_project_worker(project_id)
  );
CREATE POLICY tasks_staff_manage ON public.tasks
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY milestones_read_scope ON public.milestones
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR project_id IN (
      SELECT p.id FROM public.projects p JOIN public.clients c ON c.id = p.client_id
      WHERE c.user_id = public.current_app_profile_id()
    )
    OR project_id IN (
      SELECT p.id FROM public.projects p
      WHERE p.assigned_worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
    )
  );
CREATE POLICY milestones_staff_manage ON public.milestones
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY requirements_read_scope ON public.requirements
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR project_id IN (
      SELECT p.id FROM public.projects p JOIN public.clients c ON c.id = p.client_id
      WHERE c.user_id = public.current_app_profile_id()
    )
    OR project_id IN (
      SELECT p.id FROM public.projects p
      WHERE p.assigned_worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
    )
  );
CREATE POLICY requirements_staff_manage ON public.requirements
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY revisions_read_scope ON public.revisions
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR requested_by = public.current_app_profile_id()
    OR project_id IN (
      SELECT p.id FROM public.projects p JOIN public.clients c ON c.id = p.client_id
      WHERE c.user_id = public.current_app_profile_id()
    )
    OR project_id IN (
      SELECT p.id FROM public.projects p
      WHERE p.assigned_worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
    )
  );
CREATE POLICY revisions_staff_manage ON public.revisions
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY files_read_scope ON public.files
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR uploaded_by = public.current_app_profile_id()
    OR (visibility IN ('CLIENT_VISIBLE','PUBLIC') AND project_id IN (
      SELECT p.id FROM public.projects p JOIN public.clients c ON c.id = p.client_id
      WHERE c.user_id = public.current_app_profile_id()
    ))
    OR (visibility IN ('WORKER_VISIBLE','PUBLIC') AND project_id IN (
      SELECT p.id FROM public.projects p
      WHERE p.assigned_worker_id IN (SELECT id FROM public.workers WHERE user_id = public.current_app_profile_id())
    ))
  );
CREATE POLICY files_staff_manage ON public.files
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY invoices_read_owner_or_staff ON public.invoices
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR client_id IN (SELECT id FROM public.clients WHERE user_id = public.current_app_profile_id())
  );
CREATE POLICY invoices_staff_manage ON public.invoices
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Payments are read-only in the client browser. No payment INSERT/UPDATE/DELETE policy exists.
CREATE POLICY payments_read_owner_or_staff ON public.payments
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR invoice_id IN (
      SELECT i.id FROM public.invoices i
      JOIN public.clients c ON c.id = i.client_id
      WHERE c.user_id = public.current_app_profile_id()
    )
  );

CREATE POLICY expenses_staff_only ON public.expenses
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY messages_read_participants_or_staff ON public.messages
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR sender_id = public.current_app_profile_id()
    OR receiver_id = public.current_app_profile_id()
  );
CREATE POLICY messages_insert_sender_only ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = public.current_app_profile_id());
CREATE POLICY messages_staff_manage ON public.messages
  FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY notifications_read_owner_or_staff ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = public.current_app_profile_id() OR public.is_staff());
CREATE POLICY notifications_update_owner ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = public.current_app_profile_id())
  WITH CHECK (user_id = public.current_app_profile_id());
CREATE POLICY notifications_staff_insert ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());

CREATE POLICY activity_logs_staff_read ON public.activity_logs
  FOR SELECT TO authenticated USING (public.is_staff());
CREATE POLICY activity_logs_staff_insert ON public.activity_logs
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());

-- Explicitly keep money movement unavailable from browser-authenticated clients.
REVOKE INSERT, UPDATE, DELETE ON public.payments FROM anon, authenticated;
