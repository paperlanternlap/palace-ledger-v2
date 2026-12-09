begin;
-- Standalone installation as well as upgrade from the original status system.
create table if not exists public.character_conditions (
  character_id integer primary key references public.characters(id) on delete cascade,
  conditions text[] not null default '{}',
  note text not null default '',
  revision integer not null default 1,
  updated_at timestamptz not null default now()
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
revoke all on function public.get_character_conditions(integer) from public;
grant execute on function public.get_character_conditions(integer) to anon, authenticated;

-- Replace the original enum and deceased exclusivity checks with free-text rules.
do $$
declare rule record;
begin
  for rule in select conname from pg_constraint
    where conrelid = 'public.character_conditions'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%conditions%'
  loop
    execute format('alter table public.character_conditions drop constraint %I', rule.conname);
  end loop;
end;
$$;

create or replace function public.valid_character_conditions(p_values text[])
returns boolean language sql immutable set search_path = public as $$
  select p_values is not null and cardinality(p_values) <= 20
    and coalesce(array_ndims(p_values), 1) = 1
    and not exists(select 1 from unnest(p_values) as entry(value)
      where value is null or length(btrim(value)) not between 1 and 80
        or value ~ E'[\n\r]');
$$;
alter table public.character_conditions add constraint character_conditions_freeform_check
  check (public.valid_character_conditions(conditions));

-- Preserve existing labels when upgrading from the four-code status system.
update public.character_conditions state set conditions = (
  select coalesce(array_agg(case value when 'ill' then 'เจ็บป่วย' when 'fever' then 'เป็นไข้'
    when 'pregnant' then 'ตั้งครรภ์' when 'deceased' then 'สิ้นชีวิต' else value end order by position), '{}')
  from unnest(state.conditions) with ordinality as entry(value, position)
) where conditions && array['ill','fever','pregnant','deceased']::text[];

create or replace function public.set_character_conditions(
  p_character_id integer, p_conditions text[], p_note text, p_expected_revision integer
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  old_row public.character_conditions;
  clean_conditions text[];
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if not public.valid_character_conditions(p_conditions)
    or length(coalesce(p_note, '')) > 1000 then raise exception 'Invalid conditions'; end if;
  select coalesce(array_agg(value order by first_position), '{}'::text[]) into clean_conditions
  from (select btrim(value) as value, min(position) as first_position
    from unnest(p_conditions) with ordinality as entry(value, position)
    group by btrim(value)) normalized;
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
    coalesce(nullif(array_to_string(clean_conditions, ' · '), ''), 'ปกติ')
    || case when btrim(coalesce(p_note, '')) <> '' then ' — ' || btrim(p_note) else '' end, 'status');
  return public.get_character_conditions(p_character_id);
end;
$$;
revoke all on function public.set_character_conditions(integer, text[], text, integer) from public;
grant execute on function public.set_character_conditions(integer, text[], text, integer) to authenticated;
commit;
