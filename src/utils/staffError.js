const NOT_READY_CODES = ["42P01", "42703", "42883", "PGRST200", "PGRST202", "PGRST204", "PGRST205"];
const SIGN_IN_CODES = ["42501", "PGRST301", "PGRST303"];

/** ข้อความที่ฐานข้อมูลแจ้ง เทียบเป็นคำที่ทีมงานอ่านแล้วรู้ว่าต้องทำอะไร */
const KNOWN_MESSAGES = [
  [/staff access required/i, "บัญชีนี้ทำรายการนี้ไม่ได้ ลองออกแล้วเข้าสู่ระบบใหม่"],
  [/reload required|already (closed|rolled)|is closed|no longer active|not awaiting|not ready for|not open for/i,
    "รายการนี้เปลี่ยนไปแล้ว โหลดใหม่ก่อนทำต่อ"],
  [/out of stock|insufficient (reward )?stock/i, "ของชิ้นนี้ในคลังเหลือไม่พอ"],
  [/insufficient item quantity|does not have/i, "ตัวละครมีของชิ้นนี้ไม่พอ"],
  [/insufficient rp/i, "ตัวละครมี RP ไม่พอ"],
  [/insufficient favor/i, "ตัวละครมีความโปรดปรานไม่พอ"],
  [/successful acquisition roll is required/i, "ต้องทอยจัดหาให้สำเร็จก่อน"],
  [/follower already has an owner/i, "ผู้ติดตามคนนี้มีเจ้าของแล้ว"],
  [/follower is (currently|already) on a mission/i, "ผู้ติดตามคนนี้กำลังออกภารกิจ"],
  [/follower (is )?not available/i, "ผู้ติดตามคนนี้ยังรับไม่ได้ในตอนนี้"],
  [/residence is full/i, "ตำหนักนี้เต็มแล้ว เลือกหลังอื่น"],
  [/rank slots are full/i, "ตำแหน่งนี้เต็มแล้ว"],
  [/rank not allowed/i, "ตำแหน่งของตัวละครยังใช้ของชิ้นนี้ไม่ได้"],
  [/target character is required/i, "เลือกตัวละครเป้าหมายก่อน"],
  [/(note|reason).*required/i, "เขียนเหตุผลก่อน"],
  [/not found/i, "ไม่พบรายการนี้แล้ว อาจถูกลบหรือเปลี่ยนไป ลองโหลดใหม่"],
  [/failed to fetch|networkerror|load failed/i, "เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่"],
];

/** รหัสท้ายข้อความมีไว้ให้ทีมงานส่งต่อผู้ดูแลระบบ */
export function staffErrorText(error, fallback = "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง") {
  if (!error) return fallback;
  const message = error.message || "";
  const code = error.code || "";
  if (/[ก-๙]/.test(message)) return message;
  console.error(fallback, error);
  if (NOT_READY_CODES.includes(code)) return `ส่วนนี้ยังไม่พร้อมใช้ แจ้งผู้ดูแลระบบ (รหัส ${code})`;
  const known = KNOWN_MESSAGES.find(([pattern]) => pattern.test(message));
  if (known) return known[1];
  if (SIGN_IN_CODES.includes(code)) return "บัญชีนี้ทำรายการนี้ไม่ได้ ลองออกแล้วเข้าสู่ระบบใหม่";
  return code ? `${fallback} (รหัส ${code})` : fallback;
}
