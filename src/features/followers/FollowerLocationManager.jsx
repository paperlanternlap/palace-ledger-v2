import { staffErrorText } from "../../utils/staffError";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MapPin, Plus, Save, Search } from "lucide-react";
import { LocationDropTable } from "./LocationDropTable";
import PalaceMap from "../../components/PalaceMap";
import { PALACE_LOCATIONS } from "../../data/palaceMap";
import "./map-admin.css";
import { CharacterAccessPicker } from "./CharacterAccessPicker";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { useDetailView } from "../../components/layout/useDetailView";
import { ListPagination } from "../../components/ui/ListPagination";
import { locationConditionLabels, nightKindOptions } from "./followerLabels";
import {
  getAllExplorationLocations,
  getCharactersForFollowerAssignment,
  getFollowerTraitCatalog,
  saveExplorationLocation,
  saveExplorationLocationNote,
  saveSecretLocationAccess,
} from "./followerService";

const emptyLocation = {
  code: "",
  zoneNumber: 1,
  name: "",
  shortName: "",
  category: "",
  summary: "",
  tags: [],
  baseSuccessPercent: 60,
  active: false,
  sortOrder: 0,
  mapLabel: "",
  nightKind: "normal",
  selfCharacterIds: [],
  secretCharacterIds: [],
  adminNote: "",
};
const LOCATION_PAGE_SIZE = 8;

function locationToForm(location) {
  return {
    code: location.code,
    zoneNumber: location.zone_number,
    name: location.name || "",
    shortName: location.short_name || "",
    category: location.category || "",
    summary: location.summary || "",
    tags: location.tags || [],
    baseSuccessPercent: location.base_success_percent ?? 60,
    active: location.active !== false,
    sortOrder: location.sort_order || 0,
    mapLabel: location.map_label || PALACE_LOCATIONS.find((point) => point.code === location.code)?.label || "",
    nightKind: location.night_kind || "normal",
    selfCharacterIds: location.self_character_ids || [],
    secretCharacterIds: location.secret_character_ids || [],
    adminNote: location.admin_note || "",
  };
}

// รหัส เลขเขต และลำดับ ระบบตั้งให้เอง ไม่ต้องให้ทีมงานกรอก
function newLocationDefaults(locations, point) {
  const usedZones = new Set(locations.map((entry) => entry.zone_number));
  const zone = Array.from({ length: 99 }, (_, index) => index + 1).find((number) => !usedZones.has(number));
  return {
    ...emptyLocation,
    code: `place_${Date.now().toString(36)}`,
    zoneNumber: zone || 99,
    sortOrder: Math.max(0, ...locations.map((entry) => entry.sort_order)) + 1,
    ...(point && {
      code: point.code,
      name: point.name,
      shortName: point.name,
      category: point.category,
      summary: point.summary,
      mapLabel: point.label,
      sortOrder: PALACE_LOCATIONS.indexOf(point),
    }),
  };
}

