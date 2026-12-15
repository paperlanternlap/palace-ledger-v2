import { staffErrorText } from "../../utils/staffError";
import { useState } from "react";
import { supabase } from "../../supabase";
import { ResidenceSelect } from "./ResidenceSelect";

// ตำหนัก: เลือกจากรายชื่อ (หรือพิมพ์เอง) หรือผูกกับเจ้านาย (นับตำหนักของเจ้านาย) · ใช้ตัดสินว่าโอนของลับต้องทอยข่าวลือไหม
export function ResidenceEditor({ character, onSaved }) {
  const [open, setOpen] = useState(false);
  const [palace, setPalace] = useState("");
  const [serves, setServes] = useState("");
  const [options, setOptions] = useState([]);
  const [masterName, setMasterName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setError("");
    setPalace(character.palace || "");
    const [{ data: row }, { data: list }] = await Promise.all([
      supabase.from("characters").select("serves_character_id").eq("id", character.id).maybeSingle(),
      supabase.from("characters").select("id, character_name, position, palace").neq("id", character.id).order("character_name"),
    ]);
    setServes(row?.serves_character_id ? String(row.serves_character_id) : "");
    setOptions(list || []);
    setOpen(true);
  }

  async function save() {
    setBusy(true);
    setError("");
    const { error: saveError } = await supabase
      .from("characters")
      .update({ palace: palace.trim() || null, serves_character_id: serves ? Number(serves) : null })
      .eq("id", character.id);
    setBusy(false);
    if (saveError) {
      setError(staffErrorText(saveError, "บันทึกไม่สำเร็จ"));
      return;
    }
    setMasterName(options.find((option) => String(option.id) === serves)?.character_name || "");
    setOpen(false);
    onSaved?.();
  }

  if (!open) {
    return (
      <span className="inline-flex items-baseline gap-1">
        ตำหนัก: <strong>{character.palace || "—"}</strong>
        {masterName && <small>· รับใช้ {masterName}</small>}
        <button type="button" className="residence-edit-link" onClick={start}>แก้</button>
      </span>
    );
  }

  return (
    <span className="residence-editor">
      <label>
        ตำหนัก
        <ResidenceSelect characterId={character.id} position={character.position} value={palace} onChange={setPalace} keepLabel="ยังไม่ระบุ" allowCustom />
      </label>
      <label>
        รับใช้ (ถ้าเลือก จะนับตำหนักของเจ้านาย)
        <select value={serves} onChange={(event) => setServes(event.target.value)}>
          <option value="">ไม่ได้รับใช้ใคร</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.character_name} · {option.position || "—"}{option.palace ? ` · ${option.palace}` : ""}
            </option>
          ))}
        </select>
      </label>
      <span className="residence-actions">
        <button type="button" onClick={() => setOpen(false)} disabled={busy}>ยกเลิก</button>
        <button type="button" className="primary-button" onClick={save} disabled={busy}>บันทึก</button>
      </span>
      {error && <small className="form-error">{error}</small>}
    </span>
  );
}
