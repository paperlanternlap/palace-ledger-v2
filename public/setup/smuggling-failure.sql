-- ทอยตอนซื้อ = ของลักลอบเข้าวังมาถึงมือเงียบ ๆ หรือไม่ (NPC ยอมขายแล้วจากระดับความสนิท)
-- โอกาสผ่าน = acquisition_success_percent ของแต่ละชิ้น (ผ่านเมื่อทอย > 100 − โอกาส)
-- พลาด: ได้ของ แต่เกิดข่าวลือไม่ระบุชื่อ (เบาะแสให้ผู้อื่นสืบ) → ทีมงานปล่อยข่าว
-- พลาดร้ายแรง (1–5): ยามยึดของ ไม่ได้ของ ผลตามความสนิท
--   สนิท (3): NPC รับผิดเอง คืนเงินครึ่งหนึ่ง NPC หลบหน้า 1 สัปดาห์
--   ไว้ใจ (2): NPC ไม่ซัดทอด ไม่คืนเงิน ข่าวลือมีเบาะแสชี้มาทางผู้ซื้อ
--   ต่ำกว่านั้น: ข่าวลือระบุชื่อผู้ซื้อ ทีมงานเปิดเป็นเรื่องได้
begin;

alter table public.item_acquisition_requests add column if not exists smuggling_note text;

-- โอกาสผ่านเริ่มต้นของของที่ต้องทอยตอนซื้อ
update public.items set acquisition_success_percent = case
    when acquisition_risk_level >= 5 then 50
    when acquisition_risk_level = 4 then 60
    else 70 end
where acquisition_requires_roll;

create or replace function public.attempt_npc_item_purchase(
  p_character_id integer,
  p_item_id bigint,
  p_quantity integer default 1
)
returns public.item_acquisition_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  character_row public.characters;
  item_row public.items;
  request_row public.item_acquisition_requests;
  contact_level integer;
  smuggle_note text;
  player_roll integer;
  npc_roll integer;
  target_roll integer;
  passed_roll boolean;
  outcome_value text;
  total_cost integer;
