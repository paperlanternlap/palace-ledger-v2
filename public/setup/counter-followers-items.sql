-- สิ่งที่ขวางได้มีผลจริงตอนเป้าหมายทอยตอบสนอง
-- • ผู้ติดตามที่ตรงงาน (counter_follower_types) ของเป้าหมาย → ทอยตอบสนอง +20 (ไม่กันได้เต็ม)
-- • ของแก้ทาง (counter_items) ในคลังเป้าหมาย → ใช้ไป 1 ชิ้นอัตโนมัติ ไม่ได้รับผล
-- • ผู้ตรวจพิษ / เข็มเงินของวันนั้น ยังกันยาพิษในอาหารได้เต็มเหมือนเดิม
begin;

alter table public.items
  add column if not exists counter_follower_types text[],
  add column if not exists counter_items text[];

update public.items set counter_follower_types = array['observant_maid', 'seamstress'],
  counter_items = array['ยาแก้ผื่นสูตรหลวง'],
  counter_hint = 'ผู้ติดตามช่างสังเกตหรือช่างเย็บถักของเป้าหมาย (ทอยตอบสนอง +20) · ยาแก้ผื่นสูตรหลวงในคลังเป้าหมาย (กันได้ทั้งหมด)'
where name = 'ผงคัน';
update public.items set counter_follower_types = array['seamstress', 'observant_maid'],
  counter_hint = 'ผู้ติดตามช่างเย็บถักหรือช่างสังเกตของเป้าหมายดูออกว่าลายปักปลอม (ทอยตอบสนอง +20)'
where name = 'ผ้าเช็ดหน้าปักชื่อ';
update public.items set counter_follower_types = array['cook', 'kitchen_maid', 'physician_aide'],
  counter_items = array['ผงถ่านถอนพิษคุณภาพดี', 'ผงถ่านถอนพิษ'],
  counter_hint = 'ผู้ตรวจพิษประจำตำหนักหรือเข็มเงินของวันนั้น (กันได้ทั้งหมด) · ผู้ติดตามคนครัวหรือผู้ช่วยหมอ (ทอยตอบสนอง +20) · ผงถ่านถอนพิษในคลังเป้าหมาย (กันได้ทั้งหมด)'
where name in ('ยาสลบอ่อน', 'ดอกเหมยโลหิตกลั่น', 'ผงหญ้าจันทร์ซีด');
update public.items set counter_follower_types = array['cook', 'kitchen_maid', 'physician_aide'],
  counter_items = array['น้ำค้างเขาเซียนหมิง'],
  counter_hint = 'ผู้ตรวจพิษประจำตำหนัก (กันได้ทั้งหมด · เข็มเงินตรวจไม่ได้) · ผู้ติดตามคนครัวหรือผู้ช่วยหมอ (ทอยตอบสนอง +20) · น้ำค้างเขาเซียนหมิงในคลังเป้าหมาย (กันได้ทั้งหมด)'
where name = 'รากดำขม';

create or replace function public.roll_player_target_defense(p_character_id integer, p_request_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  req public.item_use_requests; it public.items;
  has_taster boolean := false; has_guard boolean := false; helper text; counter_name text;
  bonus integer := 0; raw integer; roll integer; result text; reason text; n integer;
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
    result := case
      when roll >= 70 then 'รู้ตัวทัน ไม่ได้รับผล'
      when roll >= 50 then it.target_outcomes[n]
      when roll >= 25 then it.target_outcomes[least(2, n)]
      else it.target_outcomes[1] end;
  end if;

  update public.item_use_requests set target_status = 'answered', target_choice = result,
    defense_roll = roll, defense_result = reason, target_answered_at = now(), updated_at = now()
  where id = p_request_id;

  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, 'รับมือสิ่งผิดปกติ', reason || ' · ' || result, 'item');

  return jsonb_build_object('roll', roll, 'reason', reason, 'result', result);
end; $$;

revoke all on function public.roll_player_target_defense(integer, bigint) from public;
grant execute on function public.roll_player_target_defense(integer, bigint) to anon, authenticated;

commit;
