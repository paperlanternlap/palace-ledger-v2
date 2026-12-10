-- ทักษะและข้อเสียของผู้ติดตาม
-- * ทักษะ: ถ้าสถานที่มีแท็กตรงกับทักษะ → โอกาสสำเร็จ +bonus_percent (ของฐาน) และแม่งานได้คำใบ้ว่าควรตอบอะไร
-- * ข้อเสีย: หลังทอยผ่านแล้ว ถ้าเข้าเงื่อนไข (แท็กสถานที่ หรือ ทุกที่) ทอยอีก trigger_percent% ว่าออกฤทธิ์ไหม
--   ออกฤทธิ์ → ผลลดลงตาม effect · ผู้เล่นเห็นแค่ "สำเร็จ แต่มีเรื่องเกิดขึ้น" แม่งานเห็นรายละเอียด
begin;

create table if not exists public.follower_trait_catalog (
  key text primary key,
  kind text not null check (kind in ('talent', 'flaw')),
  label text not null,
  gm_hint text not null default '',
  location_tag text,
  effect text check (effect in ('news_only', 'item_lost', 'news_leak', 'news_garbled')),
  bonus_percent integer not null default 0 check (bonus_percent between -100 and 100),
  trigger_percent integer not null default 30 check (trigger_percent between 0 and 100),
  sort_order integer not null default 0
);

create table if not exists public.follower_traits (
  follower_id bigint not null references public.follower_master(id) on delete cascade,
  trait_key text not null references public.follower_trait_catalog(key) on delete cascade,
  primary key (follower_id, trait_key)
);

-- ผู้ติดตามประจำตำแหน่ง: ทักษะตามหน้าที่ (follower_type)
create table if not exists public.follower_type_traits (
  follower_type text not null,
  trait_key text not null references public.follower_trait_catalog(key) on delete cascade,
  primary key (follower_type, trait_key)
);

alter table public.follower_explorations
  add column if not exists flaw_key text,
  add column if not exists flaw_effect text;

alter table public.follower_trait_catalog enable row level security;
alter table public.follower_traits enable row level security;
alter table public.follower_type_traits enable row level security;
drop policy if exists "Read trait catalog" on public.follower_trait_catalog;
create policy "Read trait catalog" on public.follower_trait_catalog for select to anon, authenticated using (true);
drop policy if exists "Staff manage trait catalog" on public.follower_trait_catalog;
create policy "Staff manage trait catalog" on public.follower_trait_catalog for all to authenticated
  using (public.is_active_staff()) with check (public.is_active_staff());
drop policy if exists "Read follower traits" on public.follower_traits;
create policy "Read follower traits" on public.follower_traits for select to anon, authenticated using (true);
drop policy if exists "Staff manage follower traits" on public.follower_traits;
create policy "Staff manage follower traits" on public.follower_traits for all to authenticated
  using (public.is_active_staff()) with check (public.is_active_staff());
drop policy if exists "Staff manage type traits" on public.follower_type_traits;
create policy "Staff manage type traits" on public.follower_type_traits for all to authenticated
  using (public.is_active_staff()) with check (public.is_active_staff());
grant select on public.follower_trait_catalog, public.follower_traits to anon, authenticated;
grant insert, update, delete on public.follower_trait_catalog, public.follower_traits to authenticated;
grant select, insert, update, delete on public.follower_type_traits to authenticated;

