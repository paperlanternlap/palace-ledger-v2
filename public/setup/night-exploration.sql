-- สำรวจกลางคืน
-- * เลือกช่วงเวลา กลางวัน/กลางคืน ตอนส่งสำรวจ (ผู้ติดตาม หรือ ตัวละครไปเอง)
-- * ผู้ติดตาม: วันละ 1 ครั้ง (กลางวันหรือกลางคืน) · ตัวละครไปเอง: กลางวันวันละ 1 + กลางคืนสัปดาห์ละ 2 คืน
-- * โอกาสกลางคืน: พื้นที่ทั่วไป = ฐานของสถานที่ (ปกติ 60) · หวงห้าม 40 · แผนที่ลับ 50
-- * แผนที่ลับ: ไปได้เฉพาะกลางคืน และเฉพาะตัวละครที่ทีมงานเปิดทางให้ (ผู้ติดตามของคนนั้นไปได้ด้วย)
-- * พลาด: ข่าวลือไม่ระบุชื่อ (ตัวละครไปเอง มีเบาะแสบทบาท) · ทอยแย่สุด 5%: ผู้ติดตามถูกกักตัว 3 วัน / ตัวละครถูกจับ
--   ถูกจับในแผนที่ลับ = ทางนั้นถูกปิด
-- * นิสัย: ย่องเบายามค่ำ +20 กลางคืน · คุ้มกัน กลางคืนไม่ถูกจับ · กลัวที่มืด/กลัวผี ออกฤทธิ์ทุกที่ตอนกลางคืน
-- * ตัวละครไปเองสองคนที่เดียวกันคืนเดียวกัน: ทั้งคู่ได้ข้อความว่าเห็นเงาคนอีกคน
-- * เนื้อเรื่อง/ของที่ตก ตั้งได้ว่า กลางวัน กลางคืน หรือทั้งสองช่วง
begin;

-- ── ตาราง/คอลัมน์ ──
alter table public.exploration_locations add column if not exists night_kind text not null default 'normal'
  check (night_kind in ('normal', 'restricted', 'secret'));
update public.exploration_locations set night_kind = 'restricted'
where night_kind = 'normal' and (name ~ '(ห้องยา|หอเก็บราชโองการ|คลังตราประทับ|พระตำหนักฮ่องเต้|ตำหนักฮ่องเต้)');

alter table public.follower_explorations add column if not exists time_of_day text not null default 'day'
  check (time_of_day in ('day', 'night'));
alter table public.follower_explorations add column if not exists night_note text;

alter table public.follower_master add column if not exists detained_until timestamptz;

alter table public.location_story_beats add column if not exists time_of_day text not null default 'any'
  check (time_of_day in ('any', 'day', 'night'));
alter table public.exploration_drops add column if not exists time_of_day text not null default 'any'
  check (time_of_day in ('any', 'day', 'night'));

create table if not exists public.character_secret_locations (
  character_id integer not null references public.characters(id) on delete cascade,
  location_id bigint not null references public.exploration_locations(id) on delete cascade,
  note text,
  unlocked_at timestamptz not null default now(),
  primary key (character_id, location_id)
);
alter table public.character_secret_locations enable row level security;
drop policy if exists "Staff manage secret locations" on public.character_secret_locations;
create policy "Staff manage secret locations" on public.character_secret_locations
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());
grant select, insert, update, delete on public.character_secret_locations to authenticated;

insert into public.follower_trait_catalog (key, kind, label, gm_hint, location_tag, effect, bonus_percent, sort_order)
values ('night_walker', 'talent', 'ย่องเบายามค่ำ', 'เดินเงียบ รู้จังหวะเวรยาม หลบเงาเก่ง ได้ผลเฉพาะกลางคืน', null, null, 20, 11)
on conflict (key) do update set label = excluded.label, gm_hint = excluded.gm_hint, bonus_percent = excluded.bonus_percent;

-- ช่วงดรอปซ้อนกันได้ถ้าคนละช่วงเวลา (any ซ้อนกับทุกช่วง)
create or replace function public.check_exploration_drop_overlap()
returns trigger language plpgsql set search_path = public as $$
begin
  if exists (select 1 from public.exploration_drops d
    where d.location_id = new.location_id and d.id <> coalesce(new.id, -1)
      and (d.time_of_day = 'any' or new.time_of_day = 'any' or d.time_of_day = new.time_of_day)
      and int4range(d.roll_min, d.roll_max, '[]') && int4range(new.roll_min, new.roll_max, '[]')) then
    raise exception 'Drop range overlaps another row';
  end if;
  return new;
