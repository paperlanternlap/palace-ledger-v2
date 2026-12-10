-- ผู้เล่นดูคำขอใช้สิ่งของของตนเองพร้อมข้อความตอบกลับจากทีมงาน (กล่อง "คำร้องของท่าน")
create or replace function public.get_player_item_use_requests(p_character_id integer)
returns table (
  id bigint,
  item_name text,
  quantity integer,
  request_type text,
  status text,
  staff_note text,
  submitted_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select r.id, i.name, r.quantity, r.request_type, r.status, r.staff_note, r.submitted_at, r.updated_at
  from public.item_use_requests r
  join public.items i on i.id = r.item_id
  where r.requester_character_id = p_character_id
    and r.status <> 'cancelled'
  order by r.updated_at desc
  limit 20;
$$;

revoke all on function public.get_player_item_use_requests(integer) from public;
grant execute on function public.get_player_item_use_requests(integer) to anon, authenticated;
