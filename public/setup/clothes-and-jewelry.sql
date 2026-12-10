-- เสื้อผ้าและเครื่องประดับ (ราคา 6 / 15 / 30 RP) เบิกจากคลังในวัง เข้าคลังทันที
-- สีตามขั้น: เหลืองสด/แดงสด = ฮองเฮา, เหลืองทอง = ขั้น 1, เหลืองอ่อน = ขั้น 2 สีอื่นทุกขั้น
begin;

alter table public.items add column if not exists allowed_rank_groups text[];

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category, allowed_rank_groups, updated_at)
values
  -- เสื้อผ้า
  ('ชุดผ้าฝ้ายเรียบ', 'ชุดสวมประจำวัน เนื้อผ้าเบาสบาย เหมาะกับงานในตำหนัก ไม่โดดเด่นสายตาผู้ใด', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ชุดผ้าไหมสีชมพูกลีบบัว', 'ผ้าไหมสีชมพูอ่อนดั่งกลีบบัวแรกแย้ม ดูอ่อนหวาน นิยมสวมในงานชมดอกไม้', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ชุดผ้าไหมสีฟ้าคราม', 'ผ้าไหมสีฟ้าครามเย็นตา ดูสงบสุขุม เหมาะกับการเข้าเฝ้ายามเช้า', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ชุดผ้าไหมสีเขียวหยก', 'ผ้าไหมสีเขียวหยกสด สื่อถึงความสดชื่นและอายุยืน', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ชุดผ้าไหมสีม่วงกล้วยไม้', 'ผ้าไหมสีม่วงอ่อน ดูสง่าแต่ไม่ข่มผู้ใด', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ชุดไว้ทุกข์สีขาว', 'ชุดขาวล้วนสำหรับไว้ทุกข์ ห้ามสวมเข้าเฝ้าหรือร่วมงานมงคล หากสวมผิดกาลจะถือเป็นลางร้ายและล่วงเกิน', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ชุดปักหงส์สีเหลืองสด', 'สีเหลืองสดสงวนไว้สำหรับฮ่องเต้ ไทเฮา และฮองเฮา ปักลายหงส์ด้วยดิ้นทอง', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', array['ฮองเฮา'], now()),
  ('ชุดปักหงส์สีแดงสด', 'สีแดงสดคือสีของภรรยาเอก สงวนไว้ให้ฮองเฮาเพียงผู้เดียว', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', array['ฮองเฮา'], now()),
  ('ชุดปักทองสีเหลืองทอง', 'สีเหลืองทองสำหรับพระสนมขั้น 1 ปักลายดอกโบตั๋นด้วยดิ้นทอง', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', array['ฮองเฮา','ขั้น 1 ซื่อฟูเหริน'], now()),
  ('ชุดปักไหมสีเหลืองอ่อน', 'สีเหลืองอ่อนสำหรับพระสนมขั้น 2 ปักลายดอกเหมยด้วยไหมเงิน', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', array['ฮองเฮา','ขั้น 1 ซื่อฟูเหริน','ขั้น 2 จิ่วผิน'], now()),
  -- เครื่องประดับ
  ('ปิ่นไม้จันทน์', 'ปิ่นปักผมไม้จันทน์หอม เรียบง่าย ใช้ได้ทุกวัน', 6, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ปิ่นหยกขาว', 'ปิ่นหยกขาวเนื้อใส ผู้ใหญ่ในวังมักมอบให้เป็นของขวัญ', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ต่างหูไข่มุก', 'ต่างหูไข่มุกเม็ดกลม ไหวระยับยามเดิน', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('กำไลหยกเขียว', 'กำไลหยกเขียวทั้งวง เชื่อกันว่าคุ้มครองผู้สวมใส่', 15, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', null, now()),
  ('ปิ่นทองห้อยระย้า', 'ปิ่นทองห้อยระย้าไข่มุก ไหวไปตามจังหวะก้าว เป็นเครื่องหมายของผู้มีตำแหน่งสูง', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', array['ฮองเฮา','ขั้น 1 ซื่อฟูเหริน','ขั้น 2 จิ่วผิน'], now()),
  ('มงกุฎหงส์ทอง', 'มงกุฎทองประดับหงส์เก้าตัว สวมได้เฉพาะฮองเฮาในพระราชพิธี', 30, 'rp', true, true, 'inventory', 'palace_stock', 'public', 'general', array['ฮองเฮา'], now())
on conflict (name) do update set description = excluded.description, cost = excluded.cost,
  allowed_rank_groups = excluded.allowed_rank_groups, active = true, shop_available = true, updated_at = now();

commit;
