import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import {
  deleteExplorationDrop,
  getExplorationDrops,
  getFollowerRewardItems,
  saveExplorationDrop,
} from "./followerService";
import { timeOfDayOptions } from "./followerLabels";

const blankRow = { roll_min: "", roll_max: "", item_id: "", quantity: 1, news: "", time_of_day: "any" };

function dropError(error) {
  const message = error?.message || "";
  if (message.includes("overlaps")) return "ช่วงเลขทับกับแถวอื่น";
  if (message.includes("exploration_drops")) return "ยังไม่ได้รัน exploration-drops.sql";
  if (message.includes("check")) return "เลขต้องอยู่ระหว่าง 1–100 และเลขเริ่มต้องไม่มากกว่าเลขจบ";
  return "บันทึกไม่สำเร็จ";
}

export function LocationDropTable({ locationId }) {
  const [rows, setRows] = useState([]);
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState(blankRow);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [dropResult, itemResult] = await Promise.all([
      getExplorationDrops(locationId),
      getFollowerRewardItems(),
    ]);
    if (dropResult.error) setMessage(dropError(dropResult.error));
    setRows(dropResult.data || []);
    setItems(itemResult.data || []);
  }

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId]);

  function editRow(id, field, value) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  }

  async function save(row) {
    if (!row.item_id && !row.news?.trim()) {
      setMessage("ใส่ไอเท็มหรือข่าวอย่างน้อยหนึ่งอย่าง");
      return;
    }
    setBusy(true);
    const result = await saveExplorationDrop({ ...row, location_id: locationId });
    setBusy(false);
    if (result.error) {
      setMessage(dropError(result.error));
      return;
    }
    setMessage("บันทึกแล้ว");
    if (!row.id) setDraft(blankRow);
    load();
  }

  async function remove(id) {
    setBusy(true);
    const result = await deleteExplorationDrop(id);
    setBusy(false);
    setMessage(result.error ? "ลบไม่สำเร็จ" : "ลบแล้ว");
    load();
  }

  const covered = (time) => rows
    .filter((row) => ["any", time].includes(row.time_of_day || "any"))
    .reduce((sum, row) => sum + (Number(row.roll_max) - Number(row.roll_min) + 1), 0);

  function renderRow(row, onChange, actions) {
    return (
      <div className="drop-row" key={row.id || "new"}>
        <input type="number" min="1" max="100" placeholder="จาก" value={row.roll_min}
          onChange={(event) => onChange("roll_min", event.target.value)} />
        <input type="number" min="1" max="100" placeholder="ถึง" value={row.roll_max}
          onChange={(event) => onChange("roll_max", event.target.value)} />
        <select value={row.item_id || ""} onChange={(event) => onChange("item_id", event.target.value)}>
          <option value="">ไม่มีไอเท็ม</option>
          {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <input type="number" min="1" max="99" value={row.quantity}
          onChange={(event) => onChange("quantity", event.target.value)} />
        <select aria-label="ช่วงเวลา" value={row.time_of_day || "any"} onChange={(event) => onChange("time_of_day", event.target.value)}>
          {timeOfDayOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <input placeholder="ข่าวหรือเบาะแสที่ได้ (ถ้ามี)" value={row.news || ""}
          onChange={(event) => onChange("news", event.target.value)} />
        {actions}
      </div>
    );
  }

  return (
    <section className="location-form-section drop-table">
      <header>
        <div>
          <strong>ของที่เจอเมื่อสำรวจสำเร็จ</strong>
          <span>ผู้เล่นทอยเลข 1–100 ตกช่วงไหนก็ได้แถวนั้น เลขที่ไม่อยู่ในตารางไม่ได้อะไร ตอนนี้ตั้งไว้ กลางวัน {covered("day")}/100 กลางคืน {covered("night")}/100</span>
        </div>
      </header>
      <div className="drop-row drop-head">
        <span>จาก</span><span>ถึง</span><span>ไอเท็ม</span><span>จำนวน</span><span>ช่วงเวลา</span><span>ข่าว</span><span />
      </div>
      {rows.map((row) => renderRow(row, (field, value) => editRow(row.id, field, value), (
        <span className="drop-actions">
          <button type="button" className="icon-button" disabled={busy} title="บันทึก" onClick={() => save(row)}><Save size={14} /></button>
          <button type="button" className="icon-button" disabled={busy} title="ลบ" onClick={() => remove(row.id)}><Trash2 size={14} /></button>
        </span>
      )))}
      {renderRow(draft, (field, value) => setDraft((current) => ({ ...current, [field]: value })), (
        <span className="drop-actions">
          <button type="button" className="icon-button" disabled={busy || !draft.roll_min || !draft.roll_max} title="เพิ่ม" onClick={() => save(draft)}><Plus size={14} /></button>
        </span>
      ))}
      {message && <p className="map-save-message">{message}</p>}
    </section>
  );
}
