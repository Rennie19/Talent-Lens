alter table public.jobs add column benchmark_text text;

alter table public.candidates
  add column benchmark_match integer check (benchmark_match between 0 and 100),
  add column benchmark_notes text[] not null default '{}',
  add column word_count integer;

update public.candidates
set word_count = coalesce(array_length(regexp_split_to_array(btrim(resume_text), '\s+'), 1), 0)
where word_count is null and resume_text <> '';
