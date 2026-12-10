-- ลอบวางเพลิง: ใช้ น้ำมันตะเกียง + หินเหล็กไฟ + ฟางแห้ง (หมดทั้งสามชิ้น)
-- ก. ห้องตัวเอง 70%: ทำลายหลักฐานในคลังตัวเอง
-- ข. ตำหนักคนอื่น 40% − 3%/นางกำนัลหรือขันทีตามตำแหน่ง − 5%/องครักษ์ ต่ำสุด 10%
--    สำเร็จ = เป้าหมายได้รับแจ้งและทอย d6 แบบเดียวกับการวางยา (แตะแค่ของและสถานที่ ไม่ทำร้ายตัวละคร)
-- ทอย 1–5 = ถูกจับได้คาหนังคาเขา
begin;

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category, default_channel,
  severity, target_outcomes, counter_follower_types, updated_at)
values ('ไฟไหม้ตำหนัก', 'เพลิงที่มีผู้ลอบจุดในตำหนัก', 0, 'rp', true, false, 'inventory', 'story_only', 'staff_only',
  'secret', 'ห้องพัก', 2,
  array[
    'ไฟไหม้ถึงห้องเก็บของ ของในคลัง 1 ชิ้นไหม้เสียหาย (ทีมงานสุ่ม) ตำหนักต้องซ่อมแซม',
    'ไฟไหม้ชายคาและม่าน ตำหนักเสียหายบางส่วน ของในคลังรอด',
    'ควันคลุ้ง ดับได้ทันก่อนลาม เหลือแค่รอยเขม่า'
  ],
  array['observant_maid'], now())
on conflict (name) do update set target_outcomes = excluded.target_outcomes, severity = excluded.severity,
  counter_follower_types = excluded.counter_follower_types, updated_at = now();

create or replace function public.arson_chance(p_mode text, p_target_character_id integer)
returns integer language sql stable security definer set search_path = public as $$
  select case when p_mode = 'own' then 70 else coalesce((
    select greatest(10, 40 - 3 * (p.retinue_maid + p.retinue_eunuch) - 5 * p.retinue_guard)
    from public.characters c join public.position_catalog p on p.position = c.position
    where c.id = p_target_character_id), 40) end;
$$;

create or replace function public.start_player_arson(
  p_character_id integer,
  p_mode text,                       -- 'own' | 'other'
  p_target_character_id integer default null,
  p_evidence_item text default null, -- เฉพาะ own
  p_access_method text default null  -- เฉพาะ other
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  mats text[] := array['น้ำมันตะเกียง', 'หินเหล็กไฟ', 'ฟางแห้ง'];
  m text; chance integer; roll integer; outcome text; rumor text; me text; target_name text;
  fire_item bigint; req_id bigint;
begin
  if p_mode not in ('own', 'other') then raise exception 'Invalid mode'; end if;
  if p_mode = 'other' and (p_target_character_id is null or p_target_character_id = p_character_id) then
    raise exception 'Target required'; end if;
  if p_mode = 'other' and nullif(btrim(p_access_method), '') is null then raise exception 'Access required'; end if;
  if p_mode = 'own' and not exists (select 1 from public.character_inventory
      where character_id = p_character_id and item_name = p_evidence_item and quantity > 0) then
    raise exception 'Evidence not found'; end if;

  foreach m in array mats loop
    if not exists (select 1 from public.character_inventory
        where character_id = p_character_id and item_name = m and quantity > 0) then
      raise exception 'Missing material: %', m; end if;
  end loop;
  foreach m in array mats loop
    update public.character_inventory set quantity = quantity - 1 where character_id = p_character_id and item_name = m;
    delete from public.character_inventory where character_id = p_character_id and item_name = m and quantity <= 0;
  end loop;

  select name into me from public.characters where id = p_character_id;
  select name into target_name from public.characters where id = p_target_character_id;
  chance := public.arson_chance(p_mode, p_target_character_id);
  roll := floor(random() * 100 + 1)::integer;

  if roll <= 5 then
    outcome := 'caught';
    rumor := case when p_mode = 'own'
      then 'นางกำนัลเห็น ' || me || ' จุดไฟในห้องตนเอง'
      else 'เวรยามจับได้คาหนังคาเขาว่า ' || me || ' ลอบวางเพลิงตำหนักของ ' || target_name end;
  elsif roll > 100 - chance then
    outcome := 'success';
    if p_mode = 'own' then
      update public.character_inventory set quantity = quantity - 1
      where character_id = p_character_id and item_name = p_evidence_item;
      delete from public.character_inventory where character_id = p_character_id and item_name = p_evidence_item and quantity <= 0;
      rumor := 'เกิดเพลิงไหม้เล็กน้อยในตำหนักของ ' || me || ' ไม่ทราบสาเหตุ';
    else
      rumor := 'เกิดเพลิงไหม้ในตำหนักของ ' || target_name || ' ไม่ทราบสาเหตุ';
    end if;
  else
    outcome := 'failed';
    rumor := case when p_mode = 'own'
      then 'ไฟลามในตำหนักของ ' || me || ' ทีมงานเปิดไต่สวน หลักฐานอาจรอดครึ่งหนึ่ง'
      else 'เวรยามเห็นเงาคนลอบวางเพลิงใกล้ตำหนักของ ' || target_name || ' ยังไม่รู้ว่าเป็นใคร' end;
  end if;

  select id into fire_item from public.items where name = 'ไฟไหม้ตำหนัก';
  insert into public.item_use_requests (requester_character_id, item_id, quantity, request_type,
    target_character_id, use_channel, desired_effect, details, access_method, status, item_reserved)
  values (p_character_id, fire_item, 1, case when p_mode = 'own' then 'self' else 'secret_plan' end,
    case when p_mode = 'other' then p_target_character_id end, 'ห้องพัก',
    case when p_mode = 'own' then 'เผาทำลายหลักฐาน: ' || p_evidence_item else 'ลอบวางเพลิงตำหนักของ ' || target_name end,
    'โอกาส ' || chance || '% · ทอย ' || roll || ' · ผล: ' || outcome || ' · ข่าวลือ: ' || rumor,
    nullif(btrim(p_access_method), ''), 'action_pending', false)
  returning id into req_id;

  if p_mode = 'other' and outcome = 'success' then
    update public.item_use_requests set target_status = 'pending',
      target_notice = 'ยามดึก มีควันไฟพวยพุ่งจากตำหนักของท่าน',
      target_game_day = public.current_game_day(), target_deadline = now() + interval '24 hours'
    where id = req_id;
  end if;

  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, case when p_mode = 'own' then 'เผาหลักฐาน' else 'ลอบวางเพลิง' end,
    'โอกาส ' || chance || '% · ทอย ' || roll || ' · ' || rumor, 'item');

  return jsonb_build_object('chance', chance, 'roll', roll, 'outcome', outcome, 'rumor', rumor);
end; $$;

revoke all on function public.start_player_arson(integer, text, integer, text, text) from public;
grant execute on function public.start_player_arson(integer, text, integer, text, text) to anon, authenticated;
grant execute on function public.arson_chance(text, integer) to anon, authenticated;

commit;
