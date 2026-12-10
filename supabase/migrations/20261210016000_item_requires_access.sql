-- ของที่ต้องเข้าถึงตัว/ของใช้ของเป้าหมายจริง (วางยา โรยผง ซ่อนหลักฐาน) ฟอร์มจะถามทางเข้าถึง
-- ของที่แค่ส่งหรือปล่อยข่าว (จดหมาย ถุงเงิน ถุงสินบน บันทึกหมอ) ไม่ต้องถาม
alter table public.items add column if not exists requires_access boolean not null default false;
update public.items set requires_access = true
where name in ('ผงคัน', 'ผ้าเช็ดหน้าปักชื่อ', 'รากดำขม', 'ยาสลบอ่อน', 'ดอกเหมยโลหิตกลั่น', 'ผงหญ้าจันทร์ซีด');
