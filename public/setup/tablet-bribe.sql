-- ถุงสินบน (พลิกป้าย): ขันทีรับใช้ใกล้ชิดช่วยเอ่ยนามผู้เล่นให้ฝ่าบาททรงได้ยิน
-- (หลังบ้าน: เพิ่มชื่อผู้ซื้อในการสุ่มพลิกป้าย +1 ต่อถุง) จ่ายด้วยความโปรดปราน ซื้อซ้ำได้
-- + purchase_catalog_item รองรับของจากผู้ติดต่อ (ตรวจการรู้จักและระดับสนิท)

insert into public.acquisition_channels (code, npc_name, npc_role, access_reason, motivation,
  hidden_secret, unlock_method, risk_summary, risk_level, greeting)
values ('gao-gonggong', 'เกากงกง', 'ขันทีรับใช้ใกล้ชิดฮ่องเต้',
  'อยู่ข้างพระวรกายทั้งวัน ถือป้ายถวายให้ฝ่าบาททรงเลือกทุกค่ำ',
  'สะสมเงินไว้ยามแก่ชรา และอยากรู้ว่าตำหนักไหนจะรุ่งเรือง',
  'รับเงินจากหลายตำหนักพร้อมกัน หากความแตก ทุกฝ่ายจะหันมาเล่นงานเขา',
  'ปลดล็อกจากการโรลกับขันทีฝ่ายฮ่องเต้ การแนะนำ หรือเหตุการณ์',
  'ไม่รับประกันว่าฝ่าบาทจะทรงเลือก หากเรื่องรั่ว อาจเกิดข่าวลือว่าซื้อตำแหน่ง', 3,
  '“ฝ่าบาททรงเหนื่อยพระทัยนัก… คำพูดดี ๆ สักคำ อาจทำให้ทรงนึกถึงผู้ใดขึ้นมาก็ได้”')
on conflict (code) do update set npc_name = excluded.npc_name, npc_role = excluded.npc_role,
  access_reason = excluded.access_reason, active = true, updated_at = now();

insert into public.items (name, description, cost, price_currency, active, shop_available,
  fulfillment_type, acquisition_type, catalog_visibility, item_kind, news_risk, single_use,
  min_relationship, acquisition_channel_id, is_limited, stock_quantity, acquisition_risk_level,
  acquisition_requires_roll, use_category, default_channel, requires_target, requires_roll,
  action_template, updated_at)
select 'ถุงสินบน (พลิกป้าย)',
  'ฝากถุงเงินให้ขันทีรับใช้ใกล้ชิด ยามถือป้ายถวายให้ฝ่าบาททรงเลือก เขาจะหาจังหวะเอ่ยนามท่านให้ทรงได้ยิน ไม่รับประกันว่าฝ่าบาทจะทรงเลือก',
  10, 'favor', true, true, 'staff_request', 'restricted', 'public', 'npc_only', 'low', true,
  1, c.id, false, 0, 2, false, 'favor', 'การพลิกป้าย', false, false,
  '[{"label":"เพิ่มชื่อผู้ซื้อในการสุ่มพลิกป้ายรอบถัดไป +1","type":"staff_action"},{"label":"ตัดสินว่ามีข่าวรั่วหรือไม่","type":"staff_action"}]'::jsonb,
  now()
from public.acquisition_channels c where c.code = 'gao-gonggong'
on conflict (name) do update set description = excluded.description, cost = excluded.cost,
  price_currency = excluded.price_currency, acquisition_channel_id = excluded.acquisition_channel_id,
  fulfillment_type = excluded.fulfillment_type, action_template = excluded.action_template, updated_at = now();

insert into public.item_gm_notes (item_id, note)
select id, 'หลังบ้าน: ทุกถุง = เพิ่มชื่อผู้ซื้อในกลุ่มสุ่มพลิกป้าย +1 ครั้ง ซื้อซ้ำได้ไม่จำกัด ไม่ลบล้างสถานะลงโทษ/กักบริเวณ ในเรื่อง: ขันทีเอ่ยนามให้ฝ่าบาททรงได้ยิน'
from public.items where name = 'ถุงสินบน (พลิกป้าย)'
on conflict (item_id) do update set note = excluded.note, updated_at = now();

create or replace function public.purchase_catalog_item(
  p_character_id integer,
  p_item_id bigint
)
returns public.items
language plpgsql
security definer
set search_path = public
as $$
declare
  target_item public.items;
  target_character public.characters;
  request_id bigint;
  task jsonb;
  task_order integer := 10;
  currency_label text;
  contact_level integer;
