-- ของกลยุทธ์ที่ใช้กับผู้อื่น: ระดับความร้ายแรง · ช่องทางเข้าถึงตัว · กล่องแจ้งเป้าหมาย
-- หลัก: ของกระทบระบบ / NPC / ข้อมูลได้ แต่ไม่กำหนดตัวละครคนอื่น เป้าหมายเลือกเองว่าผลออกมาแบบไหน
-- ระดับ 0 ป้องกันตัวเอง · 1 เบา (โอกาส/ข้อมูล) · 2 กลาง (สถานการณ์รอบตัว ต้องทอย) · 3 หนัก (ร่างกาย/อิสระ ต้องทอย ผลถาวรต้องได้ความยินยอม)
-- การป้องกันเป็นของที่มีอยู่ก่อน: ผู้ตรวจพิษประจำตำหนัก (ขั้น 2 ขึ้นไป) · เข็มเงิน · ผู้ติดตาม · ทีมงานตรวจก่อนตัดสิน
begin;

alter table public.items
  add column if not exists severity smallint check (severity between 0 and 3),
  add column if not exists target_outcomes text[],
  add column if not exists counter_hint text;

alter table public.item_use_requests
  add column if not exists access_method text,
  add column if not exists target_status text not null default 'none',
  add column if not exists target_notice text,
  add column if not exists target_choice text,
  add column if not exists target_deadline timestamptz,
  add column if not exists target_answered_at timestamptz;

do $$ begin
  alter table public.item_use_requests add constraint item_use_requests_target_status_check
    check (target_status in ('none', 'pending', 'answered'));
exception when duplicate_object then null; end $$;

-- 1) ราคาของลับตามสเกล playbook + ระดับ ---------------------------------------
update public.items set cost = 15, severity = 2,
  counter_hint = 'แก้ข่าวด้วยโรล หรือสืบหาคนเขียนจากลายมือ'
  where name = 'จดหมายไม่ระบุผู้ส่ง';
update public.items set severity = 1,
  counter_hint = 'ผู้รับเงินอาจซัดทอดถึงผู้ให้หากถูกสอบสวน'
  where name = 'ถุงเงินปิดปาก';
update public.items set severity = 2,
  target_outcomes = array['ปฏิเสธและหาทางพิสูจน์ว่าของปลอม', 'เงียบไว้ก่อน รอดูว่าใครอยู่เบื้องหลัง', 'เสียชื่อเสียงไปบ้าง แต่เรื่องยังไม่ถึงพระกรรณ'],
  counter_hint = 'ผู้ติดตามช่างเย็บถักดูลายปักได้ว่าเป็นของปลอม'
  where name = 'ผ้าเช็ดหน้าปักชื่อ';
update public.items set cost = 50, severity = 2,
  counter_hint = 'ใช้ได้กับข้อมูลที่ตัวละครเป้าหมายมีอยู่แล้วเท่านั้น หมอหลวงถูกเรียกสอบได้'
  where name = 'บันทึกลับของหมอหลวง';

-- 2) ของใหม่: ขัดขวางและป้องกัน -------------------------------------------------
create temporary table strategy_items (
  name text, description text, npc text, lvl int, cost int, currency text, news text,
  category text, needs_target boolean, needs_roll boolean, sev int, outcomes text[], counter text,
  channel text, tasks jsonb, gm text
) on commit drop;

insert into strategy_items values
('ถุงสินบน (ลืมชื่อ)',
 'ฝากถุงเงินให้ขันทีรับใช้ใกล้ชิด ขอให้เขาเอ่ยนามผู้หนึ่งให้น้อยลงในยามถือป้ายถวาย ไม่แตะต้องตัวผู้นั้นแม้แต่น้อย',
 'gao-gonggong', 2, 10, 'favor', 'low', 'secret', true, false, 1, null,
 'สินน้ำใจประจำกันได้หนึ่งรอบ', 'การพลิกป้าย',
 '[{"label":"ตัดชื่อเป้าหมายที่ได้จากถุงสินบนออก 1 ชื่อในรอบถัดไป (ไม่แตะชื่อพื้นฐาน)","type":"staff_action"},{"label":"ตัดสินว่ามีข่าวรั่วหรือไม่","type":"staff_action"}]',
 'ระดับ 1 · ตัดได้เฉพาะชื่อที่มาจากถุงสินบน (พลิกป้าย) ชื่อพื้นฐานอยู่เสมอ · ต่อรอบ คนหนึ่งถูกตัดรวมไม่เกิน 2 ชื่อจากทุกแหล่ง · ไม่ต้องแจ้งเป้าหมาย'),
