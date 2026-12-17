-- UP Web Tech
-- Read-only production security regression checks.
-- Run in Supabase SQL Editor AFTER migrations 01-17.
-- This script makes no schema or data changes. It raises an exception on failure.

DO $$
DECLARE
  required_tables TEXT[] := ARRAY[
    'users', 'clients', 'workers', 'services', 'projects', 'project_members',
    'tasks', 'milestones', 'requirements', 'revisions', 'files', 'invoices',
    'payments', 'expenses', 'messages', 'notifications', 'activity_logs',
    'service_requests'
  ];
  required_table_name TEXT;
  missing_tables TEXT[] := ARRAY[]::TEXT[];
  insecure_tables TEXT[] := ARRAY[]::TEXT[];
  unsafe_payment_policies TEXT[] := ARRAY[]::TEXT[];
  function_name TEXT;
  function_oid REGPROCEDURE;
  function_config TEXT[];
BEGIN
  -- Every operational table must exist and have RLS enabled.
  FOREACH required_table_name IN ARRAY required_tables LOOP
    IF to_regclass(format('public.%I', required_table_name)) IS NULL THEN
      missing_tables := array_append(missing_tables, required_table_name);
    ELSIF NOT EXISTS (
      SELECT 1
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = required_table_name
        AND c.relrowsecurity
    ) THEN
      insecure_tables := array_append(insecure_tables, required_table_name);
    END IF;
  END LOOP;

  IF cardinality(missing_tables) > 0 THEN
    RAISE EXCEPTION 'Missing required tables: %', array_to_string(missing_tables, ', ');
  END IF;

  IF cardinality(insecure_tables) > 0 THEN
    RAISE EXCEPTION 'RLS is not enabled on: %', array_to_string(insecure_tables, ', ');
  END IF;

  -- Consolidated policies must not leave overlapping permissive policies for the same action.
  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND 'authenticated'::name = ANY (roles)
      AND permissive = 'PERMISSIVE'
    GROUP BY tablename, cmd
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Overlapping permissive RLS policies remain for authenticated users';
  END IF;

  -- Worker task workflow must expose review fields, policy, and guard trigger.
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tasks' AND column_name = 'worker_notes'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tasks' AND column_name = 'review_feedback'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'tasks'
      AND policyname = 'tasks_staff_or_assigned_worker_update' AND cmd = 'UPDATE'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'tasks'
      AND policyname = 'tasks_read_scope'
      AND qual ILIKE '%assigned_worker_id%'
      AND qual NOT ILIKE '%current_user_is_project_worker%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.tasks'::regclass
      AND tgname = 'guard_task_workflow_update' AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Worker task submission/review security workflow is incomplete';
  END IF;

  -- Clients receive a narrow progress view, never the internal task table rows.
  IF to_regclass('public.client_task_progress') IS NULL
     OR EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'client_task_progress'
         AND column_name IN ('worker_notes', 'submission_url', 'review_feedback')
     ) THEN
    RAISE EXCEPTION 'Client-safe task progress view is missing or exposes internal fields';
  END IF;

  -- Client progress view must execute with invoker permissions and expose only safe output.
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    WHERE c.oid = 'public.client_task_progress'::regclass
      AND COALESCE(c.reloptions, ARRAY[]::TEXT[]) @> ARRAY['security_invoker=true']
  ) OR has_function_privilege('anon', 'private.get_client_task_progress()', 'EXECUTE')
    OR NOT has_function_privilege('authenticated', 'private.get_client_task_progress()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Client progress view invoker security or scoped function grants are incomplete';
  END IF;

  -- Private project storage must exist with scoped object policies and no public access.
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'project-files' AND public = FALSE AND file_size_limit = 26214400
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'project_files_read_scope' AND cmd = 'SELECT'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'project_files_insert_scope' AND cmd = 'INSERT'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'project_files_delete_own_or_staff' AND cmd = 'DELETE'
  ) OR has_function_privilege('anon', 'public.can_access_project_files(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Private project storage bucket or scoped access policies are incomplete';
  END IF;

  -- Project messaging must enforce participant scope and bounded message text.
  IF to_regprocedure('public.can_access_project_conversation(uuid)') IS NULL
     OR has_function_privilege('anon', 'public.can_access_project_conversation(uuid)', 'EXECUTE')
     OR NOT EXISTS (
       SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'messages'
         AND policyname = 'messages_read_participants_or_staff' AND cmd = 'SELECT'
         AND qual ILIKE '%can_access_project_conversation%'
     ) OR NOT EXISTS (
       SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'messages'
         AND policyname = 'messages_insert_sender_only' AND cmd = 'INSERT'
         AND with_check ILIKE '%can_access_project_conversation%'
     ) THEN
    RAISE EXCEPTION 'Project messaging participant access policies are incomplete';
  END IF;

  -- New project messages must trigger private in-app notifications for other participants.
  IF to_regprocedure('public.notify_project_message_participants()') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = 'public.messages'::regclass
         AND tgname = 'notify_project_message_participants' AND NOT tgisinternal
     ) OR has_function_privilege('anon', 'public.notify_project_message_participants()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Project message notification trigger is missing or publicly executable';
  END IF;

  -- Browser roles must not have a policy that permits payment mutations.
  SELECT COALESCE(array_agg(policyname), ARRAY[]::TEXT[])
  INTO unsafe_payment_policies
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'payments'
    AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
    AND roles && ARRAY['anon', 'authenticated']::name[];

  IF cardinality(unsafe_payment_policies) > 0 THEN
    RAISE EXCEPTION 'Unexpected browser payment write policies: %',
      array_to_string(unsafe_payment_policies, ', ');
  END IF;

  -- The browser roles must not have table-level payment mutation privileges either.
  IF has_table_privilege('anon', 'public.payments', 'INSERT')
     OR has_table_privilege('anon', 'public.payments', 'UPDATE')
     OR has_table_privilege('anon', 'public.payments', 'DELETE')
     OR has_table_privilege('authenticated', 'public.payments', 'INSERT')
     OR has_table_privilege('authenticated', 'public.payments', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.payments', 'DELETE') THEN
    RAISE EXCEPTION 'Browser roles have direct payment mutation privileges';
  END IF;

  -- Critical privileged RPCs must be SECURITY DEFINER with a pinned search_path.
  FOREACH function_name IN ARRAY ARRAY[
    'assign_project_worker(uuid,uuid)',
    'convert_service_request_to_project(uuid)'
  ] LOOP
    function_oid := to_regprocedure('public.' || function_name);
    IF function_oid IS NULL THEN
      RAISE EXCEPTION 'Required privileged function is missing: %', function_name;
    END IF;

    SELECT proconfig INTO function_config
    FROM pg_proc
    WHERE oid = function_oid
      AND prosecdef;

    IF function_config IS NULL OR NOT ('search_path=public' = ANY(function_config)) THEN
      RAISE EXCEPTION 'Function must be SECURITY DEFINER with search_path=public: %',
        function_name;
    END IF;
  END LOOP;

  IF has_function_privilege('anon', 'public.assign_project_worker(uuid,uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.assign_project_worker(uuid,uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.convert_service_request_to_project(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.convert_service_request_to_project(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Privileged RPC execute grants are not restricted to authenticated users';
  END IF;

  -- The role lookup must be derived from the authenticated profile, not user metadata.
  IF to_regprocedure('public.current_app_role()') IS NULL
     OR to_regprocedure('public.current_app_profile_id()') IS NULL THEN
    RAISE EXCEPTION 'Authenticated profile helper functions are missing';
  END IF;

  -- Anonymous clients must not directly invoke internal SECURITY DEFINER helpers.
  IF has_function_privilege('anon', 'public.current_app_profile_id()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.current_app_role()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.current_user_is_project_worker(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.is_staff()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.handle_new_auth_user()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.handle_new_auth_user()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Internal SECURITY DEFINER helper functions are exposed to browser roles';
  END IF;

  RAISE NOTICE 'UP Web Tech security regression checks passed: RLS, project messaging scope, message notifications, private storage, payment lock, and privileged RPC configuration.';
END;
$$;