function TagPicker({ title, hint, kind, options, tags, onChange }) {
  return (
    <fieldset className={`trait-picker ${kind}`}>
      <legend>{title}</legend>
      <small>{hint}</small>
      <div>
        {options.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tags.includes(key)}
            onClick={() => onChange(tags.includes(key) ? tags.filter((tag) => tag !== key) : [...tags, key])}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function FollowerLocationManager() {
  const view = useDetailView();
  const [locations, setLocations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(emptyLocation);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [characters, setCharacters] = useState([]);
  const [talents, setTalents] = useState([]);
  const [saveMessage, setSaveMessage] = useState("");
  const [page, setPage] = useState(1);
  const [editorTab, setEditorTab] = useState("info");
  const [showMap, setShowMap] = useState(false);

  const isSecret = form.nightKind === "secret";
  const accessField = isSecret ? "secretCharacterIds" : "selfCharacterIds";

  useEffect(() => {
    let alive = true;
    getCharactersForFollowerAssignment().then(({ data }) => { if (alive) setCharacters(data || []); });
    getFollowerTraitCatalog().then(({ data }) => {
      // "ย่องเบายามค่ำ" ได้ผลทุกที่ตอนกลางคืน ไม่ต้องผูกกับสถานที่
      if (alive) setTalents((data || []).filter((trait) => trait.kind === "talent" && trait.key !== "night_walker"));
    });
    return () => { alive = false; };
  }, []);

  const loadLocations = useCallback(async (preferredId) => {
    setLoading(true);
    const { data, error: failure } = await getAllExplorationLocations();
    setLoading(false);
    if (failure) {
      setLoadError("โหลดสถานที่ไม่สำเร็จ ลองโหลดหน้านี้ใหม่");
      return;
    }
    const mapOrder = new Map(PALACE_LOCATIONS.map((point, index) => [point.label, index]));
    const orderOf = (location) => mapOrder.get(location.map_label) ?? Number.MAX_SAFE_INTEGER;
    const ordered = [...data].sort((left, right) =>
      orderOf(left) - orderOf(right) || left.sort_order - right.sort_order);
    const target = ordered.find((location) => location.id === preferredId) || ordered[0] || null;
    setLoadError("");
    setLocations(ordered);
    setSelectedId(target?.id || null);
    setForm(target ? locationToForm(target) : newLocationDefaults([]));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadLocations, 0);
    return () => window.clearTimeout(timer);
  }, [loadLocations]);

  const activeCount = useMemo(
    () => locations.filter((location) => location.active).length,
    [locations],
  );
  const categories = useMemo(
    () => [...new Set(locations.map((location) => location.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th")),
    [locations],
  );
  const filteredLocations = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("th");
    return locations.filter((location) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && location.active) ||
        (statusFilter === "inactive" && !location.active) ||
        (statusFilter === "night" && location.night_kind !== "normal");
      const text = [location.name, location.short_name, location.category, location.map_label]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("th");
      return matchesStatus && (!keyword || text.includes(keyword));
    });
  }, [locations, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLocations.length / LOCATION_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageLocations = filteredLocations.slice((currentPage - 1) * LOCATION_PAGE_SIZE, currentPage * LOCATION_PAGE_SIZE);

  function openForm(id, nextForm) {
    view.show();
    setSelectedId(id);
    setForm(nextForm);
    setError("");
    setSaveMessage("");
    if (!id) setEditorTab("info");
  }

  function selectMapPoint(label) {
    setShowMap(false);
    setSearch("");
    setStatusFilter("all");
    setEditorTab("info");
    const point = PALACE_LOCATIONS.find((entry) => entry.label === label);
    const index = locations.findIndex((entry) => entry.map_label === label || entry.code === point.code);
    if (index < 0) {
      openForm(null, newLocationDefaults(locations, point));
      return;
    }
    setPage(Math.floor(index / LOCATION_PAGE_SIZE) + 1);
    openForm(locations[index].id, { ...locationToForm(locations[index]), mapLabel: label });
  }

  function update(key, value) {
    setSaveMessage("");
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.shortName.trim() || !form.category.trim()) {
      setEditorTab("info");
      setError("กรอกชื่อย่อ ชื่อเต็ม และหมวดให้ครบก่อน");
      return;
    }
    const chance = Number(form.baseSuccessPercent);
    if (!Number.isInteger(chance) || chance < 5 || chance > 95) {
      setEditorTab("rules");
      setError("โอกาสสำเร็จต้องอยู่ระหว่าง 5–95%");
      return;
    }
    setSaving(true);
    setError("");
    setSaveMessage("");
    const result = await saveExplorationLocation(selectedId, { ...form, baseSuccessPercent: chance });
    if (result.error) {
      setSaving(false);
      setError(
        result.error.code === "23505"
          ? "จุดบนแผนที่นี้มีสถานที่อื่นใช้อยู่แล้ว"
          : staffErrorText(result.error, "บันทึกสถานที่ไม่สำเร็จ"),
      );
      return;
    }
    const id = result.data.id;
    setSelectedId(id);
    const previous = locations.find((location) => location.id === id);
    const [noteResult, accessResult] = await Promise.all([
      saveExplorationLocationNote(id, form.adminNote.trim()),
      saveSecretLocationAccess(id, previous?.secret_character_ids || [], form.secretCharacterIds),
    ]);
    const partialError = noteResult.error || accessResult.error;
    if (partialError) {
      setSaving(false);
      setError(`บันทึกสถานที่แล้ว แต่${noteResult.error ? "โน้ตทีมงาน" : "รายชื่อคนที่รู้ทางลับ"}ยังไม่เข้า กดบันทึกอีกครั้ง`);
      return;
    }
    await loadLocations(id);
    setSaving(false);
    setSaveMessage("บันทึกแล้ว");
  }

  const tabs = [
    ["info", "ข้อมูล"],
    ["rules", "โอกาสและกลางคืน"],
    ["access", `${isSecret ? "คนที่รู้ทางลับ" : "คนที่ไปเองได้"} (${form[accessField].length})`],
    ...(selectedId ? [["drops", "ของที่เจอ"]] : []),
  ];

  return (
    <div className={`map-location-admin${showMap ? " picking-on-map" : ""}`}>
      <div className="map-round-toolbar">
        <p>เลือกสถานที่จากรายชื่อหรือจากแผนที่</p>
        <div className="map-round-actions">
          <button type="button" aria-expanded={showMap} onClick={() => setShowMap(!showMap)}>
            <MapPin size={14} /> {showMap ? "กลับไปที่รายชื่อ" : "เลือกจากแผนที่"}
          </button>
        </div>
      </div>
      {showMap && <PalaceMap selectedLabel={form.mapLabel} onSelect={selectMapPoint}
        availableLabels={locations.filter((location) => location.active).map((location) => location.map_label)} />}
      {loadError && <div className="map-setup-notice" role="alert">{loadError}</div>}

      <SplitWorkspace className="location-workspace" view={view}>
        <aside className="location-directory">
          <header>
            <div>
              <h2>สถานที่</h2>
              <p>{locations.length} แห่ง · เปิดอยู่ {activeCount}</p>
            </div>
            <button type="button" disabled={loading || Boolean(loadError)} onClick={() => openForm(null, newLocationDefaults(locations))}>
              <Plus size={14} /> เพิ่มสถานที่
            </button>
          </header>
          <div className="location-directory-tools">
            <div className="search-box">
              <Search size={16} />
              <input
                type="search"
                value={search}
                placeholder="ค้นหาชื่อหรือเลข"
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              />
            </div>
            <select
              value={statusFilter}
              aria-label="กรองสถานที่"
              onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
            >
              <option value="all">ทั้งหมด</option>
              <option value="active">เปิดอยู่</option>
              <option value="inactive">ปิดอยู่</option>
              <option value="night">หวงห้าม / ลับ</option>
            </select>
          </div>
          <div className="location-list">
            {loading ? (
              <p>กำลังโหลดสถานที่...</p>
            ) : pageLocations.length ? (
              pageLocations.map((location) => (
                <button
                  type="button"
                  key={location.id}
                  className={selectedId === location.id ? "selected" : ""}
                  onClick={() => openForm(location.id, locationToForm(location))}
                >
                  <span className="location-zone">{location.map_label || "–"}</span>
                  <span>
                    <strong>{location.short_name}</strong>
                    <small>
                      {location.category}
                      {location.night_kind === "restricted" && " · หวงห้าม"}
                      {location.night_kind === "secret" && " · แผนที่ลับ"}
                    </small>
                  </span>
                  <em className={location.active ? "active" : "inactive"}>
                    {location.active ? "เปิด" : "ปิด"}
                  </em>
                </button>
              ))
            ) : loadError ? null : (
              <div className="mission-empty location-empty">
                <MapPin size={24} />
                <strong>ไม่พบสถานที่</strong>
                <span>ลองเปลี่ยนคำค้นหาหรือตัวกรอง</span>
              </div>
            )}
          </div>
          <footer className="location-directory-footer">
            <ListPagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} label="หน้ารายการสถานที่" />
          </footer>
        </aside>

        <section className="location-editor">
          <header>
            <div>
              <h2>{form.shortName || "สถานที่ใหม่"}</h2>
              <p>{form.mapLabel ? `จุด ${form.mapLabel} บนแผนที่` : "ยังไม่ผูกกับจุดบนแผนที่"}</p>
            </div>
            <label className="location-active-switch">
              <input type="checkbox" checked={form.active} onChange={(event) => update("active", event.target.checked)} />
              {form.active ? "เปิดให้สำรวจ" : "ปิดอยู่ ผู้เล่นไม่เห็น"}
            </label>
          </header>

          <nav className="location-editor-tabs" aria-label="ส่วนของฟอร์มสถานที่">
            {tabs.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={editorTab === id} onClick={() => setEditorTab(id)}>{label}</button>
            ))}
          </nav>
          <form onSubmit={submit}>
            <div className="location-editor-body">
              {editorTab === "info" && (
                <section className="location-form-section">
                  <div className="location-form-grid three">
                    <label>
                      ชื่อย่อ
                      <input value={form.shortName} placeholder="เช่น กองโอสถ" onChange={(event) => update("shortName", event.target.value)} />
                    </label>
                    <label>
                      ชื่อเต็ม
                      <input value={form.name} onChange={(event) => update("name", event.target.value)} />
                    </label>
                    <label>
                      หมวด
                      <input list="location-categories" value={form.category} placeholder="เลือกหรือพิมพ์ใหม่" onChange={(event) => update("category", event.target.value)} />
                      <datalist id="location-categories">
                        {categories.map((category) => <option key={category} value={category} />)}
                      </datalist>
                    </label>
                  </div>
                  <label>
                    คำบรรยายที่ผู้เล่นเห็น
                    <textarea rows="5" value={form.summary} placeholder="บรรยากาศและหน้าที่ของสถานที่" onChange={(event) => update("summary", event.target.value)} />
                  </label>
                  <label>
                    โน้ตทีมงาน (ผู้เล่นไม่เห็น)
                    <textarea rows="4" value={form.adminNote} placeholder="เช่น เปิดเฉพาะวันไหน ปิดเพราะอะไร" onChange={(event) => update("adminNote", event.target.value)} />
                  </label>
                </section>
              )}

              {editorTab === "rules" && (
                <section className="location-form-section">
                  <div className="location-form-grid three">
                    <label>
                      จุดบนแผนที่
                      <select value={form.mapLabel} onChange={(event) => update("mapLabel", event.target.value)}>
                        <option value="">ยังไม่ผูกจุด</option>
                        {PALACE_LOCATIONS.map((point) => (
                          <option key={point.label} value={point.label}>{point.label} · {point.name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      โอกาสสำเร็จปกติ (%)
                      <input
                        type="number"
                        min="5"
                        max="95"
                        value={form.baseSuccessPercent}
                        disabled={isSecret}
                        onChange={(event) => update("baseSuccessPercent", event.target.value)}
                      />
                    </label>
                    <label>
                      ตอนกลางคืน
                      <select value={form.nightKind} onChange={(event) => update("nightKind", event.target.value)}>
                        {nightKindOptions.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="location-night-hint">
                    {nightKindOptions.find((option) => option.value === form.nightKind)?.hint}
                  </p>
                  <TagPicker
                    title="ความถนัดที่ได้เปรียบ"
                    hint="ผู้ติดตามที่มีความถนัดนี้ โอกาสสำเร็จจะเพิ่มขึ้น"
                    kind="talent"
                    options={talents.map((trait) => [trait.key, trait.label])}
                    tags={form.tags}
                    onChange={(tags) => update("tags", tags)}
                  />
                  <TagPicker
                    title="ลักษณะสถานที่"
                    hint="ทำให้ข้อเสียของผู้ติดตามออกฤทธิ์ เช่น คนกลัวผีไปที่ที่ลือว่ามีผี"
                    kind="flaw"
                    options={Object.entries(locationConditionLabels)}
                    tags={form.tags}
                    onChange={(tags) => update("tags", tags)}
                  />
                </section>
              )}

              {editorTab === "access" && (
                <section className="location-form-section">
                  <p className="location-night-hint">
                    {isSecret
                      ? "เฉพาะคนที่เลือกไว้จะเห็นสถานที่นี้ตอนกลางคืน และส่งผู้ติดตามไปได้ด้วย ถ้าถูกจับ ทางลับของคนนั้นจะปิดเอง"
                      : "คนที่เลือกไว้ไปเองตอนกลางวันได้ ส่วนกลางคืนทุกคนแอบไปเองได้ และผู้ติดตามส่งได้ตามปกติ"}
                  </p>
                  <CharacterAccessPicker
                    key={`${selectedId || form.code}-${accessField}`}
                    characters={characters}
                    selectedIds={form[accessField]}
                    onChange={(ids) => update(accessField, ids)}
                  />
                </section>
              )}

              {editorTab === "drops" && selectedId && <LocationDropTable key={selectedId} locationId={selectedId} />}
            </div>

            {editorTab === "drops" ? (
              <div className="location-actions"><span className="location-save-status">ตารางนี้บันทึกทีละแถวจากปุ่มท้ายแถว</span></div>
            ) : (
              <div className="location-actions">
                <div className="location-save-status" aria-live="polite">
                  {error ? <p className="follower-form-error">{error}</p> : saveMessage ? <p className="map-save-message">{saveMessage}</p> : <span>บันทึกทุกแท็บพร้อมกัน</span>}
                </div>
                <button type="submit" className="primary-button" disabled={saving || loading || Boolean(loadError)}>
                  <Save size={15} />
                  {saving ? "กำลังบันทึก..." : "บันทึก"}
                </button>
              </div>
            )}
          </form>
        </section>
      </SplitWorkspace>
    </div>
  );
}
