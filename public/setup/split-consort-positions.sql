-- แยกตำแหน่งพระสนมเป็นตำแหน่งย่อยตาม doc commu
-- ตารางกลางเก็บ: ขั้น ลำดับ จำนวนที่นั่ง slot ผู้ติดตาม (กำนัล/ขันที/องครักษ์) และป้ายหยก
-- ตัวละครที่ยังเป็น "จิ่วผิน" หรือ "ซื่อฟูเหริน" แบบรวมกลุ่มไม่ถูกแก้ แม่งานเลือกตำแหน่งย่อยเอง
begin;

create table if not exists public.position_catalog (
  position text primary key,
  role text not null,
  rank_group text not null,
  rank_order integer not null,
  seats integer check (seats is null or seats > 0),
  retinue_maid integer not null default 0 check (retinue_maid >= 0),
  retinue_eunuch integer not null default 0 check (retinue_eunuch >= 0),
  retinue_guard integer not null default 0 check (retinue_guard >= 0),
  jade_token boolean not null default false,
  note text
);

insert into public.position_catalog
  (position, role, rank_group, rank_order, seats, retinue_maid, retinue_eunuch, retinue_guard, jade_token)
values
  ('ฮองเฮา',     'พระสนม', 'ฮองเฮา',         100, 1, 6, 4, 2, true),
  ('กุ้ยเฟย',     'พระสนม', 'ขั้น 1 ซื่อฟูเหริน', 94, 1, 5, 3, 2, true),
  ('ซูเฟย',      'พระสนม', 'ขั้น 1 ซื่อฟูเหริน', 93, 1, 4, 2, 2, false),
  ('เต๋อเฟย',     'พระสนม', 'ขั้น 1 ซื่อฟูเหริน', 92, 1, 3, 2, 2, false),
  ('เสียนเฟย',    'พระสนม', 'ขั้น 1 ซื่อฟูเหริน', 91, 1, 3, 2, 2, false),
  ('เจาอี๋',      'พระสนม', 'ขั้น 2 จิ่วผิน',     89, 1, 2, 1, 1, false),
  ('เจาหรง',     'พระสนม', 'ขั้น 2 จิ่วผิน',     88, 1, 2, 1, 1, false),
  ('เจาเยวี่ยน',  'พระสนม', 'ขั้น 2 จิ่วผิน',     87, 1, 2, 1, 1, false),
  ('ซิวอี๋',      'พระสนม', 'ขั้น 2 จิ่วผิน',     86, 1, 2, 1, 1, false),
  ('ซิวหรง',     'พระสนม', 'ขั้น 2 จิ่วผิน',     85, 1, 2, 1, 1, false),
  ('ซิวเยวี่ยน',  'พระสนม', 'ขั้น 2 จิ่วผิน',     84, 1, 2, 1, 1, false),
  ('ชงอี๋',      'พระสนม', 'ขั้น 2 จิ่วผิน',     83, 1, 2, 1, 1, false),
  ('ชงหรง',     'พระสนม', 'ขั้น 2 จิ่วผิน',     82, 1, 2, 1, 1, false),
  ('ชงเยวี่ยน',  'พระสนม', 'ขั้น 2 จิ่วผิน',     81, 1, 2, 1, 1, false),
  ('เจี๋ยอวี๋',    'พระสนม', 'ขั้น 3–5',          60, 9, 2, 0, 0, false),
  ('เหม่ยเหริน',  'พระสนม', 'ขั้น 3–5',          59, 9, 2, 0, 0, false),
  ('ไฉเหริน',    'พระสนม', 'ขั้น 3–5',          58, 9, 2, 0, 0, false),
  ('เป่าหลิน',    'พระสนม', 'ขั้น 6–8',          40, 27, 0, 0, 0, false),
  ('ยวี่หนวี่',    'พระสนม', 'ขั้น 6–8',          39, 27, 0, 0, 0, false),
  ('ไฉหนวี่',    'พระสนม', 'ขั้น 6–8',          38, 27, 0, 0, 0, false)
on conflict (position) do update set
  role = excluded.role, rank_group = excluded.rank_group, rank_order = excluded.rank_order,
  seats = excluded.seats, retinue_maid = excluded.retinue_maid,
  retinue_eunuch = excluded.retinue_eunuch, retinue_guard = excluded.retinue_guard,
  jade_token = excluded.jade_token;

-- กันตั้งคนเกินที่นั่ง ไม่ว่าจะเลื่อนขั้น แต่งตั้งพิเศษ หรือแก้ตัวละครตรง ๆ
create or replace function public.enforce_position_seats()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  seat_limit integer;
  occupied integer;
begin
  if tg_op = 'UPDATE' and new.position is not distinct from old.position then return new; end if;
  select seats into seat_limit from public.position_catalog where position = new.position;
  if seat_limit is null then return new; end if;
  select count(*) into occupied from public.characters
  where position = new.position and id <> new.id;
  if occupied >= seat_limit then raise exception 'Rank slots are full'; end if;
  return new;
end;
$$;
drop trigger if exists enforce_position_seats on public.characters;
create trigger enforce_position_seats before insert or update of position on public.characters
  for each row execute function public.enforce_position_seats();

-- เลื่อนขั้นปกติจากเจี๋ยอวี๋ไปตำแหน่งต่ำสุดของขั้น 2 · ที่สูงกว่านั้นแต่งตั้งพิเศษ
update public.rank_requirements set next_position = 'ชงเยวี่ยน', max_slots = 1
where current_position = 'เจี๋ยอวี๋' and next_position = 'จิ่วผิน';

-- สิทธิ์ซื้อของของกลุ่มเดิม ส่งต่อให้ทุกตำแหน่งย่อย (แถวกลุ่มเดิมเก็บไว้ให้ตัวละครที่ยังไม่ได้แยก)
insert into public.character_position_acquisition_privileges (position, can_command_external_purchase, note)
select c.position, p.can_command_external_purchase, p.note
from public.position_catalog c
join public.character_position_acquisition_privileges p
  on p.position = case
    when c.rank_group = 'ขั้น 2 จิ่วผิน' then 'จิ่วผิน'
    when c.rank_group = 'ขั้น 1 ซื่อฟูเหริน' then 'ซื่อฟูเหริน'
  end
on conflict (position) do nothing;

alter table public.position_catalog enable row level security;
drop policy if exists "Anyone can view position catalog" on public.position_catalog;
create policy "Anyone can view position catalog" on public.position_catalog
  for select to anon, authenticated using (true);
drop policy if exists "Staff manage position catalog" on public.position_catalog;
create policy "Staff manage position catalog" on public.position_catalog
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());
grant select on public.position_catalog to anon, authenticated;
grant insert, update, delete on public.position_catalog to authenticated;
revoke all on function public.enforce_position_seats() from public;

notify pgrst, 'reload schema';
commit;
