-- SPACE ROOM phase 2: administration, room chat, private messages and uploads
create or replace function public.is_space_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and approval_status='approved'); $$;

create table if not exists public.room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists room_messages_room_time_idx on public.room_messages(room_id,created_at desc);

create table if not exists public.private_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check(sender_id <> recipient_id)
);
create index if not exists private_messages_pair_time_idx on public.private_messages(sender_id,recipient_id,created_at desc);

create table if not exists public.room_files (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  object_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check(size_bytes between 1 and 20971520),
  created_at timestamptz not null default now()
);

alter table public.room_messages enable row level security;
alter table public.private_messages enable row level security;
alter table public.room_files enable row level security;

create policy "approved room members read messages" on public.room_messages
for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved')
 and exists(select 1 from public.room_participants rp where rp.room_id=room_messages.room_id and rp.user_id=auth.uid() and rp.left_at is null)
);
create policy "room members send messages" on public.room_messages
for insert to authenticated with check (
 sender_id=auth.uid()
 and exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved')
 and exists(select 1 from public.room_participants rp where rp.room_id=room_messages.room_id and rp.user_id=auth.uid() and rp.left_at is null)
);
create policy "participants read own private messages" on public.private_messages
for select to authenticated using(sender_id=auth.uid() or recipient_id=auth.uid());
create policy "users send private messages" on public.private_messages
for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved'));
create policy "recipient marks private message read" on public.private_messages
for update to authenticated using(recipient_id=auth.uid()) with check(recipient_id=auth.uid());

create policy "approved members read room files" on public.room_files
for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved'));
create policy "approved members register room files" on public.room_files
for insert to authenticated with check(uploader_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved'));

create policy "admins read all profiles" on public.profiles
for select to authenticated using(public.is_space_admin());
create policy "admins update profiles" on public.profiles
for update to authenticated using(public.is_space_admin()) with check(public.is_space_admin());
create policy "admins manage settings" on public.app_settings
for update to authenticated using(public.is_space_admin()) with check(public.is_space_admin());
create policy "admins manage rooms" on public.rooms
for all to authenticated using(public.is_space_admin()) with check(public.is_space_admin());

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='room_messages') then
    alter publication supabase_realtime add table public.room_messages;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='private_messages') then
    alter publication supabase_realtime add table public.private_messages;
  end if;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('space-room-files','space-room-files',false,20971520,array['image/jpeg','image/png','image/webp','application/pdf','text/plain','audio/mpeg','audio/mp4','video/mp4','video/webm'])
on conflict(id) do nothing;

create policy "approved users read shared room files" on storage.objects
for select to authenticated using(bucket_id='space-room-files' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved'));
create policy "approved users upload shared room files" on storage.objects
for insert to authenticated with check(bucket_id='space-room-files' and (storage.foldername(name))[1]=auth.uid()::text and exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved'));
