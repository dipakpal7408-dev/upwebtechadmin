-- UP Web Tech
-- Migration 12: Least-privilege table grants. Apply after migrations 01-11.
-- RLS does not apply to TRUNCATE, so browser roles must never hold it.
-- Every app route requires sign-in, so the anonymous role needs no table access.

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.client_task_progress FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.payments FROM authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLES FROM authenticated;
