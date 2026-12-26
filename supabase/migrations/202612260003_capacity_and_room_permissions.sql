-- SPACE ROOM phase 3: safe server-side seat reservation and room creation
drop function if exists public.claim_room_seat(uuid);
create or replace function public.claim_room_seat(p_room uuid,p_user uuid)
returns boolean language plpgsql security definer set search_path=public
as $$
declare v_cap integer; v_count integer;
begin
 if p_user is null then raise exception 'missing_user'; end if;
 if not exists(select 1 from public.profiles where id=p_user and approval_status='approved') then raise exception 'not_approved'; end if;
 if not exists(select 1 from public.rooms where id=p_room and is_active=true) then raise exception 'room_not_found'; end if;
 perform 1 from public.app_settings where id=true for update;
 select global_capacity into v_cap from public.app_settings where id=true;
 delete from public.room_participants where left_at is null and last_seen_at < now()-interval '2 minutes';
 select count(*) into v_count from public.room_participants where left_at is null;
 if v_count >= v_cap and not exists(select 1 from public.room_participants where user_id=p_user and left_at is null) then return false; end if;
 insert into public.room_participants(room_id,user_id,last_seen_at,left_at) values(p_room,p_user,now(),null)
 on conflict(room_id,user_id) do update set last_seen_at=now(),left_at=null;
 return true;
end $$;
revoke all on function public.claim_room_seat(uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_room_seat(uuid,uuid) to service_role;

drop policy if exists "approved users create rooms" on public.rooms;
create policy "approved users create rooms" on public.rooms
for insert to authenticated with check(created_by=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.approval_status='approved'));

drop policy if exists "approved users leave rooms" on public.room_participants;
create policy "approved users leave rooms" on public.room_participants
for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
