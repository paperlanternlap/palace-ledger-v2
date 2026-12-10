-- วัสดุทั่วไป: ของใช้ธรรมดา ถือได้ไม่ผิด แต่เป็นส่วนประกอบของแผนบางอย่าง (เช่น การเผาหลักฐาน)
-- ฟางแห้ง: ไม่ขาย ได้จากการสำรวจคอกม้าเท่านั้น
begin;

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category,
  fulfillment_days_min, fulfillment_days_max, updated_at)
values
  ('น้ำมันตะเกียง', 'น้ำมันสำหรับเติมตะเกียงและโคมไฟ เบิกได้ตามปกติ แต่ถ้าเบิกมากผิดสังเกตอาจมีคนถาม', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('หินเหล็กไฟ', 'หินเหล็กไฟกับเหล็กตีไฟ ใช้จุดเตา ตะเกียง หรือกำยาน', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('เชือกป่าน', 'เชือกป่านเหนียว ใช้ผูกมัดของ ตากผ้า หรือซ่อมแซมเล็กน้อย', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('ผ้าแพรขาว', 'ผ้าแพรสีขาวผืนยาว เนื้อเรียบลื่น ใช้ในพิธีหรืองานปักเย็บ', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('ฟางแห้ง', 'ฟางแห้งกำหนึ่งที่ร่วงจากเกวียนขนหญ้าใกล้คอกม้า ติดไฟง่ายมาก', 0, 'rp', true, false, 'inventory', 'story_only', 'staff_only', 'general', 0, 0, now())
on conflict (name) do update set description = excluded.description, cost = excluded.cost,
  acquisition_type = excluded.acquisition_type, catalog_visibility = excluded.catalog_visibility,
  shop_available = excluded.shop_available, active = true, updated_at = now();

commit;
