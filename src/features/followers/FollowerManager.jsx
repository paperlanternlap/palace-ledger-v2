import { useEffect, useMemo, useState } from "react";
import {
  BrainCircuit,
  ChevronDown,
  DoorOpen,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  UserRoundCheck,
  Users,
} from "lucide-react";
import {
  ListPagination,
} from "../../components/ui/ListPagination";
import { useListPagination } from "../../components/ui/useListPagination";
import {
  AssignFollowerModal,
  CreateFollowerModal,
  EditFollowerModal,
} from "./FollowerModal";
import {
  getFollowers,
  releaseFollower,
} from "./followerService";
import { FollowerLocationManager } from "./FollowerLocationManager";
import { FollowerTraitList } from "./FollowerTraitList";

const statusLabels = {
  available: "พร้อมรับสมัคร",
  assigned: "มีเจ้าของแล้ว",
  on_mission: "ออกภารกิจ",
  unavailable: "ใช้งานไม่ได้",
  retired: "คืนวังแล้ว",
};

const sourceLabels = {
  shop: "จากร้าน",
  retinue: "ประจำตำแหน่ง",
  event: "จากเหตุการณ์",
};

const slotLabels = {
  maid: "นางกำนัล",
  eunuch: "ขันที",
  guard: "องครักษ์",
};

function TierBadge({ tier }) {
  if (!tier) return null;
  return <em className={`follower-tier tier-${tier.toLowerCase()}`}>{tier}</em>;
}

const typeLabels = {
  close_maid: "นางกำนัลใกล้ชิด",
  maid: "นางกำนัลทั่วไป",
  eunuch: "ขันที",
  kitchen: "คนจากห้องเครื่อง",
  gardener: "คนสวน",
  physician: "หมอ / ผู้ช่วยแพทย์",
  guard: "ทหาร / องครักษ์",
  merchant: "พ่อค้า",
  tailor: "ช่างเย็บปัก",
  scribe: "เสมียน",
  courier: "คนส่งของ",
  ritual_attendant: "ผู้ดูแลงานพิธี",
  other: "อื่น ๆ",
  observant_maid: "นางกำนัลช่างสังเกต",
  seamstress: "นางกำนัลช่างเย็บถัก",
  devout_maid: "นางกำนัลศรัทธา",
  young_eunuch: "ขันทีเด็กหูไว",
  literate_eunuch: "ขันทีหนุ่มรู้หนังสือ",
  veteran: "ทหารผ่านศึก",
  physician_aide: "ผู้ช่วยหมอ",
  cook: "คนครัวห้องเครื่อง",
  temple: "สาวใช้หรือนักบวชวัด",
  craftsman: "ช่างไม้ / ช่างขุด",
  messenger: "คนส่งสาร",
  child: "เด็กรับใช้",
  lady_in_waiting: "นางกำนัลรับใช้ใกล้ชิด",
  food_taster: "นางกำนัลตรวจพิษ",
  kitchen_maid: "นางกำนัลห้องเครื่องประจำตำหนัก",
  messenger_maid: "นางกำนัลส่งสาร",
  incense_maid: "นางกำนัลดูแลเครื่องหอม",
  senior_eunuch: "ขันทีรับใช้ใกล้ชิด",
  courier_eunuch: "ขันทีส่งของ",
  gate_eunuch: "ขันทีเฝ้าประตูตำหนัก",
  ledger_eunuch: "ขันทีดูแลบัญชีตำหนัก",
  escort_guard: "องครักษ์คุ้มกันขบวน",
  post_guard: "องครักษ์เฝ้าตำหนัก",
};

