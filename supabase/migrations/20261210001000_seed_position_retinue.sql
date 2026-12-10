-- ผู้ติดตามประจำตำแหน่ง (ชุดร่าง) · ต้องรัน split-consort-positions.sql และ enable-followers-items-npc-relationships.sql ก่อน
-- จำนวนต่อตำแหน่งมาจาก position_catalog (slot ตาม doc) · ระดับ: ฮองเฮา/ขั้น 1 = SR ทุกคน · ขั้น 2 = หัวหน้านางกำนัล SR ที่เหลือ R · ขั้น 3–5 = R
-- คนที่วังจัดให้เป็นหูตาของวัง (palace_informant) อัตโนมัติ · รันซ้ำได้ (ล้างแม่แบบเดิมแล้วสร้างใหม่ ไม่แตะผู้ติดตามที่แจกไปแล้ว)
begin;

create temporary table retinue_archetypes (
  slot_kind text, priority integer, role_title text, follower_type text,
  description text, strength text, weakness text, leave_days integer,
  bonuses jsonb, name_pool text[]
) on commit drop;

insert into retinue_archetypes values
-- นางกำนัล
('maid', 1, 'นางกำนัลรับใช้ใกล้ชิด', 'lady_in_waiting',
 'หัวหน้านางกำนัลประจำตำหนัก ดูแลกิจวัตรและถ่ายทอดคำสั่งแทนเจ้านาย',
 'รู้จักนางกำนัลทุกตำหนัก', 'รายงานความเคลื่อนไหวของตำหนักต่อซ่างกงทุกสัปดาห์', 0,
 '[{"location":"6.1","bonus":15},{"location":"6.2","bonus":15},{"location":"6.3","bonus":15},{"location":"6.4","bonus":15},{"location":"7","bonus":15},{"location":"8","bonus":15},{"location":"9","bonus":15},{"location":"5","bonus":10}]',
 array['ซูหว่านชิง','หลินเยวี่ยหรง','เฉินซินอวี๋','หานเหมยจู','ซ่งอวี้เหลียน','กู่ชิงเหอ','ฝางหลานอี','จ้าวซิ่วหนิง','โจวหรูเยวี่ย','เผิงหว่านอิง','หยางชิวเยวี่ย','ไป๋ซูเหวิน','อันหรั่วซี','เหวินจิ่งหลาน','หลิวชิงหลัว','ฉินหลิงซวง','ซือหมิงจู','เจี่ยงอวี้เถียน','เหยียนซูหลิง','ถังอี้หราน','หลี่อวี๋ฉิน','ชุยเหมยหลาน','เมิ่งหว่านหลิง','จางเยวี่ยหนิง','ตู้ชิงอวี๋']),
('maid', 2, 'นางกำนัลตรวจพิษ', 'food_taster',
 'ชิมและตรวจอาหาร เครื่องดื่ม และยาก่อนถึงเจ้านาย',
 'แยกรสแปลกปลอมได้เร็ว', 'ซื้อตัวได้ถ้าครอบครัวลำบาก', 0,
 '[{"location":"16","bonus":15},{"location":"15","bonus":10}]',
 array['เสี่ยวชุน','อาหลิง','ชิวเอ๋อร์','หลิวอี๋','เหมยเซียง','ฉุยเอ๋อร์','ปี้เหอ','หลานเซียง','จินเอ๋อร์','ซิ่วจู','อวี้เอ๋อร์','ฟางเอ๋อร์','ฉินเซียง','เสวี่ยเอ๋อร์','อิงเอ๋อร์']),
('maid', 3, 'นางกำนัลดูแลเครื่องแต่งกาย', 'seamstress',
 'ดูแลฉลองพระองค์ เครื่องประดับ และรับส่งผ้ากับกองภูษา',
 'ดูออกว่าผ้าและด้ายมาจากไหน', 'ช่างพูดเรื่องแฟชั่นจนข่าวหลุด', 0,
 '[{"location":"11","bonus":15},{"location":"5","bonus":5}]',
 array['หงเซียว','ลวี่จู','อวิ๋นเซียง','ชิงหลัว','ไฉ่เฟิ่ง','ม่านเอ๋อร์','ซูเหอ','หลิงหลง','เยี่ยนเอ๋อร์','ฉิงเอ๋อร์']),
