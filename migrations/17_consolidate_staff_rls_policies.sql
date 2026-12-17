-- UP Web Tech
-- Migration 17: consolidate permissive RLS policies without changing access intent.
-- Staff SELECT access remains in the existing read-scope policies.
-- Staff writes are split by command so ALL policies do not overlap SELECT policies.
-- Worker task updates retain their restricted status transitions.
-- Payments remain locked; this migration does not alter payment tables or flows.

-- Clients
DROP POLICY IF EXISTS clients_staff_manage ON public.clients;
CREATE POLICY clients_staff_insert ON public.clients FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY clients_staff_update ON public.clients FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY clients_staff_delete ON public.clients FOR DELETE TO authenticated USING (public.is_staff());

-- Files
DROP POLICY IF EXISTS files_staff_manage ON public.files;
CREATE POLICY files_staff_insert ON public.files FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY files_staff_update ON public.files FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY files_staff_delete ON public.files FOR DELETE TO authenticated USING (public.is_staff());

-- Invoices
DROP POLICY IF EXISTS invoices_staff_manage ON public.invoices;
CREATE POLICY invoices_staff_insert ON public.invoices FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY invoices_staff_update ON public.invoices FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY invoices_staff_delete ON public.invoices FOR DELETE TO authenticated USING (public.is_staff());

-- Milestones
DROP POLICY IF EXISTS milestones_staff_manage ON public.milestones;
CREATE POLICY milestones_staff_insert ON public.milestones FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY milestones_staff_update ON public.milestones FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY milestones_staff_delete ON public.milestones FOR DELETE TO authenticated USING (public.is_staff());

-- Project membership
DROP POLICY IF EXISTS project_members_staff_manage ON public.project_members;
CREATE POLICY project_members_staff_insert ON public.project_members FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY project_members_staff_update ON public.project_members FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY project_members_staff_delete ON public.project_members FOR DELETE TO authenticated USING (public.is_staff());

-- Projects
DROP POLICY IF EXISTS projects_staff_manage ON public.projects;
CREATE POLICY projects_staff_insert ON public.projects FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY projects_staff_update ON public.projects FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY projects_staff_delete ON public.projects FOR DELETE TO authenticated USING (public.is_staff());

-- Requirements
DROP POLICY IF EXISTS requirements_staff_manage ON public.requirements;
CREATE POLICY requirements_staff_insert ON public.requirements FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY requirements_staff_update ON public.requirements FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY requirements_staff_delete ON public.requirements FOR DELETE TO authenticated USING (public.is_staff());

-- Revisions
DROP POLICY IF EXISTS revisions_staff_manage ON public.revisions;
CREATE POLICY revisions_staff_insert ON public.revisions FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY revisions_staff_update ON public.revisions FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY revisions_staff_delete ON public.revisions FOR DELETE TO authenticated USING (public.is_staff());

-- Services
DROP POLICY IF EXISTS services_staff_manage ON public.services;
CREATE POLICY services_staff_insert ON public.services FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY services_staff_update ON public.services FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY services_staff_delete ON public.services FOR DELETE TO authenticated USING (public.is_staff());

-- Tasks: combine staff and worker UPDATE access in one policy to preserve
-- worker-only status transitions while avoiding overlapping UPDATE policies.
DROP POLICY IF EXISTS tasks_staff_manage ON public.tasks;
DROP POLICY IF EXISTS tasks_worker_update_own ON public.tasks;
CREATE POLICY tasks_staff_insert ON public.tasks FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY tasks_staff_or_assigned_worker_update ON public.tasks
FOR UPDATE TO authenticated
USING (
  public.is_staff()
  OR assigned_worker_id IN (
    SELECT w.id FROM public.workers AS w
    WHERE w.user_id = public.current_app_profile_id()
      AND w.status = 'ACTIVE'
  )
)
WITH CHECK (
  public.is_staff()
  OR (
    assigned_worker_id IN (
      SELECT w.id FROM public.workers AS w
      WHERE w.user_id = public.current_app_profile_id()
        AND w.status = 'ACTIVE'
    )
    AND status = ANY (ARRAY[
      'IN_PROGRESS'::public.task_status,
      'BLOCKED'::public.task_status,
      'IN_REVIEW'::public.task_status
    ])
  )
);
CREATE POLICY tasks_staff_delete ON public.tasks FOR DELETE TO authenticated USING (public.is_staff());

-- Users: keep SELECT in users_read_self_or_staff; only SUPER_ADMIN may write.
DROP POLICY IF EXISTS users_super_admin_manage ON public.users;
CREATE POLICY users_super_admin_insert ON public.users FOR INSERT TO authenticated WITH CHECK (public.current_app_role() = 'SUPER_ADMIN'::public.user_role);
CREATE POLICY users_super_admin_update ON public.users FOR UPDATE TO authenticated
USING (public.current_app_role() = 'SUPER_ADMIN'::public.user_role)
WITH CHECK (public.current_app_role() = 'SUPER_ADMIN'::public.user_role);
CREATE POLICY users_super_admin_delete ON public.users FOR DELETE TO authenticated
USING (public.current_app_role() = 'SUPER_ADMIN'::public.user_role);

-- Workers
DROP POLICY IF EXISTS workers_staff_manage ON public.workers;
CREATE POLICY workers_staff_insert ON public.workers FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY workers_staff_update ON public.workers FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY workers_staff_delete ON public.workers FOR DELETE TO authenticated USING (public.is_staff());

-- Avoid per-row evaluation of auth.uid() in the users self-read policy.
DROP POLICY IF EXISTS users_read_self_or_staff ON public.users;
CREATE POLICY users_read_self_or_staff ON public.users
FOR SELECT TO authenticated
USING ((auth_user_id = (SELECT auth.uid())) OR public.is_staff());
