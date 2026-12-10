-- ของถวายฮ่องเต้: ของหลายแบบปนกัน ไม่บอกผู้เล่นว่าชิ้นไหนตรงพระทัย
-- ทีมงานตัดสินจากความชอบลับ (ดูโน้ตทีมงานของแต่ละชิ้น) ผู้เล่นใช้ผ่านคำร้องใช้สิ่งของตามปกติ
begin;

-- แก้คำบรรยายที่หลุดความชอบลับ
update public.items set description = 'ชาใบชั้นดี ชงแล้วรสนุ่ม ไม่เติมน้ำผึ้งหรือน้ำตาล', updated_at = now()
where name = 'ชาไม่หวานชั้นดี';

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category, default_channel,
  fulfillment_days_min, fulfillment_days_max, updated_at)
values
  ('ชาดอกกุ้ยฮวาน้ำผึ้ง', 'ชาผสมดอกกุ้ยฮวาแห้งและน้ำผึ้งป่า กลิ่นหวานหอมชื่นใจ', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'favor', 'ของถวาย', 0, 0, now()),
  ('ขนมดอกบัวไส้ถั่วแดง', 'ขนมอบรูปดอกบัว ไส้ถั่วแดงกวน ฝีมือห้องเครื่อง', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'favor', 'ของถวาย', 0, 0, now()),
  ('สำรับผักนึ่งเรียบง่าย', 'ผักตามฤดูนึ่งกับน้ำซุปใส ปรุงรสอ่อน', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'favor', 'ของถวาย', 0, 0, now()),
  ('สุราดอกท้อ', 'สุราหมักดอกท้อ กลิ่นหอมหวาน ดื่มคลายเหนื่อย', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'favor', 'ของถวาย', 0, 0, now()),
  ('ภาพวาดทิวเขาฝีมือตน', 'ม้วนภาพวาดทิวเขาและสายหมอกที่วาดด้วยมือตนเอง', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'favor', 'ของถวาย', 0, 0, now()),
  ('บทกวีคัดลายมือ', 'บทกวีที่แต่งเองและคัดด้วยลายมือบรรจง ใส่กล่องไม้', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'favor', 'ของถวาย', 0, 0, now()),
  ('ถุงพระบรรทมปักมังกร', 'ถุงหอมปักมังกรด้วยมือ บรรจุสมุนไพรช่วยให้บรรทมสบาย', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'favor', 'ของถวาย', 0, 0, now()),
  ('แท่นฝนหมึกหินตวน', 'แท่นฝนหมึกหินตวนเนื้อละเอียด ของล้ำค่าของผู้รักการเขียน', 30, 'rp', true, true, 'inventory', 'external_legal', 'public', 'favor', 'ของถวาย', 1, 2, now()),
  ('หยกแกะสลักกิเลน', 'หยกขาวแกะเป็นกิเลนนอนหมอบ เครื่องหมายแห่งความมงคล', 30, 'rp', true, true, 'inventory', 'external_legal', 'public', 'favor', 'ของถวาย', 1, 2, now())
on conflict (name) do update set description = excluded.description, cost = excluded.cost,
  use_category = excluded.use_category, default_channel = excluded.default_channel,
  acquisition_type = excluded.acquisition_type, active = true, shop_available = true, updated_at = now();

-- โน้ตทีมงาน: ตรง/ไม่ตรงความชอบลับ
insert into public.item_gm_notes (item_id, note)
select i.id, n.note from public.items i join (values
  ('ชาไม่หวานชั้นดี', 'ตรงความชอบลับ (ชาไม่หวาน) นับ 1 ข้อ ถวายได้สัปดาห์ละครั้ง'),
  ('ชาดอกกุ้ยฮวาน้ำผึ้ง', 'ของล่อ: หวาน ไม่ตรงพระทัย ถวายได้ตามมารยาท ไม่ได้โบนัส'),
  ('ขนมดอกบัวไส้ถั่วแดง', 'ของล่อ: ขนมหวาน ไม่ได้โบนัส'),
  ('สำรับผักนึ่งเรียบง่าย', 'ฮ่องเต้เสวยอาหารเรียบผิดคาด (ข้อมูลจากคนห้องเครื่อง) ทีมงานพิจารณาให้โบนัสเล็กน้อยได้'),
  ('สุราดอกท้อ', 'ของล่อ: ไม่ได้โบนัส'),
  ('ภาพวาดทิวเขาฝีมือตน', 'ไม่มีในความชอบลับ ทีมงานตัดสินจากคุณภาพโรล'),
  ('บทกวีคัดลายมือ', 'ไม่มีในความชอบลับ ทีมงานตัดสินจากคุณภาพโรล'),
  ('ถุงพระบรรทมปักมังกร', 'ของล่อ: ไม่ได้โบนัส ถ้าสมุนไพรกลิ่นฉุนจะเสียโบนัสแบบเครื่องหอมฉุน'),
  ('แท่นฝนหมึกหินตวน', 'ของล่อราคาแพง: ไม่ได้โบนัสจากความชอบลับ'),
  ('หยกแกะสลักกิเลน', 'ของล่อราคาแพง: ไม่ได้โบนัสจากความชอบลับ')
) as n(name, note) on n.name = i.name
on conflict (item_id) do update set note = excluded.note, updated_at = now();

commit;
