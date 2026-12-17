create table if not exists public.worker_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 100),
  email text not null check (char_length(email) <= 254),
  phone text not null check (char_length(phone) between 7 and 25),
  skills text not null check (char_length(trim(skills)) between 2 and 1200),
  experience text not null check (char_length(trim(experience)) between 1 and 80),
  portfolio_url text check (portfolio_url is null or char_length(portfolio_url) <= 500),
  message text check (message is null or char_length(message) <= 2000),
  status text not null default 'PENDING' check (status in ('PENDING','REVIEWING','APPROVED','REJECTED')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.users(id) on delete set null
);
alter table public.worker_applications enable row level security;
drop policy if exists worker_applications_public_submit on public.worker_applications;
create policy worker_applications_public_submit on public.worker_applications for insert to anon, authenticated with check (status = 'PENDING' and reviewed_at is null and reviewed_by is null);
drop policy if exists worker_applications_admin_read on public.worker_applications;
create policy worker_applications_admin_read on public.worker_applications for select to authenticated using (public.current_app_role() in ('SUPER_ADMIN','ADMIN'));
drop policy if exists worker_applications_admin_update on public.worker_applications;
create policy worker_applications_admin_update on public.worker_applications for update to authenticated using (public.current_app_role() in ('SUPER_ADMIN','ADMIN')) with check (public.current_app_role() in ('SUPER_ADMIN','ADMIN'));
grant insert on public.worker_applications to anon, authenticated;
grant select, update on public.worker_applications to authenticated;
create index if not exists worker_applications_status_created_idx on public.worker_applications(status, created_at desc);
