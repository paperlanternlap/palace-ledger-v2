-- แก้: เลื่อนขั้นแล้วขึ้น "residence_occupied(text, bigint) does not exist"
-- รหัสตัวละครในฐานจริงเป็น bigint · เปลี่ยนให้ฟังก์ชันนับคนในเรือนรับ bigint · รันซ้ำได้
begin;
drop function if exists public.residence_occupied(text, integer);
create or replace function public.residence_occupied(p_name text, p_except bigint)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.characters
  where palace = p_name and role = 'พระสนม' and serves_character_id is null
    and id is distinct from p_except;
$$;
revoke all on function public.residence_occupied(text, bigint) from public, anon, authenticated;
commit;

select 'แก้แล้ว' as "ผล" where to_regprocedure('public.residence_occupied(text, bigint)') is not null;
