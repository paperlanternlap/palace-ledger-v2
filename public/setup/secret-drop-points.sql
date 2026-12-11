-- จุดส่งของลับ: ใช้ตอนโอนของลับข้ามตำหนัก แทนการส่งกับมือ
--   ส่งกับมือ (เดิม)        รอด 60% · มีคนเห็น = ข่าวลือระบุชื่อทั้งสองฝ่าย
--   ช่องกำแพงหลังคอกม้า    รอด 70% · มีคนเห็น = ข่าวลือไม่ระบุชื่อ
--   ลานซักล้าง              รอด 80% · มีคนเห็น = ข่าวลือไม่ระบุชื่อ
--   ทอย 1–5 ที่จุดลับ = ของถูกยึดระหว่างทาง ผู้รับไม่ได้ของ จุดนั้นปิดสำหรับผู้ส่ง 7 วัน
-- ผู้ส่งต้องปลดล็อกจุดนั้นก่อน (ทีมงานเปิดให้ทีละตัวละคร)
begin;

create table if not exists public.drop_points (
  code text primary key,
  name text not null,
  description text not null,
  safe_percent integer not null check (safe_percent between 5 and 95),
  rumor_text text not null,
  sort_order integer not null default 0
);
alter table public.drop_points enable row level security;
drop policy if exists drop_points_read on public.drop_points;
create policy drop_points_read on public.drop_points for select using (true);

insert into public.drop_points (code, name, description, safe_percent, rumor_text, sort_order) values
  ('stable-wall', 'ช่องกำแพงหลังคอกม้าหลวง',
   'ซอกกำแพงหลังห้องเก็บอาน คนเลี้ยงม้าเข้าเวรตลอดคืน ต้องรอจังหวะเปลี่ยนเวร', 70,
   'คนเลี้ยงม้าเห็นเงาคนแอบวางของไว้ที่กำแพงหลังคอกม้ายามดึก', 10),
  ('laundry-yard', 'ลานซักล้าง',
   'ซ่อนของไว้ในกองผ้ารอซักหรือราวตากผ้า คนพลุกพล่านจนไม่มีใครสังเกต', 80,
   'มีคนพบของแปลกปนอยู่ในกองผ้าที่ลานซักล้าง', 20)
on conflict (code) do update set name = excluded.name, description = excluded.description,
  safe_percent = excluded.safe_percent, rumor_text = excluded.rumor_text, sort_order = excluded.sort_order;

create table if not exists public.character_drop_points (
  character_id integer not null references public.characters(id) on delete cascade,
  point_code text not null references public.drop_points(code) on delete cascade,
  note text,
  closed_until timestamptz,
  unlocked_at timestamptz not null default now(),
  primary key (character_id, point_code)
);
alter table public.character_drop_points enable row level security;

