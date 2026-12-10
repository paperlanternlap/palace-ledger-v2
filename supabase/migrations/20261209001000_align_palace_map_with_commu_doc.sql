-- Align the palace map with the commu doc (single source of truth).
-- 25 = ตำหนักจิ้งเทียน, 18 = ห้องเครื่องวังหน้า, 27 = กรมปกครองและทะเบียน.
-- Row IDs, access settings and exploration history are preserved.
begin;

-- The extra outer pantry is not in the doc: take it off the map, keep its history.
update public.exploration_locations
set map_label = null, active = false, updated_at = now()
where code = 'outer_kitchen_supplies';

update public.exploration_locations
set map_label = '25', updated_at = now()
where code = 'jingtian_palace';

update public.exploration_locations
set name = 'ห้องเครื่องวังหน้า',
    short_name = 'ห้องเครื่องวังหน้า',
    category = 'กองงานวังหน้า',
    summary = 'ครัวใหญ่เตรียมอาหารรับราชการและพระราชพิธี มีลานรับของ',
    updated_at = now()
where code = 'outer_kitchen';

update public.exploration_locations
set name = 'กรมปกครองและทะเบียน',
    short_name = case when short_name = 'กรมประคองและทะเบียน' then 'กรมปกครองและทะเบียน' else short_name end,
    updated_at = now()
where code = 'registry_bureau';

notify pgrst, 'reload schema';
commit;
