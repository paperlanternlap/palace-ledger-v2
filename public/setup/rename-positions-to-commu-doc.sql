-- แก้ชื่อตำแหน่งให้สะกดตาม doc commu (ประวัติเดิมไม่แก้)
-- ซื่อฝูเหริน → ซื่อฟูเหริน · เจี๋ยอวี้ → เจี๋ยอวี๋ · เหมย่เหริน → เหม่ยเหริน
begin;

do $rename$
declare
  pair record;
begin
  for pair in select * from (values
    ('ซื่อฝูเหริน', 'ซื่อฟูเหริน'),
    ('เจี๋ยอวี้', 'เจี๋ยอวี๋'),
    ('เหมย่เหริน', 'เหม่ยเหริน')
  ) as v(old_name, new_name) loop
    update public.characters set position = pair.new_name where position = pair.old_name;

    update public.rank_requirements set current_position = pair.new_name
    where current_position = pair.old_name;
    update public.rank_requirements set next_position = pair.new_name
    where next_position = pair.old_name;

    -- ตารางสิทธิ์ใช้ชื่อตำแหน่งเป็นคีย์ ถ้ามีชื่อใหม่อยู่แล้วให้ลบแถวชื่อเก่า
    if exists (select 1 from public.character_position_acquisition_privileges
               where position = pair.new_name) then
      delete from public.character_position_acquisition_privileges where position = pair.old_name;
    else
      update public.character_position_acquisition_privileges set position = pair.new_name
      where position = pair.old_name;
    end if;
  end loop;
end;
$rename$;

notify pgrst, 'reload schema';
commit;
