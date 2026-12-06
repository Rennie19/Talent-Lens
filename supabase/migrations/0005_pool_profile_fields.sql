alter table public.candidates
  add column experience_years integer check (experience_years between 0 and 60),
  add column industries text[] not null default '{}',
  add column relevant_industry boolean,
  add column education_level text,
  add column location text;
