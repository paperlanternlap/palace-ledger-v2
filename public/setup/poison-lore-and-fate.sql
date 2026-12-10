-- อาการตาม lore ของยาพิษ (เรียงหนัก → เบา: [1] ทอย 1–24 · [2] 25–49 · [3] 50–69)
-- ผลที่ถึงตาย (lethal): เจ้าของตัวละครเลือกเอง ตาย หรือ ป่วยซมจนถูกส่งออกจากวัง
begin;

alter table public.items add column if not exists lethal boolean not null default false;
alter table public.item_use_requests
  add column if not exists fate_required boolean not null default false,
  add column if not exists fate_choice text check (fate_choice in ('death', 'exile')),
  add column if not exists fate_chosen_at timestamptz;

update public.items set lethal = true, target_outcomes = array[
  'พิษเข้ากระแสเลือด 7 วัน ริมฝีปากและเล็บคล้ำ คอเขียวดำ ตาเหลือง อาเจียนเป็นเลือด ถึงแก่ชีวิต (เจ้าของตัวละครเลือก: ตาย หรือป่วยซมจนถูกส่งออกจากวัง)',
  'กินไปน้อย เจ็บอกและไอเป็นเลือดเป็นพัก ๆ ต้องนอนพัก 3 วัน',
  'รู้สึกขมผิดปกติจึงคายทัน ปวดท้องและไข้ต่ำ 1 วัน']
where name = 'รากดำขม';
update public.items set target_outcomes = array[
  'หลับลึกหนึ่งช่วง ปลุกไม่ตื่น ไม่รู้ว่าเกิดอะไรขึ้นรอบตัว',
  'ง่วงงุนจนต้องเอนพัก สติเลือนลางหนึ่งช่วง',
  'มึนหัวและหาวไม่หยุดชั่วครู่']
where name = 'ยาสลบอ่อน';
update public.items set target_outcomes = array[
  'หลับลึกหนึ่งช่วง ตื่นมาปวดศีรษะรุนแรงทั้งวัน',
  'หลับไปช่วงสั้น ๆ ตื่นมาปวดศีรษะ',
  'ปวดศีรษะตุบ ๆ จนต้องพัก']
where name = 'ดอกเหมยโลหิตกลั่น';
update public.items set target_outcomes = array[
  'เห็นภาพหลอนชัดเจน และพูดหลุดหนึ่งเรื่อง (เจ้าของตัวละครเลือกว่าเรื่องอะไร)',
  'เห็นภาพหลอนชั่วครู่ แต่ไม่พูดอะไรออกไป',
  'ไข้ลดฮวบจนหน้ามืด ต้องนั่งพัก']
where name = 'ผงหญ้าจันทร์ซีด';

