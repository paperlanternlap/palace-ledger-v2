-- ตุ๊กตาคุณไสย: ของใส่ร้าย ไม่มีฤทธิ์ สาปใครไม่ได้ ใช้วางในห้องคนอื่นให้ถูกค้นเจอ
-- วาง: โอกาสเท่าการลอบเผา (40% − เวรยามของเป้าหมาย ต่ำสุด 10%) ทอย 1–5 ถูกจับพร้อมตุ๊กตา
-- สำเร็จ: ตุ๊กตาเข้าคลังเป้าหมายเงียบ ๆ ไม่มีการแจ้งเตือน เจ้าของเห็นเองเมื่อเปิดคลัง
-- + จำกัดจำนวนของหายาก
begin;

-- ผู้ขาย: นักพรตจั๋วอิ๋น
insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category, default_channel,
  min_relationship, acquisition_channel_id, acquisition_risk_level, acquisition_requires_roll,
  acquisition_success_percent, is_limited, stock_quantity, transferable, updated_at)
select 'ตุ๊กตาคุณไสย',
  'ตุ๊กตาผ้าเย็บหยาบ ปักเข็มเต็มตัว มีกระดาษเขียนวันเดือนปีเกิดซ่อนอยู่ในท้อง ใครมีไว้ในครอบครองถือเป็นความผิดร้ายแรง',
  30, 'rp', true, true, 'inventory', 'restricted', 'locked', 'secret', 'ห้องพัก',
  3, c.id, 5, true, 50, true, 2, true, now()
from public.acquisition_channels c where c.code = 'zhuo-yin'
on conflict (name) do update set description = excluded.description, cost = excluded.cost,
  acquisition_channel_id = excluded.acquisition_channel_id, min_relationship = excluded.min_relationship,
  acquisition_success_percent = excluded.acquisition_success_percent, updated_at = now();

insert into public.item_gm_notes (item_id, note)
select id, 'ไม่มีฤทธิ์จริง ใช้ใส่ร้ายเท่านั้น · วางผ่านปุ่ม "แอบวาง" ในคลัง · ถ้าเจ้าของห้องมีนางกำนัลช่างสังเกต ทีมงานทอยวันละครั้ง 30% ว่าเจอก่อนแล้วบอกเจ้าของ · ถ้ามีผู้แจ้งค้นตำหนักขณะที่ตุ๊กตายังอยู่ในคลัง = หลักฐานคุณไสย เปิดไต่สวน · เจ้าของทิ้ง เผา หรือส่งต่อได้ตามปกติ'
from public.items where name = 'ตุ๊กตาคุณไสย'
on conflict (item_id) do update set note = excluded.note, updated_at = now();

create or replace function public.plant_player_doll(
  p_character_id integer, p_target_character_id integer, p_access_method text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  chance integer; roll integer; outcome text; rumor text; me text; target_name text; doll bigint;
begin
  if p_target_character_id is null or p_target_character_id = p_character_id then raise exception 'Target required'; end if;
  if nullif(btrim(p_access_method), '') is null then raise exception 'Access required'; end if;
  if not exists (select 1 from public.character_inventory
      where character_id = p_character_id and item_name = 'ตุ๊กตาคุณไสย' and quantity > 0) then
    raise exception 'Doll not found'; end if;

  select name into me from public.characters where id = p_character_id;
  select name into target_name from public.characters where id = p_target_character_id;
  chance := public.arson_chance('other', p_target_character_id);
  roll := floor(random() * 100 + 1)::integer;

  if roll <= 5 then
    outcome := 'caught';
    rumor := 'เวรยามจับ ' || me || ' ได้ขณะลอบเข้าตำหนักของ ' || target_name || ' ในมือถือตุ๊กตาคุณไสย';
  elsif roll > 100 - chance then
    outcome := 'success';
    rumor := null;
  else
    outcome := 'failed';
    rumor := 'มีคนเห็นเงาคนลอบเข้าตำหนักของ ' || target_name || ' ยามวิกาล';
  end if;

  -- ตุ๊กตาออกจากมือผู้วางเสมอ (ถูกยึดหรือทิ้งหนี) ยกเว้นล้มเหลวธรรมดาซึ่งยังเก็บไว้ได้
  if outcome <> 'failed' then
    update public.character_inventory set quantity = quantity - 1
    where character_id = p_character_id and item_name = 'ตุ๊กตาคุณไสย';
    delete from public.character_inventory where character_id = p_character_id and item_name = 'ตุ๊กตาคุณไสย' and quantity <= 0;
  end if;
  if outcome = 'success' then
    insert into public.character_inventory (character_id, item_name, quantity)
    values (p_target_character_id, 'ตุ๊กตาคุณไสย', 1)
    on conflict (character_id, item_name) do update set quantity = public.character_inventory.quantity + 1;
  end if;

  select id into doll from public.items where name = 'ตุ๊กตาคุณไสย';
  insert into public.item_use_requests (requester_character_id, item_id, quantity, request_type,
    target_character_id, use_channel, desired_effect, details, access_method, status, item_reserved)
  values (p_character_id, doll, 1, 'secret_plan', p_target_character_id, 'ห้องพัก',
    'แอบวางตุ๊กตาคุณไสยในตำหนักของ ' || target_name,
    'โอกาส ' || chance || '% · ทอย ' || roll || ' · ผล: ' || outcome || coalesce(' · ข่าวลือ: ' || rumor, ' · วางสำเร็จ ไม่มีใครเห็น'),
    btrim(p_access_method), 'action_pending', false);

  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, 'แอบวางของ', 'โอกาส ' || chance || '% · ทอย ' || roll || coalesce(' · ' || rumor, ' · วางสำเร็จ'), 'item');

  return jsonb_build_object('chance', chance, 'roll', roll, 'outcome', outcome, 'rumor', rumor);
end; $$;

revoke all on function public.plant_player_doll(integer, integer, text) from public;
grant execute on function public.plant_player_doll(integer, integer, text) to anon, authenticated;

-- จำกัดจำนวนของหายาก (ชื่อที่ยังไม่มีในระบบจะถูกข้ามไป)
update public.items i set is_limited = true, stock_quantity = l.qty, updated_at = now()
from (values
  -- ชิ้นเดียวในวัง
  ('มงกุฎหงส์ทอง', 1), ('หยกแกะสลักกิเลน', 1), ('แท่นฝนหมึกหินตวน', 1),
  ('น้ำทิพย์สำนักเมฆาดำ', 1), ('ใบผ่านท่าและเรือข้ามไปตงไห่', 1), ('ชุดนักบวชปลอมตัว', 1),
  ('ใบอนุญาตออกวัด', 1),
  -- มีน้อย
  ('รากดำขม', 2), ('ดอกเหมยโลหิตกลั่น', 2), ('ร่างคัดลอกเอกสาร', 2),
  ('ป้ายผ่านประตู (ของจริง)', 2), ('ตารางเวรประตู (ของจริง)', 2), ('กุญแจสำรอง (ของจริง)', 2),
  ('ยาสลบอ่อน', 3), ('น้ำค้างเขาเซียนหมิง', 3), ('น้ำหอมดอกลิ้นจี่น้ำค้าง', 3),
  ('ชุดปักทองสีเหลืองทอง', 4), ('ปิ่นทองห้อยระย้า', 4)
) as l(name, qty)
where i.name = l.name and not i.is_limited;

commit;
