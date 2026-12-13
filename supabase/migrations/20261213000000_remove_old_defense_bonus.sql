-- ตัดกติกาเก่า "(ทอยตอบสนอง +20)" ออกจากของ 6 ชิ้น เพราะตอนนี้ใช้ d6 และผู้ติดตามลดผลลง 1 แทนแล้ว
-- แก้แค่ข้อความ ไม่กระทบการคำนวณ รันซ้ำได้
begin;
update public.items
set counter_hint = replace(counter_hint, ' (ทอยตอบสนอง +20)', ''), updated_at = now()
where counter_hint like '%(ทอยตอบสนอง +20)%';

update public.item_gm_notes
set note = replace(note, ' (ทอยตอบสนอง +20)', ''), updated_at = now()
where note like '%(ทอยตอบสนอง +20)%';
commit;

-- ต้องได้ 0 ทั้งสองช่อง
select
  (select count(*) from public.items where counter_hint like '%ทอยตอบสนอง +20%') as "ไอเท็มที่ยังเหลือ",
  (select count(*) from public.item_gm_notes where note like '%ทอยตอบสนอง +20%') as "โน้ตที่ยังเหลือ";