create or replace function public.roll_player_target_defense(p_character_id integer, p_request_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  req public.item_use_requests; it public.items;
  has_taster boolean := false; has_guard boolean := false; helper text; counter_name text;
  bonus integer := 0; reduce_name text; level integer := 3; fate boolean := false; raw integer; roll integer; result text; reason text; n integer;
begin
  select * into req from public.item_use_requests
  where id = p_request_id and target_character_id = p_character_id and target_status = 'pending' for update;
  if not found then raise exception 'Notice not found'; end if;
  select * into it from public.items where id = req.item_id;
  n := cardinality(coalesce(it.target_outcomes, '{}'));
  if coalesce(it.severity, 0) < 2 or n = 0 then raise exception 'No roll needed'; end if;

  if it.food_poison then
    has_taster := not req.bypass_taster and exists (
      select 1 from public.follower_master f
      where f.owner_character_id = p_character_id and f.follower_type = 'food_taster'
        and f.retired_at is null and coalesce(f.active, true));
    has_guard := it.needle_detects and exists (
      select 1 from public.character_daily_guards g
      where g.character_id = p_character_id and g.game_day = coalesce(req.target_game_day, public.current_game_day()));
  end if;

  -- ของแก้ทางในคลัง: ใช้ไป 1 ชิ้นอัตโนมัติ
  if not (has_taster or has_guard) and it.counter_items is not null then
    select ci.item_name into counter_name from public.character_inventory ci
    where ci.character_id = p_character_id and ci.item_name = any(it.counter_items) and ci.quantity > 0
    order by array_position(it.counter_items, ci.item_name) limit 1;
    if counter_name is not null then
      update public.character_inventory set quantity = quantity - 1
      where character_id = p_character_id and item_name = counter_name;
      delete from public.character_inventory where character_id = p_character_id and item_name = counter_name and quantity <= 0;
    end if;
  end if;

  -- ของลดผล 1 ระดับ (เช่น ผงถ่านถอนพิษ): ใช้ไป 1 ชิ้นอัตโนมัติแล้วทอยตามปกติ
  if not (has_taster or has_guard) and counter_name is null and it.counter_reduce_items is not null then
    select ci.item_name into reduce_name from public.character_inventory ci
    where ci.character_id = p_character_id and ci.item_name = any(it.counter_reduce_items) and ci.quantity > 0
    order by array_position(it.counter_reduce_items, ci.item_name) limit 1;
    if reduce_name is not null then
      update public.character_inventory set quantity = quantity - 1
      where character_id = p_character_id and item_name = reduce_name;
      delete from public.character_inventory where character_id = p_character_id and item_name = reduce_name and quantity <= 0;
    end if;
  end if;

  if has_taster or has_guard or counter_name is not null then
    roll := null;
    reason := case
      when has_taster then 'ผู้ตรวจพิษชิมพบสิ่งผิดปกติก่อนถึงท่าน'
      when has_guard then 'เข็มเงินดำทันทีที่แตะอาหาร'
      else 'ท่านมี' || counter_name || 'ติดตัว จึงแก้ได้ทัน (ใช้ไป 1 ชิ้น)' end;
    result := 'รู้ตัวทัน ไม่ได้รับผล';
  else
    if it.counter_follower_types is not null then
      select f.name into helper from public.follower_master f
      where f.owner_character_id = p_character_id and f.follower_type = any(it.counter_follower_types)
        and f.retired_at is null and coalesce(f.active, true)
      limit 1;
      if helper is not null then bonus := 20; end if;
    end if;
    raw := floor(random() * 100 + 1)::integer;
    roll := least(100, raw + bonus);
    reason := 'ทอยตอบสนอง ' || raw || case when bonus > 0 then ' + ' || bonus || ' (' || helper || ' ช่วยสังเกต) = ' || roll else '' end;
    level := case when roll >= 70 then 3 when roll >= 50 then 2 when roll >= 25 then 1 else 0 end;
    if reduce_name is not null then
      level := least(3, level + 1);
      reason := reason || ' · ใช้' || reduce_name || ' ลดผลลง 1 ระดับ';
    end if;
    result := case level
      when 3 then 'รู้ตัวทัน ไม่ได้รับผล'
      when 2 then it.target_outcomes[n]
      when 1 then it.target_outcomes[least(2, n)]
      else it.target_outcomes[1] end;
  end if;

  fate := coalesce(it.lethal, false) and level = 0 and roll is not null;

  update public.item_use_requests set target_status = 'answered', target_choice = result,
    defense_roll = roll, defense_result = reason, fate_required = fate, target_answered_at = now(), updated_at = now()
  where id = p_request_id;

  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, 'รับมือสิ่งผิดปกติ', reason || ' · ' || result, 'item');

  return jsonb_build_object('roll', roll, 'reason', reason, 'result', result, 'fate_required', fate);
end; $$;

create or replace function public.choose_player_fate(p_character_id integer, p_request_id bigint, p_choice text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_choice not in ('death', 'exile') then raise exception 'Invalid choice'; end if;
  update public.item_use_requests set fate_choice = p_choice, fate_chosen_at = now(), updated_at = now()
  where id = p_request_id and target_character_id = p_character_id and fate_required and fate_choice is null;
  if not found then raise exception 'Fate not pending'; end if;
  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, 'ชะตาหลังโดนพิษ',
    case p_choice when 'death' then 'ตัวละครเสียชีวิต' else 'ป่วยซมจนถูกส่งออกจากวัง' end, 'item');
end; $$;

drop function if exists public.get_player_target_notices(integer);
create or replace function public.get_player_target_notices(p_character_id integer)
returns table (id bigint, notice text, options text[], severity smallint, deadline timestamptz, needs_roll boolean,
  fate_pending boolean, result text, reason text, roll integer)
language sql security definer set search_path = public stable as $$
  select r.id, r.target_notice, coalesce(i.target_outcomes, '{}'), i.severity, r.target_deadline,
    coalesce(i.severity, 0) >= 2 and cardinality(coalesce(i.target_outcomes, '{}')) > 0,
    r.fate_required and r.fate_choice is null, r.target_choice, r.defense_result, r.defense_roll
  from public.item_use_requests r join public.items i on i.id = r.item_id
  where r.target_character_id = p_character_id
    and (r.target_status = 'pending' or (r.fate_required and r.fate_choice is null))
  order by r.target_deadline;
$$;

revoke all on function public.roll_player_target_defense(integer, bigint) from public;
revoke all on function public.choose_player_fate(integer, bigint, text) from public;
revoke all on function public.get_player_target_notices(integer) from public;
grant execute on function public.roll_player_target_defense(integer, bigint) to anon, authenticated;
grant execute on function public.choose_player_fate(integer, bigint, text) to anon, authenticated;
grant execute on function public.get_player_target_notices(integer) to anon, authenticated;

commit;