('maid', 4, 'นางกำนัลห้องเครื่องประจำตำหนัก', 'kitchen_maid',
 'รับสำรับจากห้องเครื่องและดูแลของว่างในตำหนัก',
 'สนิทกับคนครัวทุกเวร', 'ข่าวที่ได้มักเป็นข่าวลือ', 0,
 '[{"location":"16","bonus":15}]',
 array['เถาเอ๋อร์','ซิ่งเอ๋อร์','หลี่เอ๋อร์','ฮวาเอ๋อร์','เถียนเอ๋อร์','เฉียวเอ๋อร์','หนิวเอ๋อร์','หมานเอ๋อร์']),
('maid', 5, 'นางกำนัลส่งสาร', 'messenger_maid',
 'เดินสารระหว่างตำหนักในวังหลัง',
 'รู้ทางลัดในวังหลัง', 'ถูกเรียกตรวจบ่อยเพราะเดินทั้งวัน', 0,
 '[{"location":"11","bonus":10},{"location":"14","bonus":10}]',
 array['เสี่ยวเยี่ยน','เสี่ยวเฉวี่ย','เสี่ยวหลิง','เสี่ยวเตี๋ย','เสี่ยวอิง','เสี่ยวเหอ']),
('maid', 6, 'นางกำนัลดูแลเครื่องหอม', 'incense_maid',
 'ดูแลกำยาน เครื่องหอม และของบูชาในตำหนัก',
 'จำกลิ่นได้แม่น', 'ศรัทธาจนเชื่อลางง่าย', 0,
 '[{"location":"14","bonus":10},{"location":"25","bonus":10}]',
 array['เซียงหลิง','ฉีเซียง','มู่เซียง','หลานซิน','จื่อเซียง']),
-- ขันที
('eunuch', 1, 'ขันทีรับใช้ใกล้ชิด', 'senior_eunuch',
 'หัวหน้าขันทีประจำตำหนัก ประสานงานกับขันทีใหญ่ในนามตำหนัก',
 'ได้ข่าวในหมู่ขันทีก่อนใคร', 'ภักดีต่อสายบังคับบัญชาขันทีพอ ๆ กับเจ้านาย', 2,
 '[{"location":"13","bonus":15},{"location":"2","bonus":10}]',
 array['เกาฝูซุ่น','หวังเต๋อลู่','หลี่ฉวนอัน','จางจิ้นฝู','หลิวฉางเซิ่ง','เจ้าหย่งชิ่ง','ซุนเป่าฉวน','หม่าฝูไห่','โจวเต๋อเซิ่ง','อู๋ฉางเล่อ','เติ้งจิ้นเป่า','เฉียนฝูลู่','หูอันซุ่น','หลัวฉวนฝู']),
('eunuch', 2, 'ขันทีส่งของ', 'courier_eunuch',
 'รับส่งของและเอกสารระหว่างตำหนักกับหน่วยงาน ออกนอกวังด้วยป้ายผ่านประตู',
 'ผ่านประตูชั้นในได้คล่อง', 'ทุกครั้งที่ออกวังถูกจดชื่อ', 2,
 '[{"location":"L","bonus":15},{"location":"28","bonus":10}]',
 array['เสี่ยวลู่จื่อ','เสี่ยวฝูจื่อ','เสี่ยวอันจื่อ','เสี่ยวซุ่นจื่อ','เสี่ยวเป่าจื่อ','เสี่ยวสี่จื่อ','เสี่ยวหลินจื่อ','เสี่ยวกุ้ยจื่อ','เสี่ยวหมิงจื่อ','เสี่ยวเต๋อจื่อ','เสี่ยวฉวนจื่อ','เสี่ยวไห่จื่อ']),
('eunuch', 3, 'ขันทีเฝ้าประตูตำหนัก', 'gate_eunuch',
 'เฝ้าประตูตำหนักและจดชื่อผู้มาเยือน',
 'จำหน้าคนเข้าออกได้หมด', 'บันทึกการเข้าออกถูกส่งต่อให้ขันทีใหญ่', 0,
 '[{"location":"L","bonus":10},{"location":"13","bonus":10}]',
 array['เหล่าจาง','เหล่าหลี่','เหล่าหวัง','เหล่าเฉิน','เหล่าหลิว','เหล่าโจว']),
('eunuch', 4, 'ขันทีดูแลบัญชีตำหนัก', 'ledger_eunuch',
 'ดูแลบัญชีของใช้ เบี้ยหวัด และของพระราชทานของตำหนัก',
 'อ่านบัญชีและทะเบียนเป็น', 'ขี้ระแวง ไม่ทำงานนอกบัญชี', 0,
 '[{"location":"28","bonus":15},{"location":"27","bonus":10}]',
 array['เหวินซู่','ซือเฉิง','ฉินลี่','ซุนเจี้ยน','หมิงเหลียง']),