('ผงคัน',
 'ผงละเอียดจากตลาดมืด ผสมกับแป้งทาหน้าหรือโรยในผ้าแล้วสังเกตยาก ต้องมีผู้เข้าถึงเครื่องแป้งหรือเสื้อผ้าของเป้าหมาย เช่น นางกำนัลห้องเสื้อผ้า คนที่ลานซักผ้า หรือผู้ติดตามของท่านเอง ทอยพลาดเกิดข่าวลือย้อนถึงผู้สั่ง',
 'huo-sishan', 2, 30, 'rp', 'high', 'secret', true, true, 2,
 array['มีผื่นขึ้นจริง', 'รู้ตัวทัน แต่แป้งหรือผ้าเสียหาย ต้องเสียเวลาจัดการ', 'ไม่มีอาการ แต่ข่าวว่าป่วยแพร่ไปแล้ว'],
 'ผู้ติดตามช่างสังเกตหรือช่างเย็บถักตรวจของใช้ได้ · ยาแก้ผื่นสูตรหลวงล้างผลได้', 'เครื่องแป้งและเสื้อผ้า',
 '[{"label":"ตรวจทางเข้าถึง (NPC ที่ติดสินบน / ผู้ติดตามอยู่ในพื้นที่จริง)","type":"staff_action"},{"label":"ตรวจการป้องกันของเป้าหมาย (ผู้ติดตาม ของป้องกัน)","type":"staff_action"},{"label":"ทอยสำเร็จ: ส่งกล่องแจ้งเป้าหมาย · −1 ชื่อในการสุ่มพลิกป้ายรอบถัดไป","type":"staff_action"},{"label":"ทอยพลาด: ปล่อยข่าวลือย้อนถึงผู้สั่ง","type":"staff_action"}]',
 'ระดับ 2 · ทุกผลที่เป้าหมายเลือก = −1 ชื่อเท่ากัน · ไม่ตัดออกจากการสุ่มทั้งรอบ · เป้าหมายเลือกอาการเอง'),
('ยาแก้ผื่นสูตรหลวง',
 'ขี้ผึ้งสมุนไพรจากหมอรองหญิง ทาแล้วผื่นและอาการคันยุบภายในครึ่งวัน',
 'ding-wanqing', 1, 15, 'rp', 'none', 'defense', false, false, 0, null, null, 'กองโอสถ',
 '[{"label":"ล้างผลผงคันก่อนรอบพลิกป้าย คืนชื่อที่ถูกตัด","type":"staff_action"}]',
 'ระดับ 0 · ใช้ได้หลังโดนผงคันและก่อนรอบพลิกป้าย'),
('สินน้ำใจประจำ',
 'เงินที่ส่งให้ขันทีรับใช้ใกล้ชิดเป็นประจำ เพื่อให้เขาไม่รับเงินจากผู้อื่นมาลืมนามท่าน',
 'gao-gonggong', 3, 15, 'favor', 'low', 'defense', false, false, 0, null, null, 'การพลิกป้าย',
 '[{"label":"กันการตัดชื่อจากถุงสินบน (ลืมชื่อ) ในรอบถัดไป","type":"staff_action"}]',
 'ระดับ 0 · กันได้เฉพาะถุงลืมชื่อ ไม่กันผงคันหรือข่าวลือ · 1 รอบ');

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, item_kind, news_risk, single_use,
  min_relationship, acquisition_channel_id, is_limited, stock_quantity, acquisition_risk_level,
  acquisition_requires_roll, use_category, default_channel, requires_target, requires_roll,
  action_template, severity, target_outcomes, counter_hint, updated_at)
select s.name, s.description, s.cost, s.currency, true, true,
  'inventory', 'restricted', 'public', 'npc_only', s.news, true,
  s.lvl, c.id, false, 0,
  case s.news when 'none' then 1 when 'low' then 2 when 'medium' then 3 when 'high' then 4 else 5 end,
  false, s.category, s.channel, s.needs_target, s.needs_roll,
  s.tasks, s.sev, s.outcomes, s.counter, now()
from strategy_items s
left join public.acquisition_channels c on c.code = s.npc
on conflict (name) do update set
  description = excluded.description, cost = excluded.cost, price_currency = excluded.price_currency,
  fulfillment_type = excluded.fulfillment_type, news_risk = excluded.news_risk,
  min_relationship = excluded.min_relationship, acquisition_channel_id = excluded.acquisition_channel_id,
  use_category = excluded.use_category, default_channel = excluded.default_channel,
  requires_target = excluded.requires_target, requires_roll = excluded.requires_roll,
  action_template = excluded.action_template, severity = excluded.severity,
  target_outcomes = excluded.target_outcomes, counter_hint = excluded.counter_hint,
  active = true, updated_at = now();

insert into public.item_gm_notes (item_id, note)
select i.id, s.gm from strategy_items s join public.items i on i.name = s.name
on conflict (item_id) do update set note = excluded.note, updated_at = now();

-- ผงคันซื้อจากตลาดมืด ต้องทอยตอนสั่ง (พลาด = ไม่ได้ของ และอาจเกิดข่าว)
update public.items set acquisition_requires_roll = true, acquisition_success_percent = 60 where name = 'ผงคัน';

