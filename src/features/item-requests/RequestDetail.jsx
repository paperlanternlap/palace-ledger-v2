import { staffErrorText } from "../../utils/staffError";
import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, Circle, ClipboardList, Clock, ExternalLink, EyeOff, RotateCcw, Send, X } from "lucide-react";
import { getItemGmNote } from "../inventory/inventoryService";
import { baseChance, chanceOnApprove, getRequestFlow, groupTasks, hasOtherTarget, isResubmitted, taskText, usageNote } from "./itemRequestFlow";
import { currentGameDay, findTargetDefenses, targetMustRoll } from "./targetDefense";
import {
  getTargetDefenseData,
  reviewItemUseRequest,
  sendItemTargetNotice,
  setBypassTaster,
  setItemRequestTaskStatus,
  setItemUseRoll,
} from "./itemRequestService";

const typeLabels = {
  self: "ใช้กับตัวเอง",
  target: "ใช้กับตัวละครอื่น",
  secret_plan: "แผนลับ / ใส่ร้าย",
  shared_plot: "พล็อตร่วมกัน",
  unlock: "เปิดอีเวนต์หรือพื้นที่",
  defense: "ป้องกันหรือรักษา",
};
const severityLabels = ["ป้องกันตัว", "เบา", "กลาง", "หนัก"];
const rollLabels = { success: "สำเร็จ", failure: "พลาด", critical_failure: "พลาดร้ายแรง" };
const fateLabels = {
  death: "ตัวละครเสียชีวิต",
  exile: "ป่วยซมจนถูกส่งออกจากวัง",
  survive: "ป่วยหนักแต่รอด ไม่รับผลถาวร",
};
const formatTime = (value) =>
  new Date(value).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** ส่งคำสั่งแล้วบอกผล: run(คำสั่ง, สิ่งที่ทำต่อเมื่อสำเร็จ) */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action, onDone) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (result?.error) setError(staffErrorText(result.error, "บันทึกไม่สำเร็จ"));
      else await onDone?.();
    } catch {
      setError("เชื่อมต่อไม่ได้ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

function StepCard({ title, hint, error, waiting = false, children }) {
  return (
    <section className={`request-step-card ${waiting ? "waiting" : ""}`}>
      <h3>{waiting && <Clock size={16} />}{title}</h3>
      {hint && <p>{hint}</p>}
      {children}
      {error && <p className="request-step-error" role="alert">{error}</p>}
    </section>
  );
}

function PlayerMessage({ value, onChange, placeholder }) {
  return (
    <label className="request-message-field">
      <span>ข้อความถึงผู้เล่น <small>ผู้ส่งคำร้องจะเห็นข้อความนี้</small></span>
      <textarea rows="2" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function ReviewStep({ request, note, setNote, onChanged }) {
  const { busy, error, setError, run } = useAction();
  // ข้อตรวจทั่วไประบบเช็กหรือเห็นอยู่ในรายละเอียดแล้ว แสดงเฉพาะข้อของไอเท็มชิ้นนี้
  const checks = groupTasks(request).checks.filter((task) => task.task_type !== "validation"
    && !(targetMustRoll(request) && task.label.startsWith("ตรวจการป้องกันของเป้าหมาย")));
  const revising = request.status === "revision";
  const resubmitted = isResubmitted(request);
  const chance = chanceOnApprove(request);

  // อนุมัติแล้วส่งให้ทอยต่อเลย ถ้าขั้นหลังพลาด คำร้องจะค้างที่ขั้นทอยให้กดส่งใหม่ได้
  function approve() {
    let sent = false;
    run(async () => {
      const result = await reviewItemUseRequest(request.id, "action_pending", note.trim());
      if (result.error || chance == null) return result;
      sent = await setItemUseRoll(request.id, chance).then(({ error: rollError }) => !rollError, () => false);
      return result;
    }, () => onChanged(chance == null
      ? "อนุมัติแล้ว ทำขั้นต่อไปได้เลย"
      : sent
        ? `อนุมัติแล้ว รอผู้เล่นทอย โอกาสสำเร็จ ${chance}%`
        : "อนุมัติแล้ว แต่ยังส่งให้ทอยไม่สำเร็จ กดให้ผู้เล่นทอยอีกครั้ง"));
  }

  function decide(status, message) {
    if (!note.trim()) {
      setError("เขียนเหตุผลให้ผู้เล่นก่อน");
      return;
    }
    run(() => reviewItemUseRequest(request.id, status, note.trim()), () => onChanged(message));
  }

  return (
    <StepCard error={error} title={revising ? "ส่งกลับให้ผู้เล่นแก้แล้ว" : resubmitted ? "ผู้เล่นแก้แล้ว อนุมัติไหม" : "อนุมัติคำร้องนี้ไหม"}
      hint={revising ? "ผู้เล่นกดแก้ไขแล้วส่งใหม่ได้จากหน้าของตัวเอง คำร้องจะกลับมาที่แท็บทีมงานต้องทำ" : resubmitted ? `ครั้งก่อนขอให้แก้: ${request.staff_note}` : chance != null && hasOtherTarget(request) ? "ถ้าโรลเข้าถึงเป้าหมายได้จริงก็อนุมัติได้เลย ถ้าเข้าถึงไม่ได้หรืออ่านไม่ชัดให้ส่งกลับ" : ""}>
      {checks.length > 0 && (
        <ul className="request-checks">
          {checks.map((task) => <li key={task.id}>{taskText(task.label)}</li>)}
        </ul>
      )}
      <PlayerMessage value={note} onChange={setNote} placeholder="ต้องใส่เมื่อส่งกลับหรือไม่อนุมัติ" />
      <div className="item-request-actions">
        <button type="button" className="request-reject" disabled={busy} onClick={() => decide("rejected", "ไม่อนุมัติแล้ว")}>
          <X size={15} /> ไม่อนุมัติ
        </button>
        <button type="button" className="request-revision" disabled={busy} onClick={() => decide("revision", "ส่งกลับให้ผู้เล่นแก้แล้ว")}>
          <RotateCcw size={15} /> ส่งกลับให้แก้
        </button>
        <button type="button" className="request-approve" disabled={busy} onClick={approve}>
          <Check size={15} /> {chance == null ? "อนุมัติ" : `อนุมัติ ให้ทอย ${chance}%`}
        </button>
      </div>
    </StepCard>
  );
}

function RollStep({ request, onChanged }) {
  const [percent, setPercent] = useState(request.use_roll_percent || baseChance(request));
  const [editing, setEditing] = useState(false);
  const { busy, error, run } = useAction();
  const sent = request.use_roll_percent != null;

  if (sent && !editing) {
    return (
      <StepCard waiting title="รอผู้เล่นทอย"
        hint={`${request.requester?.character_name || "ผู้เล่น"} ต้องกดทอยเองในหน้าคำร้องของตัวเอง โอกาสสำเร็จ ${request.use_roll_percent}%`}>
        <div className="item-request-actions">
          <button type="button" className="request-revision" onClick={() => setEditing(true)}>แก้โอกาส</button>
        </div>
      </StepCard>
    );
  }

  const chance = Number(percent);
  const valid = Number.isInteger(chance) && chance >= 5 && chance <= 95;
  return (
    <StepCard error={error} title={sent ? "แก้โอกาสสำเร็จ" : "ส่งให้ผู้เล่นทอย"}
      hint={`ของชิ้นนี้ใช้ ${baseChance(request)}% ตามระดับของของ ปกติไม่ต้องแก้`}>
      <div className="request-chance-row">
        <label>โอกาสสำเร็จ <input type="number" min={5} max={95} value={percent} onChange={(event) => setPercent(event.target.value)} /> %</label>
      </div>
      <div className="item-request-actions">
        {sent && <button type="button" className="request-revision" disabled={busy} onClick={() => setEditing(false)}>ไม่แก้แล้ว</button>}
        <button type="button" className="request-approve" disabled={busy || !valid}
          onClick={() => run(() => setItemUseRoll(request.id, chance), () => {
            setEditing(false);
            return onChanged(sent ? "แก้โอกาสแล้ว" : "ส่งให้ผู้เล่นทอยแล้ว");
          })}>
          <Send size={15} /> {sent ? "บันทึก" : "ให้ผู้เล่นทอย"}
        </button>
      </div>
    </StepCard>
  );
}

function NoticeStep({ request, overdue, onSkip, onChanged }) {
  const [text, setText] = useState(request.target_notice || "");
  const [hours, setHours] = useState(24);
  const [bypass, setBypass] = useState(Boolean(request.bypass_taster));
  const [resending, setResending] = useState(false);
  const { busy, error, run } = useAction();
  const name = request.target?.character_name || "เป้าหมาย";

  if (request.target_status === "answered") {
    return (
      <StepCard waiting title={`รอ ${name} เลือกชะตา`}
        hint="ผลเต็มถึงชีวิต เจ้าของตัวละครเป็นคนเลือกเองว่าจะเป็นอย่างไร" />
    );
  }
  if (request.target_status === "pending" && !resending) {
    return (
      <StepCard waiting={!overdue} title={overdue ? `${name} ไม่ตอบภายในเวลา` : `รอ ${name} ตอบ`}
        hint={`${overdue ? "หมดเวลาเมื่อ" : "ตอบได้ถึง"} ${formatTime(request.target_deadline)} ข้อความที่ส่งไป: “${request.target_notice}”`}>
        <div className="item-request-actions">
          {overdue && <button type="button" className="request-revision" onClick={onSkip}>สรุปผลโดยไม่รอ</button>}
          <button type="button" className="request-revision" onClick={() => setResending(true)}>แก้ข้อความแล้วส่งใหม่</button>
        </div>
      </StepCard>
    );
  }

  async function send() {
    if (bypass !== Boolean(request.bypass_taster)) {
      const result = await setBypassTaster(request.id, bypass);
      if (result.error) return result;
    }
    return sendItemTargetNotice(request.id, text.trim(), Number(hours) || 24);
  }

  return (
    <StepCard error={error} title={`บอก ${name} ว่าเกิดอะไรขึ้น`}
      hint="เขียนเฉพาะสิ่งที่ตัวละครสังเกตเห็น อีกฝ่ายจะไม่เห็นชื่อผู้สั่งหรือชื่อของ ระบบเช็กของป้องกันและให้ทอยผลเอง">
      <label className="request-message-field">
        <span>สิ่งที่เป้าหมายสังเกตเห็น</span>
        <textarea rows="2" value={text} placeholder="เช่น แป้งทาหน้าวันนี้กลิ่นแปลกไปจากเดิม" onChange={(event) => setText(event.target.value)} />
      </label>
      <div className="request-notice-options">
        <label>ให้เวลาตอบ <input type="number" min={1} value={hours} onChange={(event) => setHours(event.target.value)} /> ชั่วโมง</label>
        {request.item?.food_poison && (
          <label><input type="checkbox" checked={bypass} onChange={(event) => setBypass(event.target.checked)} /> ติดสินบนผู้ตรวจพิษของเป้าหมายไว้แล้ว</label>
        )}
      </div>
      <div className="item-request-actions">
        {request.target_status !== "pending" && (
          <button type="button" className="request-revision" disabled={busy} onClick={onSkip}>ไม่ต้องแจ้ง</button>
        )}
        <button type="button" className="request-approve" disabled={busy || !text.trim()}
          onClick={() => run(send, () => onChanged("แจ้งเป้าหมายแล้ว"))}>
          <Send size={15} /> ส่งให้เป้าหมาย
        </button>
      </div>
    </StepCard>
  );
}

function FinishStep({ request, flow, note, setNote, onChanged }) {
  const { busy, error, run } = useAction();
  const { todo, automatic } = groupTasks(request);
  const remaining = todo.filter((task) => task.status === "pending").length;
  const hasTrackedWait = flow.steps.length > 2;

  function changeStatus(status, message) {
    run(() => reviewItemUseRequest(request.id, status, note.trim()), () => onChanged(message));
  }

  if (flow.turn === "player") {
    return (
      <StepCard waiting error={error} title="รอผู้เล่นตอบ" hint="ได้คำตอบแล้วกลับมาสรุปผลที่นี่">
        <div className="item-request-actions">
          <button type="button" className="request-approve" disabled={busy} onClick={() => changeStatus("action_pending", "ทำต่อได้เลย")}>
            ได้คำตอบแล้ว ทำต่อ
          </button>
        </div>
      </StepCard>
    );
  }

  async function close() {
    const results = await Promise.all(automatic.map((task) => setItemRequestTaskStatus(task.id, task.status)));
    return results.find((result) => result.error) || reviewItemUseRequest(request.id, "completed", note.trim());
  }

  return (
    <StepCard error={error} title={todo.length ? "ทำให้ครบแล้วปิดคำร้อง" : "ปิดคำร้องได้เลย"}
      hint={flow.rollFailed ? "ทอยพลาด ของไม่ออกฤทธิ์ ให้ปล่อยข่าวลือที่ย้อนถึงผู้สั่ง ไม่ต้องแจ้งเป้าหมาย" : ""}>
      {todo.length > 0 && (
        <div className="request-task-list">
          {todo.map((task) => {
            const done = task.status !== "pending";
            return (
              <button type="button" key={task.id} className={done ? "done" : ""} aria-pressed={done} disabled={busy}
                onClick={() => run(() => setItemRequestTaskStatus(task.id, done ? "pending" : "done"), () => onChanged(""))}>
                {done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                <strong>{taskText(task.label)}</strong>
              </button>
            );
          })}
        </div>
      )}
      <PlayerMessage value={note} onChange={setNote} placeholder="บอกผลที่ผู้เล่นควรรู้ ไม่ใส่ก็ได้" />
      <div className="item-request-actions">
        {remaining > 0 && <span className="request-remaining">เหลืออีก {remaining} อย่าง</span>}
        {!hasTrackedWait && (
          <button type="button" className="request-revision" disabled={busy} onClick={() => changeStatus("awaiting_player", "ย้ายไปรอผู้เล่นแล้ว")}>
            รอผู้เล่นตอบก่อน
          </button>
        )}
        <button type="button" className="request-approve" disabled={busy || remaining > 0} onClick={() => run(close, () => onChanged("ปิดคำร้องแล้ว"))}>
          <Check size={15} /> ปิดคำร้อง
        </button>
      </div>
    </StepCard>
  );
}

function Facts({ title, rows, children }) {
  return (
    <section className="request-facts">
      <h3>{title}</h3>
      <dl>
        {rows.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {children}
    </section>
  );
}

function Results({ request }) {
  const rows = [];
  if (request.use_roll != null) {
    const target = request.use_roll_percent == null ? "" : ` ต้องมากกว่า ${100 - request.use_roll_percent}`;
    rows.push(["ผลทอยของผู้เล่น", `${rollLabels[request.use_roll_result] || request.use_roll_result} (ได้ ${request.use_roll}${target})`]);
  }
  if (request.target_status === "answered") {
    rows.push(["ผลกับเป้าหมาย", request.target_choice]);
    rows.push(["การป้องกัน", request.defense_result]);
    rows.push(["ชะตาที่เจ้าของเลือก", fateLabels[request.fate_choice]]);
  }
  return rows.length > 0 && <Facts title="ผลที่เกิดขึ้นแล้ว" rows={rows} />;
}

function TargetDefense({ request }) {
  const [state, setState] = useState(null);
  const targetId = request.target.id;
  const day = request.target_game_day || currentGameDay();
  useEffect(() => {
    let active = true;
    getTargetDefenseData(targetId, day)
      .catch((error) => ({ error }))
      .then((result) => { if (active) setState(result); });
    return () => { active = false; };
  }, [targetId, day]);

  const name = request.target.character_name;
  const defenses = state?.data && !state.error ? findTargetDefenses(request, state.data) : [];
  return (
    <section className="request-defense">
      <h3>{name} มีอะไรป้องกันได้บ้าง <small>ระบบตรวจจากคลังและผู้ติดตามตอนนี้</small></h3>
      {!state && <p>กำลังตรวจ…</p>}
      {state?.error && <p className="request-step-error" role="alert">ตรวจไม่สำเร็จ ลองเปิดคำร้องนี้ใหม่</p>}
      {state && !state.error && (defenses.length > 0 ? (
        <ul>
          {defenses.map((entry) => (
            <li key={entry.key} className={entry.blocks ? "blocks" : ""}><b>{entry.name}</b><span>{entry.effect}</span></li>
          ))}
        </ul>
      ) : <p>ไม่มีอะไรช่วยเลย ต้องทอยรับมือเองเต็มที่</p>)}
    </section>
  );
}

function GmNote({ itemId, hideDefense }) {
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getItemGmNote(itemId).then(({ data, error }) => {
      if (!active) return;
      setFailed(Boolean(error));
      setNote(usageNote(data?.note, { hideDefense }));
    });
    return () => { active = false; };
  }, [itemId, hideDefense]);
  if (failed) return <p className="request-step-error">โหลดกติกาของไอเท็มไม่สำเร็จ ลองเปิดคำร้องนี้ใหม่</p>;
  if (!note) return null;
  return (
    <section className="request-gm-note">
      <h3>กติกาของไอเท็มนี้ <small>ผู้เล่นไม่เห็น</small></h3>
      <p>{note}</p>
    </section>
  );
}

export function RequestDetail({ request, message, onChanged }) {
  const [note, setNote] = useState(request && !isResubmitted(request) ? request.staff_note || "" : "");
  const [skipNotice, setSkipNotice] = useState(false);
  const panel = useRef(null);

  // ขั้นใหม่อยู่ด้านบนเสมอ ทำเสร็จแล้วเลื่อนกลับไปให้เห็น
  useEffect(() => {
    if (message) panel.current?.scrollTo({ top: 0 });
  }, [message]);

  if (!request) {
    return (
      <section className="item-request-detail request-empty">
        {message && <p className="request-done-message" role="status">{message}</p>}
        <ClipboardList size={30} />
        <strong>เลือกคำร้องจากรายการ</strong>
        <span>หน้านี้จะบอกว่าต้องทำอะไรต่อ</span>
      </section>
    );
  }

  const flow = getRequestFlow(request, { skipNotice });
  const changed = (text) => onChanged(request.id, text);

  let step;
  if (flow.turn === "closed") {
    step = request.staff_note && <Facts title={flow.label} rows={[["ข้อความถึงผู้เล่น", request.staff_note]]} />;
  } else if (flow.step === "review") {
    step = <ReviewStep request={request} note={note} setNote={setNote} onChanged={changed} />;
  } else if (flow.step === "roll") {
    step = <RollStep key={String(request.use_roll_percent)} request={request} onChanged={changed} />;
  } else if (flow.step === "notice") {
    step = (
      <NoticeStep key={`${request.target_status}-${request.target_deadline}`} request={request}
        overdue={flow.turn === "staff"} onSkip={() => setSkipNotice(true)} onChanged={changed} />
    );
  } else {
    step = <FinishStep request={request} flow={flow} note={note} setNote={setNote} onChanged={changed} />;
  }

  const info = (
    <Facts title="รายละเอียดคำร้อง" rows={[
      ["สิ่งที่อยากให้เกิด", request.desired_effect],
      ["เป้าหมาย", hasOtherTarget(request) && `${request.target.character_name} (ผู้เล่น ${request.target.player_name || "ไม่ระบุ"})`],
      ["ทางเข้าถึงเป้าหมาย", request.access_method],
      ["NPC ผู้ดำเนินการ", request.actor_name],
      ["ช่องทาง", request.use_channel],
      ["แผน", request.details],
      ["ส่งเมื่อ", formatTime(request.submitted_at)],
    ]}>
      {request.role_url && (
        <a className="request-role-link" href={request.role_url} target="_blank" rel="noreferrer">
          เปิดโรลหรือหลักฐาน <ExternalLink size={14} />
        </a>
      )}
    </Facts>
  );
  const gmNote = request.item?.id && <GmNote itemId={request.item.id} hideDefense={targetMustRoll(request)} />;
  // ตอบแล้วหรือปิดแล้ว ผลจริงอยู่ในหัวข้อผลที่เกิดขึ้นแล้ว
  const defense = flow.turn !== "closed" && flow.step !== "finish" && request.target_status !== "answered" && targetMustRoll(request)
    && <TargetDefense key={`${request.id}-${request.target_status}`} request={request} />;

  return (
    <section className="item-request-detail" ref={panel}>
      {message && <p className="request-done-message" role="status">{message}</p>}
      <header className="request-head">
        <div>
          <h2>
            {request.item?.name || "ไม่พบไอเท็ม"} ×{request.quantity}
            {request.item?.severity != null && (
              <span className={`severity-badge is-${request.item.severity}`}>{severityLabels[request.item.severity]}</span>
            )}
          </h2>
          <p>
            {request.requester?.character_name || "ไม่พบตัวละคร"} (ผู้เล่น {request.requester?.player_name || "ไม่ระบุ"}){" "}
            {typeLabels[request.request_type] || request.request_type}
          </p>
        </div>
        {request.secrecy_level !== "normal" && (
          <span className="secret-badge">
            <EyeOff size={12} />
            {request.secrecy_level === "anonymous" ? "ห้ามเปิดเผยผู้วางแผน" : "รู้เฉพาะทีมงาน"}
          </span>
        )}
      </header>
      <ol className="request-steps">
        {flow.steps.map((entry, index) => (
          <li key={entry.id} className={entry.state} aria-current={entry.state === "current" ? "step" : undefined}>
            <b>{entry.state === "done" ? <Check size={13} /> : index + 1}</b>
            {entry.label}
          </li>
        ))}
      </ol>
      {flow.step !== "review" && <><Results request={request} />{step}</>}
      {info}
      {defense}
      {gmNote}
      {flow.step === "review" && step}
    </section>
  );
}