-- องครักษ์ (เข้าวังหลังไม่ได้ตามกฎวัง)
('guard', 1, 'องครักษ์คุ้มกันขบวน', 'escort_guard',
 'คุ้มกันขบวนเสด็จและเมื่อเจ้านายได้รับอนุญาตออกนอกวัง',
 'รู้จักทหารเวรประตูทุกกะ', 'เข้าเขตวังหลังไม่ได้ · รายงานต่อหัวหน้าองครักษ์', 2,
 '[{"location":"A","bonus":15},{"location":"20","bonus":10}]',
 array['เฉินอู่','หลี่เฟิง','จางหู่','หวังเจียง','เจ้าเหลย','หลิวเซิ่ง','ซุนหย่ง','โจวเทา','อู๋ชวน','เหอเซียง','เหลียงหมิง','ฉินอี้']),
('guard', 2, 'องครักษ์เฝ้าตำหนัก', 'post_guard',
 'ประจำจุดยามรอบนอกเขตตำหนัก',
 'สังเกตคนแปลกหน้ายามค่ำ', 'เข้าเขตวังหลังไม่ได้ · เวรถูกสับเปลี่ยนตามคำสั่งเบื้องบน', 0,
 '[{"location":"20","bonus":15},{"location":"A","bonus":10}]',
 array['เถียนกัง','ไป๋หลาง','เกาซาน','ตู้เฉิง','หลัวเฟิง','เผิงอู่','เซี่ยหลิน','ฟางหย่ง']);

delete from public.position_retinue_templates;

insert into public.position_retinue_templates (
  position, slot_kind, tier, follower_type, role_title, description, strength, weakness,
  can_leave_palace, leave_days_per_week, name_pool, location_bonuses, sort_order
)
select
  c.position, a.slot_kind, t.tier, a.follower_type, a.role_title, a.description, a.strength,
  a.weakness, a.leave_days > 0,
  case when a.leave_days = 0 then 0 when t.tier = 'SR' then 3 else 2 end,
  a.name_pool,
  case when t.tier = 'R' then coalesce((
    select jsonb_agg(jsonb_build_object('location', b->>'location', 'bonus', (b->>'bonus')::int - 5))
    from jsonb_array_elements(a.bonuses) b where (b->>'bonus')::int > 5
  ), '[]') else a.bonuses end,
  (case a.slot_kind when 'maid' then 0 when 'eunuch' then 100 else 200 end) + a.priority
from public.position_catalog c
join retinue_archetypes a on a.priority <= case a.slot_kind
  when 'maid' then c.retinue_maid when 'eunuch' then c.retinue_eunuch else c.retinue_guard end
cross join lateral (
  select case
    when c.rank_group in ('ฮองเฮา', 'ขั้น 1 ซื่อฟูเหริน') then 'SR'
    when c.rank_group = 'ขั้น 2 จิ่วผิน' and a.slot_kind = 'maid' and a.priority = 1 then 'SR'
    else 'R'
  end as tier
) t
-- ขั้น 3–5 ไม่มีผู้ตรวจพิษ (doc: พระสนมระดับล่างไม่มีผู้ตรวจพิษ) จึงใช้นางกำนัลลำดับ 1 กับ 3
where not (c.rank_group = 'ขั้น 3–5' and a.slot_kind = 'maid' and a.priority = 2)
union all
select c.position, a.slot_kind, 'R', a.follower_type, a.role_title, a.description, a.strength,
  a.weakness, false, 0, a.name_pool,
  coalesce((select jsonb_agg(jsonb_build_object('location', b->>'location', 'bonus', (b->>'bonus')::int - 5))
   from jsonb_array_elements(a.bonuses) b where (b->>'bonus')::int > 5), '[]'),
  a.priority
from public.position_catalog c
join retinue_archetypes a on a.slot_kind = 'maid' and a.priority = 3
where c.rank_group = 'ขั้น 3–5';

-- เปลี่ยนตำแหน่งเมื่อไร รับชุดใหม่อัตโนมัติ
create or replace function public.sync_retinue_on_position_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.sync_character_retinue(new.id);
  return new;
end;
$$;
drop trigger if exists sync_retinue_on_position_change on public.characters;
create trigger sync_retinue_on_position_change after insert or update of position on public.characters
  for each row execute function public.sync_retinue_on_position_change();
revoke all on function public.sync_retinue_on_position_change() from public;

commit;
