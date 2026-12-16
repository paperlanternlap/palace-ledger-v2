import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chanceOnApprove, getRequestFlow, groupTasks, usageNote } from '../src/features/item-requests/itemRequestFlow.js';

const make = (values = {}, item = {}) => ({
  status: 'action_pending', request_type: 'target', item_reserved: true, target_status: 'none',
  requester: { id: 1 }, target: { id: 2 }, tasks: [],
  item: { severity: 2, requires_roll: true, ...item }, ...values,
});
const where = (request, options) => {
  const flow = getRequestFlow(request, options);
  return `${flow.step}/${flow.turn}`;
};
const won = { use_roll_percent: 60, use_roll: 80, use_roll_result: 'success' };
const lost = { use_roll_percent: 60, use_roll: 20, use_roll_result: 'failure' };

test('a targeted plan moves through every step', () => {
  assert.equal(where(make({ status: 'submitted' })), 'review/staff');
  assert.equal(where(make({ status: 'revision' })), 'review/player');
  assert.equal(where(make()), 'roll/staff');
  assert.equal(where(make({ use_roll_percent: 60 })), 'roll/player');
  assert.equal(where(make(won)), 'notice/staff');
  assert.equal(where(make({ ...won, target_status: 'pending', target_deadline: '2999-01-01' })), 'notice/player');
  assert.equal(where(make({ ...won, target_status: 'pending', target_deadline: '2000-01-01' })), 'notice/staff');
  assert.equal(where(make({ ...won, target_status: 'answered' })), 'finish/staff');
  assert.equal(where(make({ ...won, status: 'completed' })), 'finish/closed');
});

test('a corrected request comes back to staff and says so', () => {
  assert.equal(getRequestFlow(make({ status: 'submitted' })).label, 'รอตรวจ');
  const flow = getRequestFlow(make({ status: 'submitted', staff_note: 'ขอลิงก์โรล' }));
  assert.equal(flow.turn, 'staff');
  assert.equal(flow.label, 'แก้แล้ว รอตรวจ');
});

test('a failed roll never reaches the target', () => {
  const flow = getRequestFlow(make(lost));
  assert.equal(flow.step, 'finish');
  assert.equal(flow.steps.some((step) => step.id === 'notice'), false);
});

test('staff can finish without notifying or without waiting', () => {
  assert.equal(where(make(won), { skipNotice: true }), 'finish/staff');
  assert.equal(where(make({ ...won, target_status: 'pending', target_deadline: '2000-01-01' }), { skipNotice: true }), 'finish/staff');
});

test('a lethal result waits for the owner to choose', () => {
  const answered = { ...won, target_status: 'answered', fate_required: true };
  assert.equal(where(make(answered)), 'notice/player');
  assert.equal(where(make({ ...answered, fate_choice: 'survive' })), 'finish/staff');
});

test('old manual waiting status does not hide a finished roll', () => {
  assert.equal(where(make({ ...lost, status: 'awaiting_player' })), 'finish/staff');
});

test('poison needs a roll even when the item flag is off', () => {
  assert.equal(where(make({}, { severity: 3, requires_roll: false })), 'roll/staff');
});

test('self use, light items and fires skip what they do not need', () => {
  assert.equal(where(make({ request_type: 'self', target: null }, { severity: null, requires_roll: false })), 'finish/staff');
  assert.equal(where(make({}, { severity: 1, requires_roll: false })), 'finish/staff');
  const fire = { request_type: 'secret_plan', item_reserved: false };
  assert.equal(where(make(fire, { requires_roll: false })), 'finish/staff');
  assert.equal(where(make({ ...fire, target_status: 'pending', target_deadline: '2999-01-01' }, { requires_roll: false })), 'notice/player');
  assert.equal(where(make({ status: 'awaiting_player', request_type: 'self', target: null }, { severity: null, requires_roll: false })), 'finish/player');
});

test('tasks keep only what staff must do by hand', () => {
  const tasks = [
    ['ตรวจจำนวนและสิทธิ์ใช้ไอเท็ม', 'validation'],
    ['ตรวจการป้องกันของเป้าหมาย', 'staff_action'],
    ['ทอยสำเร็จ: −1 ชื่อ', 'staff_action'],
    ['ทอยพลาด: ปล่อยข่าวลือ', 'staff_action'],
    ['ส่งผลให้ผู้เกี่ยวข้องทอยและรอคำตอบ', 'player_action'],
    ['แจ้งผลและปิดคำร้อง', 'staff_action'],
  ].map(([label, task_type], index) => ({ id: index + 1, label, task_type, status: 'pending', sort_order: index }));
  const { checks, todo, automatic } = groupTasks(make({ ...lost, tasks }));
  assert.deepEqual(checks.map((task) => task.id), [1, 2]);
  assert.deepEqual(todo.map((task) => task.id), [4]);
  assert.deepEqual(automatic, [
    { id: 1, status: 'done' }, { id: 2, status: 'done' }, { id: 3, status: 'skipped' },
    { id: 5, status: 'done' }, { id: 6, status: 'done' },
  ]);
});

test('usage note drops buying rules and keeps rulings', () => {
  const note = 'โน้ตของ GM\n\n── เกณฑ์ (ระบบ) ──\nทอยตอนซื้อ = x\n• ไม่ผ่าน\nระดับ 2 กลาง\n① ทอย\nสิ่งที่ขวางได้: ยา';
  assert.equal(usageNote(note), 'โน้ตของ GM\nสิ่งที่ขวางได้: ยา');
});

test('อนุมัติแล้วส่งโอกาสตามระดับของให้ทอยทันที เว้นแต่ไม่ต้องทอยหรือตั้งไว้แล้ว', () => {
  const submitted = { status: 'submitted' };
  assert.equal(chanceOnApprove(make(submitted)), 60);
  assert.equal(chanceOnApprove(make(submitted, { severity: 1 })), 60);
  assert.equal(chanceOnApprove(make(submitted, { severity: 3, requires_roll: false })), 45);
  assert.equal(chanceOnApprove(make(submitted, { severity: 1, requires_roll: false })), null);
  assert.equal(chanceOnApprove(make({ ...submitted, use_roll_percent: 30 })), null);
});
