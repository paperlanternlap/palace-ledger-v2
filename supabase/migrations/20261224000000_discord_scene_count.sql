-- นับตัวอักษรโรลจากเธรดดิสคอร์ด
-- 1) ส่งลิงก์เดิมซ้ำได้ ถ้ารายการก่อนหน้าของตัวละครนั้นตรวจจบแล้ว
-- 2) จำว่าบัญชีดิสคอร์ดไหนเป็นของตัวละครไหน
-- 3) เก็บผลนับไว้ในรายการ และจำว่านับถึงข้อความไหนแล้ว รอบหน้าจะนับต่อจากตรงนั้น

begin;

drop index if exists public.rp_submissions_unique_character_role_url;
create unique index if not exists rp_submissions_open_character_role_url
  on public.rp_submissions (character_id, lower(role_url))
  where status in ('pending', 'revision');

alter table public.rp_submissions
  add column if not exists discord_thread_id text,
  add column if not exists discord_last_message_id text,
  add column if not exists discord_count jsonb,
  add column if not exists discord_counted_at timestamptz;

create index if not exists rp_submissions_discord_thread
  on public.rp_submissions (character_id, discord_thread_id)
  where discord_thread_id is not null;

create table if not exists public.discord_accounts (
  discord_user_id text primary key,
  character_id integer not null references public.characters(id) on delete cascade,
  discord_name text,
  linked_by uuid references auth.users(id) on delete set null,
  linked_at timestamptz not null default now()
);
create index if not exists discord_accounts_character on public.discord_accounts (character_id);

alter table public.discord_accounts enable row level security;
drop policy if exists "Staff manage discord accounts" on public.discord_accounts;
create policy "Staff manage discord accounts" on public.discord_accounts
  for all to authenticated
  using (public.is_active_staff()) with check (public.is_active_staff());

commit;
