-- Kalei Recap schema
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  author text not null check (char_length(author) between 1 and 60),
  review text check (char_length(review) <= 280),
  path text not null,
  url text not null,
  category text,
  caption text,
  score int,
  status text not null default 'pending'
);
alter table public.photos enable row level security;
create policy "photos readable by all" on public.photos for select to anon, authenticated using (true);
create policy "guests can add photos" on public.photos for insert to anon, authenticated
  with check (category is null and caption is null and score is null and status = 'pending');
grant select, insert on public.photos to anon, authenticated;

create table if not exists public.recaps (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null,
  post text not null,
  scenes jsonb not null
);
alter table public.recaps enable row level security;
create policy "recaps readable by all" on public.recaps for select to anon, authenticated using (true);
grant select on public.recaps to anon, authenticated;

alter publication supabase_realtime add table public.photos, public.recaps;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "guests can upload photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'photos');
