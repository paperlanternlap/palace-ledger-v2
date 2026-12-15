-- เลือกตำหนักตอนเลื่อนขั้น · รายชื่อและจำนวนที่พักตาม doc คอมมู
-- เลื่อนข้ามกลุ่ม (เช่น ขั้น 6 ขึ้นขั้น 5) ต้องเลือกเรือนว่าง · อยู่กลุ่มเดิมไม่ต้องย้าย · เต็มหมดก็ยังเลื่อนได้แต่อยู่ที่เดิม
-- ไม่แก้ตำหนักของตัวละครที่มีอยู่ · รันซ้ำได้
begin;

create table if not exists public.residences (
  name text primary key,
  compound text not null,
  rank_group text,
  position text,
  capacity integer check (capacity is null or capacity > 0),
  sort_order integer not null default 100,
  note text not null default '',
  active boolean not null default true
);

insert into public.residences (name, compound, rank_group, position, capacity, sort_order, note) values
  ('ตำหนักคุนหนิง', 'ตำหนักใหญ่', 'ฮองเฮา', 'ฮองเฮา', 1, 1, 'ที่ประทับของฮองเฮา'),
  ('ตำหนักหย่งหวา', 'ตำหนักใหญ่', 'ขั้น 1 ซื่อฟูเหริน', 'กุ้ยเฟย', 1, 2, 'ที่ประทับของกุ้ยเฟย'),
  ('ตำหนักจาวเต๋อ', 'ตำหนักใหญ่', 'ขั้น 1 ซื่อฟูเหริน', 'เต๋อเฟย', 1, 3, 'ที่ประทับของเต๋อเฟย'),
  ('ตำหนักจิ่งเหอ', 'ตำหนักใหญ่', 'ขั้น 1 ซื่อฟูเหริน', 'ซูเฟย', 1, 4, 'ที่ประทับของซูเฟย'),
  ('ตำหนักฉางหนิง', 'ตำหนักใหญ่', 'ขั้น 1 ซื่อฟูเหริน', 'เสียนเฟย', 1, 5, 'ที่ประทับของเสียนเฟย'),
  ('ตำหนักเฟิ่งอี', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 11, 'ใกล้ทางเข้าหลัก ลานหินกว้าง แดดเช้าดี มีคนเดินผ่านเสมอ'),
  ('ตำหนักอวี้หลาน', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 12, 'ต้นอวี้หลานล้อมเรือน ชานกว้าง ค่อนข้างเย็น'),
  ('ตำหนักหลันซิน', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 13, 'อยู่ด้านใน ปลูกกล้วยไม้ ร่มและเงียบกว่าที่อื่น'),
  ('ตำหนักจิ่นซิ่ว', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 14, 'งานไม้ฉลุและไม้ดอกตามฤดู ใกล้ลานกิจกรรม'),
  ('ตำหนักชิงอวิ๋น', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 15, 'อยู่บนเนินเล็กน้อย ลมดี เห็นท้องฟ้ากว้าง'),
  ('ตำหนักเยว่หัว', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 16, 'ลานเปิดกับอ่างหินตื้น สวยเมื่อแสงจันทร์ส่อง'),
  ('ตำหนักหนิงเซียง', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 17, 'ล้อมด้วยไม้หอม มีทางเล็กเข้าสวนกลาง'),
  ('ตำหนักหลิงหลง', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 18, 'ริมสระน้ำ มีสะพานหินและต้นหลิว'),
  ('ตำหนักอวิ๋นเสา', 'จิ่วฮวากง', 'ขั้น 2 จิ่วผิน', null, 1, 19, 'ใกล้ศาลาและลานเล่นดนตรี ได้ยินเสียงพิณชัด'),
  ('เรือนฟางหลิน', 'อี๋ฟางหย่วน', 'ขั้น 3–5', null, 2, 21, 'ใกล้สวนกลาง ร่มและเย็น ได้ยินเสียงจากลาน'),
  ('เรือนชิงเหอ', 'อี๋ฟางหย่วน', 'ขั้น 3–5', null, 2, 22, 'ลานเปิดรับแสงเช้า มีระเบียงยาว'),
  ('เรือนหานเซียง', 'อี๋ฟางหย่วน', 'ขั้น 3–5', null, 2, 23, 'ติดแปลงไม้ดอก หอมยามเช้า เป็นส่วนตัวขึ้นเล็กน้อย'),
  ('เรือนอวี้จิ่ง', 'อี๋ฟางหย่วน', 'ขั้น 3–5', null, 2, 24, 'มองเห็นสวนหินและอ่างน้ำ เงียบในยามเย็น'),
  ('เรือนชุนฮุย', 'อี๋ฟางหย่วน', 'ขั้น 3–5', null, 2, 25, 'ใกล้ทางเข้า แสงเช้าดี เห็นคนเข้าออก'),
  ('เรือนอันเหอ', 'หนิงฟางหย่วน', 'ขั้น 6–8', null, 6, 31, 'ใกล้ทางเข้าที่สุด เข้าออกสะดวก มีคนผ่านเสมอ'),
  ('เรือนชิงอี๋', 'หนิงฟางหย่วน', 'ขั้น 6–8', null, 6, 32, 'ใต้ต้นไม้ใหญ่ หน้าต่างเปิดสู่ลานกลาง'),
  ('เรือนซู่อวี้', 'หนิงฟางหย่วน', 'ขั้น 6–8', null, 6, 33, 'ไม้สีอ่อน หน้าต่างสองด้าน ลมและแสงดี'),
  ('เรือนจิ้งหลาน', 'หนิงฟางหย่วน', 'ขั้น 6–8', null, 6, 34, 'อยู่ด้านในสุด ผ่านแนวไผ่ ร่มและสงบ'),
  ('เรือนเหอเซียง', 'หนิงฟางหย่วน', 'ขั้น 6–8', null, 6, 35, 'ใกล้ที่ชงชา มีกลิ่นชาและเสียงดนตรียามบ่าย'),
  ('ตำหนักหลิงฮวา', 'ที่อยู่อื่น', null, null, null, 41, 'ตำหนักว่าง ใช้พักชั่วคราวได้'),
  ('ตำหนักจิ้งโหยว', 'ที่อยู่อื่น', null, null, null, 42, 'ตำหนักเย็น'),
  ('เรือนพักของนางกำนัล', 'ที่อยู่อื่น', null, null, null, 43, 'นางกำนัลส่วนกลาง'),
  ('เรือนพักของขันที', 'ที่อยู่อื่น', null, null, null, 44, 'ขันทีส่วนกลาง'),
  ('กรมทหารองครักษ์และเรือนพักองครักษ์', 'ที่อยู่อื่น', null, null, null, 45, 'องครักษ์')
