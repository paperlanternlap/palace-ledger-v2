-- ของจำกัดจำนวน: เตือน "ใกล้หมด" เมื่อเหลือ 1 ชิ้น (เดิม 5 ทำให้ขึ้นเตือนทุกชิ้นตลอด)
-- รันซ้ำได้ ไม่แตะจำนวนที่เหลือ
update public.items set low_stock_threshold = 1, updated_at = now()
where is_limited and low_stock_threshold > 1;
alter table public.items alter column low_stock_threshold set default 1;

select count(*) filter (where is_limited) as "ของจำกัดทั้งหมด",
  count(*) filter (where is_limited and stock_quantity between 1 and low_stock_threshold) as "ใกล้หมด",
  count(*) filter (where is_limited and stock_quantity = 0) as "หมด"
from public.items;
