-- กำยานและเครื่องหอม (6 / 15 / 30 RP) ของใช้ทั่วไป ไม่มีผลระบบ ใช้ประกอบโรล
-- หมายเหตุ doc: กำยานเป็นช่องทางวางพิษที่ผู้ตรวจพิษอาหารไม่ครอบคลุม (ดูของหมวดแผนลับ)
begin;

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category,
  fulfillment_days_min, fulfillment_days_max, updated_at)
values
  ('ธูปไม้จันทน์', 'ธูปไม้จันทน์กลิ่นอบอุ่น ใช้จุดบูชาหรือจุดในห้องทุกวัน', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('ถุงหอมปักลาย', 'ถุงผ้าปักลายบรรจุดอกไม้แห้ง พกติดตัวหรือมอบให้คนสนิท', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('กำยานกฤษณา', 'กำยานไม้กฤษณา กลิ่นลึกและนิ่ง ช่วยให้หลับสบาย นิยมจุดในห้องบรรทม', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('กำยานสงบจิต', 'ตำรับจากหอดูดาว ผสมสมุนไพรหอม จุดเพื่อทำสมาธิหรือคลายความกังวล', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', 0, 0, now()),
  ('น้ำหอมดอกลิ้นจี่น้ำค้าง', 'น้ำหอมชั้นสูงจากเจียงหนาน กลั่นจากดอกลิ้นจี่น้ำค้าง ราคาแพง เป็นของขวัญที่ราชสำนักนิยม', 30, 'rp', true, true, 'inventory', 'external_legal', 'public', 'general', 1, 2, now())
on conflict (name) do update set description = excluded.description, cost = excluded.cost,
  acquisition_type = excluded.acquisition_type, fulfillment_days_min = excluded.fulfillment_days_min,
  fulfillment_days_max = excluded.fulfillment_days_max, active = true, shop_available = true, updated_at = now();

commit;
