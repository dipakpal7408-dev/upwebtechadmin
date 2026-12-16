-- UP Web Tech
-- Migration 06: Convert an accepted service request into a project atomically.
-- Apply after migrations 01-05. No invoice or payment is created.

ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS converted_project_id UUID
  REFERENCES public.projects(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.convert_service_request_to_project(request_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  request_row public.service_requests%ROWTYPE;
  new_project_id UUID;
  new_project_code TEXT;
BEGIN
  IF COALESCE(public.current_app_role()::TEXT, '') NOT IN ('SUPER_ADMIN', 'ADMIN') THEN
    RAISE EXCEPTION 'Only staff can convert service requests';
  END IF;

  SELECT * INTO request_row
  FROM public.service_requests
  WHERE id = request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service request not found';
  END IF;

  IF request_row.status = 'CONVERTED' AND request_row.converted_project_id IS NOT NULL THEN
    RETURN request_row.converted_project_id;
  END IF;

  IF request_row.status <> 'ACCEPTED' THEN
    RAISE EXCEPTION 'Only accepted requests can be converted';
  END IF;

  new_project_code := 'UWT-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' ||
    UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 8));

  INSERT INTO public.projects (
    project_code, client_id, name, description, status, priority,
    estimated_budget, final_price
  ) VALUES (
    new_project_code, request_row.client_id, request_row.title,
    request_row.description, 'LEAD', 'MEDIUM', 0, 0
  )
  RETURNING id INTO new_project_id;

  UPDATE public.service_requests
  SET status = 'CONVERTED',
      converted_project_id = new_project_id,
      updated_at = NOW()
  WHERE id = request_row.id;

  RETURN new_project_id;
END;
$$;

REVOKE ALL ON FUNCTION public.convert_service_request_to_project(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_service_request_to_project(UUID) TO authenticated;
