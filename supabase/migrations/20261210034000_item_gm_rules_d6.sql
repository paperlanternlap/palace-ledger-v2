-- (ฉบับปรับ d6) ใส่เกณฑ์ทอยซื้อ / ระดับความร้ายแรง ลงโน้ตทีมงานของแต่ละชิ้น (ผู้เล่นไม่เห็น)
-- รันซ้ำได้: ตัดบล็อกเกณฑ์เดิม (ตั้งแต่ "── เกณฑ์") ออกก่อนแล้วเขียนใหม่ตามค่าปัจจุบันของของ
begin;

with rules as (
  select i.id,
    concat_ws(E'\n',
      '── เกณฑ์ (ระบบ) ──',
      case when i.acquisition_requires_roll then concat_ws(E'\n',
        'ทอยตอนซื้อ = ลักลอบของเข้าวัง (NPC ยอมขายแล้ว) · โอกาสผ่าน ' || coalesce(i.acquisition_success_percent, 70)
          || '% (ต้องมากกว่า ' || (100 - coalesce(i.acquisition_success_percent, 70)) || ')',
        '• ไม่ผ่าน: ได้ของ · ปล่อยข่าวลือไม่ระบุชื่อ "มีของต้องห้ามลักลอบเข้าวังหลัง"',
        '• 1–5 สนิทระดับ 3: ยึดของ · NPC รับผิดเอง · ระบบคืน RP ครึ่งหนึ่ง · NPC หลบหน้า 1 สัปดาห์',
        '• 1–5 ไว้ใจระดับ 2: ยึดของ · ไม่คืนเงิน · ข่าวลือมีเบาะแสชี้มาทางผู้ซื้อ (ไม่ระบุชื่อ)',
        '• 1–5 ต่ำกว่านั้น: ยึดของ · คนขนซัดทอดชื่อผู้ซื้อ · เปิดเป็นเรื่องได้',
        '• 96–100: ได้ของ · ครั้งหน้าลดราคาหรือแถม 1 ชิ้น (ทีมงานเลือก)')
      end,
      case i.severity
        when 0 then 'ระดับ 0 ป้องกันตัว · ใช้กับตัวเอง'
        when 1 then 'ระดับ 1 เบา · กระทบโอกาส/ข้อมูลเท่านั้น ไม่ต้องทอยตอนใช้ ไม่แตะตัวละครผู้ใด'
        else concat_ws(E'\n',
          'ระดับ ' || i.severity || case when i.severity = 2 then ' กลาง' else ' หนัก' end,
          '① ทอยตอนใช้: ทีมงานตั้งโอกาสในคิวคำร้อง (พื้นฐาน ' || case when i.severity = 2 then '60' else '45' end || '%) แล้วผู้เล่นกดทอยเอง · พลาด = ข่าวลือย้อนถึงผู้สั่ง',
          '② ใช้สำเร็จ: ส่งกล่องแจ้งเป้าหมาย' || case when i.food_poison then ' (ถ้าผ่านผู้ตรวจพิษด้วยสินบน ให้ติ๊ก "ข้ามผู้ตรวจพิษ")' else '' end,
          '③ เป้าหมายทอย d6: 1 ไม่ได้รับผล · 2 ผลเบา · 3 ผลกลาง · 4–6 ผลเต็ม (5 ตรวจพบช้า · 6 แนบเนียน)',
          case when i.food_poison then 'กันอัตโนมัติ (ไม่ต้องทอย): ผู้ตรวจพิษประจำตัว' || case when i.needle_detects then ' · เข็มเงินที่กดใช้วันนั้น' else ' (เข็มเงินตรวจไม่เจอ)' end end,
          case when i.counter_follower_types is not null then 'ผู้ติดตามที่ช่วยได้: ลดผลทอย d6 ลง 1' end,
          case when i.counter_items is not null then 'ของที่กันได้ทั้งหมด (ใช้อัตโนมัติ 1 ชิ้น): ' || array_to_string(i.counter_items, ', ') end,
          case when i.counter_reduce_items is not null then 'ของที่ลดผล 1 ระดับ (ใช้อัตโนมัติ 1 ชิ้น): ' || array_to_string(i.counter_reduce_items, ', ') end,
          case when i.lethal then 'ผลเต็มถึงชีวิต: เจ้าของตัวละครเลือกเอง ตาย / ป่วยหนักจนถูกส่งออกจากวัง / รอดแบบมีแผล' end,
          'ผลถาวรต้องได้ความยินยอมของเจ้าของตัวละครเสมอ')
      end,
      case when i.requires_access then 'ผู้ใช้ต้องระบุทางเข้าถึงตัว/ของใช้ของเป้าหมาย (ติดสินบน NPC หรือผู้ติดตามอยู่ในพื้นที่จริง)' end,
      case when i.counter_hint is not null then 'สิ่งที่ขวางได้: ' || i.counter_hint end
    ) as block
  from public.items i
  where (i.acquisition_requires_roll or i.severity is not null) and i.name <> 'ไฟไหม้ตำหนัก'
)
insert into public.item_gm_notes (item_id, note)
select r.id, r.block from rules r
on conflict (item_id) do update set
  note = concat_ws(E'\n\n',
    nullif(btrim(split_part(coalesce(public.item_gm_notes.note, ''), '── เกณฑ์ (ระบบ) ──', 1)), ''),
    excluded.note),
  updated_at = now();

commit;
