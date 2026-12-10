-- ของหมวดแผนลับ (secret): กลยุทธ์ผู้เล่น ไม่ผูกเนื้อเรื่อง
-- จดหมาย = เบิกจากคลังหลวงปกติ / ที่เหลือซื้อผ่าน NPC เดิม
-- ทุกชิ้นต้องเลือกเป้าหมาย และผู้เล่นต้องทอยเองตอนใช้ (ทอยตอนซื้อก็เป็นผู้เล่นทอยในแอพ)
create temporary table secret_items (
  name text, description text, route text, npc text, lvl int, cost int, news text, channel text
) on commit drop;

insert into secret_items values
('จดหมายไม่ระบุผู้ส่ง',
 'กระดาษและซองเปล่าจากคลังหลวง ใช้เขียนปล่อยข่าวลือหนึ่งเรื่องเกี่ยวกับเป้าหมาย ข่าวกระจายในหมู่นางกำนัลภายในไม่กี่วัน ลายมืออาจถูกสืบย้อนได้',
 'palace', null, 0, 10, 'low', 'ข่าวลือในวังหลัง'),
('ถุงเงินปิดปาก',
 'ติดสินบนนางกำนัลหรือขันทีหนึ่งคนให้ช่วยกระจายข่าว หรือให้เงียบเรื่องที่รู้ ถ้าผู้รับเงินถูกสอบสวนอาจซัดทอดถึงผู้ให้',
 'npc', 'huo-sishan', 1, 15, 'medium', 'นางกำนัลและขันที'),
('ผ้าเช็ดหน้าปักชื่อ',
 'หลักฐานปลอมสำหรับใส่ความเป้าหมายเรื่องชู้สาว ร้ายแรงมาก หากถูกพิสูจน์ว่าปลอม ผู้วางแผนจะโดนหนัก',
 'npc', 'ren-momo', 2, 30, 'high', 'หลักฐานใส่ความ'),
('บันทึกลับของหมอหลวง',
 'ปล่อยข่าวเรื่องอาการป่วยหรือการตั้งครรภ์ของเป้าหมาย คนเชื่อถือเพราะมาจากกองโอสถ แต่หมอหลวงอาจถูกเรียกสอบ',
 'npc', 'ding-wanqing', 2, 30, 'medium', 'กองโอสถ');

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, item_kind, news_risk, single_use,
  min_relationship, acquisition_channel_id, is_limited, stock_quantity, acquisition_risk_level,
  acquisition_requires_roll, use_category, default_channel, requires_target, requires_roll,
  action_template, updated_at)
select s.name, s.description, s.cost, 'rp', true, true,
  'inventory',
  case s.route when 'palace' then 'palace_stock' else 'restricted' end,
  'public', case s.route when 'palace' then 'general' else 'npc_only' end,
  s.news, true, s.lvl, c.id, false, 0,
  case s.news when 'none' then 1 when 'low' then 2 when 'medium' then 3 when 'high' then 4 else 5 end,
  s.route = 'npc' and s.news in ('high', 'max'),
  'secret', s.channel, true, true,
  '[{"label":"ดำเนินแผนหรือปล่อยข่าวในช่องทางที่กำหนด","type":"staff_action"},{"label":"บันทึกข่าวลือ ร่องรอย หรือผลสืบสวน","type":"staff_action"}]'::jsonb,
  now()
from secret_items s
left join public.acquisition_channels c on c.code = s.npc
on conflict (name) do update set
  description = excluded.description, cost = excluded.cost, shop_available = excluded.shop_available,
  fulfillment_type = excluded.fulfillment_type, acquisition_type = excluded.acquisition_type,
  item_kind = excluded.item_kind, news_risk = excluded.news_risk, single_use = excluded.single_use,
  min_relationship = excluded.min_relationship, acquisition_channel_id = excluded.acquisition_channel_id,
  acquisition_risk_level = excluded.acquisition_risk_level,
  acquisition_requires_roll = excluded.acquisition_requires_roll,
  use_category = excluded.use_category, default_channel = excluded.default_channel,
  requires_target = excluded.requires_target, requires_roll = excluded.requires_roll,
  action_template = excluded.action_template, active = true, updated_at = now();
