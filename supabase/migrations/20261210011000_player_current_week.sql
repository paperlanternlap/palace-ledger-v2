-- ให้หน้าผู้เล่นรู้สัปดาห์ปัจจุบัน (ใช้บอกว่าผู้ติดตาม/ของเปิดรับสัปดาห์ไหน)
create or replace function public.get_current_week()
returns integer language sql security definer set search_path = public stable as $$
  select coalesce((select current_week from public.story_state limit 1), 1);
$$;
revoke all on function public.get_current_week() from public;
grant execute on function public.get_current_week() to anon, authenticated;