end;
$$;

-- ── โอกาสสำเร็จ ──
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
    base_chance := case kind when 'restricted' then 40 when 'secret' then 50 else coalesce(base_chance, 60) end;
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
drop trigger if exists set_follower_exploration_chance on public.follower_explorations;
create trigger set_follower_exploration_chance
before insert or update of location_id, suitability_percent, time_of_day
on public.follower_explorations
for each row execute function public.set_follower_exploration_chance();

-- ── จำกัดจำนวนครั้ง ──
create or replace function public.enforce_daily_exploration()
returns trigger language plpgsql set search_path = public as $$
begin
  new.game_day := public.exploration_game_day(now());
  if new.follower_id is not null then
    if exists (select 1 from public.follower_master f
      where f.id = new.follower_id and f.detained_until is not null and f.detained_until > now()) then
      raise exception 'Follower is detained';
    end if;
    if exists (select 1 from public.follower_explorations m
      where m.follower_id = new.follower_id and m.game_day = new.game_day
        and m.status <> 'cancelled') then
      raise exception 'Daily exploration used for this follower';
    end if;
  elsif new.time_of_day = 'night' then
    if (select count(*) from public.follower_explorations m
      where m.character_id = new.character_id and m.follower_id is null and m.time_of_day = 'night'
        and date_trunc('week', m.game_day) = date_trunc('week', new.game_day)
        and m.status <> 'cancelled') >= 2 then
      raise exception 'Weekly night exploration used';
    end if;
    if exists (select 1 from public.follower_explorations m
      where m.character_id = new.character_id and m.follower_id is null and m.time_of_day = 'night'
        and m.game_day = new.game_day and m.status <> 'cancelled') then
      raise exception 'Night exploration used tonight';
    end if;
  else
    if exists (select 1 from public.follower_explorations m
      where m.character_id = new.character_id and m.follower_id is null and m.time_of_day = 'day'
        and m.game_day = new.game_day and m.status <> 'cancelled') then
      raise exception 'Daily exploration used for this character';
    end if;
  end if;
  return new;
end;
$$;

-- ── เริ่มสำรวจ (เพิ่มช่วงเวลา) ──
drop function if exists public.start_map_exploration(integer, bigint, uuid, bigint);
create or replace function public.start_map_exploration(
  p_character_id integer, p_location_id bigint, p_request_id uuid,
  p_follower_id bigint default null, p_time_of_day text default 'day'
)
returns public.follower_explorations
language plpgsql security definer set search_path = public as $$
declare
  place public.exploration_locations;
  person public.follower_master;
  mission public.follower_explorations;
  night boolean := p_time_of_day = 'night';
begin
  if p_request_id is null then raise exception 'Request id required'; end if;
  if p_time_of_day not in ('day', 'night') then raise exception 'Invalid time of day'; end if;
  perform 1 from public.characters where id = p_character_id for update;
  if not found then raise exception 'Character not available'; end if;
  select * into mission from public.follower_explorations where request_id = p_request_id;
  if found then
    if mission.character_id <> p_character_id or mission.location_id <> p_location_id
      or mission.follower_id is distinct from p_follower_id then
      raise exception 'Request does not match original exploration';
    end if;
    mission.result_details := null;
    return mission;
  end if;
  select * into place from public.exploration_locations where id = p_location_id and active for share;
  if not found then raise exception 'Exploration location not available'; end if;

  if place.night_kind = 'secret' then
    if not night then raise exception 'Secret location is night only'; end if;
    if not exists (select 1 from public.character_secret_locations s
      where s.character_id = p_character_id and s.location_id = place.id) then
      raise exception 'Secret location locked';
    end if;
  end if;

  if p_follower_id is not null then
    select * into person from public.follower_master where id = p_follower_id for update;
    if not found or not person.active or person.owner_character_id is distinct from p_character_id then
      raise exception 'Follower not available';
    end if;
    mission := public.start_follower_exploration(p_character_id, p_follower_id, p_location_id,
      case when night then 'แอบสำรวจยามค่ำ' else 'สำรวจและจัดหาของใช้' end);
    update public.follower_explorations set request_id = p_request_id, time_of_day = p_time_of_day
    where id = mission.id returning * into mission;
  else
    if not night and not (p_character_id = any(place.self_character_ids)) then
      raise exception 'Location access required';
    end if;
    if exists (select 1 from public.follower_explorations where character_id = p_character_id
        and follower_id is null and status = 'exploring') then
      raise exception 'An active exploration already exists';
    end if;
    insert into public.follower_explorations(character_id, follower_id, location_id, destination,
      objective, suitability_percent, request_id, time_of_day)
    values (p_character_id, null, place.id, place.name,
      case when night then 'แอบออกจากตำหนักยามค่ำ' else 'สำรวจและจัดหาของใช้' end, 0, p_request_id, p_time_of_day)
    returning * into mission;
    insert into public.character_history(character_id, action, value, type)
      values(p_character_id, case when night then 'แอบออกยามค่ำ' else 'ออกสำรวจด้วยตัวเอง' end, place.name, 'follower_mission');
  end if;
  return public.draw_player_exploration_result(p_character_id, mission.id);
