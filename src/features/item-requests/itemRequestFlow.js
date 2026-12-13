/**
 * คำร้องหนึ่งใบเดินทีละขั้น: ตรวจ → ทอย → แจ้งเป้าหมาย → สรุปผล
 * คำนวณจากข้อมูลที่ระบบบันทึกอยู่แล้ว ทีมงานไม่ต้องเปลี่ยนสถานะเอง
 */
export const OPEN_ITEM_REQUEST_STATUSES = ["submitted", "revision", "approved", "action_pending", "awaiting_player"];
const CLOSED_LABELS = { completed: "เสร็จสิ้น", rejected: "ไม่อนุมัติ", cancelled: "ยกเลิก" };
const STEP_LABELS = { review: "ตรวจคำร้อง", roll: "ทอย", notice: "แจ้งเป้าหมาย", finish: "สรุปผล" };

const CLOSING_LABEL = "แจ้งผลและปิดคำร้อง";
const BRANCH_LABEL = /^ทอย(สำเร็จ|พลาด)\s*:\s*/;

export function hasOtherTarget(request) {
  return Boolean(request.target?.id) && request.request_type !== "self"
    && request.target.id !== request.requester?.id;
}

/** ผู้เล่นแก้แล้วส่งกลับมา: ใบที่รอตรวจแต่มีข้อความจากทีมงานค้างอยู่แล้ว */
export function isResubmitted(request) {
  return request.status === "submitted" && Boolean(request.staff_note);
}

/** skipNotice: ทีมงานเลือกสรุปผลโดยไม่แจ้ง หรือไม่รอเป้าหมาย */
export function getRequestFlow(request, { skipNotice = false, now = Date.now() } = {}) {
  const severity = request.item?.severity ?? 0;
  const otherTarget = hasOtherTarget(request);
  // เหตุไฟไหม้ระบบทอยให้ตั้งแต่ผู้เล่นกดส่ง จึงไม่มีของจองไว้และไม่ต้องทอยซ้ำ
  const needsRoll = Boolean(request.item?.requires_roll) || request.use_roll_percent != null
    || (severity >= 2 && otherTarget && request.item_reserved);
  const rolled = request.use_roll != null;
  const rollFailed = rolled && request.use_roll_result !== "success";
  const noticeStarted = ["pending", "answered"].includes(request.target_status);
  const needsNotice = otherTarget
    && (noticeStarted || (severity >= 2 && request.item_reserved && !rollFailed && !skipNotice));

  const ids = ["review", needsRoll && "roll", needsNotice && "notice", "finish"].filter(Boolean);
  const at = (step, turn, label) => ({
    step,
    turn,
    label,
    rollFailed,
    steps: ids.map((id, index) => ({
      id,
      label: STEP_LABELS[id],
      state: turn === "closed" || index < ids.indexOf(step) ? "done" : id === step ? "current" : "next",
    })),
  });

  if (CLOSED_LABELS[request.status]) return at("finish", "closed", CLOSED_LABELS[request.status]);
  if (request.status === "submitted") return at("review", "staff", isResubmitted(request) ? "แก้แล้ว รอตรวจ" : "รอตรวจ");
  if (request.status === "revision") return at("review", "player", "รอผู้เล่นแก้");
  if (needsRoll && !rolled) {
    return request.use_roll_percent != null
      ? at("roll", "player", "รอผู้เล่นทอย")
      : at("roll", "staff", "ตั้งโอกาสทอย");
  }
  if (needsNotice && !skipNotice) {
    if (!noticeStarted) return at("notice", "staff", "แจ้งเป้าหมาย");
    if (request.target_status === "pending") {
      return request.target_deadline && new Date(request.target_deadline).getTime() < now
        ? at("notice", "staff", "เป้าหมายไม่ตอบ")
        : at("notice", "player", "รอเป้าหมายตอบ");
    }
  }
  if (request.target_status === "answered" && request.fate_required && !request.fate_choice) {
    return at("notice", "player", "รอเลือกชะตา");
  }
  // สถานะรอผู้เล่นที่กดเอง ใช้เฉพาะคำร้องที่ไม่มีทอยหรือแจ้งเป้าหมายให้ระบบติดตาม
  if (request.status === "awaiting_player" && !needsRoll && !needsNotice) {
    return at("finish", "player", "รอผู้เล่นตอบ");
  }
  return at("finish", "staff", "สรุปผล");
}

/** แยกรายการงาน: checks อ่านก่อนอนุมัติ, todo ต้องติ๊กก่อนปิด, automatic ระบบปิดให้ */
export function groupTasks(request) {
  const tasks = [...(request.tasks || [])].sort((a, b) => a.sort_order - b.sort_order);
  const wrongBranch = (task) => {
    const branch = task.label.match(BRANCH_LABEL)?.[1];
    if (!branch || request.use_roll == null) return false;
    return (branch === "สำเร็จ") !== (request.use_roll_result === "success");
  };
  const isCheck = (task) => task.task_type === "validation" || task.label.startsWith("ตรวจ");
  const isSystem = (task) => task.task_type === "player_action" || task.label === CLOSING_LABEL;
  const hidden = (task) => isCheck(task) || isSystem(task) || wrongBranch(task);
  return {
    checks: tasks.filter(isCheck),
    todo: tasks.filter((task) => !hidden(task)),
    automatic: tasks
      .filter((task) => task.status === "pending" && hidden(task))
      .map((task) => ({ id: task.id, status: wrongBranch(task) ? "skipped" : "done" })),
  };
}

export function taskText(label) {
  return label.replace(BRANCH_LABEL, "").replace("ช่องทาง ผู้ลงมือ", "ช่องทาง NPC ที่เกี่ยวข้อง");
}

/** ตัดกติกาตอนซื้อและลำดับขั้นที่หน้าจอพาทำอยู่แล้วออก เหลือส่วนที่ใช้ตัดสิน */
export function usageNote(note) {
  return (note || "")
    .split(/\r?\n/)
    .filter((line) => !/^\s*(──|ทอยตอนซื้อ|•|[①②③]|ระดับ \d \S+$)/.test(line))
    .join("\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** ค้างนานสุดก่อน */
export function compareRequests(a, b) {
  return new Date(a.submitted_at) - new Date(b.submitted_at);
}
