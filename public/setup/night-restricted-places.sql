-- เขตหวงห้ามตอนกลางคืน (ต้องรัน night-exploration มาก่อน) รันซ้ำได้
-- 1. โอกาสสำเร็จตอนกลางคืนในเขตหวงห้าม = กลางวันลบ 15 ไม่เกิน 40 ไม่ต่ำกว่า 10
--    เดิมเป็น 40 เท่ากันหมด ที่ที่กลางวันยากอยู่แล้วจึงง่ายขึ้นตอนกลางคืน
-- 2. ตั้งเขตหวงห้าม 8 ที่ ไม่ได้เปิดที่ไหนเพิ่ม
-- 3. ที่ลับอ่านจากตารางตรงๆ ไม่ได้ ผู้เล่นเห็นเฉพาะที่ตัวเองรู้ ผ่าน get_player_exploration_map
begin;

create or replace function public.exploration_night_base(p_kind text, p_base integer)
returns integer language sql immutable set search_path = public as $$
  select case p_kind
    when 'restricted' then greatest(10, least(40, coalesce(p_base, 60) - 15))
    when 'secret' then 50
    else coalesce(p_base, 60) end;
$$;

create or replace function public.set_follower_exploration_chance()
returns trigger language plpgsql set search_path = public as $$
declare
  base_chance integer := 60;
  kind text := 'normal';
  bonus integer := coalesce(new.suitability_percent, 0);
begin
  if new.location_id is not null then
    select location.base_success_percent, location.night_kind into base_chance, kind
    from public.exploration_locations location where location.id = new.location_id;
  end if;
  if new.time_of_day = 'night' then
    base_chance := public.exploration_night_base(kind, base_chance);
    if new.follower_id is not null and exists (select 1 from public.follower_traits ft
        where ft.follower_id = new.follower_id and ft.trait_key = 'night_walker') then
      bonus := bonus + 20;
    end if;
  end if;
  new.success_chance_percent := greatest(5, least(95,
    round(coalesce(base_chance, 60) * (1 + bonus / 100.0))::integer));
  return new;
end;
$$;

create or replace function public.get_player_exploration_map(p_character_id integer)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(
    (to_jsonb(l) - 'self_character_ids') || jsonb_build_object(
      'can_explore_self',
        l.night_kind <> 'secret'
        and p_character_id = any(l.self_character_ids)
        and not exists (select 1 from public.follower_explorations m
          where m.character_id = p_character_id and m.follower_id is null
            and (m.status = 'exploring'
              or (m.game_day = public.exploration_game_day(now()) and m.time_of_day = 'day' and m.status <> 'cancelled'))),
      'can_explore_self_night',
        not exists (select 1 from public.follower_explorations m
          where m.character_id = p_character_id and m.follower_id is null
            and (m.status = 'exploring'
              or (m.game_day = public.exploration_game_day(now()) and m.time_of_day = 'night' and m.status <> 'cancelled')))
        and (select count(*) from public.follower_explorations m
          where m.character_id = p_character_id and m.follower_id is null and m.time_of_day = 'night'
            and date_trunc('week', m.game_day) = date_trunc('week', public.exploration_game_day(now()))
            and m.status <> 'cancelled') < 2,
      'night_chance', public.exploration_night_base(l.night_kind, l.base_success_percent))
    order by l.sort_order), '[]'::jsonb)
  from public.exploration_locations l
  where l.active
    and (l.night_kind <> 'secret' or exists (select 1 from public.character_secret_locations s
      where s.character_id = p_character_id and s.location_id = l.id));
$$;

drop policy if exists "Anyone can view active exploration locations" on public.exploration_locations;
create policy "Anyone can view active exploration locations" on public.exploration_locations
  for select to anon, authenticated using (active and night_kind <> 'secret');

-- ไม่ทับที่ที่ทีมงานตั้งเป็นที่ลับไว้แล้ว
update public.exploration_locations set night_kind = 'restricted', updated_at = now()
where night_kind = 'normal' and code in ('qinzhen_palace', 'crown_prince_palace', 'jingyou_palace', 'medical_bureau', 'training_armory', 'prison_entry', 'registry_bureau', 'treasury');

notify pgrst, 'reload schema';
commit;

select map_label as "จุด", name as "สถานที่", base_success_percent as "กลางวัน %",
  public.exploration_night_base(night_kind, base_success_percent) as "กลางคืน %",
  case when active then 'เปิด' else 'ปิดอยู่' end as "สถานะ"
from public.exploration_locations where night_kind = 'restricted' order by sort_order;
