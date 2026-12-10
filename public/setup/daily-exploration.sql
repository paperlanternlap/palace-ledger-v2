-- ข้อ 5: สำรวจรายวัน
-- * 1 วันเกม = ตัดรอบ 22:00 น. (เวลาไทย) ส่งหลัง 22:00 นับเป็นวันถัดไป
-- * ผู้ติดตามแต่ละคน และตัวละครที่ไปเอง สำรวจได้ 1 ครั้งต่อวันเกม (งานที่ยกเลิกไม่นับ)
-- * ผู้ติดตามที่ไม่ได้กำหนด access_areas ไปได้ทุกสถานที่ · ผู้ติดตามที่คืนวังแล้วไปไม่ได้
-- * โบนัสรายสถานที่ (follower_location_bonuses) บวกเข้าโอกาสสำเร็จ
-- * ผู้เล่นยังเห็นแค่ระดับผล (สำเร็จ/ล้มเหลว) ของและข่าวรอ GM ส่ง เหมือนเดิม
begin;

create or replace function public.exploration_game_day(p_at timestamptz default now())
returns date language sql stable set search_path = public as $$
  select ((p_at at time zone 'Asia/Bangkok') + interval '2 hours')::date;
$$;
grant execute on function public.exploration_game_day(timestamptz) to anon, authenticated;

alter table public.follower_explorations add column if not exists game_day date;
update public.follower_explorations
set game_day = public.exploration_game_day(coalesce(started_at, now()))
where game_day is null;
create index if not exists follower_explorations_game_day
  on public.follower_explorations(character_id, game_day);

create or replace function public.enforce_daily_exploration()
returns trigger language plpgsql set search_path = public as $$
begin
  new.game_day := public.exploration_game_day(now());
  if new.follower_id is not null then
    if exists (select 1 from public.follower_explorations m
      where m.follower_id = new.follower_id and m.game_day = new.game_day
        and m.status <> 'cancelled') then
      raise exception 'Daily exploration used for this follower';
    end if;
  else
    if exists (select 1 from public.follower_explorations m
      where m.character_id = new.character_id and m.follower_id is null
        and m.game_day = new.game_day and m.status <> 'cancelled') then
      raise exception 'Daily exploration used for this character';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists enforce_daily_exploration on public.follower_explorations;
create trigger enforce_daily_exploration before insert on public.follower_explorations
  for each row execute function public.enforce_daily_exploration();

create or replace function public.start_follower_exploration(
  p_character_id integer, p_follower_id bigint, p_location_id bigint,
  p_objective text default null
)
returns public.follower_explorations
language plpgsql security definer set search_path = public as $$
declare
  follower_row public.follower_master;
  location_row public.exploration_locations;
  mission_row public.follower_explorations;
  suitability integer;
begin
  select * into follower_row from public.follower_master
  where id = p_follower_id for update;
  if not found or follower_row.owner_character_id is distinct from p_character_id then
    raise exception 'Follower does not belong to this character';
  end if;
  if follower_row.retired_at is not null then
    raise exception 'Follower is not available';
  end if;
  if btrim(coalesce(follower_row.status, ''), E' \n\r\t') <> 'idle' then
    raise exception 'Follower is already on a mission';
  end if;

  select * into location_row from public.exploration_locations
  where id = p_location_id and active;
  if not found then raise exception 'Exploration location is not available'; end if;

  if cardinality(coalesce(follower_row.access_areas, '{}')) > 0 and not (
    location_row.short_name = any(follower_row.access_areas)
    or location_row.name = any(follower_row.access_areas)
    or location_row.category = any(follower_row.access_areas)
    or location_row.code = any(follower_row.access_areas)
  ) then
    raise exception 'Follower cannot access this exploration location';
  end if;

  select coalesce((select sum(t.modifier_percent) from public.follower_talents t
      where t.follower_id = p_follower_id and t.talent_key = any(location_row.tags)), 0)
    + coalesce((select sum(b.bonus_percent) from public.follower_location_bonuses b
      where b.follower_id = p_follower_id and b.location_id = location_row.id), 0)
  into suitability;

  insert into public.follower_explorations (follower_id, character_id, location_id,
    destination, objective, suitability_percent)
  values (p_follower_id, p_character_id, location_row.id, location_row.name,
    nullif(trim(p_objective), ''), suitability)
  returning * into mission_row;

  update public.follower_master set status = 'exploring', updated_at = now()
  where id = p_follower_id;

  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, 'ส่งผู้ติดตามสำรวจ',
    follower_row.name || ' → ' || coalesce(location_row.short_name, location_row.name),
    'follower_mission');
  return mission_row;
end;
$$;
revoke all on function public.start_follower_exploration(integer, bigint, bigint, text) from public;
grant execute on function public.start_follower_exploration(integer, bigint, bigint, text) to anon, authenticated;

-- แผนที่บอกด้วยว่าวันนี้ไปเองได้อีกไหม
create or replace function public.get_player_exploration_map(p_character_id integer)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(
    (to_jsonb(l) - 'self_character_ids') || jsonb_build_object('can_explore_self',
      p_character_id = any(l.self_character_ids)
      and not exists (select 1 from public.follower_explorations m
        where m.character_id = p_character_id and m.follower_id is null
          and (m.status = 'exploring'
            or (m.game_day = public.exploration_game_day(now()) and m.status <> 'cancelled'))))
    order by l.sort_order), '[]'::jsonb)
  from public.exploration_locations l
  where l.active;
$$;

notify pgrst, 'reload schema';
commit;
