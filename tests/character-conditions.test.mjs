import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('conditions: staff authorization, combined states, revision conflicts and history', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create table characters(id integer primary key);
      insert into characters values(1);
      create table character_history(character_id integer, action text, value text, type text);
      create function is_active_staff() returns boolean language sql as
        $$select coalesce(current_setting('test.staff', true), 'false') = 'true'$$;`);
    const sql = await readFile(new URL('../supabase/migrations/20261112001000_add_character_conditions.sql', import.meta.url), 'utf8');
    await db.exec(sql); await db.exec(sql);
    const get = async () => (await db.query('select get_character_conditions(1) as data')).rows[0].data;
    const save = (conditions, revision, note = '', id = 1) => db.query(
      'select set_character_conditions($1,$2,$3,$4) as data', [id, conditions, note, revision]);
    assert.deepEqual((await get()).conditions, []);
    await assert.rejects(save(['ill'],0), /Staff access/);
    await db.exec("set test.staff='true'");
    await save(['ill','fever','pregnant','ill'],0,'Visible note');
    assert.deepEqual((await get()).conditions, ['fever','ill','pregnant']);
    assert.equal((await get()).note, 'Visible note');
    await assert.rejects(save(['deceased'],0), /reload/);
    await assert.rejects(save(['deceased','fever'],1), /exclusive/);
    await assert.rejects(save(['unknown'],1), /Invalid/);
    await assert.rejects(save([null],1), /Invalid/);
    await assert.rejects(save([],0,'',999), /not found/);
    await save(['deceased'],1);
    assert.deepEqual((await get()).conditions, ['deceased']);
    await save([],2);
    assert.deepEqual((await get()).conditions, []);
    await save([],3);
    assert.equal((await get()).revision,3);
    assert.equal((await db.query('select count(*)::int as total from character_history')).rows[0].total,3);
    await db.exec("set role anon");
    assert.deepEqual((await get()).conditions, []);
    await assert.rejects(save(['deceased'],3), /permission denied/);
    await assert.rejects(db.query('select * from character_conditions'), /permission denied/);
    await db.exec('reset role');
    await save(['fever'],3);
    const upgrade = await readFile(new URL('../supabase/migrations/20261112002000_freeform_character_conditions.sql', import.meta.url), 'utf8');
    await db.exec(upgrade); await db.exec(upgrade);
    assert.deepEqual((await get()).conditions, ['เป็นไข้']);
    await save([' ตั้งครรภ์ ', 'เวียนหัว', 'เวียนหัว'],4,'รอตรวจอาการ');
    assert.deepEqual((await get()).conditions, ['ตั้งครรภ์','เวียนหัว']);
    assert.equal((await get()).note,'รอตรวจอาการ');
    const history = (await db.query('select value from character_history')).rows;
    assert.ok(history.some((row) => row.value === 'ตั้งครรภ์ · เวียนหัว — รอตรวจอาการ'));
    await assert.rejects(save([' '],5), /Invalid/);
    await assert.rejects(save([null],5), /Invalid/);
    await assert.rejects(save(['x'.repeat(81)],5), /Invalid/);
    await assert.rejects(save(Array(21).fill('x'),5), /Invalid/);
    await assert.rejects(save(['line\nbreak'],5), /Invalid/);
    await assert.rejects(save(['อาการใหม่'],4), /reload/);
    await save([],5);
    assert.deepEqual((await get()).conditions, []);
    await db.exec("set test.staff='false'");
    await assert.rejects(save(['เวียนหัว'],6), /Staff access/);
  } finally { await db.close(); }
});

test('freeform installer works on a database without the original conditions table', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create table characters(id integer primary key);
      insert into characters values(1);
      create table character_history(character_id integer, action text, value text, type text);
      create function is_active_staff() returns boolean language sql as $$select true$$;`);
    const installer = await readFile(new URL('../public/setup/enable-freeform-character-conditions.sql', import.meta.url), 'utf8');
    await db.exec(installer);
    await db.exec(installer);
    await db.query('select set_character_conditions($1,$2,$3,$4)', [1,['ตั้งครรภ์','เวียนหัว'],'',0]);
    const result = (await db.query('select get_character_conditions(1) as data')).rows[0].data;
    assert.deepEqual(result.conditions, ['ตั้งครรภ์','เวียนหัว']);
    await db.exec(installer);
    assert.deepEqual((await db.query('select get_character_conditions(1) as data')).rows[0].data, result);
  } finally { await db.close(); }
});