-- คลังทักษะและข้อเสีย -----------------------------------------------------------
insert into public.follower_trait_catalog (key, kind, label, gm_hint, location_tag, effect, bonus_percent, sort_order) values
('spy',       'talent', 'สืบข่าว',          'ได้ข่าวลือ บทสนทนาที่แอบได้ยิน ใครคุยกับใคร', null, null, 20, 1),
('keen_eye',  'talent', 'สายตาดี',          'เห็นร่องรอย คนเข้าออก ของที่ผิดที่ จำหน้าคนได้', null, null, 20, 2),
('craft',     'talent', 'ช่างกล',           'เปิดกลไก ประตู ห้องลับ รู้วิธีซ่อมหรืองัด', null, null, 20, 3),
('herbal',    'talent', 'ยาและพิษ',         'แยกสมุนไพร ยา พิษ อ่านใบเบิกยาและอาการคนป่วย', null, null, 20, 4),
('letters',   'talent', 'อักษรและเอกสาร',   'อ่านจารึก ลายมือ บัญชี ทะเบียน คัดลอกเอกสารได้', null, null, 20, 5),
('textile',   'talent', 'ผ้าและเย็บปัก',    'อ่านเบาะแสจากเสื้อผ้า ตราผ้า รอยเย็บ ใครสั่งตัดชุดอะไร', null, null, 20, 6),
('kitchen',   'talent', 'ครัวและชิมรส',     'รู้ว่าใครกินอะไร สำรับผิดปกติ ของปนในอาหาร', null, null, 20, 7),
('runner',    'talent', 'ส่งของและเดินทาง', 'ไปเร็ว ของถึงมือ ไม่ค่อยโดนตรวจค้น รู้ทางลัด', null, null, 20, 8),
('guard',     'talent', 'คุ้มกัน',          'รอดในที่อันตราย รู้เวรยามและจุดอับ', null, null, 20, 9),
('temple',    'talent', 'เส้นสายวัด',       'เข้าถึงคนในวัดและงานพิธี ได้ข่าวจากเครือข่ายนักบวช', null, null, 20, 10),

('fear_dark',       'flaw', 'กลัวที่มืดและที่แคบ', 'ไม่กล้าเข้าไปลึก ได้แค่ข่าวจากข้างนอก',              'dark',      'news_only',    0, 101),
('fear_soldiers',   'flaw', 'ขี้กลัวทหาร',          'ถูกทหารซักแล้วหลุดปาก มีคนรู้ว่าใครส่งมา',           'soldiers',  'news_leak',    0, 102),
('fear_ghosts',     'flaw', 'กลัวผี',               'วิ่งหนีออกมาก่อนได้ของ ได้แค่เรื่องเล่า',             'haunted',   'news_only',    0, 103),
('coward',          'flaw', 'ขี้ขลาด',              'ถอยก่อนถึงของ ได้แค่ข่าว',                          'danger',    'news_only',    0, 104),
('illiterate',      'flaw', 'อ่านหนังสือไม่ออก',    'หยิบเอกสารผิดฉบับ ได้แค่ข่าวว่ามีเอกสาร',            'documents', 'news_only',    0, 105),
('bad_eyes',        'flaw', 'สายตาพร่า',            'อ่านผิดบางคำ ข่าวที่ได้เพี้ยนบางส่วน',                'documents', 'news_garbled', 0, 106),
('too_honest',      'flaw', 'ซื่อจนโกหกไม่เป็น',    'ถูกถามแล้วตอบตามจริง มีคนรู้ว่าใครส่งมา',            'danger',    'news_leak',    0, 107),
('hothead',         'flaw', 'ใจร้อน',               'มีเรื่องกับคนในพื้นที่ เป็นที่จดจำ ข่าวรั่ว',          'danger',    'news_leak',    0, 108),
('child',           'flaw', 'ยังเป็นเด็ก',          'ถูกจับได้ ผู้ใหญ่ถามถึงผู้ส่ง ผลตกที่ผู้ส่ง',          'danger',    'news_leak',    0, 109),
('conspicuous',     'flaw', 'ถูกจับตาอยู่แล้ว',     'ถูกตรวจค้น ของถูกยึด แต่ยังได้ข่าว',                 'soldiers',  'item_lost',    0, 110),
('gambler',         'flaw', 'ติดพนัน',              'ของหายระหว่างทาง (เอาไปเล่น) ได้แค่ข่าว',            null,        'item_lost',    0, 111),
('sticky_fingers',  'flaw', 'มือไว',                'แอบเก็บของไว้เอง ผู้ส่งไม่ได้ของ',                   null,        'item_lost',    0, 112),
('greedy',          'flaw', 'โลภ',                  'เอาของไปต่อรองเพิ่มเอง ของไม่ถึงมือ',                 null,        'item_lost',    0, 113),
('loose_lips',      'flaw', 'ปากโป้ง',              'เล่าให้คนสนิทฟัง ข่าวรั่ว',                          null,        'news_leak',    0, 114),
('divided_loyalty', 'flaw', 'ภักดีต่อคนอื่น',       'รายงานนายเก่าหรือนายอีกฝั่งก่อน ข่าวรั่ว',            null,        'news_leak',    0, 115),
('gullible',        'flaw', 'ไว้ใจคนง่าย',          'ถูกหลอกถามจนเผลอบอก ข่าวรั่ว',                       null,        'news_leak',    0, 116),
('exaggerates',     'flaw', 'เล่าเกินจริง',         'ข่าวที่ได้มีจริงปนเท็จ แม่งานแต่งให้เพี้ยนบางส่วน',  null,        'news_garbled', 0, 117)
on conflict (key) do update set kind = excluded.kind, label = excluded.label, gm_hint = excluded.gm_hint,
  location_tag = excluded.location_tag, effect = excluded.effect, bonus_percent = excluded.bonus_percent,
  sort_order = excluded.sort_order;

