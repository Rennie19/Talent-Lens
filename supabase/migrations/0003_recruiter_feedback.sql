alter table public.candidates
  add column feedback_rating text check (feedback_rating in ('too_high','right','too_low')),
  add column feedback_note text,
  add column feedback_at timestamptz;
