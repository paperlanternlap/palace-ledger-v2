import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countStaffWork, entriesFor, toWorkEntries, waitingText } from '../src/features/overview/workEntries.js';

const entries = [
  ...toWorkEntries('rp-queue', [
    { id: 1, status: 'pending', submitted_at: '2026-01-03', characters: { character_name: 'ก' } },
    { id: 2, status: 'revision', submitted_at: '2026-01-01' },
  ]),
  ...toWorkEntries('item-requests', [
    { id: 1, status: 'submitted', submitted_at: '2026-01-02', item: { name: 'ผงคัน' } },
    { id: 2, status: 'action_pending', submitted_at: '2026-01-01', item: { requires_roll: true }, use_roll_percent: 60 },
  ]),
  ...toWorkEntries('exploration-missions', [{ id: 9, started_at: '2026-01-01', destination: 'ตลาด' }]),
];

test('menu counts only work that staff must do', () => {
  assert.deepEqual(countStaffWork(entries), { 'rp-queue': 1, 'item-requests': 1, 'exploration-missions': 1 });
});

test('the overview lists the oldest work first', () => {
  assert.deepEqual(entriesFor(entries, 'staff').map((entry) => entry.page), ['exploration-missions', 'item-requests', 'rp-queue']);
  assert.equal(entriesFor(entries, 'player').length, 2);
});

test('waiting time reads naturally', () => {
  const now = new Date('2026-01-03T00:00:00Z').getTime();
  assert.equal(waitingText('2026-01-02T23:30:00Z', now), 'เพิ่งส่ง');
  assert.equal(waitingText('2026-01-02T19:00:00Z', now), '5 ชม.');
  assert.equal(waitingText('2026-01-01T00:00:00Z', now), '2 วัน');
});
