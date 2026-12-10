-- ชื่อหน้าที่ผู้ติดตามประจำตำแหน่งตามดอค (ฝ่าย… / ผู้…) · รันซ้ำได้
update public.position_retinue_templates t set role_title = v.title, updated_at = now()
from (values
  ('lady_in_waiting', 'นางกำนัลรับใช้ใกล้ชิด'),
  ('food_taster', 'นางกำนัลผู้ตรวจพิษ'),
  ('seamstress', 'นางกำนัลฝ่ายเย็บปัก'),
  ('kitchen_maid', 'นางกำนัลฝ่ายห้องเครื่อง'),
  ('messenger_maid', 'นางกำนัลผู้ส่งสาร'),
  ('incense_maid', 'นางกำนัลผู้ดูแลเครื่องหอม'),
  ('senior_eunuch', 'ขันทีรับใช้ใกล้ชิด'),
  ('courier_eunuch', 'ขันทีผู้ส่งของ'),
  ('gate_eunuch', 'ขันทีผู้เฝ้าประตูตำหนัก'),
  ('ledger_eunuch', 'ขันทีฝ่ายคลังของ'),
  ('escort_guard', 'องครักษ์ส่วนพระองค์'),
  ('post_guard', 'ทหารยามประจำการ')
) as v(follower_type, title)
where t.follower_type = v.follower_type;
