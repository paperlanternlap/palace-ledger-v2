import { staffErrorText } from "../../utils/staffError";
import { useEffect, useRef, useState } from "react";
import { PackagePlus, Plus, Settings2, Trash2, X } from "lucide-react";
import {
  adjustItemStock,
  deleteCatalogItem,
  getAcquisitionChannels,
  getItemGmNote,
  saveCatalogItem,
} from "./inventoryService";
import {
  ACQUISITION_TYPES,
  applyAcquisitionType,
  AVAILABILITY_OPTIONS,
  formToItemRow,
  ITEM_CATEGORIES,
  itemToForm,
  RELATIONSHIP_LABELS,
  SEVERITY_LABELS,
} from "./itemFormConfig";

const RANK_GROUPS = ["ฮองเฮา", "ขั้น 1 ซื่อฟูเหริน", "ขั้น 2 จิ่วผิน", "ขั้น 3–5", "ขั้น 6–8"];

function Toggle({ checked, onChange, title, hint }) {
  return (
    <label className="stock-toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

// เลือกไอเท็มอื่นจากรายชื่อ กันพิมพ์ชื่อผิดแล้วระบบหาไม่เจอ
function ItemNamePicker({ label, hint, value, names, onChange }) {
  return (
    <div className="item-name-picker">
      <label>
        {label}
        <select
          value=""
          onChange={(event) => event.target.value && onChange([...value, event.target.value])}
        >
          <option value="">เพิ่มไอเท็ม...</option>
          {names.filter((name) => !value.includes(name)).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <small>{hint}</small>
      </label>
      {value.length > 0 && (
        <div>
          {value.map((name) => (
            <button
              key={name}
              type="button"
              aria-label={`เอา ${name} ออก`}
              onClick={() => onChange(value.filter((entry) => entry !== name))}
            >
              {name} <X size={13} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AcquisitionFold({ form, set, setForm, channels, foldRef }) {
  const type = ACQUISITION_TYPES.find((entry) => entry.value === form.acquisitionType);
  const channel = channels.find((entry) => entry.id === Number(form.acquisitionChannelId));
  const restricted = form.acquisitionType === "restricted";
  const inventory = form.fulfillmentType === "inventory";

  return (
    <details className="form-fold" ref={foldRef}>
      <summary>
        ได้มาจากไหน
        <span>{type?.label}{restricted && channel ? ` · ${channel.npc_name}` : ""}</span>
      </summary>
      <div className="item-form-grid">
        <label>
          ช่องทาง
          <select
            value={form.acquisitionType}
            onChange={(event) => setForm((current) => applyAcquisitionType(current, event.target.value))}
          >
            {ACQUISITION_TYPES.map((entry) => (
              <option key={entry.value} value={entry.value}>{entry.label}</option>
            ))}
          </select>
        </label>
        <label>
          เมื่อแลกสำเร็จ
          <select value={form.fulfillmentType} onChange={(event) => set("fulfillmentType", event.target.value)}>
            <option value="inventory">ได้ของเข้าคลัง</option>
            <option value="staff_request">ส่งงานให้ทีมงานดำเนินเรื่อง</option>
          </select>
        </label>
      </div>

      {restricted && (
        <div className="item-form-grid">
          <label>
            ซื้อจาก
            <select
              value={form.acquisitionChannelId}
              onChange={(event) => set("acquisitionChannelId", event.target.value)}
            >
              <option value="">เลือก NPC</option>
              {channels.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.npc_name} · {entry.npc_role}</option>
              ))}
            </select>
          </label>
          <label>
            ต้องสนิทระดับ
            <select value={form.minRelationship} onChange={(event) => set("minRelationship", Number(event.target.value))}>
              {RELATIONSHIP_LABELS.map((label, level) => (
                <option key={label} value={level}>{level} · {label}</option>
              ))}
            </select>
          </label>
          <label>
            ความเสี่ยงตอนซื้อ
            <select value={form.acquisitionRiskLevel} onChange={(event) => set("acquisitionRiskLevel", Number(event.target.value))}>
              {[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level} จาก 5</option>)}
            </select>
          </label>
          {inventory && form.acquisitionRequiresRoll && (
            <label>
              โอกาสได้ของ (%)
              <input
                type="number"
                min="5"
                max="95"
                value={form.acquisitionSuccessPercent}
                onChange={(event) => set("acquisitionSuccessPercent", event.target.value)}
              />
            </label>
          )}
        </div>
      )}
      {restricted && inventory && (
        <Toggle
          checked={form.acquisitionRequiresRoll}
          onChange={(value) => set("acquisitionRequiresRoll", value)}
          title="ต้องทอยตอนซื้อ"
        />
      )}

      {form.acquisitionType === "external_legal" && inventory && (
        <div className="item-form-grid">
          <label>
            ของมาถึงเร็วสุด (วันจริง)
            <input type="number" min="0" value={form.fulfillmentDaysMin} onChange={(event) => set("fulfillmentDaysMin", event.target.value)} />
          </label>
          <label>
            ช้าสุด (วันจริง)
            <input type="number" min="0" value={form.fulfillmentDaysMax} onChange={(event) => set("fulfillmentDaysMax", event.target.value)} />
          </label>
        </div>
      )}

      {form.acquisitionType === "palace_stock" && inventory && (
        <Toggle
          checked={form.autoFulfill}
          onChange={(value) => set("autoFulfill", value)}
          title="ส่งเข้าคลังทันที"
          hint="ปิดไว้ถ้าอยากให้ทีมงานตรวจก่อน"
        />
      )}

      {form.acquisitionType !== "story_only" && (
        <>
          <div className="item-form-grid three">
            <label>
              โปรดปรานขั้นต่ำ
              <input type="number" min="0" value={form.minimumFavor} onChange={(event) => set("minimumFavor", event.target.value)} />
            </label>
            <label>
              เริ่มขายสัปดาห์ที่
              <input type="number" min="1" max="60" value={form.openWeek} placeholder="ไม่จำกัด" onChange={(event) => set("openWeek", event.target.value)} />
            </label>
            <label>
              ขายถึงสัปดาห์ที่
              <input type="number" min="1" max="60" value={form.closeWeek} placeholder="ไม่จำกัด" onChange={(event) => set("closeWeek", event.target.value)} />
            </label>
          </div>
          <fieldset className="rank-groups-field">
            <legend>ขั้นที่ซื้อได้ (ไม่เลือก = ทุกขั้น)</legend>
            {RANK_GROUPS.map((group) => (
              <label key={group} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.allowedRankGroups.includes(group)}
                  onChange={(event) => set(
                    "allowedRankGroups",
                    event.target.checked
                      ? [...form.allowedRankGroups, group]
                      : form.allowedRankGroups.filter((entry) => entry !== group),
                  )}
                />
                {group}
              </label>
            ))}
          </fieldset>
        </>
      )}
    </details>
  );
}

function EffectFold({ form, set, itemNames }) {
  return (
    <details className="form-fold">
      <summary>
        ผลตอนใช้
        <span>
          {form.severity === ""
            ? "ไม่มีผลกับผู้อื่น"
            : `ระดับ ${form.severity} · ${SEVERITY_LABELS[form.severity]}`}
        </span>
      </summary>
      <div className="item-form-grid">
        <label>
          ความรุนแรง
          <select value={form.severity} onChange={(event) => set("severity", event.target.value)}>
            <option value="">ไม่มีผลกับผู้อื่น</option>
            {SEVERITY_LABELS.map((label, level) => (
              <option key={label} value={level}>{level} · {label}</option>
            ))}
          </select>
        </label>
        <label>
          ใช้ผ่านทาง
          <input value={form.defaultChannel} placeholder="เช่น อาหาร เครื่องแป้ง ข่าวลือ" onChange={(event) => set("defaultChannel", event.target.value)} />
        </label>
      </div>
      <div className="item-rule-toggles three">
        <Toggle checked={form.requiresTarget} onChange={(value) => set("requiresTarget", value)} title="ต้องเลือกเป้าหมาย" />
        <Toggle checked={form.requiresRoll} onChange={(value) => set("requiresRoll", value)} title="ต้องทอยตอนใช้" />
        <Toggle checked={form.requiresAccess} onChange={(value) => set("requiresAccess", value)} title="ต้องบอกทางเข้าถึงตัว" />
        <Toggle checked={form.reusable} onChange={(value) => set("reusable", value)} title="ใช้ซ้ำได้ คืนเมื่อปิดคำร้อง" />
      </div>
      <label>
        ผลที่เป้าหมายเลือกได้
        <textarea
          rows="3"
          value={form.targetOutcomes}
          onChange={(event) => set("targetOutcomes", event.target.value)}
        />
        <small>บรรทัดละหนึ่งผล อย่าบังคับการกระทำของตัวละครเป้าหมาย</small>
      </label>
      <div className="item-form-grid">
        <ItemNamePicker
          label="ของที่กันได้ทั้งหมด"
          hint="เป้าหมายมีของนี้ในคลัง จะไม่โดนผลเลย"
          value={form.counterItems}
          names={itemNames}
          onChange={(value) => set("counterItems", value)}
        />
        <ItemNamePicker
          label="ของที่ลดผล 1 ระดับ"
          hint="เช่น ผงถ่านถอนพิษ"
          value={form.counterReduceItems}
          names={itemNames}
          onChange={(value) => set("counterReduceItems", value)}
        />
      </div>
      <label>
        คำบอกวิธีป้องกัน
        <textarea rows="2" value={form.counterHint} onChange={(event) => set("counterHint", event.target.value)} />
        <small>ผู้เล่นอ่านได้ อย่าใส่สปอยล์</small>
      </label>
    </details>
  );
}

function TaskFold({ tasks, setTasks }) {
  const updateTask = (index, field, value) => setTasks(
    tasks.map((task, taskIndex) => (taskIndex === index ? { ...task, [field]: value } : task)),
  );
  return (
    <details className="form-fold">
      <summary>
        ขั้นตอนงานของทีมงาน
        <span>{tasks.length ? `${tasks.length} ขั้นตอน` : "ใช้แบบพื้นฐาน"}</span>
      </summary>
      {tasks.length > 0 && (
        <div className="item-template-tasks">
          {tasks.map((task, index) => (
            <div key={index}>
              <input
                value={task.label}
                aria-label={`รายละเอียดขั้นตอนที่ ${index + 1}`}
                placeholder="เช่น เพิ่มโปรดปรานให้ตัวละคร"
                onChange={(event) => updateTask(index, "label", event.target.value)}
              />
              <select
                value={task.type}
                aria-label={`ผู้รับผิดชอบขั้นตอนที่ ${index + 1}`}
                onChange={(event) => updateTask(index, "type", event.target.value)}
              >
                <option value="staff_action">งานของทีมงาน</option>
                <option value="player_action">รอผู้เล่น</option>
                <option value="validation">ขั้นตรวจสอบ</option>
              </select>
              <button
                type="button"
                aria-label={`ลบขั้นตอนที่ ${index + 1}`}
                onClick={() => setTasks(tasks.filter((_, taskIndex) => taskIndex !== index))}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        className="secondary-button task-add"
        onClick={() => setTasks([...tasks, { label: "", type: "staff_action" }])}
      >
        <Plus size={14} /> เพิ่มขั้นตอน
      </button>
    </details>
  );
}

// ฟอร์มเดียวใช้ทั้งสร้างและแก้ไข ไม่ส่ง item มา = สร้างใหม่
export function ItemFormModal({ item, items, onClose, onSaved }) {
  const editing = Boolean(item);
  const [initialForm] = useState(() => itemToForm(item));
  const [form, setForm] = useState(initialForm);
  // null = โน้ตเดิมยังโหลดไม่เสร็จ ห้ามบันทึกทับ
  const [savedNote, setSavedNote] = useState(editing ? null : "");
  const [gmNote, setGmNote] = useState("");
  const [channels, setChannels] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const acquisitionRef = useRef(null);
  const itemId = item?.id;
  const busy = submitting || deleting;

  useEffect(() => {
    let alive = true;
    getAcquisitionChannels().then(({ data }) => { if (alive) setChannels(data || []); });
    if (itemId) {
      getItemGmNote(itemId).then(({ data, error: noteError }) => {
        if (!alive) return;
        if (noteError) {
          setError("โหลดโน้ตทีมงานไม่สำเร็จ บันทึกส่วนอื่นได้ โน้ตเดิมจะไม่ถูกแตะ");
          return;
        }
        setGmNote(data?.note || "");
        setSavedNote(data?.note || "");
      });
    }
    return () => { alive = false; };
  }, [itemId]);

  function set(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function requestClose() {
    if (busy) return;
    const changed = JSON.stringify(form) !== JSON.stringify(initialForm)
      || (savedNote !== null && gmNote !== savedNote);
    if (changed && !window.confirm("ยังไม่ได้บันทึก ปิดแล้วทิ้งที่แก้ไว้ใช่ไหม")) return;
    onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.acquisitionType === "restricted" && !form.acquisitionChannelId) {
      acquisitionRef.current.open = true;
      setError("เลือก NPC ที่ขายของชิ้นนี้ก่อน");
      return;
    }
    setSubmitting(true);
    setError("");
    const { error: saveError } = await saveCatalogItem({
      item,
      row: formToItemRow(form, item),
      note: savedNote !== null && gmNote !== savedNote ? gmNote.trim() : null,
      items,
    });
    setSubmitting(false);
    if (saveError) {
      setError(saveError.code === "23505" ? "มีไอเท็มชื่อนี้อยู่แล้ว" : staffErrorText(saveError, "บันทึกไม่สำเร็จ"));
      return;
    }
    onSaved();
  }

  async function handleDelete() {
    if (!window.confirm(`ลบ "${item.name}" ถาวรใช่ไหม\nถ้าเคยมีคนใช้แล้ว ระบบจะไม่ให้ลบ`)) return;
    setDeleting(true);
    setError("");
    const { error: deleteError } = await deleteCatalogItem(item.id);
    setDeleting(false);
    if (deleteError) {
      setError(
        deleteError.message?.includes("usage history")
          ? "ไอเท็มนี้เคยถูกใช้แล้ว ลบไม่ได้ ให้เลือก “ปิดใช้งาน” แทน"
          : deleteError.message || "ลบไอเท็มไม่สำเร็จ",
      );
      return;
    }
    onSaved();
  }

  const storyOnly = form.acquisitionType === "story_only";
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={requestClose}>
      <section
        className="item-modal wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" aria-label="ปิด" onClick={requestClose}>
          <X size={20} />
        </button>
        <div className="item-modal-icon">
          {editing ? <Settings2 size={21} /> : <PackagePlus size={21} />}
        </div>
        <h2 id="item-form-title">{editing ? `แก้ไข ${item.name}` : "สร้างไอเท็ม"}</h2>

        <form onSubmit={handleSubmit}>
          <div className="item-form-grid">
            <label>
              ชื่อ
              <input required value={form.name} placeholder="เช่น หยกมงคล" onChange={(event) => set("name", event.target.value)} />
            </label>
            <label>
              หมวด
              <select value={form.useCategory} onChange={(event) => set("useCategory", event.target.value)}>
                {ITEM_CATEGORIES.map((category) => (
                  <option key={category.value} value={category.value}>{category.label}</option>
                ))}
              </select>
            </label>
          </div>

          <label>
            คำบรรยายที่ผู้เล่นเห็น
            <textarea rows="3" value={form.description} placeholder="อย่าใส่สปอยล์หรือกลไกลับ" onChange={(event) => set("description", event.target.value)} />
          </label>

          <div className="item-form-grid three">
            <label>
              ราคา
              <input type="number" min="0" value={form.cost} onChange={(event) => set("cost", event.target.value)} />
            </label>
            <label>
              จ่ายด้วย
              <select value={form.priceCurrency} onChange={(event) => set("priceCurrency", event.target.value)}>
                <option value="rp">RP</option>
                <option value="favor">โปรดปราน</option>
              </select>
            </label>
            <label>
              ในเว็บลูกมู
              <select value={form.availability} onChange={(event) => set("availability", event.target.value)}>
                {AVAILABILITY_OPTIONS.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={storyOnly && ["open", "locked"].includes(option.value)}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            โน้ตทีมงาน (ผู้เล่นไม่เห็น)
            <textarea
              rows="3"
              value={gmNote}
              disabled={savedNote === null}
              placeholder="กลไกจริง ความชอบลับ ผู้ถือ เงื่อนไขเปิดเผย"
              onChange={(event) => setGmNote(event.target.value)}
            />
          </label>

          <AcquisitionFold form={form} set={set} setForm={setForm} channels={channels} foldRef={acquisitionRef} />
          <EffectFold
            form={form}
            set={set}
            itemNames={items.filter((entry) => entry.id !== itemId).map((entry) => entry.name)}
          />
          <details className="form-fold">
            <summary>
              จำนวน
              <span>
                {form.isLimited ? "จำกัด" : "ไม่จำกัด"}
                {form.isLimited && item?.is_limited ? ` · เหลือ ${item.stock_quantity}` : ""}
              </span>
            </summary>
            <Toggle checked={form.isLimited} onChange={(value) => set("isLimited", value)} title="จำกัดจำนวน" hint="หมดแล้วผู้เล่นกดแลกไม่ได้" />
            {form.isLimited && (
              <div className="item-form-grid">
                {item?.is_limited ? (
                  <p className="form-fold-note">เพิ่มหรือลดจำนวนที่เหลือได้จากปุ่ม “ปรับสต็อก” บนการ์ด</p>
                ) : (
                  <label>
                    จำนวนที่มี
                    <input type="number" min="0" value={form.stockQuantity} onChange={(event) => set("stockQuantity", event.target.value)} />
                  </label>
                )}
                <label>
                  เตือนเมื่อเหลือ
                  <input type="number" min="0" value={form.lowStockThreshold} onChange={(event) => set("lowStockThreshold", event.target.value)} />
                </label>
              </div>
            )}
          </details>
          <TaskFold tasks={form.tasks} setTasks={(tasks) => set("tasks", tasks)} />

          {error && <p className="inventory-error" role="alert">{error}</p>}
          <div className="modal-actions">
            {editing && (
              <>
                <button type="button" className="danger-button item-delete-button" disabled={busy} onClick={handleDelete}>
                  <Trash2 size={15} />
                  {deleting ? "กำลังลบ..." : "ลบ"}
                </button>
                <span className="modal-actions-spacer" />
              </>
            )}
            <button type="button" className="secondary-button" disabled={busy} onClick={requestClose}>
              ยกเลิก
            </button>
            <button type="submit" className="primary-button" disabled={busy || !form.name.trim()}>
              {submitting ? "กำลังบันทึก..." : editing ? "บันทึก" : "สร้างไอเท็ม"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function AdjustStockModal({ item, onClose, onSaved }) {
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const quantityChange = Number(quantity);
    if (!quantityChange) {
      setError("กรุณาใส่จำนวนที่ต้องการเพิ่มหรือลด");
      return;
    }

    setSubmitting(true);
    setError("");
    const { error: adjustError } = await adjustItemStock(
      item.id,
      quantityChange,
      note.trim(),
    );
    setSubmitting(false);

    if (adjustError) {
      setError(
        adjustError.message?.includes("Insufficient stock")
          ? "จำนวนคงเหลือไม่พอสำหรับการลดสต็อก"
          : adjustError.message || "ปรับสต็อกไม่สำเร็จ",
      );
      return;
    }
    onSaved();
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="item-modal compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adjust-stock-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose}>
          <X size={20} />
        </button>
        <h2 id="adjust-stock-title">ปรับสต็อก · {item.name}</h2>
        <p>
          คงเหลือปัจจุบัน <strong>{item.stock_quantity}</strong> ชิ้น
        </p>

        <form onSubmit={handleSubmit}>
          <label>
            จำนวนที่เปลี่ยน
            <input
              type="number"
              required
              autoFocus
              value={quantity}
              placeholder="เช่น 10 หรือ -2"
              onChange={(event) => setQuantity(event.target.value)}
            />
            <small>ใช้เลขบวกเพื่อเติม และเลขลบเพื่อลด</small>
          </label>
          <label>
            เหตุผล
            <textarea
              rows="3"
              required
              value={note}
              placeholder="เช่น เติมสต็อกประจำเดือน..."
              onChange={(event) => setNote(event.target.value)}
            />
          </label>

          {error && <p className="inventory-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              ยกเลิก
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={submitting || !quantity || !note.trim()}
            >
              {submitting ? "กำลังบันทึก..." : "บันทึกสต็อก"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
