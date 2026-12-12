-- เพิ่มหอพระพุทธในวังหลัง (จุด 33) นิกายจันทร์เสี้ยว
-- เพิ่มแบบปิดไว้ก่อน เปิดได้จากหน้าสถานที่ในแอปทีมงาน รันซ้ำได้
insert into public.exploration_locations
  (code, zone_number, name, short_name, category, summary, map_label, tags, active, sort_order)
select 'yueya_shrine',
  (select min(n) from generate_series(1, 99) n
    where not exists (select 1 from public.exploration_locations where zone_number = n)),
  'หอพระเยวี่ยหยา', 'หอพระเยวี่ยหยา', 'ศาสนสถานฝ่ายใน',
  'หอพระนิกายจันทร์เสี้ยวในวังหลัง ที่เจ้านายฝ่ายในมาคัดพระสูตร ทำบุญ และขอพรได้โดยไม่ต้องออกจากวัง',
  '33', array['temple'], false, 33
where not exists (select 1 from public.exploration_locations where code = 'yueya_shrine');

select id, map_label, name, active from public.exploration_locations where code = 'yueya_shrine';
