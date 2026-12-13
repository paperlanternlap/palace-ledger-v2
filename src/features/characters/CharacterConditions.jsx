import { staffErrorText } from "../../utils/staffError";
import { useEffect, useState } from "react";
import { supabase } from "../../supabase";

export function CharacterConditions({ characterId, onSaved }) {
  const [record, setRecord] = useState(null);
  const [conditionsText, setConditionsText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const currentConditions = [...new Set(conditionsText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean))];
  const hasChanges = record && (JSON.stringify(currentConditions) !== JSON.stringify(record.conditions) || note.trim() !== record.note);

  useEffect(() => {
    let active = true;
    supabase.rpc("get_character_conditions", { p_character_id: characterId }).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError(staffErrorText(loadError, "โหลดสถานะไม่สำเร็จ"));
      else { setRecord(data); setConditionsText(data.conditions.join("\n")); setNote(data.note); }
    }).catch(() => {
      if (active) setError("เชื่อมต่อไม่ได้ กรุณาเปิดหน้าตัวละครใหม่");
    });
    return () => { active = false; };
  }, [characterId]);

  async function save(event) {
    event.preventDefault();
    if (!record || busy) return;
    const conditions = [...new Set(conditionsText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean))];
    if (conditions.length > 20 || conditions.some((value) => [...value].length > 80)) {
      setError("ระบุได้ไม่เกิน 20 สถานะ และสถานะละไม่เกิน 80 ตัวอักษร"); return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: saveError } = await supabase.rpc("set_character_conditions", {
        p_character_id: characterId, p_conditions: conditions, p_note: note, p_expected_revision: record.revision,
      });
      if (saveError) {
        setError(saveError.message?.includes("reload")
          ? "ข้อมูลเปลี่ยนแล้ว กรุณาเลือกตัวละครอื่นแล้วกลับมาเปิดใหม่ก่อนบันทึก"
          : staffErrorText(saveError, "บันทึกไม่สำเร็จ"));
      } else {
        setRecord(data); setConditionsText(data.conditions.join("\n")); setNote(data.note); setNotice("บันทึกสถานะแล้ว");
        onSaved?.();
      }
    } catch { setError("เชื่อมต่อไม่ได้ กรุณาเปิดข้อมูลตัวละครใหม่เพื่อตรวจผลก่อนลองอีกครั้ง"); }
    finally { setBusy(false); }
  }

  return (
    <section className="sub-card character-conditions" aria-labelledby={`conditions-title-${characterId}`}>
      <header className="conditions-heading">
        <h3 id={`conditions-title-${characterId}`}>สถานะตัวละคร</h3>
        <span>แสดงให้ผู้เล่นเห็น</span>
      </header>
      <form onSubmit={save}>
        <fieldset disabled={busy || !record} aria-label="แก้ไขสถานะตัวละคร">
          <div className="conditions-fields">
          <div className="conditions-field">
          <label htmlFor={`conditions-input-${characterId}`}>สถานะที่มีผล</label>
          <textarea id={`conditions-input-${characterId}`} rows={2} value={conditionsText}
            aria-describedby={`conditions-help-${characterId}`}
            onChange={(event) => { setConditionsText(event.target.value); setNotice(""); }}
            placeholder={"เช่น ตั้งครรภ์\nเวียนหัว"} />
          <div className="conditions-help" id={`conditions-help-${characterId}`}>
            <span>หนึ่งบรรทัดต่อสถานะ · เว้นว่าง = ปกติ</span>
            <span className="conditions-count">{currentConditions.length}/20</span>
          </div>
          </div>
          <div className="conditions-field">
          <label htmlFor={`conditions-note-${characterId}`}>หมายเหตุ <span className="conditions-optional">ถ้ามี</span></label>
          <textarea id={`conditions-note-${characterId}`} maxLength={1000} rows={2} value={note}
            onChange={(event) => { setNote(event.target.value); setNotice(""); }} placeholder="รายละเอียดเพิ่มเติมให้ผู้เล่นทราบ" />
          </div>
          </div>
          <footer className="conditions-footer">
            <div className="conditions-feedback">
              {error ? <p className="conditions-error" role="alert">{error}</p>
                : notice ? <p role="status">{notice}</p>
                  : !record ? <p role="status">กำลังโหลดสถานะ…</p> : null}
            </div>
            <button type="submit" disabled={!hasChanges || busy} className="primary-button">{busy ? "กำลังบันทึก…" : "บันทึก"}</button>
          </footer>
        </fieldset>
      </form>
    </section>
  );
}
