import { useEffect, useState } from "react";
import { Pencil, UserPlus, Users, X } from "lucide-react";
import {
  assignFollower,
  getCharactersForFollowerAssignment,
  getFollowerTraitCatalog,
  saveFollowerProfile,
} from "./followerService";
import {
  followerTypeGroups,
  slotLabels,
  sourceLabels,
  tierOptions,
  typeLabels,
} from "./followerLabels";

const knownTypes = followerTypeGroups.flatMap((group) => group.types);

function saveErrorText(error) {
  if (error.code === "23505") return "มีผู้ติดตามชื่อนี้อยู่แล้ว";
  if (error.code === "PGRST202") return "ยังไม่ได้รัน save-follower-profile.sql ใน Supabase";
  return error.message || "บันทึกผู้ติดตามไม่สำเร็จ";
}

function TraitPicker({ title, hint, kind, catalog, selected, onToggle }) {
  return (
    <fieldset className={`trait-picker ${kind}`}>
      <legend>{title}</legend>
      <small>{hint}</small>
      <div>
        {catalog.filter((trait) => trait.kind === kind).map((trait) => (
          <button
            key={trait.key}
            type="button"
            aria-pressed={selected.includes(trait.key)}
            title={trait.gm_hint || undefined}
            onClick={() => onToggle(trait.key)}
          >
            {trait.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// ฟอร์มเดียวใช้ทั้งเพิ่มและแก้ไข ไม่ส่ง follower มา = เพิ่มคนใหม่
export function FollowerFormModal({ follower, onClose, onSaved }) {
  const editing = Boolean(follower);
  const isRetinue = follower?.source === "retinue";
  const [form, setForm] = useState(() => ({
    name: follower?.name || "",
    follower_type: follower?.follower_type || "observant_maid",
    slot_kind: editing ? follower.slot_kind || "" : "maid",
    tier: follower?.tier || "R",
    source: follower?.source || "shop",
    cost: follower?.cost ?? 20,
    available_from_week: follower ? follower.available_from_week ?? "" : 1,
    leave_days_per_week: follower?.leave_days_per_week || 0,
    description: follower?.description || "",
    appearance: follower?.appearance || "",
    personality: follower?.personality || "",
    daily_duty: follower?.daily_duty || "",
    backstory: follower?.backstory || "",
    strength: follower?.strength || "",
    weakness: follower?.weakness || "",
    avatar_url: follower?.avatar_url || "",
    active: follower?.active !== false,
    clear_access_areas: false,
  }));
  const [traits, setTraits] = useState(() => (follower?.traits || []).map((trait) => trait.key));
  const [catalog, setCatalog] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getFollowerTraitCatalog().then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError("โหลดรายการความถนัดไม่สำเร็จ ปิดแล้วเปิดใหม่อีกครั้ง");
      else setCatalog(data || []);
    });
    return () => {
      active = false;
    };
  }, []);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function changeType(type) {
    const group = followerTypeGroups.find((entry) => entry.types.includes(type));
    setForm((current) => ({
      ...current,
      follower_type: type,
      slot_kind: group?.slot || current.slot_kind,
    }));
  }

  function toggleTrait(key) {
    setTraits((current) =>
      current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key],
    );
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const { data, error: saveError } = await saveFollowerProfile(
      follower?.id,
      {
        ...form,
        cost: form.source === "event" ? 0 : Number(form.cost) || 0,
        leave_days_per_week: Number(form.leave_days_per_week) || 0,
        available_from_week: Number(form.available_from_week) || null,
      },
      traits,
    );
    setSubmitting(false);
    if (saveError) {
      setError(saveErrorText(saveError));
      return;
    }
    onSaved(follower?.id || data);
  }

  const textField = (key, label, rows, placeholder) => (
    <label>
      {label}
      <textarea
        rows={rows}
        value={form[key]}
        placeholder={placeholder}
        onChange={(event) => update(key, event.target.value)}
      />
    </label>
  );

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="follower-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="follower-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" aria-label="ปิด" onClick={onClose}>
          <X size={20} />
        </button>
        <div className="follower-modal-icon">
          {editing ? <Pencil size={20} /> : <UserPlus size={21} />}
        </div>
        <h2 id="follower-form-title">{editing ? `แก้ไข ${follower.name}` : "เพิ่มผู้ติดตาม"}</h2>
        <p>{editing ? "แก้แล้วผู้เล่นเห็นทันทีที่โหลดหน้าใหม่" : "คนใหม่จะยังไม่มีเจ้าของ"}</p>

        <form onSubmit={submit}>
          <div className="follower-form-grid">
            <label>
              ชื่อ
              <input
                required
                value={form.name}
                placeholder="เช่น ไป๋หลานซิน"
                onChange={(event) => update("name", event.target.value)}
              />
            </label>
            <label>
              หน้าที่
              <select value={form.follower_type} onChange={(event) => changeType(event.target.value)}>
                {!knownTypes.includes(form.follower_type) && (
                  <option value={form.follower_type}>
                    {typeLabels[form.follower_type] || form.follower_type}
                  </option>
                )}
                {followerTypeGroups.map((group) => (
                  <optgroup key={group.slot} label={slotLabels[group.slot]}>
                    {group.types.map((type) => (
                      <option key={type} value={type}>{typeLabels[type]}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>

          <div className="follower-form-grid four">
            <label>
              นับเป็น
              <select value={form.slot_kind} onChange={(event) => update("slot_kind", event.target.value)}>
                {!form.slot_kind && <option value="">ยังไม่ระบุ</option>}
                {Object.entries(slotLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              ระดับ
              <select value={form.tier} onChange={(event) => update("tier", event.target.value)}>
                {tierOptions.map((tier) => <option key={tier}>{tier}</option>)}
              </select>
            </label>
            <label>
              ที่มา
              <select
                value={form.source}
                disabled={isRetinue}
                onChange={(event) => update("source", event.target.value)}
              >
                {Object.entries(sourceLabels)
                  .filter(([value]) => isRetinue || value !== "retinue")
                  .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>
              ออกนอกวัง
              <select
                value={form.leave_days_per_week}
                onChange={(event) => update("leave_days_per_week", event.target.value)}
              >
                <option value={0}>ไม่ได้</option>
                {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                  <option key={days} value={days}>{days} วัน/สัปดาห์</option>
                ))}
              </select>
            </label>
          </div>

          {!isRetinue && (
            <div className="follower-form-grid">
              {form.source === "shop" && (
                <label>
                  ราคา (RP)
                  <input
                    type="number"
                    min="0"
                    value={form.cost}
                    onChange={(event) => update("cost", event.target.value)}
                  />
                </label>
              )}
              <label>
                {form.source === "shop" ? "เริ่มขายสัปดาห์ที่" : "เริ่มโผล่สัปดาห์ที่"}
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={form.available_from_week}
                  placeholder="เว้นว่าง = ไม่จำกัด"
                  onChange={(event) => update("available_from_week", event.target.value)}
                />
              </label>
            </div>
          )}

          <TraitPicker
            title="ความถนัด"
            hint="ตรงกับสถานที่ที่ไปสำรวจ โอกาสสำเร็จจะเพิ่มขึ้น ชี้ค้างเพื่อดูคำอธิบาย"
            kind="talent"
            catalog={catalog || []}
            selected={traits}
            onToggle={toggleTrait}
          />
          <TraitPicker
            title="ข้อเสีย"
            hint="มีโอกาสก่อเรื่องตอนสำรวจ"
            kind="flaw"
            catalog={catalog || []}
            selected={traits}
            onToggle={toggleTrait}
          />

          <details className="form-fold">
            <summary>ประวัติที่ผู้เล่นเห็น</summary>
            {textField("description", "แนะนำสั้น ๆ", 2, "ตำแหน่งและที่ประจำอยู่")}
            {textField("appearance", "รูปลักษณ์", 2)}
            {textField("personality", "นิสัย", 2)}
            {textField("daily_duty", "งานประจำวัน", 2)}
            {textField("backstory", "ความเป็นมา", 3)}
            <label>
              ลิงก์รูป
              <input
                type="url"
                value={form.avatar_url}
                placeholder="https://..."
                onChange={(event) => update("avatar_url", event.target.value)}
              />
            </label>
          </details>

          <details className="form-fold">
            <summary>โน้ตทีมงาน (ผู้เล่นไม่เห็น)</summary>
            {textField("strength", "จุดเด่น", 2)}
            {textField("weakness", "ข้อเสีย", 2)}
          </details>

          {follower?.access_areas?.length > 0 && (
            <label className="stock-toggle">
              <input
                type="checkbox"
                checked={form.clear_access_areas}
                onChange={(event) => update("clear_access_areas", event.target.checked)}
              />
              <span>
                <strong>ยกเลิกการจำกัดพื้นที่</strong>
                <small>ตอนนี้ส่งได้แค่ {follower.access_areas.join(", ")}</small>
              </span>
            </label>
          )}

          {editing && (
            <label className="stock-toggle">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) => update("active", event.target.checked)}
              />
              <span>
                <strong>เปิดให้ใช้งาน</strong>
                <small>ปิดเพื่อซ่อนโดยไม่ลบประวัติ</small>
              </span>
            </label>
          )}

          {error && <p className="follower-form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" disabled={submitting} onClick={onClose}>
              ยกเลิก
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={submitting || !catalog || !form.name.trim()}
            >
              {submitting ? "กำลังบันทึก..." : editing ? "บันทึก" : "เพิ่มผู้ติดตาม"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function AssignFollowerModal({
  follower,
  onClose,
  onAssigned,
}) {
  const [characters, setCharacters] = useState([]);
  const [characterId, setCharacterId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getCharactersForFollowerAssignment().then(({ data, error: loadError }) => {
      if (!active) return;
      setCharacters(data || []);
      if (loadError) setError("โหลดรายชื่อตัวละครไม่สำเร็จ");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const { error: assignError } = await assignFollower(
      follower.id,
      Number(characterId),
    );
    setSubmitting(false);
    if (assignError) {
      setError(
        assignError.message?.includes("already has an owner")
          ? "ผู้ติดตามคนนี้มีเจ้าของแล้ว กรุณาโหลดข้อมูลใหม่"
          : assignError.message || "มอบผู้ติดตามไม่สำเร็จ",
      );
      return;
    }
    onAssigned();
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="modal-card assign-follower-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-follower-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          aria-label="ปิด"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <div className="follower-modal-icon">
          <Users size={21} />
        </div>
        <h2 id="assign-follower-title">มอบ {follower.name}</h2>
        <p className="modal-description">
          เมื่อยืนยัน ผู้ติดตามคนนี้จะไม่แสดงในรายการพร้อมรับสมัครอีก
        </p>

        <form onSubmit={submit}>
          <label>
            ตัวละครเจ้าของ
            <select
              required
              autoFocus
              disabled={loading}
              value={characterId}
              onChange={(event) => setCharacterId(event.target.value)}
            >
              <option value="">
                {loading ? "กำลังโหลดรายชื่อ..." : "เลือกตัวละคร"}
              </option>
              {characters.map((character) => (
                <option key={character.id} value={character.id}>
                  {character.character_name} · {character.player_name}
                </option>
              ))}
            </select>
          </label>

          {error && <p className="follower-form-error">{error}</p>}

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={submitting}
              onClick={onClose}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={loading || submitting || !characterId}
            >
              {submitting ? "กำลังมอบ..." : "ยืนยันมอบผู้ติดตาม"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
