-- Restore rank requirements; insert missing rows only.
-- Source: 20260731005000_add_service_role_rank_progressions.sql
-- Service-role values are recovered from the source above.
-- Consort values are NEW defaults, not a recovered historical configuration.
-- Extend the documented early scale 10/15/20/25/30 with 35 for Jiu Pin.
-- No slot caps. Stop at Jiu Pin; higher appointments are left to staff.
-- Spellings match src/features/characters/rankOptions.js exactly.
-- Existing requirements and all character data are preserved.
begin;
lock table public.rank_requirements in share row exclusive mode;
insert into public.rank_requirements (current_position, next_position, favor_required, max_slots)
select r.current_position, r.next_position, r.favor_required, r.max_slots::integer
from (values
  ('ไฉหนวี่', 'ยวี่หนวี่', 10, null),
  ('ยวี่หนวี่', 'เป่าหลิน', 15, null),
  ('เป่าหลิน', 'ไฉเหริน', 20, null),
  ('ไฉเหริน', 'เหม่ยเหริน', 25, null),
  ('เหม่ยเหริน', 'เจี๋ยอวี๋', 30, null),
  ('เจี๋ยอวี๋', 'จิ่วผิน', 35, null),

  ('ขันทีฝึกหัด', 'ขันทีประจำฝ่ายงาน', 10, null),
  ('ขันทีประจำฝ่ายงาน', 'ขันทีประจำตำหนัก', 15, null),
  ('ขันทีประจำตำหนัก', 'ขันทีประจำตำหนักอาวุโส', 20, null),
  ('ขันทีประจำตำหนักอาวุโส', 'ขันทีรับใช้ใกล้ชิด', 25, null),
  ('ขันทีรับใช้ใกล้ชิด', 'หัวหน้าขันที', 30, null),

  ('ทหารยามใหม่', 'ทหารยามประจำการ', 10, null),
  ('ทหารยามประจำการ', 'องครักษ์ประจำประตู', 15, null),
  ('องครักษ์ประจำประตู', 'องครักษ์ส่วนพระองค์', 20, null),
  ('องครักษ์ส่วนพระองค์', 'หัวหน้าองครักษ์', 25, null),

  ('นางกำนัลฝึกหัด', 'นางกำนัลประจำฝ่ายงาน', 10, null),
  ('นางกำนัลประจำฝ่ายงาน', 'นางกำนัลประจำตำหนัก', 15, null),
  ('นางกำนัลประจำตำหนัก', 'นางกำนัลประจำตำหนักอาวุโส', 20, null),
  ('นางกำนัลประจำตำหนักอาวุโส', 'นางกำนัลรับใช้ใกล้ชิด', 25, null),
  ('นางกำนัลรับใช้ใกล้ชิด', 'ซ่างกง', 30, null)
) as r(current_position, next_position, favor_required, max_slots)
where not exists (
  select 1 from public.rank_requirements existing
  where existing.current_position = r.current_position
);
commit;
select current_position, next_position, favor_required, max_slots
from public.rank_requirements order by current_position;
