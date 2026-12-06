create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  family text not null check (family in ('tech','non-tech')),
  role text not null,
  title text not null,
  summary text not null default '',
  must_have text[] not null default '{}',
  good_to_have text[] not null default '{}',
  disqualifiers text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  file_name text not null,
  name text not null,
  email text,
  resume_text text not null default '',
  score integer not null default 0 check (score between 0 and 100),
  skills text[] not null default '{}',
  matched text[] not null default '{}',
  missing text[] not null default '{}',
  fit_reasons text[] not null default '{}',
  concerns text[] not null default '{}',
  summary text not null default '',
  disqualified boolean not null default false,
  ai_recommended boolean not null default false,
  strength text not null default 'weak' check (strength in ('strong','moderate','weak')),
  decision text not null default 'pending' check (decision in ('pending','shortlisted','rejected')),
  status text not null default 'done' check (status in ('done','error')),
  error text,
  created_at timestamptz not null default now()
);

create index candidates_job_id_idx on public.candidates(job_id);

alter table public.jobs enable row level security;
alter table public.candidates enable row level security;

-- No login in v1: the app uses the publishable key, so anon gets full access.
create policy "anon all jobs" on public.jobs for all to anon using (true) with check (true);
create policy "anon all candidates" on public.candidates for all to anon using (true) with check (true);
