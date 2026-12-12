-- ฟอร์มผู้ติดตามแบบใหม่: เพิ่มหรือแก้ประวัติ ระดับ และความถนัดในครั้งเดียว
-- รันซ้ำได้ ไม่แตะข้อมูลผู้ติดตามที่มีอยู่
begin;

create or replace function public.save_follower_profile(
  p_follower_id bigint,
  p_values jsonb,
  p_trait_keys text[] default '{}'
)
returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_id bigint := p_follower_id;
  v_name text := nullif(trim(p_values->>'name'), '');
  v_cost integer := coalesce((p_values->>'cost')::integer, 0);
  v_leave integer := coalesce((p_values->>'leave_days_per_week')::integer, 0);
begin
  if not public.is_active_staff() then
    raise exception 'Staff access required';
  end if;
  if v_name is null then raise exception 'Follower name is required'; end if;
  if v_cost < 0 then raise exception 'Follower cost cannot be negative'; end if;

  if v_id is null then
    insert into public.follower_master (name, cost, active, status, source, weekly_mission_limit)
    values (v_name, v_cost, true, 'idle',
      case when p_values->>'source' = 'event' then 'event' else 'shop' end, 2)
    returning id into v_id;
  end if;

  update public.follower_master set
    name = v_name,
    cost = v_cost,
    follower_type = coalesce(nullif(p_values->>'follower_type', ''), 'other'),
    slot_kind = nullif(p_values->>'slot_kind', ''),
    tier = coalesce(nullif(p_values->>'tier', ''), 'R'),
    -- คนประจำตำแหน่งเปลี่ยนที่มาไม่ได้
    source = case when source = 'retinue' then source
      when p_values->>'source' in ('shop', 'event') then p_values->>'source' else source end,
    available_from_week = (p_values->>'available_from_week')::integer,
    can_leave_palace = v_leave > 0,
    leave_days_per_week = v_leave,
    description = nullif(trim(p_values->>'description'), ''),
    appearance = nullif(trim(p_values->>'appearance'), ''),
    personality = nullif(trim(p_values->>'personality'), ''),
    daily_duty = nullif(trim(p_values->>'daily_duty'), ''),
    backstory = nullif(trim(p_values->>'backstory'), ''),
    strength = nullif(trim(p_values->>'strength'), ''),
    weakness = nullif(trim(p_values->>'weakness'), ''),
    avatar_url = nullif(trim(p_values->>'avatar_url'), ''),
    active = coalesce((p_values->>'active')::boolean, true),
    access_areas = case when coalesce((p_values->>'clear_access_areas')::boolean, false)
      then '{}'::text[] else access_areas end,
    updated_at = now()
  where id = v_id;
  if not found then raise exception 'Follower not found'; end if;

  delete from public.follower_traits
  where follower_id = v_id and not (trait_key = any(coalesce(p_trait_keys, '{}')));
  insert into public.follower_traits (follower_id, trait_key)
  select v_id, c.key from public.follower_trait_catalog c
  where c.key = any(coalesce(p_trait_keys, '{}'))
  on conflict do nothing;

  return v_id;
end;
$$;

revoke all on function public.save_follower_profile(bigint, jsonb, text[]) from public, anon;
grant execute on function public.save_follower_profile(bigint, jsonb, text[]) to authenticated;

commit;
notify pgrst, 'reload schema';

select 'พร้อมใช้ฟอร์มผู้ติดตามแบบใหม่' as "ผล";