const talentGroupDefinitions = [
  {
    id: "intelligence",
    label: "ข่าวสารและการสืบค้น",
    keys: ["ข่าว", "ข่าวห้องเครื่อง", "ข่าววังหลัง", "ข่าวพระสนม", "การเมือง", "ติดตามคน", "ความลับ", "บุคคลเข้าออก"],
  },
  {
    id: "medicine",
    label: "แพทย์และธรรมชาติ",
    keys: ["สวน", "สมุนไพร", "การแพทย์", "ยา"],
  },
  {
    id: "resources",
    label: "ครัวและทรัพยากร",
    keys: ["อาหาร", "วัตถุดิบ"],
  },
  {
    id: "craft",
    label: "งานช่างและพิธีการ",
    keys: ["เครื่องแต่งกาย", "งานฝีมือ", "พิธีการ", "คัมภีร์"],
  },
  {
    id: "commerce",
    label: "การค้าและเอกสาร",
    keys: ["การค้า", "เอกสาร", "การเงิน"],
  },
  {
    id: "field",
    label: "การเดินทางและความปลอดภัย",
    keys: ["การเดินทาง", "ประตู", "อาวุธ"],
  },
];

function getTalentGroup(talentKey) {
  return (
    talentGroupDefinitions.find((group) => group.keys.includes(talentKey)) || {
      id: "other",
      label: "ความถนัดอื่น ๆ",
    }
  );
}

function FollowerList({ followers, selectedId, loading, onSelect }) {
  if (loading) {
    return <p className="follower-message">กำลังโหลดทะเบียนผู้ติดตาม...</p>;
  }
  if (!followers.length) {
    return (
      <div className="follower-empty">
        <Users size={27} />
        <strong>ไม่มีผู้ติดตามในรายการนี้</strong>
        <span>กดเพิ่มผู้ติดตามเพื่อสร้าง NPC คนใหม่</span>
      </div>
    );
  }

  return (
    <div className="follower-list">
      {followers.map((follower) => (
        <button
          type="button"
          key={follower.id}
          className={`follower-row ${
            selectedId === follower.id ? "selected" : ""
          }`}
          onClick={() => onSelect(follower)}
        >
          {follower.avatar_url ? (
            <img src={follower.avatar_url} alt="" loading="lazy" decoding="async" />
          ) : (
            <div className="follower-avatar">
              {(follower.name || "?").slice(0, 1)}
            </div>
          )}
          <span>
            <strong>
              {follower.name} <TierBadge tier={follower.tier} />
            </strong>
            <small>
              {typeLabels[follower.follower_type] || follower.follower_type}
              {follower.source ? ` · ${sourceLabels[follower.source] || follower.source}` : ""}
            </small>
            <small>
              {follower.owner?.character_name
                ? `เจ้าของ: ${follower.owner.character_name}`
                : "ยังไม่มีเจ้าของ"}
            </small>
          </span>
          <span className={`follower-status ${follower.view_status}`}>
            {statusLabels[follower.view_status] || follower.status}
          </span>
        </button>
      ))}
    </div>
  );
}

function TagGroup({ icon: Icon, title, tags, emptyText }) {
  return (
    <div className="follower-tag-group">
      <div>
        <Icon size={16} />
        <strong>{title}</strong>
      </div>
      <div>
        {tags?.length ? (
          tags.map((tag) => <span key={tag}>{tag}</span>)
        ) : (
          <small>{emptyText}</small>
        )}
      </div>
    </div>
  );
}