-- แท็กสถานที่ (ไม่ลบแท็กเดิม) -----------------------------------------------------
update public.exploration_locations l set tags = array(
  select distinct t from unnest(coalesce(l.tags, '{}') || v.tags) t)
from (values
  ('taihe_hall',      array['spy','royal']),
  ('qinzhen_palace',  array['letters','documents','danger']),
  ('chengming_palace',array['danger']),
  ('shouan_palace',   array['temple']),
  ('jingyou_palace',  array['craft','keen_eye','dark','haunted']),
  ('maid_quarters',   array['spy','textile']),
  ('eunuch_quarters', array['spy']),
  ('lianying_garden', array['keen_eye']),
  ('medical_bureau',  array['herbal']),
  ('inner_kitchen',   array['kitchen','spy']),
  ('textile_bureau',  array['textile']),
  ('outer_kitchen',   array['kitchen','spy']),
  ('guard_bureau',    array['guard','soldiers']),
  ('training_armory', array['guard','craft','soldiers']),
  ('royal_stables',   array['runner','craft']),
  ('prison_entry',    array['guard','keen_eye','soldiers','dark','haunted','danger']),
  ('justice_bureau',  array['letters','documents','danger']),
  ('chengyi_court',   array['spy']),
  ('jingtian_palace', array['temple']),
  ('royal_medical',   array['herbal']),
  ('registry_bureau', array['letters','documents']),
  ('treasury',        array['letters','craft','documents','dark']),
  ('rites_bureau',    array['letters','temple','documents']),
  ('works_bureau',    array['craft']),
  ('yutang_guesthouse', array['spy']),
  ('mingguang_garden',array['keen_eye']),
  ('gate_a', array['runner','keen_eye','guard','soldiers']),
  ('gate_b', array['runner','keen_eye','guard','soldiers']),
  ('gate_c', array['runner','keen_eye','guard','soldiers']),
  ('gate_d', array['guard','soldiers','dark']),
  ('gate_e', array['runner','keen_eye','guard','soldiers']),
  ('gate_f', array['guard','soldiers','dark']),
  ('gate_g', array['runner','keen_eye','guard','soldiers']),
  ('gate_h', array['guard','soldiers','dark']),
  ('gate_i', array['runner','keen_eye','guard','soldiers']),
  ('gate_j', array['guard','soldiers','dark']),
  ('gate_k', array['runner','keen_eye','guard','soldiers']),
  ('gate_l', array['runner','keen_eye','guard','soldiers']),
  ('gate_m', array['runner','keen_eye','guard','soldiers'])
) as v(code, tags)
where l.code = v.code;

-- ผู้ติดตามประจำตำแหน่ง 12 หน้าที่ ---------------------------------------------------
insert into public.follower_type_traits (follower_type, trait_key) values
('lady_in_waiting','spy'), ('lady_in_waiting','divided_loyalty'),
('food_taster','kitchen'), ('food_taster','herbal'), ('food_taster','coward'),
('seamstress','textile'), ('seamstress','loose_lips'),
('kitchen_maid','kitchen'), ('kitchen_maid','spy'), ('kitchen_maid','exaggerates'),
('messenger_maid','runner'), ('messenger_maid','loose_lips'),
('incense_maid','temple'), ('incense_maid','fear_ghosts'),
('senior_eunuch','spy'), ('senior_eunuch','letters'), ('senior_eunuch','divided_loyalty'),
('courier_eunuch','runner'), ('courier_eunuch','sticky_fingers'),
('gate_eunuch','keen_eye'), ('gate_eunuch','gullible'),
('ledger_eunuch','letters'), ('ledger_eunuch','coward'),
('escort_guard','guard'), ('escort_guard','conspicuous'),
('post_guard','guard'), ('post_guard','keen_eye'), ('post_guard','gambler')
on conflict do nothing;

