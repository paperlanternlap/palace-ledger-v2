import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('RP revision: same record, archived feedback, acknowledgments, duplicate closure and no double rewards', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users values('00000000-0000-4000-8000-000000000001');
      create function auth.uid() returns uuid language sql as
        $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
      create table characters(id integer primary key, rp integer default 0, favor integer default 0);
      insert into characters(id) values(1),(2);
      create table character_history(character_id integer, action text, value text, type text);`);
    const migration = async (name) => db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8'));
    await migration('20260729_create_rp_queue.sql');
    await migration('20260731004000_add_player_rp_submission_rpcs.sql');
    await db.exec("insert into staff_members(user_id) values(auth.uid())");
    await migration('20261114000000_rp_revision_workflow.sql');
    await migration('20261114000000_rp_revision_workflow.sql');
    const create = async (url, character = 1) => (await db.query(
      'select submit_player_rp($1,$2) as id', [character,url])).rows[0].id;
    const row = async (id) => (await db.query(
      'select *,updated_at::text as version,reviewed_at::text as reviewed_version from rp_submissions where id=$1', [id])).rows[0];
    const review = async (id, status, note = 'Review', version = null) => db.query(
      'select review_rp_submission_checked($1,$2,10,2,$3,$4)', [id,status,note,version ?? (await row(id)).version]);
    const resubmit = (id, url, reviewedAt, character = 1) => db.query(
      "select resubmit_player_rp($1,$2,$3,'โรลเพลย์',null,'Fixed link',$4) as id", [character,id,url,reviewedAt]);
    const visible = async () => (await db.query('select * from get_player_rp_submissions(1)')).rows;
    const close = async (id, replacement) => db.query('select supersede_rp_submission($1,$2,$3,$4)',
      [id,replacement,'ส่งซ้ำเป็นรายการใหม่',(await row(id)).version]);
    const first = await create('https://example.com/broken');
    await review(first,'revision','เปิดลิงก์ไม่ได้ ส่งใหม่ค่ะ');
    const revision = await row(first);
    await assert.rejects(resubmit(first,'https://example.com/fixed',revision.reviewed_version,2), /not found/);
    await assert.rejects(resubmit(first,'javascript:bad',revision.reviewed_version), /Invalid/);
    await resubmit(first,'https://example.com/fixed',revision.reviewed_version);
    await resubmit(first,'https://example.com/fixed',revision.reviewed_version);
    assert.equal((await db.query('select count(*)::int as n from rp_submissions')).rows[0].n,1);
    assert.equal((await row(first)).status,'pending');
    assert.equal((await row(first)).staff_note,null);
    const events = (await db.query('select * from rp_submission_events where submission_id=$1 order by id',[first])).rows;
    assert.equal(events.length,2);
    assert.equal(events[1].previous_data.staff_note,'เปิดลิงก์ไม่ได้ ส่งใหม่ค่ะ');
    assert.equal(events[1].previous_data.role_url,'https://example.com/broken');
    await assert.rejects(review(first,'approved','Stale',revision.version), /reload/);
    await review(first,'revision','แก้อีกครั้ง');
    await assert.rejects(resubmit(first,'https://example.com/second',revision.reviewed_version), /reload/);
    await resubmit(first,'https://example.com/second',(await row(first)).reviewed_version);
    await review(first,'approved');
    await assert.rejects(review(first,'approved'), /closed/);
    assert.equal((await db.query('select rp from characters where id=1')).rows[0].rp,10);
    const rejected = await create('https://example.com/rejected');
    await review(rejected,'rejected');
    await assert.rejects(db.query('select acknowledge_player_rp(2,$1)',[rejected]), /not found/);
    await db.query('select acknowledge_player_rp(1,$1)',[rejected]);
    await db.query('select acknowledge_player_rp(1,$1)',[rejected]);
    assert.equal((await visible()).some((entry) => entry.id === rejected),false);
    assert.equal((await row(rejected)).status,'rejected');
    await review(rejected,'revision','ขอข้อมูลเพิ่มเติม');
    assert.equal((await visible()).some((entry) => entry.id === rejected),true);
    assert.equal((await row(rejected)).player_acknowledged_at,null);
    const old = await create('https://example.com/old');
    await review(old,'revision');
    const replacement = await create('https://example.com/new');
    const other = await create('https://example.com/other',2);
    await assert.rejects(close(old,other), /Invalid replacement/);
    await assert.rejects(close(old,old), /required/);
    await close(old,replacement);
    assert.equal((await row(old)).status,'superseded');
    assert.equal((await visible()).some((entry) => entry.id === old),false);
    await assert.rejects(review(old,'approved'), /closed/);
    // Even the legacy review function cannot award points for a closed duplicate.
    await assert.rejects(db.query("select review_rp_submission($1,'approved',100,100,'bad')",[old]), /closed/);
    assert.equal((await db.query('select rp from characters where id=1')).rows[0].rp,10);
    await review(replacement,'approved');
    assert.equal((await db.query('select rp from characters where id=1')).rows[0].rp,20);
    await assert.rejects(close(first,replacement), /Invalid replacement/);
    const conflict = await create('https://example.com/conflict');
    await review(conflict,'revision');
    await assert.rejects(resubmit(conflict,'https://example.com/new',(await row(conflict)).reviewed_version), /unique/);
    assert.equal((await row(conflict)).status,'revision');
    const conflictReviewVersion = (await row(conflict)).reviewed_version;
    await db.exec('set role anon');
    await assert.rejects(db.query('select * from rp_submission_events'), /permission denied/);
    await assert.rejects(db.query("select supersede_rp_submission($1,$2,'test',now())",[conflict,replacement]), /permission denied/);
    await assert.rejects(db.query("select review_rp_submission_checked($1,'approved',1,1,'test',now())",[conflict]), /permission denied/);
    // Player RPC remains callable using the existing username-based character context.
    assert.equal((await visible()).some((entry) => entry.id === conflict),true);
    await resubmit(conflict,'https://example.com/final-fixed',conflictReviewVersion);
  } finally { await db.close(); }
});
