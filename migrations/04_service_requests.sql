-- UP Web Tech
-- Migration 04: Secure client service-request intake.
-- Apply after migrations 01 and 03. This does not enable payments.

CREATE TABLE IF NOT EXISTS public.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  service_type TEXT NOT NULL CHECK (service_type IN (
    'Website', 'Web application', 'Mobile app', 'YouTube thumbnail',
    'Banner / graphic design', 'Video editing', 'Other'
  )),
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  budget_range TEXT,
  reference_url TEXT,
  status TEXT NOT NULL DEFAULT 'SUBMITTED'
    CHECK (status IN ('SUBMITTED', 'REVIEWING', 'QUOTED', 'ACCEPTED', 'DECLINED', 'CONVERTED')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_requests_client_created
  ON public.service_requests(client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_requests_status_created
  ON public.service_requests(status, created_at DESC);

ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_requests_read_scope ON public.service_requests;
CREATE POLICY service_requests_read_scope ON public.service_requests
  FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR client_id IN (
      SELECT id FROM public.clients
      WHERE user_id = public.current_app_profile_id()
    )
  );

DROP POLICY IF EXISTS service_requests_client_insert ON public.service_requests;
CREATE POLICY service_requests_client_insert ON public.service_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = public.current_app_profile_id()
    AND client_id IN (
      SELECT id FROM public.clients
      WHERE user_id = public.current_app_profile_id()
    )
    AND status = 'SUBMITTED'
    AND admin_notes IS NULL
  );

DROP POLICY IF EXISTS service_requests_staff_update ON public.service_requests;
CREATE POLICY service_requests_staff_update ON public.service_requests
  FOR UPDATE TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS service_requests_staff_delete ON public.service_requests;
CREATE POLICY service_requests_staff_delete ON public.service_requests
  FOR DELETE TO authenticated
  USING (public.is_staff());

GRANT SELECT, INSERT ON public.service_requests TO authenticated;
GRANT UPDATE, DELETE ON public.service_requests TO authenticated;
