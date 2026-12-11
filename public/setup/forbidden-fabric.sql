-- ผ้าสีต้องห้าม: ลักลอบผ่านฮั่วสี่ซาน (นายหน้าตลาดจินซากวน) ทุกขั้นซื้อได้ถ้าสนิทถึง
-- สวมในที่ลับได้ สวมในที่แจ้ง = ล่วงเกินตำแหน่ง ทีมงานตัดสิน
begin;

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, use_category, default_channel,
  min_relationship, acquisition_channel_id, acquisition_risk_level, acquisition_requires_roll,
  acquisition_success_percent, is_limited, stock_quantity, updated_at)
select v.name, v.description, 30, 'rp', true, true, 'inventory', 'restricted', 'locked', 'secret', 'ของใช้ส่วนตัว',
  2, c.id, 4, true, 60, true, 2, now()
from public.acquisition_channels c
cross join (values
  ('ผ้าไหมเหลืองสด (ลักลอบ)', 'ผ้าไหมสีเหลืองสดที่สงวนไว้ให้เบื้องสูง ลักลอบมากับกองคาราวาน ผู้ไม่มีสิทธิ์ที่สวมให้ผู้อื่นเห็นถือว่าล่วงเกินตำแหน่ง'),
  ('ผ้าไหมแดงสด (ลักลอบ)', 'ผ้าไหมสีแดงสดอันเป็นสีของฮองเฮา ลักลอบมากับกองคาราวาน ผู้ไม่มีสิทธิ์ที่สวมให้ผู้อื่นเห็นถือว่าล่วงเกินตำแหน่ง')
) as v(name, description)
where c.code = 'huo-sishan'
on conflict (name) do update set description = excluded.description, acquisition_channel_id = excluded.acquisition_channel_id, updated_at = now();

insert into public.item_gm_notes (item_id, note)
select id, 'สวมในห้องตัวเองหรือต่อหน้าคนสนิท = ไม่เป็นไร · สวมในที่แจ้ง งานเลี้ยง หรือเข้าเฝ้า = ล่วงเกินตำแหน่ง ทีมงานตัดสินโทษ (ตักเตือนถึงลดขั้น) และฮองเฮาหรือผู้มีสิทธิ์ใช้เป็นเหตุเอาผิดได้'
from public.items where name in ('ผ้าไหมเหลืองสด (ลักลอบ)', 'ผ้าไหมแดงสด (ลักลอบ)')
on conflict (item_id) do update set note = excluded.note, updated_at = now();

commit;
