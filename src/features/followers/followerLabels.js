export const sourceLabels = {
  shop: "จากร้าน",
  retinue: "ประจำตำแหน่ง",
  event: "จากเหตุการณ์",
};

export const slotLabels = {
  maid: "นางกำนัล",
  eunuch: "ขันที",
  guard: "องครักษ์",
};

export const typeLabels = {
  close_maid: "นางกำนัลใกล้ชิด",
  maid: "นางกำนัลทั่วไป",
  eunuch: "ขันที",
  kitchen: "คนจากห้องเครื่อง",
  gardener: "คนสวน",
  physician: "หมอ / ผู้ช่วยแพทย์",
  guard: "ทหาร / องครักษ์",
  merchant: "พ่อค้า",
  tailor: "ช่างเย็บปัก",
  scribe: "เสมียน",
  courier: "คนส่งของ",
  ritual_attendant: "ผู้ดูแลงานพิธี",
  other: "อื่น ๆ",
  observant_maid: "นางกำนัลฝ่ายจิปาถะ",
  seamstress: "นางกำนัลฝ่ายเย็บปัก",
  devout_maid: "นางกำนัลฝ่ายพิธีการ",
  young_eunuch: "ขันทีฝึกหัด",
  literate_eunuch: "ขันทีฝ่ายหอจดหมายเหตุ",
  veteran: "ทหารผ่านศึก",
  physician_aide: "ผู้ช่วยแพทย์",
  cook: "คนฝ่ายห้องเครื่อง",
  temple: "คนจากวัด",
  craftsman: "ช่าง",
  messenger: "คนส่งสาร",
  child: "คนรับใช้วัยเด็ก",
  lady_in_waiting: "นางกำนัลรับใช้ใกล้ชิด",
  food_taster: "นางกำนัลผู้ตรวจพิษ",
  kitchen_maid: "นางกำนัลฝ่ายห้องเครื่อง",
  messenger_maid: "นางกำนัลผู้ส่งสาร",
  incense_maid: "นางกำนัลผู้ดูแลเครื่องหอม",
  senior_eunuch: "ขันทีรับใช้ใกล้ชิด",
  courier_eunuch: "ขันทีผู้ส่งของ",
  gate_eunuch: "ขันทีผู้เฝ้าประตูตำหนัก",
  ledger_eunuch: "ขันทีฝ่ายคลังของ",
  escort_guard: "องครักษ์ส่วนพระองค์",
  post_guard: "ทหารยามประจำการ",
};

// ประเภทที่เลือกได้ตอนเพิ่มคน จัดตามช่องที่นับ ประเภทเก่านอกรายการนี้ยังแสดงชื่อได้ตามปกติ
export const followerTypeGroups = [
  { slot: "maid", types: ["observant_maid", "seamstress", "devout_maid", "cook", "physician_aide", "gardener", "temple", "child", "maid"] },
  { slot: "eunuch", types: ["young_eunuch", "literate_eunuch", "scribe", "messenger", "craftsman", "eunuch"] },
  { slot: "guard", types: ["guard", "veteran"] },
];

// ลักษณะสถานที่ที่ทำให้ข้อเสียออกฤทธิ์ (คีย์ตรงกับ location_tag ของข้อเสีย)
export const locationConditionLabels = {
  dark: "ที่มืด/แคบ",
  soldiers: "ที่มีทหาร",
  haunted: "ที่ลือว่ามีผี",
  danger: "ที่อันตราย",
  documents: "ที่มีเอกสาร",
};

// ต้องตรงกับ exploration_night_base ใน night_restricted_places.sql
export function nightBaseChance(nightKind, baseChance = 60) {
  if (nightKind === "restricted") return Math.max(10, Math.min(40, baseChance - 15));
  return nightKind === "secret" ? 50 : baseChance;
}

export const nightKindOptions = [
  { value: "normal", label: "ไปได้ตามปกติ", hint: "กลางคืนใช้โอกาสสำเร็จเท่ากลางวัน" },
  { value: "restricted", label: "เขตหวงห้าม", hint: "กลางวันไปได้ตามปกติ กลางคืนโอกาสสำเร็จลดลง 15 (ต่ำสุด 10% สูงสุด 40%)" },
  { value: "secret", label: "แผนที่ลับ", hint: "ไปได้เฉพาะกลางคืน โอกาส 50% และเห็นเฉพาะคนที่เลือกไว้ในแท็บ “คนที่รู้ทางลับ”" },
];

export const timeOfDayOptions = [
  { value: "any", label: "ทุกช่วง" },
  { value: "day", label: "กลางวัน" },
  { value: "night", label: "กลางคืน" },
];

export const tierOptions = ["R", "SR", "SSR", "Meta"];

export function missionLocationName(mission) {
  return mission.location?.short_name || mission.destination;
}
