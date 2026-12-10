-- ทอยตอนใช้ของ: ทีมงานตรวจทางเข้าถึง/การป้องกันแล้วตั้งโอกาสผ่าน → ผู้เล่นกดทอยเองในการ์ดคำร้อง
-- ผ่านเมื่อทอย > 100 − โอกาส · 1–5 พลาดร้ายแรง · ผลบันทึกถาวร แก้ทีหลังไม่ได้
-- พื้นฐานที่แนะนำ: ระดับกลาง 60% · ระดับหนัก 45% (ทีมงานบวกลบตามสถานการณ์)
begin;

alter table public.item_use_requests
  add column if not exists use_roll_percent integer check (use_roll_percent between 5 and 95),
  add column if not exists use_roll integer,
  add column if not exists use_roll_result text check (use_roll_result in ('success', 'failure', 'critical_failure')),
  add column if not exists use_rolled_at timestamptz;

create or replace function public.set_item_use_roll(p_request_id bigint, p_percent integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if p_percent is null or p_percent not between 5 and 95 then raise exception 'Percent must be 5-95'; end if;
  update public.item_use_requests set use_roll_percent = p_percent, updated_at = now()
  where id = p_request_id and use_roll is null;
  if not found then raise exception 'Request not found or already rolled'; end if;
end; $$;

create or replace function public.roll_player_item_use(p_character_id integer, p_request_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare req public.item_use_requests; roll integer; result text; item_name text;
begin
  select * into req from public.item_use_requests
  where id = p_request_id and requester_character_id = p_character_id for update;
  if not found then raise exception 'Request not found'; end if;
  if req.use_roll_percent is null then raise exception 'Roll not ready'; end if;
  if req.use_roll is not null then raise exception 'Already rolled'; end if;

  roll := floor(random() * 100 + 1)::integer;
  result := case
    when roll <= 5 then 'critical_failure'
    when roll > 100 - req.use_roll_percent then 'success'
    else 'failure' end;

  update public.item_use_requests set use_roll = roll, use_roll_result = result,
    use_rolled_at = now(), updated_at = now()
  where id = p_request_id;

  select name into item_name from public.items where id = req.item_id;
  insert into public.character_history (character_id, action, value, type)
  values (p_character_id, 'ทอยใช้ ' || coalesce(item_name, 'สิ่งของ'),
    'ทอยได้ ' || roll || ' · ต้องมากกว่า ' || (100 - req.use_roll_percent) || ' · '
      || case result when 'success' then 'สำเร็จ' when 'failure' then 'พลาด' else 'พลาดร้ายแรง' end,
    'item');

  return jsonb_build_object('roll', roll, 'result', result, 'target', 100 - req.use_roll_percent);
end; $$;

drop function if exists public.get_player_item_use_requests(integer);
create or replace function public.get_player_item_use_requests(p_character_id integer)
returns table (
  id bigint, item_name text, quantity integer, request_type text, status text, staff_note text,
  submitted_at timestamptz, updated_at timestamptz,
  use_roll_percent integer, use_roll integer, use_roll_result text
)
language sql security definer set search_path = public stable as $$
  select r.id, i.name, r.quantity, r.request_type, r.status, r.staff_note, r.submitted_at, r.updated_at,
    r.use_roll_percent, r.use_roll, r.use_roll_result
  from public.item_use_requests r
  join public.items i on i.id = r.item_id
  where r.requester_character_id = p_character_id and r.status <> 'cancelled'
  order by r.updated_at desc
  limit 20;
$$;

revoke all on function public.set_item_use_roll(bigint, integer) from public;
revoke all on function public.roll_player_item_use(integer, bigint) from public;
revoke all on function public.get_player_item_use_requests(integer) from public;
grant execute on function public.set_item_use_roll(bigint, integer) to authenticated;
grant execute on function public.roll_player_item_use(integer, bigint) to anon, authenticated;
grant execute on function public.get_player_item_use_requests(integer) to anon, authenticated;

commit;
