begin;
alter table public.rp_submissions
  add column if not exists player_acknowledged_at timestamptz,
  add column if not exists superseded_by bigint references public.rp_submissions(id);
alter table public.rp_submissions drop constraint if exists rp_submissions_status_check;
alter table public.rp_submissions add constraint rp_submissions_status_check
  check(status in ('pending','revision','approved','rejected','superseded'));

create table if not exists public.rp_submission_events (
  id bigint generated always as identity primary key,
  submission_id bigint not null references public.rp_submissions(id) on delete cascade,
  previous_data jsonb not null,
  next_data jsonb not null,
  changed_at timestamptz not null default now()
);
alter table public.rp_submission_events enable row level security;
revoke all on public.rp_submission_events from anon, authenticated;
grant select on public.rp_submission_events to authenticated;
drop policy if exists "Staff read RP events" on public.rp_submission_events;
create policy "Staff read RP events" on public.rp_submission_events for select to authenticated
  using(public.is_active_staff());

create or replace function public.record_rp_submission_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status in ('approved','superseded') and new.status <> old.status then
    raise exception 'Submission is closed';
  end if;
  if (old.status,old.staff_note) is distinct from (new.status,new.staff_note) then
    new.player_acknowledged_at := null;
  end if;
  if (old.status,old.role_url,old.submission_type,old.participant_names,old.player_note,old.staff_note)
    is distinct from (new.status,new.role_url,new.submission_type,new.participant_names,new.player_note,new.staff_note) then
    insert into public.rp_submission_events(submission_id,previous_data,next_data)
    values(old.id,to_jsonb(old),to_jsonb(new));
  end if;
  return new;
end;
$$;
drop trigger if exists record_rp_submission_event on public.rp_submissions;
create trigger record_rp_submission_event before update on public.rp_submissions
  for each row execute function public.record_rp_submission_event();

create or replace function public.resubmit_player_rp(
  p_character_id integer, p_submission_id bigint, p_role_url text,
  p_submission_type text, p_participant_names text, p_player_note text,
  p_expected_reviewed_at timestamptz
)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  entry public.rp_submissions;
  clean_url text := btrim(coalesce(p_role_url,''));
  clean_type text := coalesce(nullif(btrim(p_submission_type),''),'โรลเพลย์');
  clean_names text := nullif(btrim(p_participant_names),'');
  clean_note text := nullif(btrim(p_player_note),'');
begin
  if clean_url = '' or clean_url !~* '^https?://' then raise exception 'Invalid role URL'; end if;
  select * into entry from public.rp_submissions
  where id=p_submission_id and character_id=p_character_id for update;
  if not found then raise exception 'Submission not found'; end if;
  -- Retrying an identical successful resubmission does not create another event.
  if entry.status='pending' and entry.reviewed_at is null and entry.role_url=clean_url
    and entry.submission_type=clean_type and entry.participant_names is not distinct from clean_names
    and entry.player_note is not distinct from clean_note then return entry.id; end if;
  if entry.status <> 'revision' or entry.reviewed_at is distinct from p_expected_reviewed_at then
    raise exception 'Submission changed; reload required';
  end if;
  update public.rp_submissions set role_url=clean_url, submission_type=clean_type,
    participant_names=clean_names, player_note=clean_note, status='pending',
    staff_note=null, reviewed_by=null, reviewed_at=null,
    awarded_rp=0, awarded_favor=0, player_acknowledged_at=null,
    submitted_at=now(), updated_at=clock_timestamp()
  where id=entry.id;
  return entry.id;
end;
$$;

