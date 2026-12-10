-- โปรไฟล์ผู้ติดตาม: รูปลักษณ์ นิสัยใจคอ หน้าที่ประจำวัน ประวัติคร่าว ๆ
-- ผู้ติดตามประจำตำแหน่งสุ่มลักษณะเฉพาะตัวจากชุดตัวเลือกของแต่ละหน้าที่
begin;

alter table public.follower_master
  add column if not exists appearance text,
  add column if not exists personality text,
  add column if not exists daily_duty text,
  add column if not exists backstory text;

alter table public.position_retinue_templates
  add column if not exists daily_duty text,
  add column if not exists appearance_pool text[] not null default '{}',
  add column if not exists personality_pool text[] not null default '{}',
  add column if not exists backstory_pool text[] not null default '{}';

create or replace function public.pick_one(p_values text[])
returns text language sql volatile as $$
  select p_values[1 + floor(random() * coalesce(array_length(p_values, 1), 0))::int]
  where coalesce(array_length(p_values, 1), 0) > 0
$$;

-- เหมือนเดิม และเติมโปรไฟล์ที่สุ่มจากชุดตัวเลือก
create or replace function public.sync_character_retinue(p_character_id integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  current_position text;
  template public.position_retinue_templates;
  new_follower_id bigint;
  chosen_name text;
  bonus jsonb;
  created_count integer := 0;
begin
  if not public.is_active_staff() and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'Staff access required';
  end if;
  select position into current_position from public.characters
  where id = p_character_id for update;
  if not found then raise exception 'Character not found'; end if;

  if exists (
    select 1 from public.follower_master
    where owner_character_id = p_character_id and source = 'retinue'
      and retired_at is null and retinue_position is not distinct from current_position
  ) then return 0; end if;

  update public.follower_master
  set active = false, retired_at = now(), updated_at = now()
  where owner_character_id = p_character_id and source = 'retinue' and retired_at is null;

  for template in
    select * from public.position_retinue_templates
    where position = current_position and active order by sort_order, id
  loop
    select n into chosen_name from unnest(template.name_pool) n
    where not exists (
      select 1 from public.follower_master f where f.name = n and f.retired_at is null
    ) order by random() limit 1;
    chosen_name := coalesce(chosen_name, template.role_title)
      || case when chosen_name is null then ' #' || p_character_id else '' end;

    insert into public.follower_master (
      name, description, cost, active, owner_character_id, status, follower_type,
      tier, slot_kind, source, can_leave_palace, leave_days_per_week,
      strength, weakness, retinue_position, appearance, personality, daily_duty, backstory, updated_at
    ) values (
      chosen_name, coalesce(template.description, template.role_title), 0, true,
      p_character_id, 'idle', template.follower_type, template.tier, template.slot_kind,
      'retinue', template.can_leave_palace, template.leave_days_per_week,
      template.strength, template.weakness, current_position,
      public.pick_one(template.appearance_pool), public.pick_one(template.personality_pool),
      template.daily_duty, public.pick_one(template.backstory_pool), now()
    ) returning id into new_follower_id;

    for bonus in select * from jsonb_array_elements(template.location_bonuses) loop
      insert into public.follower_location_bonuses (follower_id, location_id, bonus_percent)
      select new_follower_id, l.id, (bonus->>'bonus')::integer
      from public.exploration_locations l
      where l.map_label = bonus->>'location' or l.code = bonus->>'location'
      on conflict do nothing;
    end loop;
    created_count := created_count + 1;
  end loop;
  return created_count;
end;
$$;

revoke all on function public.pick_one(text[]) from public;
revoke all on function public.sync_character_retinue(integer) from public;
grant execute on function public.sync_character_retinue(integer) to authenticated;

notify pgrst, 'reload schema';
commit;
