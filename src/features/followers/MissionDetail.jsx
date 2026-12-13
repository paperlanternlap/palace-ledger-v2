import { staffErrorText } from "../../utils/staffError";
import { useState } from "react";
import { Check, CheckCircle2, Compass, Plus } from "lucide-react";
import { BEAT_KINDS, isBeatOpen } from "../story/storyService";
import { FollowerTraitList } from "./FollowerTraitList";
import { missionLocationName, nightKindOptions } from "./followerLabels";
import {
  cancelFollowerExploration,
  findDropForRoll,
  flawEffectLabels,
  resolveFollowerExploration,
} from "./followerService";

const outcomeLabels = {
  critical_success: "สำเร็จอย่างยอดเยี่ยม",
  success: "สำเร็จ",
  failure: "ไม่สำเร็จ",
  critical_failure: "ล้มเหลวรุนแรง",
};
const SUCCESS = ["success", "critical_success"];
const beatKindLabels = Object.fromEntries(BEAT_KINDS.map((entry) => [entry.id, entry.label]));

const isNight = (mission) => mission.time_of_day === "night";

function formatDate(value) {
  if (!value) return "ไม่ระบุเวลา";
  return new Date(value).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function baseChance(mission) {
  const nightKind = isNight(mission)
    && nightKindOptions.find((option) => option.value === mission.location?.night_kind);
  return (nightKind && nightKind.chance) || mission.location?.base_success_percent || 60;
}

/** เนื้อเรื่องของสถานที่ที่ตรงสัปดาห์และช่วงเวลาของภารกิจนี้ แยกคำเตือนทีมงานออกจากสิ่งที่เล่าได้ */
function getBeats(mission, story) {
  const open = story.beats.filter((beat) => beat.active
    && beat.location_id === mission.location_id
    && isBeatOpen(beat, story.week)
    && ["any", mission.time_of_day || "day"].includes(beat.time_of_day || "any"));
  return {
    warnings: open.filter((beat) => beat.kind === "warning"),
    choices: open.filter((beat) => beat.kind !== "warning" && beat.outcomes?.includes(mission.resolution_outcome)),
  };
}

function toggleLine(text, line) {
  const lines = text.split("\n").filter((entry) => entry.trim());
  return (lines.includes(line) ? lines.filter((entry) => entry !== line) : [...lines, line]).join("\n");
}

function MissionHeader({ mission }) {
  return (
    <header>
      <div>
        <h2>{mission.follower?.name || "ไปด้วยตัวเอง"} → {missionLocationName(mission)}</h2>
        <p>{mission.objective || "สำรวจและรวบรวมข้อมูลทั่วไป"}</p>
      </div>
      <div>
        <strong>{mission.character?.character_name}</strong>
        <small>ไปตอน{isNight(mission) ? "กลางคืน" : "กลางวัน"} {formatDate(mission.started_at)}</small>
      </div>
    </header>
  );
}

function MissionOutcome({ mission, flaw }) {
  const succeeded = SUCCESS.includes(mission.resolution_outcome);
  const fit = mission.suitability_percent || 0;
  return (
    <div className={`mission-outcome ${succeeded ? "is-success" : "is-failure"}`}>
      <strong>{outcomeLabels[mission.resolution_outcome]}</strong>
      <span>
        โอกาส {mission.success_chance_percent ?? 60}% (สถานที่ {baseChance(mission)}%
        {fit !== 0 && ` ความถนัด ${fit > 0 ? "+" : ""}${fit}%`})
        {mission.resolution_roll != null && ` ทอยได้ ${mission.resolution_roll} ต้องไม่เกิน ${mission.success_chance_percent ?? 60}`}
      </span>
      {mission.night_note && <p>{mission.night_note}</p>}
      {mission.flaw_key && (
        <p className="mission-flaw">
          <b>ข้อเสีย “{flaw?.label || mission.flaw_key}” ทำให้: {flawEffectLabels[mission.flaw_effect] || mission.flaw_effect}</b>
          {flaw?.gm_hint && ` ${flaw.gm_hint}`}
          <small>ผู้เล่นเห็นแค่ว่า “สำเร็จ แต่มีเรื่องเกิดขึ้น”</small>
        </p>
      )}
    </div>
  );
}

function ChoiceRow({ kind, text, hint, selected, onClick }) {
  return (
    <button type="button" className="mission-choice" aria-pressed={selected} onClick={onClick}>
      {selected ? <Check size={17} /> : <Plus size={17} />}
      <span>
        <small>{kind}</small>
        <strong>{text}</strong>
        {hint && <small>{hint}</small>}
      </span>
    </button>
  );
}

function ResolveForm({ mission, missions, story, drops, items, itemError, locationNote, traitMap, onResolved }) {
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [rewardItemId, setRewardItemId] = useState("");
  const [rewardQuantity, setRewardQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const hasRolled = Boolean(mission.resolution_outcome);
  const succeeded = SUCCESS.includes(mission.resolution_outcome);
  const missingDrop = mission.roll_origin === "player" && succeeded && mission.drop_roll == null;
  const drop = succeeded ? findDropForRoll(drops, mission.location_id, mission.drop_roll, mission.time_of_day || "day") : null;
  const { warnings, choices } = getBeats(mission, story);
  const traits = traitMap.byFollower[mission.follower_id] || [];
  const canReward = items.length > 0 && (!mission.request_id || succeeded);
  const lines = summary.split("\n");
  const dropSelected = Boolean(drop) && (drop.item_id ? rewardItemId === String(drop.item_id) : lines.includes(drop.news));

  function toggleDrop() {
    if (drop.item_id) {
      setRewardItemId(dropSelected ? "" : String(drop.item_id));
      setRewardQuantity(dropSelected || mission.request_id ? 1 : drop.quantity);
    }
    if (drop.news && lines.includes(drop.news) === dropSelected) setSummary(toggleLine(summary, drop.news));
  }

  function beatHint(beat) {
    const room = beat.rumor_level && story.rooms.find((entry) => entry.level === beat.rumor_level);
    const toldBefore = beat.once_per_player && missions.some((entry) => entry.id !== mission.id
      && entry.character_id === mission.character_id && entry.result_summary?.includes(beat.content));
    return [
      beat.once_per_player && (toldBefore ? "ผู้เล่นคนนี้เคยได้แล้ว" : "ให้ผู้เล่นคนละครั้งเดียว"),
      room && `ปล่อยข่าวที่ ${room.rooms}`,
    ].filter(Boolean).join(" / ");
  }

  async function send(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (!result.error) {
        await onResolved();
        return;
      }
      setError(result.error.message?.includes("Insufficient reward stock")
        ? "ของชิ้นนี้ในคลังเหลือไม่พอ" : staffErrorText(result.error, "บันทึกไม่สำเร็จ"));
    } catch {
      setError("เชื่อมต่อไม่ได้ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!summary.trim()) return;
    send(() => resolveFollowerExploration({
      missionId: mission.id,
      resultSummary: summary.trim(),
      resultDetails: details.trim(),
      rewardItemId: rewardItemId ? Number(rewardItemId) : null,
      rewardQuantity: Number(rewardQuantity) || 1,
    }));
  }

  return (
    <form onSubmit={submit}>
      {hasRolled ? <MissionOutcome mission={mission} flaw={traitMap.byKey[mission.flaw_key]} />
        : <p className="mission-roll-error">ภารกิจเก่านี้ไม่มีผลทอย สรุปไม่ได้ ให้ยกเลิกแล้วให้ผู้เล่นส่งใหม่</p>}
      {missingDrop && <p className="mission-roll-error">ภารกิจนี้ไม่มีเลขสุ่มของ สรุปไม่ได้ แจ้งผู้ดูแลระบบ</p>}

      {(warnings.length > 0 || locationNote) && (
        <aside className="mission-staff-note">
          <h3>ต้องรู้ก่อนตอบ <small>ผู้เล่นไม่เห็น</small></h3>
          {warnings.map((beat) => <p key={beat.id}>{beat.content}</p>)}
          {locationNote && <p>{locationNote}</p>}
        </aside>
      )}

      {hasRolled && (
        <>
          <section className="mission-step">
            <h3>1. เลือกสิ่งที่ผู้เล่นได้</h3>
            {drop && (
              <ChoiceRow kind={`ตามเลขสุ่ม ${mission.drop_roll}`} selected={dropSelected} onClick={toggleDrop}
                text={[drop.item?.name && `${drop.item.name} ×${drop.quantity}`, drop.news].filter(Boolean).join(" และ ") || "ไม่มีของ"} />
            )}
            {choices.map((beat) => (
              <ChoiceRow key={beat.id} kind={beatKindLabels[beat.kind] || beat.kind} text={beat.content}
                hint={beatHint(beat)} selected={lines.includes(beat.content.trim())}
                onClick={() => setSummary(toggleLine(summary, beat.content.trim()))} />
            ))}
            {!drop && !choices.length && (
              <p className="mission-no-choice">ยังไม่มีเนื้อเรื่องหรือของที่ตั้งไว้สำหรับผลนี้ เขียนเองได้ด้านล่าง</p>
            )}
          </section>

          <section className="mission-step">
            <h3>2. เขียนให้ผู้เล่นอ่าน</h3>
            <label>
              <span>ข้อความถึงผู้เล่น</span>
              <textarea required rows="4" value={summary} placeholder="ข้อที่เลือกจะมาอยู่ตรงนี้ เกลาเป็นคำบรรยายก่อนส่ง"
                onChange={(event) => setSummary(event.target.value)} />
            </label>
            <div className="mission-reward-grid">
              <label>
                <span>ของที่ได้</span>
                <select value={rewardItemId} disabled={!canReward} onChange={(event) => setRewardItemId(event.target.value)}>
                  <option value="">{itemError || "ไม่ได้รับของ"}</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}{item.is_limited ? ` (เหลือ ${item.stock_quantity})` : ""}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>จำนวน</span>
                <input type="number" min="1" max={mission.request_id ? 1 : undefined} disabled={!rewardItemId}
                  value={rewardQuantity} onChange={(event) => setRewardQuantity(event.target.value)} />
              </label>
            </div>
            <details className="form-fold">
              <summary>โน้ตทีมงาน <span>{details.trim() ? "มีโน้ตแล้ว" : "ผู้เล่นไม่เห็น"}</span></summary>
              <textarea rows="2" aria-label="โน้ตทีมงาน" value={details} placeholder="ผลที่ควรจำไว้ใช้ต่อ" onChange={(event) => setDetails(event.target.value)} />
            </details>
          </section>
        </>
      )}

      {error && <p className="mission-roll-error" role="alert">{error}</p>}
      {cancelling ? (
        <div className="mission-cancel">
          <label>
            <span>ยกเลิกเพราะอะไร</span>
            <input autoFocus value={cancelReason} onChange={(event) => setCancelReason(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
          </label>
          <div className="mission-actions">
            <button type="button" onClick={() => setCancelling(false)}>ไม่ยกเลิก</button>
            <button type="button" disabled={busy} onClick={() => send(() => cancelFollowerExploration(mission.id, cancelReason.trim() || "ยกเลิกภารกิจ"))}>ยืนยันยกเลิกภารกิจ</button>
          </div>
        </div>
      ) : (
        <div className="mission-actions">
          <button type="button" disabled={busy} onClick={() => setCancelling(true)}>ยกเลิกภารกิจ</button>
          <button type="submit" className="primary-button" disabled={busy || !hasRolled || missingDrop || !summary.trim()}>
            <CheckCircle2 size={15} /> ส่งผลให้ผู้เล่น
          </button>
        </div>
      )}

      {mission.follower_id && traits.length > 0 && (
        <details className="form-fold">
          <summary>ความถนัดและข้อเสียของ {mission.follower?.name || "ผู้ติดตาม"}</summary>
          <FollowerTraitList traits={traits} locationTags={mission.location?.tags || []} />
        </details>
      )}
    </form>
  );
}

function MissionResult({ mission }) {
  return (
    <div className="mission-result">
      {mission.resolution_outcome && <strong>{outcomeLabels[mission.resolution_outcome]}</strong>}
      <p className="mission-result-text">{mission.result_summary || "ยกเลิกภารกิจ"}</p>
      {mission.reward?.name && <span>ได้รับ {mission.reward.name} ×{mission.reward_quantity}</span>}
      {mission.result_details && <p>โน้ตทีมงาน: {mission.result_details}</p>}
    </div>
  );
}

export function MissionDetail({ mission, message, ...context }) {
  return (
    <section className="mission-resolution">
      {message && <p className="request-done-message" role="status">{message}</p>}
      {!mission ? (
        <div className="mission-empty">
          <Compass size={28} />
          <strong>เลือกภารกิจจากรายการ</strong>
        </div>
      ) : (
        <>
          <MissionHeader mission={mission} />
          {mission.status === "exploring"
            ? <ResolveForm key={mission.id} mission={mission} {...context} />
            : <MissionResult mission={mission} />}
        </>
      )}
    </section>
  );
}
