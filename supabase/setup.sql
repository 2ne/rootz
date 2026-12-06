-- PHUNK CULT music vault: run this whole script in Supabase SQL Editor.
-- Replace b9adeda7-b25e-45ed-843a-f0f7405974f4 with the ID shown under Authentication > Users.

create extension if not exists pgcrypto;

create table if not exists public.phunk_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

insert into public.phunk_admins (user_id)
values ('b9adeda7-b25e-45ed-843a-f0f7405974f4')
on conflict (user_id) do nothing;

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null default 'Strange Soul',
  duration_seconds integer not null default 0,
  bpm integer,
  musical_key text,
  genre text not null default 'WEST COAST',
  audio_path text not null,
  artwork_path text,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tracks enable row level security;
alter table public.phunk_admins enable row level security;

-- Table privileges are separate from RLS policies; grant the roles the
-- basic SQL privileges that their RLS policies then restrict.
grant usage on schema public to anon, authenticated;
grant select on public.tracks to anon, authenticated;
grant insert, update, delete on public.tracks to authenticated;
grant select, insert, update, delete on public.phunk_admins to authenticated;

create or replace function public.is_phunk_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select exists (select 1 from public.phunk_admins where user_id = auth.uid());
$function$;

revoke all on function public.is_phunk_admin() from public;
grant execute on function public.is_phunk_admin() to anon, authenticated;

create policy "Published tracks are visible to everyone"
on public.tracks for select
using (is_published = true or public.is_phunk_admin());

create policy "Admins can insert tracks"
on public.tracks for insert to authenticated
with check (public.is_phunk_admin());

create policy "Admins can update tracks"
on public.tracks for update to authenticated
using (public.is_phunk_admin())
with check (public.is_phunk_admin());

create policy "Admins can delete tracks"
on public.tracks for delete to authenticated
using (public.is_phunk_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('music', 'music', true, 524288000, array['audio/mpeg','audio/mp3','audio/wav','audio/x-wav','audio/wave','audio/vnd.wave']),
  ('artwork', 'artwork', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can read published vault files"
on storage.objects for select
using (bucket_id in ('music', 'artwork'));

create policy "Admins can upload vault files"
on storage.objects for insert to authenticated
with check (
  bucket_id in ('music', 'artwork')
  and public.is_phunk_admin()
);

create policy "Admins can update vault files"
on storage.objects for update to authenticated
using (
  bucket_id in ('music', 'artwork')
  and public.is_phunk_admin()
)
with check (
  bucket_id in ('music', 'artwork')
  and public.is_phunk_admin()
);

create policy "Admins can delete vault files"
on storage.objects for delete to authenticated
using (
  bucket_id in ('music', 'artwork')
  and public.is_phunk_admin()
);