create or replace function public.apply_follower_type_traits()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.source = 'retinue' then
    insert into public.follower_traits (follower_id, trait_key)
    select new.id, t.trait_key from public.follower_type_traits t
    where t.follower_type = new.follower_type
    on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists apply_follower_type_traits on public.follower_master;
create trigger apply_follower_type_traits after insert on public.follower_master
  for each row execute function public.apply_follower_type_traits();

-- เติมให้ผู้ติดตามประจำตำแหน่งที่มีอยู่แล้ว
insert into public.follower_traits (follower_id, trait_key)
select f.id, t.trait_key from public.follower_master f
join public.follower_type_traits t on t.follower_type = f.follower_type
where f.source = 'retinue'
on conflict do nothing;

-- โอกาสสำเร็จ: + ทักษะที่ตรงแท็กสถานที่ ------------------------------------------------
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
    + coalesce((select sum(c.bonus_percent) from public.follower_traits ft
      join public.follower_trait_catalog c on c.key = ft.trait_key
      where ft.follower_id = p_follower_id and c.kind = 'talent'
        and c.key = any(location_row.tags)), 0)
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

-- ทอยผล: ผ่านแล้วค่อยเช็กข้อเสีย --------------------------------------------------
create or replace function public.draw_player_exploration_result(
  p_character_id integer, p_mission_id bigint
)
returns public.follower_explorations
language plpgsql security definer set search_path = public as $$
declare
  mission public.follower_explorations;
  passed boolean;
  flaw record;
  hit_key text;
  hit_effect text;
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
  passed := random() < mission.success_chance_percent / 100.0;

  if passed and mission.follower_id is not null then
    for flaw in
      select c.key, c.effect, c.trigger_percent from public.follower_traits ft
      join public.follower_trait_catalog c on c.key = ft.trait_key
      left join public.exploration_locations l on l.id = mission.location_id
      where ft.follower_id = mission.follower_id and c.kind = 'flaw'
        and (c.location_tag is null or c.location_tag = any(coalesce(l.tags, '{}')))
      order by random()
    loop
      if random() < flaw.trigger_percent / 100.0 then
        hit_key := flaw.key;
        hit_effect := flaw.effect;
        exit;
      end if;
    end loop;
  end if;

  update public.follower_explorations set
    resolution_outcome = case when passed then 'success' else 'failure' end,
    drop_roll = case when passed then floor(random() * 100 + 1)::integer else null end,
    flaw_key = hit_key,
    flaw_effect = hit_effect,
    roll_origin = 'player',
    rolled_at = now()
  where id = p_mission_id returning * into mission;
  mission.result_details := null;
  mission.flaw_key := null;
  mission.flaw_effect := null;
  return mission;
end;
$$;
revoke all on function public.draw_player_exploration_result(integer,bigint) from public;
grant execute on function public.draw_player_exploration_result(integer,bigint) to anon, authenticated;

-- ผู้เล่นเห็นแค่ว่ามีเรื่องเกิดขึ้น ไม่เห็นว่าข้อเสียไหน
drop function if exists public.get_player_follower_explorations(integer);
create function public.get_player_follower_explorations(p_character_id integer)
returns table (
  id bigint, follower_id bigint, destination text, objective text, status text,
  result_summary text, result_details text, reward_item_name text,
  reward_quantity integer, started_at timestamptz, completed_at timestamptz,
  resolution_outcome text, drop_roll integer, complication boolean
)
language sql stable security definer set search_path = public as $$
  select mission.id, mission.follower_id, mission.destination, mission.objective,
    mission.status, mission.result_summary, null::text, reward.name,
    mission.reward_quantity, mission.started_at, mission.completed_at,
    mission.resolution_outcome, mission.drop_roll, mission.flaw_key is not null
  from public.follower_explorations mission
  left join public.items reward on reward.id = mission.reward_item_id
  where mission.character_id = p_character_id
  order by mission.started_at desc limit 30;
$$;
revoke all on function public.get_player_follower_explorations(integer) from public;
grant execute on function public.get_player_follower_explorations(integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