on conflict (name) do nothing;

alter table public.residences enable row level security;
drop policy if exists "Anyone can view residences" on public.residences;
create policy "Anyone can view residences" on public.residences for select to anon, authenticated using (true);
drop policy if exists "Staff manage residences" on public.residences;
create policy "Staff manage residences" on public.residences for all to authenticated
  using (public.is_active_staff()) with check (public.is_active_staff());
revoke all on public.residences from anon, authenticated;
grant select on public.residences to anon, authenticated;
grant insert, update, delete on public.residences to authenticated;

-- นับเฉพาะพระสนมที่อยู่เรือนนั้นเอง ข้ารับใช้ที่ตามเจ้านายไม่กินที่
-- characters.id ในฐานจริงเป็น bigint · รับ bigint ตัวเดียว (integer แปลงเองได้)
drop function if exists public.residence_occupied(text, integer);
create or replace function public.residence_occupied(p_name text, p_except bigint)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.characters
  where palace = p_name and role = 'พระสนม' and serves_character_id is null
    and id is distinct from p_except;
$$;
revoke all on function public.residence_occupied(text, bigint) from public, anon, authenticated;

-- กันคนเกินเรือน ไม่ว่าจะย้ายจากทางไหน · ชื่อที่ไม่อยู่ในรายชื่อยังใส่ได้
create or replace function public.enforce_residence_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  room_limit integer;
begin
  if tg_op = 'UPDATE' and new.palace is not distinct from old.palace then return new; end if;
  if new.role is distinct from 'พระสนม' or new.serves_character_id is not null then return new; end if;
  select capacity into room_limit from public.residences where name = new.palace;
  if room_limit is null then return new; end if;
  perform pg_advisory_xact_lock(hashtext('residence:' || new.palace));
  if public.residence_occupied(new.palace, new.id) >= room_limit then raise exception 'Residence is full'; end if;
  return new;
end;
$$;
revoke all on function public.enforce_residence_capacity() from public, anon, authenticated;
drop trigger if exists enforce_residence_capacity on public.characters;
create trigger enforce_residence_capacity before insert or update of palace on public.characters
  for each row execute function public.enforce_residence_capacity();

