import { useState } from "react";
import { supabase } from "../../supabase";

// จุดส่งของลับ: ทีมงานเปิดให้เมื่อตัวละครสำรวจเจอหรือมีผู้บอกทาง · ใช้ตอนโอนของลับข้ามตำหนัก
export function DropPointEditor({ character }) {
  const [open, setOpen] = useState(false);
  const [points, setPoints] = useState([]);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const { data, error: loadError } = await supabase.rpc("get_character_drop_points", { p_character_id: character.id });
    if (loadError) {
      setError(loadError.message?.includes("get_character_drop_points")
        ? "ยังไม่ได้รัน public/setup/secret-drop-points.sql"
        : loadError.message);
      return;
    }
    setPoints(data || []);
    setNotes(Object.fromEntries((data || []).map((point) => [point.code, point.note || ""])));
  }

  async function start() {
    setError("");
    await load();
    setOpen(true);
  }

  async function toggle(point, nextOpen) {
    setBusy(point.code);
    setError("");
    const { error: saveError } = await supabase.rpc("set_character_drop_point", {
      p_character_id: character.id,
      p_point_code: point.code,
      p_open: nextOpen,
      p_note: notes[point.code] || null,
    });
    setBusy("");
    if (saveError) {
      setError(saveError.message || "บันทึกไม่สำเร็จ");
      return;
    }
    await load();
  }

  const unlockedCount = points.filter((point) => point.unlocked).length;

  if (!open) {
    return (
      <span className="inline-flex items-baseline gap-1">
        จุดส่งของลับ
        <button type="button" className="residence-edit-link" onClick={start}>ดู/แก้</button>
      </span>
    );
  }

  return (
    <span className="residence-editor drop-point-editor">
      <strong>จุดส่งของลับ (รู้ทาง {unlockedCount}/{points.length})</strong>
      {points.map((point) => {
        const closed = point.closed_until && new Date(point.closed_until) > new Date();
        return (
          <span key={point.code} className="drop-point-row">
            <span>
              <b>{point.name}</b> · รอด {point.safe_percent}%
              {point.unlocked
                ? closed ? ` · ปิดถึง ${new Date(point.closed_until).toLocaleDateString("th-TH")}` : " · ใช้ได้"
                : " · ยังไม่รู้ทาง"}
            </span>
            <input
              value={notes[point.code] || ""}
              placeholder="รู้ทางจากไหน เช่น สำรวจคอกม้า สัปดาห์ 5"
              onChange={(event) => setNotes((current) => ({ ...current, [point.code]: event.target.value }))}
            />
            <button type="button" disabled={busy === point.code} onClick={() => toggle(point, !point.unlocked || closed)}>
              {point.unlocked && !closed ? "ปิดทาง" : closed ? "เปิดใหม่" : "เปิดให้"}
            </button>
          </span>
        );
      })}
      {error && <small className="residence-error">{error}</small>}
      <button type="button" className="residence-edit-link" onClick={() => setOpen(false)}>ปิด</button>
    </span>
  );
}
