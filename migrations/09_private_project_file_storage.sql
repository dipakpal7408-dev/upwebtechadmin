-- UP Web Tech
-- Migration 09: Private project file storage.
-- Apply after migrations 01-08. This creates a private bucket; it does not enable payments.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-files',
  'project-files',
  FALSE,
  26214400,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain',
    'application/zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Object key format: <project-uuid>/<auth-user-uuid>/<safe-file-name>
-- Never make this bucket public; clients must use authenticated access or
-- short-lived signed URLs generated only after checking project membership.

CREATE OR REPLACE FUNCTION public.can_access_project_files(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.is_staff()
    OR EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.clients c ON c.id = p.client_id
      WHERE p.id = target_project_id
        AND c.user_id = public.current_app_profile_id()
    )
    OR EXISTS (
      SELECT 1
      FROM public.tasks t
      JOIN public.workers w ON w.id = t.assigned_worker_id
      WHERE t.project_id = target_project_id
        AND w.user_id = public.current_app_profile_id()
        AND w.status = 'ACTIVE'
    )
    OR EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.workers w ON w.id = p.assigned_worker_id
      WHERE p.id = target_project_id
        AND w.user_id = public.current_app_profile_id()
        AND w.status = 'ACTIVE'
    ),
    FALSE
  );
$$;

DROP POLICY IF EXISTS project_files_read_scope ON storage.objects;
CREATE POLICY project_files_read_scope
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'project-files'
  AND CASE
    WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN public.can_access_project_files(((storage.foldername(name))[1])::UUID)
    ELSE FALSE
  END
);

DROP POLICY IF EXISTS project_files_insert_scope ON storage.objects;
CREATE POLICY project_files_insert_scope
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'project-files'
  AND (storage.foldername(name))[2] = auth.uid()::TEXT
  AND CASE
    WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN public.can_access_project_files(((storage.foldername(name))[1])::UUID)
    ELSE FALSE
  END
);

DROP POLICY IF EXISTS project_files_update_own ON storage.objects;
CREATE POLICY project_files_update_own
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'project-files'
  AND (storage.foldername(name))[2] = auth.uid()::TEXT
  AND CASE
    WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN public.can_access_project_files(((storage.foldername(name))[1])::UUID)
    ELSE FALSE
  END
)
WITH CHECK (
  bucket_id = 'project-files'
  AND (storage.foldername(name))[2] = auth.uid()::TEXT
  AND CASE
    WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN public.can_access_project_files(((storage.foldername(name))[1])::UUID)
    ELSE FALSE
  END
);

DROP POLICY IF EXISTS project_files_delete_own_or_staff ON storage.objects;
CREATE POLICY project_files_delete_own_or_staff
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'project-files'
  AND (
    public.is_staff()
    OR (
      (storage.foldername(name))[2] = auth.uid()::TEXT
      AND CASE
        WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.can_access_project_files(((storage.foldername(name))[1])::UUID)
        ELSE FALSE
      END
    )
  )
);

REVOKE ALL ON FUNCTION public.can_access_project_files(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_project_files(UUID) TO authenticated;

COMMENT ON FUNCTION public.can_access_project_files(UUID) IS
  'Checks staff, owning client, assigned worker task, or project-assigned worker access for private project storage.';
