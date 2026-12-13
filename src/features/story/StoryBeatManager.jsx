import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Save, Search, Trash2 } from "lucide-react";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { useDetailView } from "../../components/layout/useDetailView";
import setupSQL from "../../../supabase/migrations/20261209000000_story_beats.sql?raw";
import {
  BEAT_KINDS,
  OUTCOMES,
  deleteStoryBeat,
  getStoryWorkspace,
  isBeatOpen,
  saveNewsRoom,
  saveStoryBeat,
  saveStoryState,
} from "./storyService";
import { timeOfDayOptions } from "../followers/followerLabels";
import "./story.css";

const METERS = [
  { key: "court_calm", label: "ความสงบของราชสำนัก" },
  { key: "truth_revealed", label: "ความจริงที่ถูกเปิดเผย" },
  { key: "military_tension", label: "ความตึงเครียดทางทหาร" },
];

const emptyBeat = (locationId) => ({
  locationId,
  kind: "find",
  outcomes: ["critical_success", "success"],
  openWeek: "",
  closeWeek: "",
  content: "",
  rumorLevel: "",
  timeOfDay: "any",
  oncePerPlayer: false,
  active: true,
});

function beatToForm(beat) {
  return {
    locationId: beat.location_id,
    kind: beat.kind,
    outcomes: beat.outcomes || [],
    openWeek: beat.open_week ?? "",
    closeWeek: beat.close_week ?? "",
    content: beat.content,
    rumorLevel: beat.rumor_level || "",
    timeOfDay: beat.time_of_day || "any",
    oncePerPlayer: beat.once_per_player,
    active: beat.active,
  };
}

function weekRange(beat) {
  if (beat.open_week == null && beat.close_week == null) return "ทุกสัปดาห์";
  if (beat.close_week == null) return `สัปดาห์ ${beat.open_week}+`;
  if (beat.open_week == null) return `ถึงสัปดาห์ ${beat.close_week}`;
  if (beat.open_week === beat.close_week) return `สัปดาห์ ${beat.open_week} เท่านั้น`;
  return `สัปดาห์ ${beat.open_week}–${beat.close_week}`;
}

const outcomeLabel = Object.fromEntries(OUTCOMES.map((entry) => [entry.id, entry.label]));