function FollowerDetail({ follower, busy, onAssign, onEdit, onRelease }) {
  if (!follower) {
    return (
      <section className="follower-detail follower-empty">
        <UserRoundCheck size={30} />
        <strong>เลือกผู้ติดตามเพื่อดูข้อมูล</strong>
        <span>เจ้าของ ความสามารถ และพื้นที่เข้าถึงจะแสดงตรงนี้</span>
      </section>
    );
  }

  return (
    <section className="follower-detail">
      <header className="follower-profile">
        {follower.avatar_url ? (
          <img src={follower.avatar_url} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="follower-profile-placeholder">
            {(follower.name || "?").slice(0, 1)}
          </div>
        )}
        <div>
          <span className={`follower-status ${follower.view_status}`}>
            {statusLabels[follower.view_status] || follower.status}
          </span>
          <h2>
            {follower.name} <TierBadge tier={follower.tier} />
          </h2>
          <p>
            {typeLabels[follower.follower_type] || follower.follower_type}
          </p>
        </div>
        <div className="follower-owner">
          <span>เจ้าของปัจจุบัน</span>
          <strong>
            {follower.owner?.character_name || "ยังไม่มีเจ้าของ"}
          </strong>
          <small>{follower.owner?.player_name || "พร้อมให้รับสมัคร"}</small>
        </div>
      </header>

      {follower.description && (
        <p className="follower-description">{follower.description}</p>
      )}

      <div className="follower-levels">
        <div>
          <span>ราคาแต้ม</span>
          <strong>{Number(follower.cost || 0).toLocaleString("th-TH")}</strong>
        </div>
        {follower.source && (
          <div>
            <span>ที่มา</span>
            <strong>{sourceLabels[follower.source] || follower.source}</strong>
          </div>
        )}
        {follower.slot_kind && (
          <div>
            <span>slot</span>
            <strong>{slotLabels[follower.slot_kind] || follower.slot_kind}</strong>
          </div>
        )}
        <div>
          <span>ออกนอกวัง</span>
          <strong>
            {follower.can_leave_palace
              ? `${follower.leave_days_per_week || 0} วัน/สัปดาห์`
              : "ไม่ได้"}
          </strong>
        </div>
        {follower.available_from_week && (
          <div>
            <span>เปิดขาย</span>
            <strong>สัปดาห์ {follower.available_from_week}</strong>
          </div>
        )}
      </div>

      {(follower.appearance || follower.personality || follower.daily_duty || follower.backstory) && (
        <div className="follower-traits">
          {follower.appearance && <p><b>รูปลักษณ์</b> {follower.appearance}</p>}
          {follower.personality && <p><b>นิสัย</b> {follower.personality}</p>}
          {follower.daily_duty && <p><b>งานประจำวัน</b> {follower.daily_duty}</p>}
          {follower.backstory && <p><b>ความเป็นมา</b> {follower.backstory}</p>}
        </div>
      )}

      {(follower.strength || follower.weakness || follower.palace_informant) && (
        <div className="follower-traits">
          {follower.strength && <p><b>จุดเด่น</b> {follower.strength}</p>}
          {follower.weakness && <p><b>ข้อเสีย</b> {follower.weakness}</p>}
          {follower.palace_informant && (
            <p className="follower-informant">
              <b>หูตาของวัง</b> วังจัดคนนี้มาให้ เรื่องลับที่ส่งไปทำรั่วถึงเบื้องบนได้ง่ายกว่าคนที่ซื้อมาเอง
            </p>
          )}
        </div>
      )}

      <div className="follower-tag-group">
        <div>
          <MapPin size={16} />
          <strong>โบนัสรายจุด</strong>
        </div>
        <div>
          {follower.bonuses?.length ? (
            [...follower.bonuses]
              .sort((a, b) => b.bonus_percent - a.bonus_percent)
              .map((bonus) => (
                <span
                  key={bonus.location?.id}
                  className={bonus.bonus_percent < 0 ? "negative" : "positive"}
                >
                  {bonus.location?.map_label ? `(${bonus.location.map_label}) ` : ""}
                  {bonus.location?.short_name || bonus.location?.name}{" "}
                  <b>
                    {bonus.bonus_percent > 0 ? "+" : ""}
                    {bonus.bonus_percent}%
                  </b>
                </span>
              ))
          ) : (
            <small>ยังไม่มีโบนัสรายจุด</small>
          )}
        </div>
      </div>

      <div className="follower-capabilities">
        <div className="follower-tag-group">
          <div>
            <BrainCircuit size={16} />
            <strong>ทักษะ / ข้อเสีย</strong>
          </div>
          <div>
            {follower.talents?.length ? (
              follower.talents.map((talent) => (
                <span
                  key={talent.id || talent.talent_key}
                  className={talent.modifier_percent < 0 ? "negative" : "positive"}
                >
                  {talent.label || talent.talent_key}{" "}
                  <b>
                    {talent.modifier_percent > 0 ? "+" : ""}
                    {talent.modifier_percent}%
                  </b>
                </span>
              ))
            ) : null}
            <FollowerTraitList traits={follower.traits} />
          </div>
        </div>
        <TagGroup
          icon={Sparkles}
          title="พื้นที่เข้าถึง"
          tags={follower.access_areas}
          emptyText="ยังไม่ระบุพื้นที่"
        />
        <TagGroup
          icon={MapPin}
          title="สถานะจากฐานเดิม"
          tags={[follower.status || "idle"]}
          emptyText="idle"
        />
      </div>

      <div className="follower-actions">
        <button
          type="button"
          className="follower-edit-button"
          disabled={busy}
          onClick={() => onEdit(follower)}
        >
          <Pencil size={15} /> แก้ไขข้อมูล
        </button>
        {follower.view_status === "available" ? (
          <button
            type="button"
            className="primary-button"
            disabled={busy}
            onClick={() => onAssign(follower)}
          >
            <UserRoundCheck size={16} /> มอบให้ตัวละคร
          </button>
        ) : follower.view_status === "assigned" ? (
          <button
            type="button"
            className="release-follower-button"
            disabled={busy}
            onClick={() => onRelease(follower)}
          >
            <DoorOpen size={16} /> ปลดเจ้าของและคืนเข้ารายการ
          </button>
        ) : null}
      </div>
    </section>
  );
}

