-- เครื่องดนตรีหายาก: ชิ้นเดียวในวัง (จำกัด 1 ชิ้น) มีชื่อและประวัติ ใครแลกไปก่อนได้ครอบครอง
-- เครื่องดนตรีธรรมดาตัวละครพกมาเองได้ตามโรล ไม่ต้องซื้อ
begin;

-- ล้างรายการธรรมดาจากรุ่นก่อน (ถ้ารันไปแล้ว)
update public.items set active = false, shop_available = false, updated_at = now()
where name in ('ขลุ่ยไม้ไผ่', 'ผีผา', 'กู่เจิง', 'กู่ฉินจากจิ้งสุ่ย')
  and not exists (select 1 from public.character_inventory ci where ci.item_name = items.name);

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category,
  is_limited, stock_quantity, fulfillment_days_min, fulfillment_days_max, updated_at)
values
  ('ขลุ่ยหยกเขียว "เสียงนกกาเหว่า"', 'ขลุ่ยหยกเขียวทั้งเลา เสียงใสเหมือนนกกาเหว่าร้องยามรุ่งสาง ว่ากันว่าพระสนมรุ่นก่อนเป่าจนฮ่องเต้องค์ก่อนเสด็จมาฟังถึงสวน', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', true, 1, 0, 0, now()),
  ('ผีผางาช้าง "จันทร์ทอดเงา"', 'ผีผาประดับงาช้างลายดวงจันทร์บนผิวน้ำ ของบรรณาการจากแดนตะวันตก เก็บไว้ในคลังดนตรีหลวงมาหลายรัชกาล', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', true, 1, 0, 0, now()),
  ('กู่เจิงไม้อู๋ถง "สายธารฤดูใบไม้ผลิ"', 'กู่เจิงไม้อู๋ถงอายุร้อยปี สายไหมบริสุทธิ์ เสียงพลิ้วเหมือนน้ำแข็งละลาย ช่างหลวงทำไว้ถวายในงานมงคลครั้งหนึ่ง', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', true, 1, 0, 0, now()),
  ('กู่ฉินโบราณ "ลมสนพันปี"', 'พิณเจ็ดสายของปรมาจารย์แห่งสำนักจิ้งสุ่ย เจียงหนาน มีรอยแตกลายงูบนผิวรักตามอายุ ผู้รู้ดนตรีเห็นแล้วต้องหยุดฟัง', 30, 'rp', true, true, 'inventory', 'external_legal', 'public', 'general', true, 1, 2, 3, now())
on conflict (name) do update set description = excluded.description, cost = excluded.cost,
  acquisition_type = excluded.acquisition_type, is_limited = excluded.is_limited,
  fulfillment_days_min = excluded.fulfillment_days_min, fulfillment_days_max = excluded.fulfillment_days_max,
  active = true, shop_available = true, updated_at = now();

commit;