export function StoryBeatManager() {
  const view = useDetailView();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [missingSchema, setMissingSchema] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [meters, setMeters] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const result = await getStoryWorkspace();
    if (result.error) {
      setMissingSchema(result.missingSchema);
      setError(result.missingSchema ? "" : result.error.message);
      return;
    }
    setMissingSchema(false);
    setError("");
    setData(result);
    setMeters(result.state);
    setSelectedId((current) => current ?? result.locations[0]?.id ?? null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  const beatCounts = useMemo(() => {
    const counts = new Map();
    for (const beat of data?.beats || []) counts.set(beat.location_id, (counts.get(beat.location_id) || 0) + 1);
    return counts;
  }, [data]);

  const locations = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.locations || []).filter((place) =>
      !term || [place.name, place.short_name, place.map_label].some((text) => text?.toLowerCase().includes(term)));
  }, [data, search]);

  const selected = data?.locations.find((place) => place.id === selectedId);
  const week = meters?.current_week ?? 1;
  const selectedBeats = (data?.beats || []).filter((beat) => beat.location_id === selectedId);

  function flash(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2500);
  }

  async function handleSaveState() {
    setBusy(true);
    const result = await saveStoryState(meters);
    setBusy(false);
    if (result.error) return setError(result.error.message);
    setData((current) => ({ ...current, state: result.data }));
    flash("บันทึกสัปดาห์และตัวชี้วัดแล้ว");
  }

  function openEditor(beat) {
    setEditing(beat?.id ?? "new");
    setForm(beat ? beatToForm(beat) : emptyBeat(selectedId));
  }

  function toggleOutcome(id) {
    setForm((current) => ({
      ...current,
      outcomes: current.outcomes.includes(id)
        ? current.outcomes.filter((entry) => entry !== id)
        : [...current.outcomes, id],
    }));
  }

  async function handleSaveBeat(event) {
    event.preventDefault();
    if (!form.content.trim() || !form.outcomes.length) {
      setError("ต้องมีเนื้อความ และเลือกผลทอยอย่างน้อย 1 แบบ");
      return;
    }
    setBusy(true);
    const result = await saveStoryBeat(editing === "new" ? null : editing, form);
    setBusy(false);
    if (result.error) return setError(result.error.message);
    setError("");
    setData((current) => ({
      ...current,
      beats: editing === "new"
        ? [...current.beats, result.data]
        : current.beats.map((beat) => (beat.id === result.data.id ? result.data : beat)),
    }));
    setEditing(null);
    flash("บันทึกแล้ว");
  }

  async function handleDeleteBeat(beat) {
    if (!window.confirm("ลบรายการนี้?")) return;
    const result = await deleteStoryBeat(beat.id);
    if (result.error) return setError(result.error.message);
    setData((current) => ({ ...current, beats: current.beats.filter((entry) => entry.id !== beat.id) }));
    setEditing(null);
  }

  async function handleRoomBlur(room, field, value) {
    if (room[field] === value) return;
    const result = await saveNewsRoom(room.level, { [field]: value });
    if (result.error) return setError(result.error.message);
    setData((current) => ({
      ...current,
      rooms: current.rooms.map((entry) => (entry.level === room.level ? { ...entry, [field]: value } : entry)),
    }));
    flash("บันทึกห้องข่าวแล้ว");
  }

  if (missingSchema) {
    return (
      <section className="story-admin">
        <div className="story-setup">
          <strong>ยังไม่ได้ติดตั้งตารางเนื้อเรื่อง</strong>
          <p>คัดลอก SQL นี้ไปรันใน Supabase SQL Editor หนึ่งครั้ง แล้วกดโหลดใหม่</p>
          <div>
            <button type="button" onClick={() => navigator.clipboard.writeText(setupSQL)}>คัดลอก SQL</button>
            <button type="button" onClick={load}>โหลดใหม่</button>
          </div>
        </div>
      </section>
    );
  }

  if (!data) return <div className="request-empty">{error || "กำลังโหลดเนื้อเรื่อง..."}</div>;

  return (
    <section className="story-admin">
      <div className="story-state">
        <label className="story-week">
          <span>สัปดาห์ของเนื้อเรื่อง</span>
          <input type="number" min="1" max="60" value={meters.current_week}
            onChange={(event) => setMeters({ ...meters, current_week: Number(event.target.value) })} />
        </label>
        {METERS.map((meter) => (
          <label key={meter.key} className="story-meter">
            <span>{meter.label}</span>
            <div>
              <input type="range" min="0" max="10" value={meters[meter.key]}
                onChange={(event) => setMeters({ ...meters, [meter.key]: Number(event.target.value) })} />
              <b>{meters[meter.key]}</b>
            </div>
          </label>
        ))}
        <button type="button" className="story-primary" disabled={busy} onClick={handleSaveState}>
          <Save size={15} /> บันทึก
        </button>
      </div>

      {(error || notice) && <p className={error ? "story-error" : "story-notice"}>{error || notice}</p>}

      <SplitWorkspace className="story-workspace" view={view}>
        <aside className="story-locations">
          <label className="story-search">
            <Search size={14} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาสถานที่" />
          </label>
          <div className="story-location-list">
            {locations.map((place) => (
              <button key={place.id} type="button" aria-pressed={place.id === selectedId}
                onClick={() => { setSelectedId(place.id); setEditing(null); view.show(); }}>
                <span className="story-label">{place.map_label || "–"}</span>
                <span>
                  <strong>{place.short_name || place.name}</strong>
                  <small>{place.active ? place.category : "ปิดอยู่"} · {place.base_success_percent ?? 60}%</small>
                </span>
                {beatCounts.get(place.id) ? <em>{beatCounts.get(place.id)}</em> : null}
              </button>
            ))}
          </div>
        </aside>

        <div className="story-beats">
          {selected && (
            <header>
              <div>
                <h2>{selected.name}</h2>
                <p>โอกาสพื้นฐาน {selected.base_success_percent ?? 60}% · ตอนนี้สัปดาห์ {week}</p>
              </div>
              <button type="button" className="story-primary" onClick={() => openEditor(null)}>
                <Plus size={15} /> เพิ่มรายการ
              </button>
            </header>
          )}

          {editing && (
            <form className="story-beat-form" onSubmit={handleSaveBeat}>
              <div className="story-form-row">
                <label>
                  <span>ประเภท</span>
                  <select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
                    {BEAT_KINDS.map((kind) => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
                  </select>
                </label>
                <label>
                  <span>ช่วงเวลา</span>
                  <select value={form.timeOfDay} onChange={(event) => setForm({ ...form, timeOfDay: event.target.value })}>
                    {timeOfDayOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <label>
                  <span>เปิดสัปดาห์</span>
                  <input type="number" min="1" max="60" value={form.openWeek} placeholder="ทุกสัปดาห์"
                    onChange={(event) => setForm({ ...form, openWeek: event.target.value })} />
                </label>
                <label>
                  <span>ปิดหลังสัปดาห์</span>
                  <input type="number" min="1" max="60" value={form.closeWeek} placeholder="ไม่ปิด"
                    onChange={(event) => setForm({ ...form, closeWeek: event.target.value })} />
                </label>
                <label>
                  <span>ระดับข่าว</span>
                  <select value={form.rumorLevel} onChange={(event) => setForm({ ...form, rumorLevel: event.target.value })}>
                    <option value="">ไม่เกิดข่าว</option>
                    {data.rooms.map((room) => <option key={room.level} value={room.level}>{room.label}</option>)}
                  </select>
                </label>
              </div>
              <fieldset className="story-outcomes">
                <legend>ใช้เมื่อผลทอยเป็น</legend>
                {OUTCOMES.map((outcome) => (
                  <label key={outcome.id}>
                    <input type="checkbox" checked={form.outcomes.includes(outcome.id)} onChange={() => toggleOutcome(outcome.id)} />
                    {outcome.label}
                  </label>
                ))}
              </fieldset>
              <label>
                <span>เนื้อความ (สิ่งที่ทีมงานจะตอบ หรือแนวทาง)</span>
                <textarea rows={4} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} />
              </label>
              <div className="story-form-row story-form-flags">
                <label><input type="checkbox" checked={form.oncePerPlayer}
                  onChange={(event) => setForm({ ...form, oncePerPlayer: event.target.checked })} /> ได้ครั้งเดียวต่อผู้เล่น</label>
                <label><input type="checkbox" checked={form.active}
                  onChange={(event) => setForm({ ...form, active: event.target.checked })} /> ใช้งาน</label>
              </div>
              <div className="story-form-actions">
                {editing !== "new" && (
                  <button type="button" className="story-danger"
                    onClick={() => handleDeleteBeat(selectedBeats.find((beat) => beat.id === editing))}>
                    <Trash2 size={14} /> ลบ
                  </button>
                )}
                <button type="button" onClick={() => setEditing(null)}>ยกเลิก</button>
                <button type="submit" className="story-primary" disabled={busy}><Save size={15} /> บันทึก</button>
              </div>
            </form>
          )}

          {BEAT_KINDS.map((kind) => {
            const beats = selectedBeats.filter((beat) => beat.kind === kind.id);
            if (!beats.length) return null;
            return (
              <section key={kind.id} className={`story-kind story-kind-${kind.id}`}>
                <h3>{kind.label}</h3>
                {beats.map((beat) => {
                  const open = beat.active && isBeatOpen(beat, week);
                  return (
                    <button key={beat.id} type="button" className="story-beat" data-open={open}
                      onClick={() => openEditor(beat)}>
                      <p>{beat.content}</p>
                      <div>
                        <span className="story-chip">{weekRange(beat)}</span>
                        <span className="story-chip">{beat.outcomes.map((id) => outcomeLabel[id]).join(" / ")}</span>
                        {["day", "night"].includes(beat.time_of_day) && <span className="story-chip">เฉพาะ{timeOfDayOptions.find((option) => option.value === beat.time_of_day).label}</span>}
                        {beat.rumor_level && <span className="story-chip">ข่าว{data.rooms.find((room) => room.level === beat.rumor_level)?.label}</span>}
                        {beat.once_per_player && <span className="story-chip">ครั้งเดียวต่อคน</span>}
                        <span className={`story-chip ${open ? "is-open" : "is-closed"}`}>{open ? "เปิดอยู่ตอนนี้" : "ยังไม่เปิด/ปิดแล้ว"}</span>
                      </div>
                    </button>
                  );
                })}
              </section>
            );
          })}
          {selected && !selectedBeats.length && !editing && (
            <p className="story-empty">ยังไม่มีเนื้อเรื่องของจุดนี้ กด “เพิ่มรายการ” เพื่อใส่ของ ข่าว ความลับ หรือคำเตือน</p>
          )}
        </div>
      </SplitWorkspace>

      <details className="story-rooms">
        <summary>ระดับข่าวและห้อง Discord</summary>
        <table>
          <thead><tr><th>ระดับ</th><th>ลงห้อง</th><th>ผลกระทบต่อโลก</th></tr></thead>
          <tbody>
            {data.rooms.map((room) => (
              <tr key={room.level}>
                <td>{room.label}</td>
                <td><input defaultValue={room.rooms} onBlur={(event) => handleRoomBlur(room, "rooms", event.target.value)} /></td>
                <td><input defaultValue={room.effect} onBlur={(event) => handleRoomBlur(room, "effect", event.target.value)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
