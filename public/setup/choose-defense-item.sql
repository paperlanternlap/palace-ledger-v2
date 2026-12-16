-- ของแก้ทางในคลัง: ระบบแค่แนะนำ ผู้เล่นเลือกเองว่าจะใช้หรือไม่ใช้ก่อนทอย
-- p_use_item: ชื่อของ = ใช้ชิ้นนั้น · ค่าว่าง = ไม่ใช้ · '*' = หยิบให้เองแบบเดิม (เว็บรุ่นเก่ายังใช้ได้)
-- รันซ้ำได้
begin;

drop function if exists public.roll_player_target_defense(integer, bigint);
create or replace function public.roll_player_target_defense(p_character_id integer, p_request_id bigint, p_use_item text default '*')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  req public.item_use_requests; it public.items;
  has_taster boolean := false; has_guard boolean := false; helper text; counter_name text;
  bonus integer := 0; reduce_name text; level integer := 3; fate boolean := false; raw integer; roll integer; wanted text := nullif(btrim(p_use_item), ''); result text; reason text; n integer;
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

  -- ของที่เลือกต้องเป็นของที่ช่วยเรื่องนี้ได้ และยังมีอยู่ในคลัง
  if wanted is not null and wanted <> '*' and not exists (
    select 1 from public.character_inventory ci
    where ci.character_id = p_character_id and ci.item_name = wanted and ci.quantity > 0
      and (ci.item_name = any(coalesce(it.counter_items, '{}')) or ci.item_name = any(coalesce(it.counter_reduce_items, '{}')))) then
    raise exception 'Defense item not available';
  end if;

  -- ของแก้ทางในคลัง: ใช้ไป 1 ชิ้นเมื่อผู้เล่นเลือกใช้ (ถ้าคนตรวจพิษหรือเข็มเงินกันไว้แล้ว ไม่เสียของ)
  if not (has_taster or has_guard) and it.counter_items is not null then
    select ci.item_name into counter_name from public.character_inventory ci
    where ci.character_id = p_character_id and ci.item_name = any(it.counter_items) and ci.quantity > 0
      and (wanted = '*' or ci.item_name = wanted)
    order by array_position(it.counter_items, ci.item_name) limit 1;
    if counter_name is not null then
      update public.character_inventory set quantity = quantity - 1
      where character_id = p_character_id and item_name = counter_name;
      delete from public.character_inventory where character_id = p_character_id and item_name = counter_name and quantity <= 0;
    end if;
  end if;

  -- ของลดผล 1 ระดับ (เช่น ผงถ่านถอนพิษ): ใช้ไป 1 ชิ้นเมื่อผู้เล่นเลือกใช้ แล้วทอยตามปกติ
  if not (has_taster or has_guard) and counter_name is null and it.counter_reduce_items is not null then
    select ci.item_name into reduce_name from public.character_inventory ci
    where ci.character_id = p_character_id and ci.item_name = any(it.counter_reduce_items) and ci.quantity > 0
      and (wanted = '*' or ci.item_name = wanted)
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

drop function if exists public.get_player_target_notices(integer);
create or replace function public.get_player_target_notices(p_character_id integer)
returns table (id bigint, notice text, options text[], severity smallint, deadline timestamptz, needs_roll boolean,
  fate_pending boolean, result text, reason text, roll integer, defense_items jsonb)
language sql security definer set search_path = public stable as $$
  select r.id, r.target_notice, coalesce(i.target_outcomes, '{}'), i.severity, r.target_deadline,
    coalesce(i.severity, 0) >= 2 and cardinality(coalesce(i.target_outcomes, '{}')) > 0,
    r.fate_required and r.fate_choice is null, r.target_choice, r.defense_result, r.defense_roll,
    case when r.target_status = 'pending' and coalesce(i.severity, 0) >= 2 then coalesce((
      select jsonb_agg(jsonb_build_object('name', o.item_name, 'quantity', o.quantity, 'blocks', o.blocks)
        order by o.blocks desc, o.pos, o.item_name)
      from (
        select ci.item_name, sum(ci.quantity) as quantity,
          ci.item_name = any(coalesce(i.counter_items, '{}')) as blocks,
          coalesce(array_position(i.counter_items, ci.item_name), array_position(i.counter_reduce_items, ci.item_name)) as pos
        from public.character_inventory ci
        where ci.character_id = p_character_id and ci.quantity > 0
          and (ci.item_name = any(coalesce(i.counter_items, '{}')) or ci.item_name = any(coalesce(i.counter_reduce_items, '{}')))
        group by ci.item_name
      ) o), '[]'::jsonb) else '[]'::jsonb end
  from public.item_use_requests r join public.items i on i.id = r.item_id
  where r.target_character_id = p_character_id
    and (r.target_status = 'pending' or (r.fate_required and r.fate_choice is null))
  order by r.target_deadline;
$$;

revoke all on function public.roll_player_target_defense(integer, bigint, text) from public;
revoke all on function public.get_player_target_notices(integer) from public;
grant execute on function public.roll_player_target_defense(integer, bigint, text) to anon, authenticated;
grant execute on function public.get_player_target_notices(integer) to anon, authenticated;

-- คู่มือ: แก้เฉพาะบรรทัดเดิม
update public.guide_pages set updated_at = now(), body = replace(body,
  '- ของแก้ทางในคลัง ระบบหยิบใช้ให้เอง 1 ชิ้น',
  '- ของแก้ทางในคลัง ระบบจะแนะนำให้ว่าชิ้นไหนช่วยได้ ท่านเลือกเองว่าจะใช้หรือไม่ใช้ก่อนทอย')
where slug = 'defend';
update public.guide_pages set updated_at = now(), body = replace(body,
  'ยิ่งแต้มน้อยยิ่งดี ระบบเช็กตัวช่วยของท่านให้เอง',
  'ยิ่งแต้มน้อยยิ่งดี ถ้ามีของที่ช่วยได้ ให้เลือกก่อนว่าจะใช้หรือไม่ใช้ ส่วนผู้ติดตามช่วยให้เอง')
where slug = 'defend';

notify pgrst, 'reload schema';
commit;

select case when body like '%เลือกเองว่าจะใช้หรือไม่ใช้ก่อนทอย%' then 'เรียบร้อย' else 'ระบบแก้แล้ว แต่ไม่พบบรรทัดเดิมในคู่มือ' end as "ผล"
from public.guide_pages where slug = 'defend';