-- status: none = ตำแหน่งนี้ไม่มีเรือนกำหนด, stay = อยู่ที่เดิมได้, choose = ต้องเลือก, full = เต็มทุกหลัง
create or replace function public.get_residence_options(p_character_id integer, p_position text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  character_row public.characters;
  target text;
  target_group text;
  choices jsonb;
  seat_limit integer;
  seat_taken integer;
  answer text;
begin
  select * into character_row from public.characters where id = p_character_id;
  if not found then raise exception 'Character not found'; end if;
  target := nullif(btrim(p_position), '');
  if target is null then
    select next_position into target from public.rank_requirements
      where current_position = character_row.position order by id limit 1;
  end if;
  select rank_group, seats into target_group, seat_limit from public.position_catalog where position = target;
  select count(*) into seat_taken from public.characters where position = target and id <> p_character_id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'name', r.name, 'compound', r.compound, 'note', r.note, 'capacity', r.capacity,
      'occupied', public.residence_occupied(r.name, p_character_id),
      'residents', (select coalesce(jsonb_agg(c.character_name order by c.character_name), '[]'::jsonb)
        from public.characters c
        where c.palace = r.name and c.role = 'พระสนม' and c.serves_character_id is null and c.id <> p_character_id)
    ) order by r.sort_order, r.name), '[]'::jsonb) into choices
  from public.residences r
  where r.active and r.rank_group = target_group and (r.position is null or r.position = target)
    and (r.capacity is null or public.residence_occupied(r.name, p_character_id) < r.capacity);

  answer := case
    when target_group is null or not exists (
      select 1 from public.residences where active and rank_group = target_group) then 'none'
    when character_row.serves_character_id is null and exists (
      select 1 from public.residences r where r.name = character_row.palace and r.rank_group = target_group
        and (r.position is null or r.position = target)) then 'stay'
    when jsonb_array_length(choices) = 0 then 'full'
    else 'choose' end;
  return jsonb_build_object('status', answer, 'position', target, 'current', character_row.palace,
    'position_full', seat_limit is not null and seat_taken >= seat_limit,
    'options', case when answer = 'choose' then choices else '[]'::jsonb end);
end;
$$;
revoke all on function public.get_residence_options(integer, text) from public;
grant execute on function public.get_residence_options(integer, text) to anon, authenticated;

-- คืนชื่อเรือนใหม่ หรือ null ถ้าอยู่ที่เดิม · p_player = true บังคับให้เลือกจากหลังที่มีสิทธิ์
create or replace function public.resolve_move_residence(
  p_character_id integer, p_position text, p_palace text, p_player boolean
)
returns text language plpgsql security definer set search_path = public as $$
declare
  chosen text := nullif(btrim(p_palace), '');
  options jsonb;
begin
  if not p_player then return chosen; end if;
  options := public.get_residence_options(p_character_id, p_position);
  if options ->> 'status' <> 'choose' then return null; end if;
  if chosen is null then raise exception 'Residence choice required'; end if;
  if not exists (select 1 from jsonb_array_elements(options -> 'options') o where o ->> 'name' = chosen) then
    raise exception 'Residence is full';
  end if;
  return chosen;
end;
$$;
revoke all on function public.resolve_move_residence(integer, text, text, boolean) from public, anon, authenticated;

drop function if exists public.promote_character_player(integer);
drop function if exists public.promote_character_staff(integer, text);
drop function if exists public.demote_character(integer, text);
drop function if exists public.special_appoint_character(integer, text, text, text, text, boolean);

create or replace function public.promote_character_player(
  p_character_id integer,
  p_palace text default null
)
returns public.characters
language plpgsql
security definer
set search_path = public
as $$
declare
  character_row public.characters;
  requirement_row public.rank_requirements;
  occupied_slots integer;
  old_position text;
  new_palace text;