export function FollowerManager() {
  const [followers, setFollowers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [section, setSection] = useState("registry");
  const [showInsights, setShowInsights] = useState(false);

  async function loadFollowers(preferredId, preserveCurrent = true) {
    setLoading(true);
    const { data, error } = await getFollowers();
    if (error) {
      setSetupRequired(
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          error.message?.includes("follower_master"),
      );
      setFollowers([]);
      setSelected(null);
    } else {
      setSetupRequired(false);
      setFollowers(data || []);
      setSelected((current) => {
        const id = preferredId || (preserveCurrent ? current?.id : null);
        return data?.find((follower) => follower.id === id) || null;
      });
    }
    setLoading(false);
  }

  useEffect(() => {
    const timer = window.setTimeout(loadFollowers, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const filteredFollowers = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("th");
    return followers.filter((follower) => {
      const matchesFilter =
        (filter === "all"
          ? follower.view_status !== "retired"
          : follower.view_status === filter) &&
        (sourceFilter === "all" || follower.source === sourceFilter);
      const text = [
        follower.name,
        typeLabels[follower.follower_type],
        follower.owner?.character_name,
        follower.owner?.player_name,
        ...(follower.talents || []).flatMap((talent) => [
          talent.talent_key,
          talent.label,
        ]),
        ...(follower.access_areas || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("th");
      return matchesFilter && (!keyword || text.includes(keyword));
    });
  }, [filter, sourceFilter, followers, search]);

  const overview = useMemo(() => {
    const statusCount = (status) =>
      followers.filter((follower) => follower.view_status === status).length;
    const talentCounts = followers.reduce((result, follower) => {
      (follower.talents || []).forEach((talent) => {
        const talentKey = talent.talent_key || "อื่น ๆ";
        const label = talent.label || talentKey;
        const id = `${talentKey}::${label}`;
        result[id] = result[id] || {
          key: talentKey,
          label,
          count: 0,
        };
        result[id].count += 1;
      });
      return result;
    }, {});
    const areaCounts = followers.reduce((result, follower) => {
      (follower.access_areas || []).forEach((area) => {
        result[area] = (result[area] || 0) + 1;
      });
      return result;
    }, {});

    return {
      total: followers.length - statusCount("retired"),
      available: statusCount("available"),
      assigned: statusCount("assigned"),
      onMission: statusCount("on_mission"),
      unavailable: statusCount("unavailable"),
      retired: statusCount("retired"),
      talentGroups: Object.values(talentCounts)
        .sort((a, b) => b.count - a.count)
        .reduce((groups, talent) => {
          const group = getTalentGroup(talent.key);
          const current = groups.find((item) => item.id === group.id);
          if (current) {
            current.items.push(talent);
          } else {
            groups.push({ ...group, items: [talent] });
          }
          return groups;
        }, []),
      areas: Object.entries(areaCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    };
  }, [followers]);

  const followerPages = useListPagination(
    filteredFollowers,
    5,
    `${filter}|${sourceFilter}|${search}`,
  );

  async function handleRelease(follower) {
    const confirmed = window.confirm(
      `ปลด ${follower.name} ออกจาก ${follower.owner?.character_name} และคืนเป็นผู้ติดตามว่างใช่ไหม`,
    );
    if (!confirmed) return;
    setBusy(true);
    const { error } = await releaseFollower(follower.id);
    setBusy(false);
    if (error) {
      window.alert(error.message || "ปลดผู้ติดตามไม่สำเร็จ");
      return;
    }
    await loadFollowers(follower.id);
  }

  return (
    <>
      <section className={`follower-page ${section}`}>
        <header className="follower-page-header">
          <div className="follower-page-context">
            <span>ระบบผู้ติดตาม</span>
            <h2>
              {section === "registry"
                ? "ทะเบียนและการจัดสรรผู้ติดตาม"
                : "พื้นที่และกติกาการสำรวจ"}
            </h2>
            <p>
              {section === "registry"
                ? "ดูสถานะ เจ้าของ ความสามารถ และพื้นที่เข้าถึงของผู้ติดตาม"
                : "กำหนดสถานที่ที่ผู้เล่นเลือกสำรวจ Tag ที่เกี่ยวข้อง และโอกาสสำเร็จพื้นฐาน"}
            </p>
          </div>
          <nav className="follower-section-tabs" aria-label="ส่วนจัดการผู้ติดตาม">
            <button
              type="button"
              className={section === "registry" ? "active" : ""}
              onClick={() => setSection("registry")}
            >
              <Users size={15} /> ทะเบียนผู้ติดตาม
            </button>
            <button
              type="button"
              className={section === "locations" ? "active" : ""}
              onClick={() => setSection("locations")}
            >
              <MapPin size={15} /> พื้นที่สำรวจ
            </button>
          </nav>
        </header>

        {section === "registry" && (
          <div className="follower-registry-controls">
            <div className="follower-filter-row">
              <label className="follower-status-filter">
                <span>สถานะผู้ติดตาม</span>
                <select
                  value={filter}
                  onChange={(event) => {
                    setFilter(event.target.value);
                    setSelected(null);
                  }}
                >
                  <option value="all">ทั้งหมด ({overview.total})</option>
                  <option value="available">พร้อมรับสมัคร ({overview.available})</option>
                  <option value="assigned">มีเจ้าของแล้ว ({overview.assigned})</option>
                  <option value="on_mission">กำลังสำรวจ ({overview.onMission})</option>
                  <option value="unavailable">ใช้งานไม่ได้ ({overview.unavailable})</option>
                  <option value="retired">คืนวังแล้ว ({overview.retired})</option>
                </select>
              </label>
              <label className="follower-status-filter">
                <span>ที่มา</span>
                <select
                  value={sourceFilter}
                  onChange={(event) => {
                    setSourceFilter(event.target.value);
                    setSelected(null);
                  }}
                >
                  <option value="all">ทุกที่มา</option>
                  <option value="shop">จากร้าน</option>
                  <option value="retinue">ประจำตำแหน่ง</option>
                  <option value="event">จากเหตุการณ์</option>
                </select>
              </label>
              <button
                type="button"
                className={`follower-insights-trigger ${showInsights ? "active" : ""}`}
                aria-expanded={showInsights}
                onClick={() => setShowInsights((current) => !current)}
              >
                <BrainCircuit size={15} />
                ดูภาพรวมความถนัดและพื้นที่
                <ChevronDown size={14} />
              </button>
            </div>
            {showInsights && (
              <div className="follower-insights">
                <div>
                  <span className="follower-insight-title">
                    <BrainCircuit size={15} /> สายความถนัดที่มี
                  </span>
                  <div>
                    {overview.talentGroups.length ? (
                      <div className="follower-talent-groups">
                        {overview.talentGroups.map((group) => (
                          <section className="follower-talent-cluster" key={group.id}>
                            <h4>
                              {group.label}
                              <span>{group.items.length}</span>
                            </h4>
                            <div>
                              {group.items.map((talent) => (
                                <span key={`${talent.key}-${talent.label}`}>
                                  {talent.label} <strong>{talent.count}</strong>
                                </span>
                              ))}
                            </div>
                          </section>
                        ))}
                      </div>
                    ) : (
                      <small>ยังไม่มีข้อมูลสกิล</small>
                    )}
                  </div>
                </div>
                <div>
                  <span className="follower-insight-title">
                    <MapPin size={15} /> พื้นที่ที่เข้าถึงได้
                  </span>
                  <div>
                    {overview.areas.length ? (
                      overview.areas.map(([area, count]) => (
                        <span key={area}>
                          {area} <strong>{count}</strong>
                        </span>
                      ))
                    ) : (
                      <small>เพิ่มพื้นที่ให้ผู้ติดตามเพื่อเตรียมระบบสำรวจ</small>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {section === "locations" ? (
          <FollowerLocationManager />
        ) : (
        <div className="follower-workspace">
        <aside className="follower-directory">
          <div className="follower-tools">
            <div className="follower-directory-title">
              <div>
                <h2>ทะเบียนผู้ติดตาม</h2>
                <span>{filteredFollowers.length} คน</span>
              </div>
              <button
                type="button"
                disabled={setupRequired}
                onClick={() => setShowCreate(true)}
              >
                <Plus size={14} /> เพิ่มผู้ติดตาม
              </button>
            </div>
            <div className="search-box">
              <Search size={17} />
              <input
                type="search"
                value={search}
                placeholder="ค้นหาชื่อ เจ้าของ หรือความถนัด"
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {setupRequired ? (
            <div className="follower-setup">
              <Users size={27} />
              <strong>ต้องเพิ่มตารางผู้ติดตามก่อน</strong>
              <span>รัน migration แล้วทะเบียนจริงจะปรากฏตรงนี้</span>
              <code>20260730_upgrade_follower_master.sql</code>
            </div>
          ) : (
            <>
              <FollowerList
                followers={followerPages.pageItems}
                selectedId={selected?.id}
                loading={loading}
                onSelect={setSelected}
              />
              <ListPagination
                currentPage={followerPages.currentPage}
                totalPages={followerPages.totalPages}
                onPageChange={(page) => {
                  followerPages.setPage(page);
                  setSelected(null);
                }}
                label="หน้าทะเบียนผู้ติดตาม"
              />
            </>
          )}
        </aside>

        <FollowerDetail
          follower={selected}
          busy={busy}
          onAssign={setAssigning}
          onEdit={setEditing}
          onRelease={handleRelease}
        />
        </div>
        )}
      </section>

      {showCreate && (
        <CreateFollowerModal
          onClose={() => setShowCreate(false)}
          onCreated={async (followerId) => {
            setShowCreate(false);
            await loadFollowers(followerId);
          }}
        />
      )}

      {assigning && (
        <AssignFollowerModal
          follower={assigning}
          onClose={() => setAssigning(null)}
          onAssigned={async () => {
            const followerId = assigning.id;
            setAssigning(null);
            await loadFollowers(followerId);
          }}
        />
      )}

      {editing && (
        <EditFollowerModal
          follower={editing}
          onClose={() => setEditing(null)}
          onSaved={async (followerId) => {
            setEditing(null);
            await loadFollowers(followerId);
          }}
        />
      )}
    </>
  );
}
