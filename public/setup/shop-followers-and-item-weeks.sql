-- ร้านผู้ติดตามขายเฉพาะคนที่มาจากร้าน · ผู้ติดตามและไอเท็มกำหนดสัปดาห์เริ่มขายได้
begin;

alter table public.follower_master
  add column if not exists available_from_week integer check (available_from_week between 1 and 60);
alter table public.items
  add column if not exists open_week integer check (open_week between 1 and 60),
  add column if not exists close_week integer check (close_week between 1 and 60);

-- ผู้เล่นซื้อได้เฉพาะผู้ติดตามจากร้านที่เปิดแล้ว (แม่งานมอบใครก็ได้)
create or replace function public.guard_follower_purchase()
returns trigger language plpgsql security definer set search_path = public as $$
declare week integer;
begin
  if old.owner_character_id is not null or new.owner_character_id is null
    or public.is_active_staff() then
    return new;
  end if;
  if new.source <> 'shop' then raise exception 'Follower is not for sale'; end if;
  select current_week into week from public.story_state limit 1;
  if new.available_from_week is not null and coalesce(week, 1) < new.available_from_week then
    raise exception 'Follower is not available yet';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_follower_purchase on public.follower_master;
create trigger guard_follower_purchase before update of owner_character_id on public.follower_master
  for each row execute function public.guard_follower_purchase();

-- ไอเท็มรายชิ้นเปิด/ปิดตามสัปดาห์ (ซ้อนกับช่วงเปิดขายของ NPC)
create or replace function public.check_item_sale_weeks()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  item_row public.items;
  week integer;
begin
  select * into item_row from public.items where id = new.item_id;
  if item_row.open_week is null and item_row.close_week is null then return new; end if;
  select current_week into week from public.story_state limit 1;
  week := coalesce(week, 1);
  if (item_row.open_week is not null and week < item_row.open_week)
    or (item_row.close_week is not null and week > item_row.close_week) then
    raise exception 'Item is not sold this week';
  end if;
  return new;
end;
$$;
drop trigger if exists check_item_sale_weeks on public.item_acquisition_requests;
create trigger check_item_sale_weeks before insert on public.item_acquisition_requests
  for each row execute function public.check_item_sale_weeks();

revoke all on function public.guard_follower_purchase() from public;
revoke all on function public.check_item_sale_weeks() from public;

notify pgrst, 'reload schema';
commit;
