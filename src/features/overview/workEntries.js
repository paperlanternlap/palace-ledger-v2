import { ACQUISITION_STATUS_LABELS } from "../acquisition-requests/acquisitionRequestConfig.js";
import { getRequestFlow } from "../item-requests/itemRequestFlow.js";

/**
 * งานหนึ่งชิ้นในหน้าภาพรวม ไม่ว่ามาจากคิวไหน
 * turn: ใครต้องทำต่อ · filter: ตัวกรองที่ต้องเปิดไว้ในหน้าคิวเพื่อให้เห็นงานนี้
 */
const builders = {
  "rp-queue": (row) => ({
    title: row.characters?.character_name,
    detail: `ผลงาน ${row.submission_type || "โรลเพลย์"}`,
    label: row.status === "revision" ? "รอผู้เล่นแก้" : "รอตรวจ",
    turn: row.status === "revision" ? "player" : "staff",
    filter: row.status,
    since: row.submitted_at,
  }),
  "item-requests": (row) => {
    const flow = getRequestFlow(row);
    return {
      title: row.requester?.character_name,
      detail: `ขอใช้${row.item?.name || "ของที่ไม่พบในคลัง"}`,
      label: flow.label,
      turn: flow.turn,
      filter: flow.turn,
      since: row.submitted_at,
    };
  },
  // การจัดหาไม่มีขั้นไหนที่รอผู้เล่น ของที่ระบบส่งเองถูกตัดออกตั้งแต่ตอนโหลด
  "acquisition-requests": (row) => ({
    title: row.character?.character_name,
    detail: `ขอซื้อ${row.item?.name || "ของที่ไม่พบในคลัง"} ${row.quantity} ชิ้น`,
    label: ACQUISITION_STATUS_LABELS[row.status] || row.status,
    turn: "staff",
    filter: "active",
    since: row.submitted_at,
  }),
  "exploration-missions": (row) => ({
    title: row.character?.character_name,
    detail: `ไป${row.location?.short_name || row.destination || "สำรวจ"}${row.time_of_day === "night" ? " ตอนกลางคืน" : ""}`,
    label: "รอตอบ",
    turn: "staff",
    filter: "exploring",
    since: row.started_at,
  }),
};

export function toWorkEntries(page, rows) {
  return (rows || []).map((row) => {
    const entry = builders[page](row);
    return { ...entry, page, id: row.id, title: entry.title || "ไม่พบตัวละคร" };
  });
}

/** ค้างนานสุดก่อน */
export function entriesFor(entries, turn) {
  return entries
    .filter((entry) => entry.turn === turn)
    .sort((a, b) => new Date(a.since) - new Date(b.since));
}

/** เลขข้างเมนู: เฉพาะงานที่ทีมงานต้องทำ */
export function countStaffWork(entries) {
  const counts = {};
  for (const { page, turn } of entries) {
    if (turn === "staff") counts[page] = (counts[page] || 0) + 1;
  }
  return counts;
}

export function waitingText(value, now = Date.now()) {
  const hours = Math.floor((now - new Date(value).getTime()) / 3600000);
  if (hours < 1) return "เพิ่งส่ง";
  return hours < 24 ? `${hours} ชม.` : `${Math.floor(hours / 24)} วัน`;
}