begin
  select * into target_character
  from public.characters
  where id = p_character_id
  for update;

  if not found then
    raise exception 'Character not found';
  end if;

  select * into target_item
  from public.items
  where id = p_item_id
    and active
    and shop_available
  for update;

  if not found then
    raise exception 'Shop item not found';
  end if;

  -- ของจากผู้ติดต่อ: ต้องรู้จัก NPC และสนิทถึงเกณฑ์
  if target_item.acquisition_type = 'restricted' and target_item.acquisition_channel_id is not null then
    select level into contact_level from public.character_acquisition_channel_unlocks
    where character_id = p_character_id and acquisition_channel_id = target_item.acquisition_channel_id;
    if contact_level is null then raise exception 'Contact locked'; end if;
    if contact_level < coalesce(target_item.min_relationship, 0) then raise exception 'NPC relationship too low'; end if;
  end if;

  if target_item.price_currency = 'favor' then
    if coalesce(target_character.favor, 0) < target_item.cost then
      raise exception 'Insufficient Favor';
    end if;

    update public.characters
    set favor = coalesce(favor, 0) - target_item.cost
    where id = p_character_id;
    currency_label := 'โปรดปราน';
  else
    if coalesce(target_character.rp, 0) < target_item.cost then
      raise exception 'Insufficient RP';
    end if;

    update public.characters
    set rp = coalesce(rp, 0) - target_item.cost
    where id = p_character_id;
    currency_label := 'RP';
  end if;

  if target_item.is_limited and target_item.stock_quantity < 1 then
    raise exception 'Item is out of stock';
  end if;

  if target_item.is_limited then
    update public.items
    set stock_quantity = stock_quantity - 1, updated_at = now()
    where id = p_item_id
    returning * into target_item;
  end if;

  if target_item.fulfillment_type = 'staff_request' then
    insert into public.item_use_requests (
      requester_character_id,
      item_id,
      quantity,
      request_type,
      use_channel,
      desired_effect,
      details,
      status,
      item_reserved,
      requested_by
    )
    values (
      p_character_id,
      p_item_id,
      1,
      'unlock',
      target_item.default_channel,
      coalesce(nullif(trim(target_item.description), ''), target_item.name),
      'แลกจากร้านด้วย ' || target_item.cost || ' ' || currency_label,
      'action_pending',
      false,
      auth.uid()
    )
    returning id into request_id;

    insert into public.item_request_tasks (
      request_id,
      label,
      task_type,
      sort_order
    )
    values (
      request_id,
      'ตรวจสอบการหัก ' || currency_label || ' และสิทธิ์แลก',
      'validation',
      1
    );

    if jsonb_typeof(target_item.action_template) = 'array'
      and jsonb_array_length(target_item.action_template) > 0 then
      for task in select * from jsonb_array_elements(target_item.action_template)
      loop
        insert into public.item_request_tasks (
          request_id,
          label,
          task_type,
          sort_order
        )
        values (
          request_id,
          coalesce(nullif(trim(task->>'label'), ''), 'ดำเนินสิทธิ์พิเศษ'),
          case
            when task->>'type' in ('staff_action', 'player_action', 'validation')
              then task->>'type'
            else 'staff_action'
          end,
          task_order
        );
        task_order := task_order + 10;
      end loop;
    else
      insert into public.item_request_tasks (
        request_id,
        label,
        task_type,
        sort_order
      )
      values (
        request_id,
        'ดำเนินเหตุการณ์: ' || target_item.name,
        'staff_action',
        10
      );
    end if;
  else
    insert into public.character_inventory (character_id, item_name, quantity)
    values (p_character_id, target_item.name, 1)
    on conflict (character_id, item_name)
    do update set quantity = public.character_inventory.quantity + 1;
  end if;

  insert into public.inventory_transactions (
    item_id,
    character_id,
    quantity_change,
    transaction_type,
    note
  )
  values (
    p_item_id,
    p_character_id,
    -1,
    'purchase',
    'แลกด้วย ' || target_item.cost || ' ' || currency_label
  );

  insert into public.character_history (
    character_id,
    action,
    value,
    type
  )
  values (
    p_character_id,
    case
      when target_item.fulfillment_type = 'staff_request'
        then 'แลกเหตุการณ์พิเศษ'
      else 'ซื้อไอเท็ม'
    end,
    target_item.name || ' · ' || target_item.cost || ' ' || currency_label,
    'shop'
  );

  return target_item;
end;
$$;

revoke all on function public.set_item_purchase_settings(bigint, text, text)
  from public;
grant execute on function public.set_item_purchase_settings(bigint, text, text)
  to authenticated;

revoke all on function public.purchase_catalog_item(integer, bigint)
  from public;
grant execute on function public.purchase_catalog_item(integer, bigint)
  to anon, authenticated;