begin
  if p_quantity <= 0 then raise exception 'Quantity must be positive'; end if;

  select * into character_row from public.characters
  where id = p_character_id for update;
  if not found then raise exception 'Character not found'; end if;

  select * into item_row from public.items
  where id = p_item_id and active for update;
  if not found then raise exception 'Catalog item not found'; end if;
  if item_row.acquisition_type <> 'restricted' then
    raise exception 'Item is not sold by an NPC';
  end if;
  if item_row.catalog_visibility = 'staff_only' or not item_row.shop_available then
    raise exception 'Catalog item is not available';
  end if;
  if item_row.acquisition_channel_id is null then
    raise exception 'NPC acquisition channel is not configured';
  end if;
  if not exists (
    select 1 from public.character_acquisition_channel_unlocks acquaintance
    where acquaintance.character_id = p_character_id
      and acquaintance.acquisition_channel_id = item_row.acquisition_channel_id
  ) then
    raise exception 'NPC acquaintance is locked';
  end if;
  if coalesce(character_row.favor, 0) < item_row.minimum_favor then
    raise exception 'Insufficient Favor threshold';
  end if;
  if item_row.price_currency <> 'rp' then
    raise exception 'NPC acquisition must use RP';
  end if;
  if exists (
    select 1 from public.item_acquisition_requests active_request
    where active_request.character_id = p_character_id
      and active_request.item_id = p_item_id
      and active_request.request_route = 'restricted_contact'
      and active_request.status in (
        'submitted', 'approved', 'awaiting_roll', 'risk_review', 'procuring', 'ready'
      )
  ) then
    raise exception 'NPC purchase attempt is already active';
  end if;

  total_cost := item_row.cost * p_quantity;
  if coalesce(character_row.rp, 0) < total_cost then
    raise exception 'Insufficient RP';
  end if;
  if item_row.is_limited and item_row.stock_quantity < p_quantity then
    raise exception 'Item is out of stock';
  end if;

  update public.characters
  set rp = coalesce(rp, 0) - total_cost
  where id = p_character_id;

  insert into public.item_acquisition_requests (
    character_id, item_id, quantity, request_route, status,
    charged_currency, charged_amount, success_chance_percent, requested_by,
    acquisition_channel_id, roll_phase, auto_delivery
  ) values (
    p_character_id, p_item_id, p_quantity, 'restricted_contact',
    case when item_row.acquisition_requires_roll then 'submitted' else 'procuring' end,
    'rp', total_cost, null, auth.uid(), item_row.acquisition_channel_id,
    case
      when not item_row.acquisition_requires_roll then null
      when item_row.acquisition_risk_level <= 2 then 'opposed_negotiation'
      else 'target_negotiation'
    end,
    false
  ) returning * into request_row;

  if item_row.acquisition_requires_roll then
    player_roll := floor(random() * 100 + 1)::integer;
    npc_roll := null;
    target_roll := 100 - coalesce(item_row.acquisition_success_percent, 70);
    passed_roll := player_roll > target_roll;

    outcome_value := case
      when player_roll <= 5 then 'critical_failure'
      when passed_roll and player_roll >= 96 then 'critical_success'
      when passed_roll then 'success'
      else 'failure'
    end;

    select coalesce(u.level, 0) into contact_level
    from public.character_acquisition_channel_unlocks u
    where u.character_id = p_character_id and u.acquisition_channel_id = item_row.acquisition_channel_id;
    contact_level := coalesce(contact_level, 0);

    smuggle_note := case
      when outcome_value = 'failure' then
        'ข่าวลือ (ไม่ระบุชื่อ): มีของต้องห้ามลักลอบเข้าวังหลัง · ' || item_row.name
      when outcome_value = 'critical_failure' and contact_level >= 3 then
        'ยามยึดของ · NPC รับผิดเอง ไม่ซัดทอด · คืนเงินครึ่งหนึ่ง · NPC หลบหน้า 1 สัปดาห์'
      when outcome_value = 'critical_failure' and contact_level = 2 then
        'ยามยึดของ · NPC ไม่ซัดทอด · ข่าวลือมีเบาะแสชี้มาทางผู้ซื้อ (ไม่ระบุชื่อ)'
      when outcome_value = 'critical_failure' then
        'ยามยึดของ · คนขนซัดทอดชื่อ ' || character_row.character_name || ' · ทีมงานเปิดเป็นเรื่องได้'
      else null end;

    if outcome_value = 'critical_failure' and contact_level >= 3 then
      update public.characters set rp = coalesce(rp, 0) + floor(total_cost / 2.0)
      where id = p_character_id;
    end if;

    if outcome_value in ('success', 'critical_success', 'failure') and item_row.is_limited then
      update public.items
      set stock_quantity = stock_quantity - p_quantity, updated_at = now()
      where id = p_item_id;
    end if;

    update public.item_acquisition_requests set
      status = case when outcome_value = 'critical_failure' then 'risk_review' else 'procuring' end,
      stock_reserved = item_row.is_limited and outcome_value <> 'critical_failure',
      smuggling_note = smuggle_note,
      resolution_roll = player_roll,
      npc_opposed_roll = npc_roll,
      resolution_outcome = outcome_value,
      updated_at = now()
    where id = request_row.id
    returning * into request_row;
  else
    if item_row.is_limited then
      update public.items
      set stock_quantity = stock_quantity - p_quantity, updated_at = now()
      where id = p_item_id;
    end if;

    update public.item_acquisition_requests set
      stock_reserved = item_row.is_limited,
      updated_at = now()
    where id = request_row.id
    returning * into request_row;
  end if;

  insert into public.character_history (character_id, action, value, type)
  values (
    p_character_id,
    case
      when not item_row.acquisition_requires_roll then 'เจรจาซื้อกับ NPC'
      when outcome_value in ('success', 'critical_success') then 'เจรจาซื้อสำเร็จ'
      when outcome_value = 'failure' then 'ได้ของ แต่มีคนเห็น'
      else 'ของถูกยึดระหว่างทาง'
    end,
    item_row.name || ' ×' || p_quantity
      || case when player_roll is null then ''
        else ' · เกณฑ์มากกว่า ' || target_roll || ' · ผู้เล่น ' || player_roll
      end
      || coalesce(' · ' || smuggle_note, ''),
    'item_acquisition'
  );

  return request_row;
end;
$$;

revoke all on function public.attempt_npc_item_purchase(integer, bigint, integer) from public;
grant execute on function public.attempt_npc_item_purchase(integer, bigint, integer) to anon, authenticated;

commit;
