-- UP Web Tech
-- Migration 11: In-app notifications for new project messages.
-- Apply after migrations 01-10. No email/SMS or payment processing is enabled.

CREATE OR REPLACE FUNCTION public.notify_project_message_participants()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  project_title TEXT;
  sender_name TEXT;
BEGIN
  SELECT p.name INTO project_title
  FROM public.projects p WHERE p.id = NEW.project_id;

  SELECT u.full_name INTO sender_name
  FROM public.users u WHERE u.id = NEW.sender_id;

  INSERT INTO public.notifications (
    user_id, title, message, type, related_project_id, is_read
  )
  SELECT DISTINCT participant.user_id,
    'New project message',
    LEFT(COALESCE(sender_name, 'A project participant') || ' · ' ||
      COALESCE(project_title, 'Project') || ': ' || NEW.message, 180),
    'PROJECT_MESSAGE',
    NEW.project_id,
    FALSE
  FROM (
    SELECT c.user_id
    FROM public.projects p
    JOIN public.clients c ON c.id = p.client_id
    WHERE p.id = NEW.project_id AND c.user_id IS NOT NULL
    UNION
    SELECT w.user_id
    FROM public.projects p
    JOIN public.workers w ON w.id = p.assigned_worker_id
    WHERE p.id = NEW.project_id AND w.user_id IS NOT NULL AND w.status = 'ACTIVE'
    UNION
    SELECT w.user_id
    FROM public.project_members pm
    JOIN public.workers w ON w.id = pm.worker_id
    WHERE pm.project_id = NEW.project_id AND w.user_id IS NOT NULL AND w.status = 'ACTIVE'
    UNION
    SELECT u.id
    FROM public.users u
    WHERE u.role IN ('SUPER_ADMIN', 'ADMIN') AND u.status = 'ACTIVE'
  ) AS participant
  WHERE participant.user_id IS NOT NULL
    AND participant.user_id <> NEW.sender_id;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_project_message_participants() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_project_message_participants ON public.messages;
CREATE TRIGGER notify_project_message_participants
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_project_message_participants();

COMMENT ON FUNCTION public.notify_project_message_participants() IS
  'Creates in-app notifications for other client, worker, and staff participants after a project message is sent.';