-- 3) ของเดิมจาก playbook ที่แตะร่างกาย (อัปเดตเฉพาะชิ้นที่มีอยู่) ------------------
update public.items set severity = 3,
  target_outcomes = array['โดนเต็มผล', 'โดนบางส่วน ผลเบากว่า', 'รอดมาได้ แต่ต้องพักฟื้นหรือเสียบางอย่างแทน'],
  counter_hint = 'ผู้ตรวจพิษประจำตำหนัก (ขั้น 2 ขึ้นไป) · เข็มเงินตรวจพิษ · ผงถ่านถอนพิษ · ผู้ติดตามคนครัว · ผลถาวรต้องได้ความยินยอมจากเจ้าของตัวละคร'
  where name in ('รากดำขม', 'ยาสลบอ่อน', 'ดอกเหมยโลหิตกลั่น');
update public.items set severity = 3,
  target_outcomes = array['พูดหลุดเรื่องเล็กหนึ่งเรื่อง', 'มีภาพหลอนชั่วครู่ แต่ไม่พูดอะไรออกไป', 'ไข้ขึ้นและต้องพักหนึ่งวันแทน'],
  counter_hint = 'ผู้ตรวจพิษประจำตำหนัก · ผู้ติดตามผู้ช่วยหมอ · คำพูดของตัวละครเป็นของเจ้าของเสมอ'
  where name = 'ผงหญ้าจันทร์ซีด';

-- 4) ผู้เล่นใส่ทางเข้าถึงตัวเป้าหมาย (เรียกหลัง create_player_item_use_request) ----
create or replace function public.set_player_item_use_access(
  p_character_id integer, p_request_id bigint, p_access_method text
) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.item_use_requests set access_method = nullif(btrim(p_access_method), ''), updated_at = now()
  where id = p_request_id and requester_character_id = p_character_id and status in ('submitted', 'revision');
  if not found then raise exception 'Request not found'; end if;
end; $$;

-- 5) ทีมงานส่งกล่องแจ้งเป้าหมาย ------------------------------------------------
create or replace function public.send_item_target_notice(
  p_request_id bigint, p_notice text, p_hours integer default 24
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if nullif(btrim(p_notice), '') is null then raise exception 'Notice is required'; end if;
  update public.item_use_requests set target_status = 'pending', target_notice = btrim(p_notice),
    target_choice = null, target_answered_at = null,
    target_deadline = now() + make_interval(hours => greatest(coalesce(p_hours, 24), 1)), updated_at = now()
  where id = p_request_id and target_character_id is not null;
  if not found then raise exception 'Request not found'; end if;
end; $$;

-- 6) ฝั่งเป้าหมาย: เห็นแค่เบาะแสในเรื่องและผลที่เลือกได้ ไม่เห็นผู้สั่งหรือชื่อของ ----
create or replace function public.get_player_target_notices(p_character_id integer)
returns table (id bigint, notice text, options text[], severity smallint, deadline timestamptz)
language sql security definer set search_path = public stable as $$
  select r.id, r.target_notice, coalesce(i.target_outcomes, '{}'), i.severity, r.target_deadline
  from public.item_use_requests r join public.items i on i.id = r.item_id
  where r.target_character_id = p_character_id and r.target_status = 'pending'
  order by r.target_deadline;
$$;

create or replace function public.answer_player_target_notice(
  p_character_id integer, p_request_id bigint, p_choice text
) returns void language plpgsql security definer set search_path = public as $$
declare opts text[];
begin
  select coalesce(i.target_outcomes, '{}') into opts
  from public.item_use_requests r join public.items i on i.id = r.item_id
  where r.id = p_request_id and r.target_character_id = p_character_id and r.target_status = 'pending';
  if not found then raise exception 'Notice not found'; end if;
  if cardinality(opts) > 0 and not (p_choice = any(opts)) then raise exception 'Invalid choice'; end if;
  update public.item_use_requests set target_status = 'answered',
    target_choice = coalesce(nullif(btrim(p_choice), ''), 'รับทราบ'), target_answered_at = now(), updated_at = now()
  where id = p_request_id;
end; $$;

revoke all on function public.set_player_item_use_access(integer, bigint, text) from public;
revoke all on function public.send_item_target_notice(bigint, text, integer) from public;
revoke all on function public.get_player_target_notices(integer) from public;
revoke all on function public.answer_player_target_notice(integer, bigint, text) from public;
grant execute on function public.set_player_item_use_access(integer, bigint, text) to anon, authenticated;
grant execute on function public.send_item_target_notice(bigint, text, integer) to authenticated;
grant execute on function public.get_player_target_notices(integer) to anon, authenticated;
grant execute on function public.answer_player_target_notice(integer, bigint, text) to anon, authenticated;

commit;
