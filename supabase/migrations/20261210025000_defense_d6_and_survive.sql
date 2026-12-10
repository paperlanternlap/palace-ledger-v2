-- ทอยตอบสนองของเป้าหมายเป็น d6 ตามเอกสารคอมมู (สูง = ได้รับมาก)
-- 1 ไม่ได้รับ (มีหลักฐาน) · 2 ผลเบา · 3 ผลกลาง · 4–6 ผลเต็ม (5 ตรวจพบช้า · 6 แนบเนียน)
-- ผู้ติดตามที่ตรงงาน −1 แต้ม · ของลดผล 1 ระดับยังเหมือนเดิม
-- ผลถาวร: เจ้าของเลือก ตาย / ถูกส่งออกจากวัง / ไม่เปิดรับผลถาวร (ป่วยหนักแต่รอด)
begin;

alter table public.item_use_requests drop constraint if exists item_use_requests_fate_choice_check;
alter table public.item_use_requests add constraint item_use_requests_fate_choice_check
  check (fate_choice in ('death', 'exile', 'survive'));

update public.items set target_outcomes[1] = 'พิษเข้ากระแสเลือด 7 วัน ริมฝีปากและเล็บคล้ำ คอเขียวดำ ตาเหลือง อาเจียนเป็นเลือด ถึงแก่ชีวิต (เจ้าของตัวละครเลือก: ตาย ถูกส่งออกจากวัง หรือไม่เปิดรับผลถาวร)'
where name = 'รากดำขม';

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
      if helper is not null then bonus := 1; end if;
    end if;
    -- d6 ตามเอกสาร: 1 ไม่ได้รับ · 2 เล็กน้อย · 3 บางส่วน · 4 ปกติ · 5 เต็ม ตรวจพบช้า · 6 เต็ม แนบเนียน
    raw := floor(random() * 6 + 1)::integer;
    roll := greatest(1, raw - bonus);
    reason := 'ทอย d6 ได้ ' || raw || case when bonus > 0 then ' − 1 (' || helper || ' ช่วยสังเกต) = ' || roll else '' end;
    level := case when roll >= 4 then 0 when roll = 3 then 1 when roll = 2 then 2 else 3 end;
    if reduce_name is not null then
      level := least(3, level + 1);
      reason := reason || ' · ใช้' || reduce_name || ' ลดผลลง 1 ระดับ';
    end if;
    result := case level
      when 3 then 'ตรวจพบหรือไม่ได้รับสาร ไม่มีผลทางร่างกาย แต่มีหลักฐานให้ตรวจ'
      when 2 then it.target_outcomes[n]
      when 1 then it.target_outcomes[least(2, n)]
      else it.target_outcomes[1] end
      || case when level = 0 and roll = 5 then ' · ตรวจพบช้า เสียเปรียบเพิ่มเล็กน้อย'
              when level = 0 and roll = 6 then ' · แนบเนียน เหลือร่องรอยน้อยที่สุด' else '' end;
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
  if p_choice not in ('death', 'exile', 'survive') then raise exception 'Invalid choice'; end if;
  update public.item_use_requests set fate_choice = p_choice, fate_chosen_at = now(), updated_at = now()
  where id = p_request_id and target_character_id = p_character_id and fate_required and fate_choice is null;
  if not found then raise exception 'Fate not pending'; end if;
  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, 'ชะตาหลังโดนพิษ',
    case p_choice when 'death' then 'ตัวละครเสียชีวิต'
      when 'exile' then 'ป่วยซมจนถูกส่งออกจากวัง'
      else 'ไม่เปิดรับผลถาวร · ป่วยหนักแต่รอด' end, 'item');
end; $$;

revoke all on function public.roll_player_target_defense(integer, bigint) from public;
revoke all on function public.choose_player_fate(integer, bigint, text) from public;
grant execute on function public.roll_player_target_defense(integer, bigint) to anon, authenticated;
grant execute on function public.choose_player_fate(integer, bigint, text) to anon, authenticated;

commit;
