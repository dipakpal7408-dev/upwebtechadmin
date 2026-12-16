-- UP Web Tech
-- Migration 10: Project messaging with participant-scoped access.
-- Apply after migrations 01-09. No payment functionality is enabled.

CREATE OR REPLACE FUNCTION public.can_access_project_conversation(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.projects p
      JOIN public.clients c ON c.id = p.client_id
      WHERE p.id = target_project_id
        AND c.user_id = public.current_app_profile_id()
    )
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      JOIN public.workers w ON w.id = t.assigned_worker_id
      WHERE t.project_id = target_project_id
        AND w.user_id = public.current_app_profile_id()
        AND w.status = 'ACTIVE'
    )
    OR EXISTS (
      SELECT 1 FROM public.projects p
      JOIN public.workers w ON w.id = p.assigned_worker_id
      WHERE p.id = target_project_id
        AND w.user_id = public.current_app_profile_id()
        AND w.status = 'ACTIVE'
    )
    OR public.current_user_is_project_worker(target_project_id),
    FALSE
  );
$$;

REVOKE ALL ON FUNCTION public.can_access_project_conversation(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_project_conversation(UUID) TO authenticated;

DROP POLICY IF EXISTS messages_read_participants_or_staff ON public.messages;
CREATE POLICY messages_read_participants_or_staff ON public.messages
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR (
      project_id IS NOT NULL
      AND public.can_access_project_conversation(project_id)
    )
  );

DROP POLICY IF EXISTS messages_insert_sender_only ON public.messages;
CREATE POLICY messages_insert_sender_only ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = public.current_app_profile_id()
    AND project_id IS NOT NULL
    AND public.can_access_project_conversation(project_id)
    AND char_length(BTRIM(message)) BETWEEN 1 AND 5000
    AND (
      receiver_id IS NULL
      OR receiver_id IN (
        SELECT c.user_id
        FROM public.projects p
        JOIN public.clients c ON c.id = p.client_id
        WHERE p.id = project_id AND c.user_id IS NOT NULL
        UNION
        SELECT w.user_id
        FROM public.projects p
        JOIN public.workers w ON w.id = p.assigned_worker_id
        WHERE p.id = project_id AND w.user_id IS NOT NULL
        UNION
        SELECT u.id FROM public.users u
        WHERE u.role IN ('SUPER_ADMIN', 'ADMIN') AND u.status = 'ACTIVE'
      )
    )
  );

DROP POLICY IF EXISTS messages_staff_manage ON public.messages;
CREATE POLICY messages_staff_manage ON public.messages
  FOR UPDATE TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT UPDATE ON public.messages TO authenticated;

COMMENT ON FUNCTION public.can_access_project_conversation(UUID) IS
  'Allows staff, the owning client, and assigned active project workers to access project conversations.';