begin
  select * into character_row from public.characters where id = p_character_id for update;
  if not found then raise exception 'Character not found'; end if;
  if character_row.promotion_locked then raise exception 'Normal promotion is locked'; end if;
  select * into requirement_row from public.rank_requirements
    where current_position = character_row.position order by id limit 1;
  if not found then raise exception 'No higher rank available'; end if;
  if coalesce(character_row.favor, 0) < requirement_row.favor_required then
    raise exception 'Insufficient favor';
  end if;
  if requirement_row.max_slots is not null then
    select count(*) into occupied_slots from public.characters
    where position = requirement_row.next_position and id <> p_character_id;
    if occupied_slots >= requirement_row.max_slots then raise exception 'Rank slots are full'; end if;
  end if;
  old_position := character_row.position;
  new_palace := public.resolve_move_residence(p_character_id, requirement_row.next_position, p_palace, true);
  update public.characters set position = requirement_row.next_position,
    palace = coalesce(new_palace, palace),
    favor = coalesce(favor, 0) - requirement_row.favor_required
    where id = p_character_id returning * into character_row;
  insert into public.character_history (character_id, action, value, type)
  values (
    p_character_id, 'เลื่อนขั้น',
    old_position || ' → ' || requirement_row.next_position ||
      ' · -' || requirement_row.favor_required || ' โปรดปราน' ||
      coalesce(' · ย้ายไป' || new_palace, ''),
    'promotion'
  );
  return character_row;
end;
$$;

create or replace function public.promote_character_staff(
  p_character_id integer,
  p_note text,
  p_palace text default null
)
returns public.characters
language plpgsql
security definer
set search_path = public
as $$
declare
  character_row public.characters;
  requirement_row public.rank_requirements;
  occupied_slots integer;
  old_position text;
  new_palace text;
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if nullif(btrim(p_note), '') is null then raise exception 'Note is required'; end if;
  select * into character_row from public.characters where id = p_character_id for update;
  if not found then raise exception 'Character not found'; end if;
  if character_row.promotion_locked then raise exception 'Normal promotion is locked'; end if;
  select * into requirement_row from public.rank_requirements
    where current_position = character_row.position order by id limit 1;
  if not found then raise exception 'No higher rank available'; end if;
  if coalesce(character_row.favor, 0) < requirement_row.favor_required then
    raise exception 'Insufficient favor';
  end if;
  if requirement_row.max_slots is not null then
    select count(*) into occupied_slots from public.characters
    where position = requirement_row.next_position and id <> p_character_id;
    if occupied_slots >= requirement_row.max_slots then raise exception 'Rank slots are full'; end if;
  end if;
  old_position := character_row.position;
  new_palace := public.resolve_move_residence(p_character_id, requirement_row.next_position, p_palace, false);
  update public.characters set position = requirement_row.next_position,
    palace = coalesce(new_palace, palace),
    favor = coalesce(favor, 0) - requirement_row.favor_required
    where id = p_character_id returning * into character_row;
  insert into public.character_history (character_id, action, value, type)
  values (
    p_character_id, 'เลื่อนขั้นโดยสต๊าฟ · ' || btrim(p_note),
    old_position || ' → ' || requirement_row.next_position ||
      ' · -' || requirement_row.favor_required || ' โปรดปราน' ||
      coalesce(' · ย้ายไป' || new_palace, ''),
    'promotion'
  );
  return character_row;
end;
$$;

create or replace function public.demote_character(
  p_character_id integer,
  p_note text,
  p_palace text default null
)
returns public.characters
language plpgsql
security definer
set search_path = public
as $$
declare
  character_row public.characters;
  previous_position text;
  old_position text;
  new_palace text;
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if nullif(trim(p_note), '') is null then raise exception 'Note is required'; end if;

  select * into character_row from public.characters
  where id = p_character_id for update;
  if not found then raise exception 'Character not found'; end if;
  old_position := character_row.position;

  select current_position into previous_position
  from public.rank_requirements
  where next_position = old_position
  order by id
  limit 1;
  if previous_position is null then raise exception 'No lower rank available'; end if;

  new_palace := public.resolve_move_residence(p_character_id, previous_position, p_palace, false);
  update public.characters set position = previous_position, palace = coalesce(new_palace, palace)
  where id = p_character_id returning * into character_row;
  insert into public.character_history (character_id, action, value, type)
  values (
    p_character_id, 'ลดขั้น · ' || trim(p_note),
    old_position || ' → ' || previous_position || coalesce(' · ย้ายไป' || new_palace, ''), 'promotion'
  );
  return character_row;
end;
$$;

