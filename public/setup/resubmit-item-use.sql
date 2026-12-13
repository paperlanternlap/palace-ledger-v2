-- ผู้เล่นแก้คำขอใช้ของที่ทีมงานส่งกลับ แล้วส่งใหม่ในใบเดิม
-- ของที่พักไว้ยังอยู่กับคำร้องเดิม ไม่หักซ้ำ · รันซ้ำได้
begin;

-- ข้อมูลเดิมสำหรับเติมในฟอร์ม เปิดดูได้เฉพาะเจ้าของคำร้องและเฉพาะตอนที่ถูกส่งกลับ
create or replace function public.get_player_item_use_draft(p_character_id integer, p_request_id bigint)
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'id', r.id, 'request_type', r.request_type, 'target_character_id', r.target_character_id,
    'actor_name', r.actor_name, 'use_channel', r.use_channel, 'desired_effect', r.desired_effect,
    'details', r.details, 'role_url', r.role_url, 'access_method', r.access_method,
    'staff_note', r.staff_note,
    'item', jsonb_build_object('item_id', i.id, 'item_name', i.name, 'quantity', r.quantity,
      'use_category', i.use_category, 'default_channel', i.default_channel,
      'requires_target', i.requires_target, 'requires_roll', i.requires_roll))
  from public.item_use_requests r join public.items i on i.id = r.item_id
  where r.id = p_request_id and r.requester_character_id = p_character_id and r.status = 'revision';
$$;

create or replace function public.resubmit_player_item_use_request(
  p_character_id integer, p_request_id bigint, p_request_type text, p_target_character_id integer,
  p_actor_name text, p_use_channel text, p_desired_effect text, p_details text,
  p_role_url text, p_access_method text
) returns void language plpgsql security definer set search_path = public as $$
declare req public.item_use_requests; it public.items;
begin
  select * into req from public.item_use_requests
  where id = p_request_id and requester_character_id = p_character_id for update;
  if not found then raise exception 'Request not found'; end if;
  if req.status <> 'revision' then raise exception 'Request is not open for revision'; end if;

  if p_request_type is null or p_request_type not in
    ('self', 'target', 'secret_plan', 'shared_plot', 'unlock', 'defense') then
    raise exception 'Invalid request type';
  end if;
  if nullif(btrim(p_desired_effect), '') is null then raise exception 'Desired effect is required'; end if;
  if nullif(btrim(p_role_url), '') is null then raise exception 'Role link is required'; end if;

  select * into it from public.items where id = req.item_id;
  if (it.requires_target or p_request_type = 'target') and p_target_character_id is null then
    raise exception 'Target character is required';
  end if;
  if p_target_character_id is not null
    and not exists (select 1 from public.characters where id = p_target_character_id) then
    raise exception 'Target character not found';
  end if;
  if p_request_type = 'unlock' and not public.item_rank_allowed(p_character_id, req.item_id) then
    raise exception 'Rank not allowed';
  end if;

  -- เก็บ staff_note ไว้ให้ทีมงานเห็นว่าเคยขอให้แก้อะไร
  update public.item_use_requests set
    request_type = p_request_type,
    target_character_id = p_target_character_id,
    actor_name = nullif(btrim(p_actor_name), ''),
    use_channel = coalesce(nullif(btrim(p_use_channel), ''), it.default_channel),
    desired_effect = btrim(p_desired_effect),
    details = nullif(btrim(p_details), ''),
    role_url = btrim(p_role_url),
    access_method = nullif(btrim(p_access_method), ''),
    status = 'submitted', updated_at = now()
  where id = p_request_id;

  update public.item_request_tasks set label = 'ดำเนินผล: ' || btrim(p_desired_effect)
  where request_id = p_request_id and status = 'pending' and label = 'ดำเนินผล: ' || req.desired_effect;
end; $$;

revoke all on function public.get_player_item_use_draft(integer, bigint) from public;
revoke all on function public.resubmit_player_item_use_request(integer, bigint, text, integer, text, text, text, text, text, text) from public;
grant execute on function public.get_player_item_use_draft(integer, bigint) to anon, authenticated;
grant execute on function public.resubmit_player_item_use_request(integer, bigint, text, integer, text, text, text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

select count(*) as "ฟังก์ชันที่พร้อมใช้ (ต้องได้ 2)" from pg_proc
where proname in ('get_player_item_use_draft', 'resubmit_player_item_use_request');