create or replace function public.acknowledge_player_rp(p_character_id integer, p_submission_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.rp_submissions set player_acknowledged_at=coalesce(player_acknowledged_at,now())
  where id=p_submission_id and character_id=p_character_id and status='rejected';
  if not found then raise exception 'Rejected submission not found'; end if;
end;
$$;

create or replace function public.supersede_rp_submission(
  p_submission_id bigint, p_replacement_id bigint, p_note text, p_expected_updated_at timestamptz
)
returns void language plpgsql security definer set search_path = public as $$
declare entry public.rp_submissions; replacement public.rp_submissions;
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  if p_submission_id=p_replacement_id or nullif(btrim(p_note),'') is null then
    raise exception 'Replacement and note required';
  end if;
  -- Lock both entries in stable order so concurrent closures cannot create a cycle.
  perform 1 from public.rp_submissions where id in (p_submission_id,p_replacement_id) order by id for update;
  select * into entry from public.rp_submissions where id=p_submission_id;
  select * into replacement from public.rp_submissions where id=p_replacement_id;
  if entry.id is null or replacement.id is null or entry.character_id <> replacement.character_id
    or entry.status not in ('pending','revision','rejected')
    or replacement.status not in ('pending','revision','approved')
    or exists(select 1 from public.rp_submissions where superseded_by=entry.id) then
    raise exception 'Invalid replacement';
  end if;
  if entry.updated_at is distinct from p_expected_updated_at then raise exception 'Submission changed; reload required'; end if;
  update public.rp_submissions set status='superseded', superseded_by=p_replacement_id,
    staff_note=btrim(p_note), reviewed_by=auth.uid(), reviewed_at=now(), updated_at=clock_timestamp()
  where id=entry.id;
end;
$$;

-- Guard stale staff screens after a player replaces a link or another staff reviews it.
create or replace function public.review_rp_submission_checked(
  p_submission_id bigint, p_status text, p_rp integer, p_favor integer, p_note text,
  p_expected_updated_at timestamptz
)
returns public.rp_submissions language plpgsql security definer set search_path = public as $$
declare entry public.rp_submissions;
begin
  if not public.is_active_staff() then raise exception 'Staff access required'; end if;
  select * into entry from public.rp_submissions where id=p_submission_id for update;
  if not found then raise exception 'Submission not found'; end if;
  if entry.updated_at is distinct from p_expected_updated_at then raise exception 'Submission changed; reload required'; end if;
  if entry.status in ('approved','superseded') then raise exception 'Submission is closed'; end if;
  if p_status in ('revision','rejected') and nullif(btrim(p_note),'') is null then raise exception 'Review note required'; end if;
  return public.review_rp_submission(p_submission_id,p_status,p_rp,p_favor,p_note);
end;
$$;

create or replace function public.get_player_rp_submissions(p_character_id integer)
returns table(id bigint,role_url text,submission_type text,participant_names text,player_note text,
  status text,awarded_rp integer,awarded_favor integer,staff_note text,submitted_at timestamptz,reviewed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id,s.role_url,s.submission_type,s.participant_names,s.player_note,s.status,
    s.awarded_rp,s.awarded_favor,s.staff_note,s.submitted_at,s.reviewed_at
  from public.rp_submissions s where s.character_id=p_character_id
    and s.status in ('pending','revision','rejected') and s.player_acknowledged_at is null
  order by s.submitted_at desc,s.id desc;
$$;
revoke all on function public.record_rp_submission_event() from public;
revoke all on function public.resubmit_player_rp(integer,bigint,text,text,text,text,timestamptz) from public;
revoke all on function public.acknowledge_player_rp(integer,bigint) from public;
revoke all on function public.supersede_rp_submission(bigint,bigint,text,timestamptz) from public;
revoke all on function public.review_rp_submission_checked(bigint,text,integer,integer,text,timestamptz) from public;
grant execute on function public.resubmit_player_rp(integer,bigint,text,text,text,text,timestamptz) to anon,authenticated;
grant execute on function public.acknowledge_player_rp(integer,bigint) to anon,authenticated;
grant execute on function public.supersede_rp_submission(bigint,bigint,text,timestamptz) to authenticated;
grant execute on function public.review_rp_submission_checked(bigint,text,integer,integer,text,timestamptz) to authenticated;
commit;
