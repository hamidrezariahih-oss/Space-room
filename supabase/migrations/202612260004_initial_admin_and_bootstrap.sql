-- Ensure the first account becomes the initial administrator and can enter immediately.
create or replace function public.touch_profile()
returns trigger language plpgsql security definer set search_path=public
as $$
 declare v_role text; v_status text;
 begin
 if not exists(select 1 from public.profiles where role='admin') then v_role := 'admin'; else v_role := 'member'; end if;
 if v_role='admin' or (select registration_mode from public.app_settings where id=true)='open' then v_status := 'approved'; else v_status := 'pending'; end if;
 insert into public.profiles(id,display_name,role,approval_status) values(new.id,coalesce(new.raw_user_meta_data->>'display_name',''),v_role,v_status) on conflict(id) do nothing;
 return new;
 end $$;
update public.profiles set role='admin',approval_status='approved' where id=(select id from public.profiles order by created_at asc limit 1) and not exists(select 1 from public.profiles where role='admin');
