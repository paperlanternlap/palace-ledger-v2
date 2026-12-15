-- ของใช้ซ้ำได้ (เสื้อผ้า เครื่องประดับ เครื่องดนตรี): ปิดคำร้องแล้วคืนเข้าคลัง ไม่หมดไป
-- ทีมงานเปิดปิดรายชิ้นได้ที่หน้าคลังของ ช่อง "ใช้ซ้ำได้" · รันซ้ำได้ ไม่ทับค่าที่ทีมงานตั้งไว้แล้ว
begin;

do $$
begin
  if not exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'items' and column_name = 'reusable') then
    alter table public.items add column reusable boolean not null default false;
    update public.items set reusable = true, updated_at = now() where name in (
      'ชุดผ้าฝ้ายเรียบ', 'ชุดผ้าไหมสีชมพูกลีบบัว', 'ชุดผ้าไหมสีฟ้าคราม', 'ชุดผ้าไหมสีเขียวหยก',
      'ชุดผ้าไหมสีม่วงกล้วยไม้', 'ชุดไว้ทุกข์สีขาว', 'ชุดปักหงส์สีเหลืองสด', 'ชุดปักหงส์สีแดงสด',
      'ชุดปักทองสีเหลืองทอง', 'ชุดปักไหมสีเหลืองอ่อน', 'ชุดตามสีและเนื้อผ้า',
      'ปิ่นปักผมหยกขาวลายหงส์', 'ปิ่นไม้จันทน์', 'ปิ่นหยกขาว', 'ปิ่นทองห้อยระย้า',
      'ต่างหูไข่มุก', 'กำไลหยกเขียว', 'มงกุฎหงส์ทอง',
      'ขลุ่ยหยกเขียว "เสียงนกกาเหว่า"', 'ผีผางาช้าง "จันทร์ทอดเงา"',
      'กู่เจิงไม้อู๋ถง "สายธารฤดูใบไม้ผลิ"', 'กู่ฉินโบราณ "ลมสนพันปี"');
  end if;
end $$;

create or replace function public.review_item_use_request(
  p_request_id bigint,
  p_status text,
  p_staff_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  request_row public.item_use_requests;
  target_item public.items;
begin
  if not public.is_active_staff() then
    raise exception 'Staff access required';
  end if;

  if p_status not in (
    'revision', 'approved', 'action_pending', 'awaiting_player',
    'completed', 'rejected', 'cancelled'
  ) then
    raise exception 'Invalid request status';
  end if;

  select * into request_row
  from public.item_use_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Request not found';
  end if;

  select * into target_item from public.items where id = request_row.item_id;

  if p_status in ('rejected', 'cancelled') and request_row.item_reserved then
    insert into public.character_inventory (character_id, item_name, quantity)
    values (
      request_row.requester_character_id,
      target_item.name,
      request_row.quantity
    )
    on conflict (character_id, item_name)
    do update set quantity = public.character_inventory.quantity + excluded.quantity;

    request_row.item_reserved := false;
  end if;

  -- ของใช้ซ้ำได้: คืนเข้าคลังเมื่อปิดคำร้อง ไม่นับเป็นการใช้หมด
  if p_status = 'completed' and request_row.item_reserved and target_item.reusable then
    insert into public.character_inventory (character_id, item_name, quantity)
    values (request_row.requester_character_id, target_item.name, request_row.quantity)
    on conflict (character_id, item_name)
    do update set quantity = public.character_inventory.quantity + excluded.quantity;

    request_row.item_reserved := false;
  end if;

  if p_status = 'completed' and request_row.item_reserved then
    insert into public.inventory_transactions (
      item_id,
      character_id,
      quantity_change,
      transaction_type,
      note,
      created_by
    )
    values (
      request_row.item_id,
      request_row.requester_character_id,
      -request_row.quantity,
      'use',
      coalesce(nullif(trim(p_staff_note), ''), request_row.desired_effect),
      auth.uid()
    );

    request_row.item_reserved := false;
  end if;

  update public.item_use_requests
  set
    status = p_status,
    item_reserved = request_row.item_reserved,
    staff_note = nullif(trim(p_staff_note), ''),
    reviewed_by = auth.uid(),
    updated_at = now(),
    completed_at = case when p_status = 'completed' then now() else null end
  where id = p_request_id;
end;
$$;

-- คู่มือ: แก้เฉพาะประโยคเดิม
update public.guide_pages set updated_at = now(), body = replace(replace(body,
  'ทีมงานปิดเรื่องแล้วของหมดไป 1 ชิ้น รวมถึงเสื้อผ้าและเครื่องประดับ',
  'ของส่วนใหญ่ใช้แล้วหมดไป 1 ชิ้น ส่วนเสื้อผ้า เครื่องประดับ และเครื่องดนตรีใช้ซ้ำได้ ได้คืนเมื่อทีมงานปิดเรื่อง'),
  'ปิ่นไม้จันทน์ ขี้ผึ้งใบหอม และกุญแจหอเก่าเป็นของสมมติ ส่วนเข็มเงินตรวจพิษมีจริงในเกม',
  'ขี้ผึ้งใบหอมและกุญแจหอเก่าเป็นของสมมติ ส่วนปิ่นไม้จันทน์และเข็มเงินตรวจพิษมีจริงในเกม')
where slug = 'use-items' and (body like '%รวมถึงเสื้อผ้าและเครื่องประดับ%' or body like '%ปิ่นไม้จันทน์ ขี้ผึ้งใบหอม และกุญแจ%');
update public.guide_pages set updated_at = now(), body = replace(body, 'ของในตัวอย่างเป็นของสมมติ แต่', 'ของบางชิ้นในตัวอย่างเป็นของสมมติ แต่')
where slug = 'buy' and body like '%ของในตัวอย่างเป็นของสมมติ แต่%';

notify pgrst, 'reload schema';
commit;

select name as "ใช้ซ้ำได้" from public.items where reusable order by id;