end;
$$;
revoke all on function public.start_map_exploration(integer, bigint, uuid, bigint, text) from public;
grant execute on function public.start_map_exploration(integer, bigint, uuid, bigint, text) to anon, authenticated;

-- ── ทอยผล (เพิ่มกฎกลางคืน) ──
create or replace function public.draw_player_exploration_result(
  p_character_id integer, p_mission_id bigint
)
returns public.follower_explorations
language plpgsql security definer set search_path = public as $$
declare
  mission public.follower_explorations;
  place public.exploration_locations;
  passed boolean;
  caught boolean := false;
  night boolean;
  flaw record;
  hit_key text;
  hit_effect text;
  note text;
  role_hint text;
  home text;
  other_id bigint;
  outcome text;
begin
  perform 1 from public.characters where id = p_character_id for update;
  if not found then raise exception 'Character not available'; end if;
  select * into mission from public.follower_explorations
  where id = p_mission_id and character_id = p_character_id for update;
  if not found then raise exception 'Exploration not found'; end if;
  if mission.resolution_outcome is not null then
    mission.result_details := null;
    mission.flaw_key := null;
    mission.flaw_effect := null;
    return mission;
  end if;
  if mission.status <> 'exploring' then raise exception 'Exploration is no longer active'; end if;
  select * into place from public.exploration_locations where id = mission.location_id;
  night := mission.time_of_day = 'night';

  passed := random() < mission.success_chance_percent / 100.0;
  if night and not passed and random() < 0.05 then
    caught := true;
    -- นิสัยคุ้มกัน: กลางคืนไม่ถูกจับ แค่ถูกไล่ออกมา
    if mission.follower_id is not null and exists (select 1 from public.follower_traits ft
        where ft.follower_id = mission.follower_id and ft.trait_key = 'guard') then
      caught := false;
    end if;
  end if;

  if passed and mission.follower_id is not null then
    for flaw in
      select c.key, c.effect, c.trigger_percent from public.follower_traits ft
      join public.follower_trait_catalog c on c.key = ft.trait_key
      where ft.follower_id = mission.follower_id and c.kind = 'flaw'
        and (c.location_tag is null or c.location_tag = any(coalesce(place.tags, '{}'))
          or (night and c.key in ('fear_dark', 'fear_ghosts')))
      order by random()
    loop
      if random() < flaw.trigger_percent / 100.0 then
        hit_key := flaw.key;
        hit_effect := flaw.effect;
        exit;
      end if;
    end loop;
  end if;

  outcome := case when passed then 'success' when caught then 'critical_failure' else 'failure' end;

  if night then
    home := public.character_residence(p_character_id);
    if mission.follower_id is null then
      select case
          when c.position ilike '%สนม%' then 'เงาสตรีแต่งกายดี'
          when c.position ilike '%ขันที%' then 'เงาขันที'
          when c.position ilike '%นางกำนัล%' then 'เงานางกำนัล'
          when c.position ilike '%องครักษ์%' or c.position ilike '%ทหาร%' then 'เงาชายในชุดทหาร'
          else 'เงาคนผู้หนึ่ง' end
      into role_hint from public.characters c where c.id = p_character_id;
    end if;

    if outcome = 'failure' then
      note := 'ข่าวลือ: มีคนเห็น' || coalesce(role_hint, 'เงาคน') || 'เดินป้วนเปี้ยนแถว'
        || coalesce(place.short_name, place.name) || 'ยามวิกาล';
    elsif outcome = 'critical_failure' then
      if mission.follower_id is not null then
        update public.follower_master set detained_until = now() + interval '3 days', updated_at = now()
        where id = mission.follower_id;
        note := 'ถูกยามจับได้ที่' || coalesce(place.short_name, place.name) || ' ถูกกักตัว 3 วัน ยามรายงานว่าเป็นคนของ'
          || coalesce(home, 'ตำหนักหนึ่ง');
      else
        note := 'ถูกยามจับได้ที่' || coalesce(place.short_name, place.name) || ' ยามวิกาล ทีมงานจะเปิดเรื่องไต่สวน';
      end if;
      if place.night_kind = 'secret' then
        delete from public.character_secret_locations
        where character_id = p_character_id and location_id = place.id;
        note := note || ' · ทางลับนี้ถูกปิดแล้ว';
      end if;
    end if;

    -- ตัวละครไปเองสองคน ที่เดียวกัน คืนเดียวกัน
    if mission.follower_id is null then
      select m.id into other_id from public.follower_explorations m
      where m.location_id = mission.location_id and m.game_day = mission.game_day
        and m.time_of_day = 'night' and m.follower_id is null
        and m.character_id <> p_character_id and m.status <> 'cancelled'
      limit 1;
      if other_id is not null then
        note := concat_ws(' · ', note, 'ท่านเห็นเงาคนอีกคนในความมืด');
        update public.follower_explorations
        set night_note = concat_ws(' · ', night_note, 'ท่านเห็นเงาคนอีกคนในความมืด')
        where id = other_id and coalesce(night_note, '') not like '%เงาคนอีกคน%';
      end if;
    end if;
  end if;

  update public.follower_explorations set
    resolution_outcome = outcome,
    drop_roll = case when passed then floor(random() * 100 + 1)::integer else null end,
    flaw_key = hit_key,
    flaw_effect = hit_effect,
    night_note = coalesce(note, night_note),
    roll_origin = 'player',
    rolled_at = now()
  where id = p_mission_id returning * into mission;

  if night and outcome = 'critical_failure' and mission.follower_id is null then
    insert into public.character_history (character_id, action, value, type)
    values (p_character_id, 'ถูกจับยามวิกาล', coalesce(place.short_name, place.name), 'follower_mission');
  end if;

  mission.result_details := null;
  mission.flaw_key := null;
  mission.flaw_effect := null;
  return mission;
