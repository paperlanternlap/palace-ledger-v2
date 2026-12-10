-- Staff-only story data used to suggest exploration replies.
-- Story content is entered in the staff app, never committed to this public repo.
begin;

create table if not exists public.story_state (
  id boolean primary key default true check (id),
  current_week integer not null default 1 check (current_week between 1 and 60),
  court_calm integer not null default 7 check (court_calm between 0 and 10),
  truth_revealed integer not null default 0 check (truth_revealed between 0 and 10),
  military_tension integer not null default 3 check (military_tension between 0 and 10),
  updated_at timestamptz not null default now()
);
insert into public.story_state(id) values (true) on conflict (id) do nothing;

create table if not exists public.location_story_beats (
  id bigint generated always as identity primary key,
  location_id bigint not null references public.exploration_locations(id) on delete cascade,
  kind text not null check (kind in ('find', 'news', 'secret', 'rumor', 'warning')),
  outcomes text[] not null default array['critical_success', 'success']
    check (cardinality(outcomes) > 0
      and outcomes <@ array['critical_success', 'success', 'failure', 'critical_failure']),
  open_week integer check (open_week between 1 and 60),
  close_week integer check (close_week between 1 and 60),
  content text not null check (btrim(content) <> ''),
  rumor_level text check (rumor_level in ('whisper', 'quarter', 'palace', 'court')),
  once_per_player boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (close_week is null or open_week is null or close_week >= open_week)
);
create index if not exists location_story_beats_location on public.location_story_beats(location_id, sort_order);

create table if not exists public.news_level_rooms (
  level text primary key check (level in ('whisper', 'quarter', 'palace', 'court')),
  label text not null,
  rooms text not null default '',
  effect text not null default '',
  sort_order integer not null default 0
);
insert into public.news_level_rooms(level, label, rooms, effect, sort_order) values
  ('whisper', 'กระซิบ', 'DM ผู้เกี่ยวข้องเท่านั้น', '', 1),
  ('quarter', 'ตำหนัก', 'ห้องของบทบาทที่เกี่ยวข้อง', '', 2),
  ('palace', 'เขตวัง', 'ห้องทุกบทบาท', '', 3),
  ('court', 'ราชสำนัก', 'ห้องประกาศ', 'ความสงบของราชสำนัก −1', 4)
on conflict (level) do nothing;

alter table public.story_state enable row level security;
alter table public.location_story_beats enable row level security;
alter table public.news_level_rooms enable row level security;

do $policies$
declare t text;
begin
  foreach t in array array['story_state', 'location_story_beats', 'news_level_rooms'] loop
    execute format('drop policy if exists "Staff manage %s" on public.%I', t, t);
    execute format('create policy "Staff manage %s" on public.%I for all to authenticated
      using (public.is_active_staff()) with check (public.is_active_staff())', t, t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$policies$;

notify pgrst, 'reload schema';
commit;
