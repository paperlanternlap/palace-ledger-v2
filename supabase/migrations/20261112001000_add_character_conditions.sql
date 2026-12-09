begin;
create table if not exists public.character_conditions (
  character_id integer primary key references public.characters(id) on delete cascade,
  conditions text[] not null default '{}',
  note text not null default '',
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  check (conditions <@ array['ill','fever','pregnant','deceased']::text[]),
  check (not ('deceased' = any(conditions)) or cardinality(conditions) = 1)
);
alter table public.character_conditions enable row level security;
revoke all on public.character_conditions from anon, authenticated;

create or replace function public.get_character_conditions(p_character_id integer)
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(
    (select jsonb_build_object('conditions', conditions, 'note', note,
      'revision', revision, 'updated_at', updated_at)
     from public.character_conditions where character_id = p_character_id),
    jsonb_build_object('conditions', '[]'::jsonb, 'note', '', 'revision', 0, 'updated_at', null)
  );
$$;

create or replace function public.set_character_conditions(
  p_character_id integer, p_conditions text[], p_note text, p_expected_revision integer
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  old_row public.character_conditions;
  clean_conditions text[];
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if p_conditions is null or array_position(p_conditions, null) is not null
    or not (p_conditions <@ array['ill','fever','pregnant','deceased']::text[])
    or length(coalesce(p_note, '')) > 1000 then raise exception 'Invalid conditions'; end if;
  select coalesce(array_agg(distinct value order by value), '{}'::text[]) into clean_conditions
  from unnest(p_conditions) as entry(value);
  if 'deceased' = any(clean_conditions) and cardinality(clean_conditions) <> 1 then
    raise exception 'Deceased must be exclusive';
  end if;
  -- Serialize first creation as well as updates on an existing condition record.
  perform 1 from public.characters where id = p_character_id for update;
  if not found then raise exception 'Character not found'; end if;
  select * into old_row from public.character_conditions where character_id = p_character_id;
  if p_expected_revision is distinct from coalesce(old_row.revision, 0) then
    raise exception 'Conditions changed; reload required';
  end if;
  if clean_conditions = coalesce(old_row.conditions, '{}'::text[])
    and btrim(coalesce(p_note, '')) = coalesce(old_row.note, '') then
    return public.get_character_conditions(p_character_id);
  end if;
  insert into public.character_conditions(character_id, conditions, note, revision)
  values(p_character_id, clean_conditions, btrim(coalesce(p_note, '')), 1)
  on conflict(character_id) do update set conditions = excluded.conditions,
    note = excluded.note, revision = public.character_conditions.revision + 1, updated_at = now();
  insert into public.character_history(character_id, action, value, type)
  values(p_character_id, 'เปลี่ยนสถานะตัวละคร',
    coalesce((select string_agg(case code when 'ill' then 'เจ็บป่วย' when 'fever' then 'เป็นไข้'
      when 'pregnant' then 'ตั้งครรภ์' when 'deceased' then 'สิ้นชีวิต' end, ' · ')
      from unnest(clean_conditions) as entry(code)), 'ปกติ')
    || case when btrim(coalesce(p_note, '')) <> '' then ' — ' || btrim(p_note) else '' end, 'status');
  return public.get_character_conditions(p_character_id);
end;
$$;
revoke all on function public.get_character_conditions(integer) from public;
revoke all on function public.set_character_conditions(integer, text[], text, integer) from public;
grant execute on function public.get_character_conditions(integer) to anon, authenticated;
grant execute on function public.set_character_conditions(integer, text[], text, integer) to authenticated;
commit;
