-- พระสนมไต่ตำแหน่งได้ทีละขั้นด้วยความโปรดปราน (ตาม doc: เลื่อนผ่านอีเวนท์หรือสะสมคะแนน)
-- ตำแหน่งละ 1 ที่นั่ง: ถ้าเต็มจะเลื่อนไม่ได้ · ฮองเฮาผ่านอีเวนท์เท่านั้น (ไม่มีแถวเลื่อนขั้นไปฮองเฮา)
-- เลื่อนขั้นหักโปรดปรานตามราคาขั้นนั้น (ดู promotion-spends-favor.sql)
-- เข้าขั้น 2 = 35 · ไต่ในขั้น 2 = ขั้นละ 20 · เข้าขั้น 1 = 50 · ไต่ในขั้น 1 = ขั้นละ 30 · แก้ตัวเลขได้ก่อนรัน
begin;

create temporary table consort_chain (current_position text, next_position text, favor_required int) on commit drop;
insert into consort_chain values
  ('เจี๋ยอวี๋',   'ชงเยวี่ยน',  35),
  ('ชงเยวี่ยน',  'ชงหรง',     20),
  ('ชงหรง',     'ชงอี๋',      20),
  ('ชงอี๋',      'ซิวเยวี่ยน',  20),
  ('ซิวเยวี่ยน',  'ซิวหรง',    20),
  ('ซิวหรง',    'ซิวอี๋',     20),
  ('ซิวอี๋',     'เจาเยวี่ยน',  20),
  ('เจาเยวี่ยน',  'เจาหรง',    20),
  ('เจาหรง',    'เจาอี๋',     20),
  ('เจาอี๋',     'เสียนเฟย',   50),
  ('เสียนเฟย',   'เต๋อเฟย',    30),
  ('เต๋อเฟย',    'ซูเฟย',     30),
  ('ซูเฟย',     'กุ้ยเฟย',    30);

delete from public.rank_requirements r
using consort_chain c
where r.current_position = c.current_position;

-- ไม่มีทางเลื่อนขั้นปกติไปฮองเฮา
delete from public.rank_requirements where next_position = 'ฮองเฮา';

insert into public.rank_requirements (current_position, next_position, favor_required, max_slots)
select current_position, next_position, favor_required, 1 from consort_chain;

commit;
