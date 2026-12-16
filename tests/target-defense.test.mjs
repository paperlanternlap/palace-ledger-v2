import assert from 'node:assert/strict';
import test from 'node:test';
import { currentGameDay, findTargetDefenses, targetMustRoll } from '../src/features/item-requests/targetDefense.js';
import { usageNote } from '../src/features/item-requests/itemRequestFlow.js';

const poison = {
  request_type: 'target', requester: { id: 1 }, target: { id: 2 },
  item: { severity: 3, target_outcomes: ['หนัก'], food_poison: true, needle_detects: true,
    counter_items: ['น้ำค้าง'], counter_reduce_items: ['ผงถ่าน'], counter_follower_types: ['cook'] },
};
const taster = { name: 'ชุน', follower_type: 'food_taster', active: true };
const keys = (request, data) => findTargetDefenses(request, data).map((entry) => entry.key);

test('แสดงเฉพาะตัวช่วยที่มีจริง', () => {
  assert.deepEqual(keys(poison, {}), []);
  assert.deepEqual(keys(poison, {
    inventory: [{ item_name: 'ผงถ่าน', quantity: 2 }, { item_name: 'น้ำค้าง', quantity: 1 }, { item_name: 'อื่น', quantity: 1 }],
    followers: [taster, { name: 'ก', follower_type: 'cook' }, { name: 'ข', follower_type: 'cook', active: false }, { name: 'ค', follower_type: 'guard' }],
    guarded: true,
  }), ['taster', 'needle', 'น้ำค้าง', 'ผงถ่าน', 'followers']);
});

test('ผู้ตรวจพิษที่ถูกติดสินบนกันไม่ได้ และเข็มที่ยังไม่ใช้ยังไม่กัน', () => {
  const [first] = findTargetDefenses({ ...poison, bypass_taster: true }, { followers: [taster] });
  assert.equal(first.blocks, false);
  const [needle] = findTargetDefenses(poison, { inventory: [{ item_name: 'เข็มเงินตรวจพิษ', quantity: 1 }] });
  assert.equal(needle.blocks, false);
  const undetectable = { ...poison, item: { ...poison.item, needle_detects: false } };
  assert.deepEqual(keys(undetectable, { guarded: true }), []);
});

test('ตัวช่วยเรื่องพิษไม่ขึ้นกับของที่ไม่ใช่พิษในอาหาร', () => {
  assert.deepEqual(keys({ ...poison, item: { ...poison.item, food_poison: false } }, { followers: [taster], guarded: true }), []);
});

test('ใช้กับตัวเองหรือเรื่องเบาไม่ต้องตรวจ และวันในเกมเปลี่ยนตอน 22:00', () => {
  assert.equal(targetMustRoll(poison), true);
  assert.equal(targetMustRoll({ ...poison, request_type: 'self' }), false);
  assert.equal(targetMustRoll({ ...poison, item: { ...poison.item, severity: 1 } }), false);
  assert.equal(currentGameDay(Date.parse('2026-12-16T21:59:00+07:00')), '2026-12-16');
  assert.equal(currentGameDay(Date.parse('2026-12-16T22:00:00+07:00')), '2026-12-17');
});

test('ซ่อนกติกากันในโน้ตเมื่อหน้าจอตรวจให้แล้ว', () => {
  assert.equal(usageNote('ทอยเอง\nสิ่งที่ขวางได้: ยา\nของที่กันได้ทั้งหมด (ใช้อัตโนมัติ 1 ชิ้น): ยา', { hideDefense: true }), 'ทอยเอง');
});