end;
$$;

-- ── แผนที่ผู้เล่น ──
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
      'night_chance', case l.night_kind when 'restricted' then 40 when 'secret' then 50 else l.base_success_percent end)
    order by l.sort_order), '[]'::jsonb)
  from public.exploration_locations l
  where l.active
    and (l.night_kind <> 'secret' or exists (select 1 from public.character_secret_locations s
      where s.character_id = p_character_id and s.location_id = l.id));
$$;

create or replace function public.get_player_night_status(p_character_id integer)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'nights_left', greatest(0, 2 - (select count(*) from public.follower_explorations m
      where m.character_id = p_character_id and m.follower_id is null and m.time_of_day = 'night'
        and date_trunc('week', m.game_day) = date_trunc('week', public.exploration_game_day(now()))
        and m.status <> 'cancelled')),
    'detained', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'until', f.detained_until))
      from public.follower_master f
      where f.owner_character_id = p_character_id and f.detained_until > now()), '[]'::jsonb));
$$;
grant execute on function public.get_player_night_status(integer) to anon, authenticated;

-- ── รายการภารกิจของผู้เล่น (เพิ่มช่วงเวลาและบันทึกกลางคืน) ──
drop function if exists public.get_player_follower_explorations(integer);
create function public.get_player_follower_explorations(p_character_id integer)
returns table (
  id bigint, follower_id bigint, destination text, objective text, status text,
  result_summary text, result_details text, reward_item_name text,
  reward_quantity integer, started_at timestamptz, completed_at timestamptz,
  resolution_outcome text, drop_roll integer, complication boolean,
  time_of_day text, night_note text
)
language sql stable security definer set search_path = public as $$
  select mission.id, mission.follower_id, mission.destination, mission.objective,
    mission.status, mission.result_summary, null::text, reward.name,
    mission.reward_quantity, mission.started_at, mission.completed_at,
    mission.resolution_outcome, mission.drop_roll, mission.flaw_key is not null,
    mission.time_of_day, mission.night_note
  from public.follower_explorations mission
  left join public.items reward on reward.id = mission.reward_item_id
  where mission.character_id = p_character_id
  order by mission.started_at desc limit 30;
$$;
revoke all on function public.get_player_follower_explorations(integer) from public;
grant execute on function public.get_player_follower_explorations(integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