create or replace function public.special_appoint_character(
  p_character_id integer,
  p_role text,
  p_position text,
  p_action text,
  p_note text,
  p_restore_normal_promotion boolean default false,
  p_palace text default null
)
returns public.characters
language plpgsql
security definer
set search_path = public
as $$
declare
  character_row public.characters;
  old_role text;
  old_position text;
  target_max_slots integer;
  occupied_slots integer;
  new_palace text;
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if p_action not in ('appointment', 'imperial_demote') then raise exception 'Invalid special action'; end if;
  if nullif(trim(p_role), '') is null or nullif(trim(p_position), '') is null then
    raise exception 'Role and position are required';
  end if;
  if nullif(trim(p_note), '') is null then raise exception 'Note is required'; end if;

  select * into character_row from public.characters
  where id = p_character_id for update;
  if not found then raise exception 'Character not found'; end if;

  old_role := character_row.role;
  old_position := character_row.position;

  select max_slots into target_max_slots
  from public.rank_requirements
  where next_position = trim(p_position)
  order by id
  limit 1;
  if target_max_slots is not null and old_position is distinct from trim(p_position) then
    select count(*) into occupied_slots
    from public.characters
    where position = trim(p_position) and id <> p_character_id;
    if occupied_slots >= target_max_slots then raise exception 'Rank slots are full'; end if;
  end if;

  new_palace := public.resolve_move_residence(p_character_id, trim(p_position), p_palace, false);

  update public.characters
  set
    palace = coalesce(new_palace, palace),
    role = trim(p_role),
    position = trim(p_position),
    promotion_locked = case
      when p_action = 'imperial_demote' then true
      when p_restore_normal_promotion then false
      else promotion_locked
    end,
    promotion_lock_reason = case
      when p_action = 'imperial_demote' then trim(p_note)
      when p_restore_normal_promotion then null
      else promotion_lock_reason
    end
  where id = p_character_id
  returning * into character_row;

  insert into public.character_history (character_id, action, value, type)
  values (
    p_character_id,
    case
      when p_action = 'imperial_demote' then 'ลดขั้นพิเศษโดยพระราชโองการ · '
      else 'แต่งตั้งพิเศษ · '
    end || trim(p_note),
    coalesce(old_role, 'ไม่ระบุ') || ' / ' || coalesce(old_position, 'ไม่ระบุ') ||
      ' → ' || trim(p_role) || ' / ' || trim(p_position) || coalesce(' · ย้ายไป' || new_palace, ''),
    'promotion'
  );

  if p_restore_normal_promotion then
    insert into public.character_history (character_id, action, value, type)
    values (
      p_character_id, 'คืนสิทธิ์เลื่อนขั้นตามระบบโปรดปราน · ' || trim(p_note),
      'ปลดล็อกการเลื่อนขั้น', 'promotion'
    );
  end if;

  return character_row;
end;
$$;

revoke all on function public.promote_character_player(integer, text) from public;
revoke all on function public.promote_character_staff(integer, text, text) from public, anon;
revoke all on function public.demote_character(integer, text, text) from public, anon;
revoke all on function public.special_appoint_character(integer, text, text, text, text, boolean, text) from public, anon;
grant execute on function public.promote_character_player(integer, text) to anon, authenticated;
grant execute on function public.promote_character_staff(integer, text, text) to authenticated;
grant execute on function public.demote_character(integer, text, text) to authenticated;
grant execute on function public.special_appoint_character(integer, text, text, text, text, boolean, text) to authenticated;

-- คู่มือหน้าแลกโปรดปรานและเลื่อนขั้น: เติมเฉพาะจุด ไม่แตะข้อความที่ทีมงานแก้ไว้
update public.guide_pages set updated_at = now(), body = replace(replace(body,
  ' ไม่มีหน้าถามยืนยันอีกครั้ง', ''),
  E'\n### เลื่อนขั้นสำเร็จ',
  E'\n### เลือกตำหนักใหม่\nถ้าขั้นใหม่อยู่คนละหมู่ตำหนัก จะมีรายชื่อเรือนที่ยังว่างให้เลือกก่อน เลือกแล้วย้ายทันทีพร้อมเลื่อนขั้น\nถ้าขั้นใหม่ยังอยู่หมู่เดิม จะได้อยู่เรือนเดิม ถ้าเรือนเต็มทุกหลังก็ยังเลื่อนขั้นได้ แต่อยู่ที่เดิมไปก่อน\n[ภาพ: guide/rank-residence.jpg | เลือกเรือนที่ยังว่าง]\n\n### เลื่อนขั้นสำเร็จ')
where slug = 'rank' and body like '%### เลื่อนขั้นสำเร็จ%' and body not like '%### เลือกตำหนักใหม่%';

notify pgrst, 'reload schema';
commit;

select compound as "หมู่", count(*) as "จำนวนหลัง", sum(capacity) as "รับได้"
from public.residences group by compound order by min(sort_order);
