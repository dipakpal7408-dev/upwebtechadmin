-- UP Web Tech
-- Migration 08: Worker task execution and admin review workflow.
-- Apply after migrations 01-07. No payment functionality is enabled.

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS worker_notes TEXT,
  ADD COLUMN IF NOT EXISTS submission_url TEXT,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_feedback TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE public.tasks
  DROP CONSTRAINT IF EXISTS tasks_worker_notes_length_check,
  ADD CONSTRAINT tasks_worker_notes_length_check
    CHECK (worker_notes IS NULL OR char_length(worker_notes) <= 10000),
  DROP CONSTRAINT IF EXISTS tasks_review_feedback_length_check,
  ADD CONSTRAINT tasks_review_feedback_length_check
    CHECK (review_feedback IS NULL OR char_length(review_feedback) <= 10000),
  DROP CONSTRAINT IF EXISTS tasks_submission_url_length_check,
  ADD CONSTRAINT tasks_submission_url_length_check
    CHECK (submission_url IS NULL OR char_length(submission_url) <= 2048);

CREATE INDEX IF NOT EXISTS idx_tasks_worker_status_deadline
  ON public.tasks(assigned_worker_id, status, deadline);

-- Workers can update only their own task execution fields.
DROP POLICY IF EXISTS tasks_worker_update_own ON public.tasks;
CREATE POLICY tasks_worker_update_own ON public.tasks
  FOR UPDATE TO authenticated
  USING (
    assigned_worker_id IN (
      SELECT id FROM public.workers
      WHERE user_id = public.current_app_profile_id()
        AND status = 'ACTIVE'
    )
  )
  WITH CHECK (
    assigned_worker_id IN (
      SELECT id FROM public.workers
      WHERE user_id = public.current_app_profile_id()
        AND status = 'ACTIVE'
    )
    AND status IN ('IN_PROGRESS', 'BLOCKED', 'IN_REVIEW')
  );

-- Prevent workers from changing assignment, project, review fields or timestamps.
REVOKE UPDATE ON public.tasks FROM anon, authenticated;
-- RLS limits which rows workers can update; the trigger below limits which
-- columns/values they can change. Staff retain the ability to review tasks.
GRANT UPDATE ON public.tasks TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_task_workflow_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.current_app_role() = 'WORKER' THEN
    IF OLD.assigned_worker_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.workers w
      WHERE w.id = OLD.assigned_worker_id
        AND w.user_id = public.current_app_profile_id()
        AND w.status = 'ACTIVE'
    ) THEN
      RAISE EXCEPTION 'You can update only tasks assigned to your active worker account';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.project_id IS DISTINCT FROM OLD.project_id
       OR NEW.assigned_worker_id IS DISTINCT FROM OLD.assigned_worker_id
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.priority IS DISTINCT FROM OLD.priority
       OR NEW.start_date IS DISTINCT FROM OLD.start_date
       OR NEW.deadline IS DISTINCT FROM OLD.deadline
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
       OR NEW.review_feedback IS DISTINCT FROM OLD.review_feedback
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.completed_at IS DISTINCT FROM OLD.completed_at THEN
      RAISE EXCEPTION 'Workers may update execution fields only';
    END IF;

    IF NEW.status NOT IN ('IN_PROGRESS', 'BLOCKED', 'IN_REVIEW') THEN
      RAISE EXCEPTION 'Workers may start, block, or submit tasks for review; only staff can approve completion';
    END IF;

    IF NEW.status = 'IN_REVIEW' THEN
      IF NULLIF(BTRIM(COALESCE(NEW.worker_notes, '')), '') IS NULL
         AND NULLIF(BTRIM(COALESCE(NEW.submission_url, '')), '') IS NULL THEN
        RAISE EXCEPTION 'Add work notes or a submission link before requesting review';
      END IF;
      NEW.submitted_at := NOW();
    END IF;
  ELSIF public.current_app_role() IN ('SUPER_ADMIN', 'ADMIN') THEN
    IF NEW.status IN ('DONE', 'CHANGES_REQUIRED') AND OLD.status IS DISTINCT FROM NEW.status THEN
      NEW.reviewed_at := NOW();
      NEW.reviewed_by := public.current_app_profile_id();
      IF NEW.status = 'DONE' THEN
        NEW.completed_at := NOW();
      ELSE
        NEW.completed_at := NULL;
      END IF;
    END IF;
  ELSE
    RAISE EXCEPTION 'Not authorized to update tasks';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_task_workflow_update ON public.tasks;
CREATE TRIGGER guard_task_workflow_update
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.guard_task_workflow_update();

COMMENT ON COLUMN public.tasks.worker_notes IS 'Worker progress notes and review handoff details.';
COMMENT ON COLUMN public.tasks.submission_url IS 'Optional URL to the worker deliverable for admin review.';
COMMENT ON COLUMN public.tasks.review_feedback IS 'Admin feedback when approving or requesting changes.';


-- Client progress is exposed through a narrow view. Clients must not be able
-- to read internal worker notes, submission URLs, or admin review feedback.
DROP POLICY IF EXISTS tasks_read_scope ON public.tasks;
CREATE POLICY tasks_read_scope ON public.tasks
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR assigned_worker_id IN (
      SELECT id FROM public.workers
      WHERE user_id = public.current_app_profile_id()
        AND status = 'ACTIVE'
    )
  );

CREATE OR REPLACE VIEW public.client_task_progress
WITH (security_barrier = true)
AS
SELECT
  t.id,
  t.project_id,
  t.title,
  t.status,
  t.updated_at,
  CASE WHEN t.status = 'DONE' THEN t.completed_at ELSE NULL END AS completed_at
FROM public.tasks t
WHERE EXISTS (
  SELECT 1
  FROM public.projects p
  JOIN public.clients c ON c.id = p.client_id
  WHERE p.id = t.project_id
    AND c.user_id = public.current_app_profile_id()
);

REVOKE ALL ON public.client_task_progress FROM PUBLIC, anon;
GRANT SELECT ON public.client_task_progress TO authenticated;

COMMENT ON VIEW public.client_task_progress IS
  'Client-safe project task progress; excludes worker notes, submission links, and admin feedback.';