-- ทีมงาน: เปิด/ปิดจุดให้ตัวละคร
create or replace function public.set_character_drop_point(
  p_character_id integer, p_point_code text, p_open boolean, p_note text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if p_open then
    insert into public.character_drop_points (character_id, point_code, note)
    values (p_character_id, p_point_code, nullif(btrim(p_note), ''))
    on conflict (character_id, point_code) do update set note = excluded.note, closed_until = null;
  else
    delete from public.character_drop_points where character_id = p_character_id and point_code = p_point_code;
  end if;
end; $$;

-- ทีมงาน + ผู้เล่น: ดูจุดทั้งหมดพร้อมสถานะของตัวละคร
create or replace function public.get_character_drop_points(p_character_id integer)
returns table (code text, name text, description text, safe_percent integer,
  unlocked boolean, closed_until timestamptz, note text)
language sql stable security definer set search_path = public as $$
  select d.code, d.name, d.description, d.safe_percent,
    c.character_id is not null, c.closed_until, c.note
  from public.drop_points d
  left join public.character_drop_points c on c.point_code = d.code and c.character_id = p_character_id
  order by d.sort_order;
$$;

drop function if exists public.transfer_character_item(integer, integer, bigint, integer);
create or replace function public.transfer_character_item(
  p_sender_character_id integer, p_recipient_character_id integer, p_item_id bigint, p_quantity integer,
  p_drop_point text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  target_item public.items; sender_inventory public.character_inventory;
  sender_name text; recipient_name text; sender_home text; recipient_home text;
  roll integer; rumor text := null; point public.drop_points; point_access public.character_drop_points;
  seized boolean := false; safe integer := 60;
begin
  if p_sender_character_id is null or p_recipient_character_id is null
    or p_sender_character_id = p_recipient_character_id then raise exception 'Invalid transfer recipient'; end if;
  if coalesce(p_quantity, 0) < 1 then raise exception 'Transfer quantity must be positive'; end if;
  select * into target_item from public.items where id = p_item_id and active = true;
  if not found then raise exception 'Item not found'; end if;
  if not target_item.transferable then raise exception 'Item is not transferable'; end if;
  select character_name into sender_name from public.characters where id = p_sender_character_id;
  select character_name into recipient_name from public.characters where id = p_recipient_character_id;
  if sender_name is null or recipient_name is null then raise exception 'Character not found'; end if;

  if p_drop_point is not null then
    select * into point from public.drop_points where code = p_drop_point;
    if not found then raise exception 'Drop point not found'; end if;
    select * into point_access from public.character_drop_points
    where character_id = p_sender_character_id and point_code = p_drop_point;
    if not found then raise exception 'Drop point locked'; end if;
    if point_access.closed_until is not null and point_access.closed_until > now() then
      raise exception 'Drop point closed'; end if;
    safe := point.safe_percent;
  end if;

  select * into sender_inventory from public.character_inventory
  where character_id = p_sender_character_id and item_name = target_item.name for update;
  if not found or sender_inventory.quantity < p_quantity then raise exception 'Insufficient item quantity'; end if;

  sender_home := public.character_residence(p_sender_character_id);
  recipient_home := public.character_residence(p_recipient_character_id);
  if target_item.use_category = 'secret'
    and (sender_home is null or recipient_home is null or sender_home <> recipient_home) then
    roll := floor(random() * 100 + 1)::integer;
    if p_drop_point is not null then
      if roll <= 5 then
        seized := true;
        rumor := 'ยามพบ' || coalesce(target_item.default_channel, 'ของต้องห้าม') || 'ซ่อนอยู่ที่' || point.name || ' ไม่รู้ว่าเป็นของผู้ใด';
        update public.character_drop_points set closed_until = now() + interval '7 days'
        where character_id = p_sender_character_id and point_code = p_drop_point;
      elsif roll <= 100 - safe then
        rumor := point.rumor_text;
      end if;
    else
      if roll <= 5 then
        rumor := 'มีคนเห็น ' || sender_name || ' ส่งของให้ ' || recipient_name || ' ลักษณะคล้าย' || coalesce(target_item.default_channel, 'ของต้องห้าม');
      elsif roll <= 100 - safe then
        rumor := 'มีคนเห็น ' || sender_name || ' ส่งของบางอย่างให้ ' || recipient_name;
      end if;
    end if;
  end if;

  update public.character_inventory set quantity = quantity - p_quantity where id = sender_inventory.id;
  delete from public.character_inventory where id = sender_inventory.id and quantity = 0;
  if not seized then
    insert into public.character_inventory (character_id, item_name, quantity)
    values (p_recipient_character_id, target_item.name, p_quantity)
    on conflict (character_id, item_name) do update set quantity = public.character_inventory.quantity + excluded.quantity;
  end if;

  insert into public.inventory_transactions (item_id, character_id, quantity_change, transaction_type, note)
  values (p_item_id, p_sender_character_id, -p_quantity, 'transfer_out',
    case when seized then 'ถูกยึดที่' || point.name || ' (ส่งให้ ' || recipient_name || ')' else 'ส่งให้ ' || recipient_name end);
  if not seized then
    insert into public.inventory_transactions (item_id, character_id, quantity_change, transaction_type, note)
    values (p_item_id, p_recipient_character_id, p_quantity, 'transfer_in', 'ได้รับจาก ' || sender_name);
  end if;

  insert into public.character_history (character_id, action, value, type)
  values (p_sender_character_id,
          case when seized then 'ของถูกยึดระหว่างส่งให้ ' else 'ส่งไอเท็มให้ ' end || recipient_name,
          target_item.name || ' ×' || p_quantity
            || coalesce(' · ผ่าน' || point.name, '')
            || case when roll is null then '' else ' · ทอย ' || roll end
            || coalesce(' · ข่าวลือ: ' || rumor, ''), 'item');
  if not seized then
    insert into public.character_history (character_id, action, value, type)
    values (p_recipient_character_id, 'ได้รับไอเท็มจาก ' || sender_name, target_item.name || ' ×' || p_quantity, 'item');
  end if;

  return jsonb_build_object('roll', roll, 'rumor', rumor, 'seized', seized, 'safe', safe);
end; $$;

revoke all on function public.transfer_character_item(integer, integer, bigint, integer, text) from public;
grant execute on function public.transfer_character_item(integer, integer, bigint, integer, text) to anon, authenticated;
grant execute on function public.get_character_drop_points(integer) to anon, authenticated;
grant execute on function public.set_character_drop_point(integer, text, boolean, text) to authenticated;

commit;
