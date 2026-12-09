import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('discard: ownership, quantity, retries, legacy items and atomic history', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create table character_inventory(id bigint primary key, character_id integer, item_name text, quantity integer check(quantity >= 0));
      create table items(id bigint primary key, name text, stock_quantity integer);
      create table inventory_transactions(item_id bigint, character_id integer, quantity_change integer, transaction_type text, note text);
      create table character_history(character_id integer, action text, value text, type text);
      insert into items values(1,'Tea',10);
      insert into character_inventory values(1,1,'Tea',5),(2,2,'Tea',3),(3,1,'Legacy',1);
    `);
    const sql = await readFile(new URL('../supabase/migrations/20261112000000_add_player_item_discard.sql', import.meta.url), 'utf8');
    await db.exec(sql);
    await db.exec(sql);
    const discard = (id, quantity, request, character = 1) => db.query(
      'select discard_player_item($1,$2,$3,$4)', [character, id, quantity, `00000000-0000-4000-8000-${String(request).padStart(12, '0')}`]);
    const scalar = async (query) => (await db.query(query)).rows[0].value;
    await assert.rejects(discard(2,1,1), /Insufficient/);
    await assert.rejects(discard(1,0,2), /Invalid/);
    await assert.rejects(discard(1,6,3), /Insufficient/);
    await discard(1,2,4);
    await discard(1,2,4);
    assert.equal(await scalar('select quantity as value from character_inventory where id=1'),3);
    assert.equal(await scalar('select count(*)::int as value from character_history'),1);
    await assert.rejects(discard(1,1,4), /does not match/);
    await discard(1,3,5);
    await discard(1,3,5);
    assert.equal(await scalar('select count(*)::int as value from character_inventory where id=1'),0);
    await discard(3,1,6);
    assert.equal(await scalar('select count(*)::int as value from character_history'),3);
    assert.equal(await scalar('select count(*)::int as value from inventory_transactions'),2);
    assert.equal(await scalar('select stock_quantity as value from items where id=1'),10);
    assert.equal(await scalar('select quantity as value from character_inventory where id=2'),3);
    // A history write failure must roll back inventory and the request receipt.
    await db.exec("alter table character_history add constraint reject_history check(action <> 'ทิ้งไอเท็ม') not valid");
    await assert.rejects(discard(2,1,7,2), /reject_history/);
    assert.equal(await scalar('select quantity as value from character_inventory where id=2'),3);
    assert.equal(await scalar('select count(*)::int as value from player_item_discards'),3);
  } finally { await db.close(); }
});
