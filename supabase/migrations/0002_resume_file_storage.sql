alter table public.candidates add column file_path text;

insert into storage.buckets (id, name, public, file_size_limit)
values ('resumes', 'resumes', false, 10485760)
on conflict (id) do nothing;

-- No login in v1: anon may upload and read resume files (bucket stays non-public; reads use signed URLs).
create policy "anon upload resumes" on storage.objects for insert to anon with check (bucket_id = 'resumes');
create policy "anon read resumes" on storage.objects for select to anon using (bucket_id = 'resumes');
