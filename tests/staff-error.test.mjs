import assert from 'node:assert/strict';
import { test } from 'node:test';
import { staffErrorText } from '../src/utils/staffError.js';

test('staff never see database wording', () => {
  console.error = () => {};
  const text = (message, code) => staffErrorText({ message, code }, 'บันทึกไม่สำเร็จ');
  assert.match(text('Could not find the function public.x', 'PGRST202'), /แจ้งผู้ดูแลระบบ \(รหัส PGRST202\)/);
  assert.equal(text('Item is out of stock', 'P0001'), 'ของชิ้นนี้ในคลังเหลือไม่พอ');
  assert.match(text('Submission changed; reload required', 'P0001'), /โหลดใหม่ก่อนทำต่อ/);
  assert.match(text('Staff access required', 'P0001'), /เข้าสู่ระบบใหม่/);
  assert.equal(text('something odd', 'XX000'), 'บันทึกไม่สำเร็จ (รหัส XX000)');
  assert.equal(text('ข้อความไทย'), 'ข้อความไทย');
  assert.equal(staffErrorText(null, 'บันทึกไม่สำเร็จ'), 'บันทึกไม่สำเร็จ');
});
