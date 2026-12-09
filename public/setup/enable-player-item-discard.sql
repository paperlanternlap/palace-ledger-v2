-- Uses the existing username-based player character context, like item transfers.
-- Discard only inventory owned by the supplied character; never change catalog stock.
begin;
create table if not exists public.player_item_discards (
  request_id uuid primary key,
  character_id integer not null,
  inventory_id bigint not null,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);
alter table public.player_item_discards enable row level security;
revoke all on public.player_item_discards from anon, authenticated;

create or replace function public.discard_player_item(
  p_character_id integer,
  p_inventory_id bigint,
  p_quantity integer,
  p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  inventory_row public.character_inventory;
  previous_request public.player_item_discards;
  catalog_item_id bigint;
begin
  if p_request_id is null or p_character_id is null or p_inventory_id is null
    or p_quantity is null or p_quantity < 1 then
    raise exception 'Invalid discard request';
  end if;
  -- Serialize retries before touching inventory, including when the row was deleted.
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select * into previous_request from public.player_item_discards
  where request_id = p_request_id;
  if found then
    if previous_request.character_id <> p_character_id
      or previous_request.inventory_id <> p_inventory_id
      or previous_request.quantity <> p_quantity then
      raise exception 'Discard request does not match';
    end if;
    return;
  end if;
  select * into inventory_row from public.character_inventory
  where id = p_inventory_id and character_id = p_character_id for update;
  if not found or inventory_row.quantity < p_quantity then
    raise exception 'Insufficient item quantity';
  end if;
  update public.character_inventory set quantity = quantity - p_quantity
  where id = inventory_row.id;
  delete from public.character_inventory where id = inventory_row.id and quantity = 0;
  select id into catalog_item_id from public.items
  where name = inventory_row.item_name order by id limit 1;
  -- Legacy inventory without a catalog entry still has character history.
  if catalog_item_id is not null then
    insert into public.inventory_transactions
      (item_id, character_id, quantity_change, transaction_type, note)
    values (catalog_item_id, p_character_id, -p_quantity, 'adjustment', 'ผู้เล่นทิ้งไอเท็ม');
  end if;
  insert into public.character_history(character_id, action, value, type)
  values (p_character_id, 'ทิ้งไอเท็ม', inventory_row.item_name || ' ×' || p_quantity, 'item');
  insert into public.player_item_discards(request_id, character_id, inventory_id, quantity)
  values(p_request_id, p_character_id, p_inventory_id, p_quantity);
end;
$$;
revoke all on function public.discard_player_item(integer, bigint, integer, uuid) from public;
grant execute on function public.discard_player_item(integer, bigint, integer, uuid) to anon, authenticated;
commit;
