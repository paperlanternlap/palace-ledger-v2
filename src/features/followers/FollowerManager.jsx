import { useEffect, useMemo, useState } from "react";
import {
  BrainCircuit,
  DoorOpen,
  MapPin,
  Pencil,
  Plus,
  Search,
  UserRoundCheck,
  Users,
} from "lucide-react";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { useDetailView } from "../../components/layout/useDetailView";
import {
  ListPagination,
} from "../../components/ui/ListPagination";
import { useListPagination } from "../../components/ui/useListPagination";
import { AssignFollowerModal, FollowerFormModal } from "./FollowerModal";
import {
  getFollowers,
  releaseFollower,
} from "./followerService";
import { FollowerLocationManager } from "./FollowerLocationManager";
import { FollowerTraitList } from "./FollowerTraitList";
import { slotLabels, sourceLabels, typeLabels } from "./followerLabels";

const statusLabels = {
  available: "พร้อมรับสมัคร",
  assigned: "มีเจ้าของแล้ว",
  on_mission: "ออกภารกิจ",
  unavailable: "ใช้งานไม่ได้",
  retired: "คืนวังแล้ว",
};

function TierBadge({ tier }) {
  if (!tier) return null;
  return <em className={`follower-tier tier-${tier.toLowerCase()}`}>{tier}</em>;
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

function FollowerDetail({ follower, busy, onAssign, onEdit, onRelease }) {
  if (!follower) {
    return (
      <section className="follower-detail follower-empty">
        <UserRoundCheck size={30} />
        <strong>เลือกผู้ติดตามเพื่อดูข้อมูล</strong>
        <span>เจ้าของ ประวัติ และความถนัดจะแสดงตรงนี้</span>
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
            <span>นับเป็น</span>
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
          {follower.strength && <p><b>จุดเด่น (ผู้เล่นไม่เห็น)</b> {follower.strength}</p>}
          {follower.weakness && <p><b>ข้อเสีย (ผู้เล่นไม่เห็น)</b> {follower.weakness}</p>}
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
            <FollowerTraitList traits={follower.traits} />
          </div>
        </div>
        {follower.access_areas?.length > 0 && (
          <div className="follower-tag-group">
            <div>
              <MapPin size={16} />
              <strong>ส่งได้เฉพาะ</strong>
            </div>
            <div>{follower.access_areas.map((area) => <span key={area}>{area}</span>)}</div>
          </div>
        )}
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
  const view = useDetailView();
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
        ...(follower.traits || []).map((trait) => trait.label),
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

    return {
      total: followers.length - statusCount("retired"),
      available: statusCount("available"),
      assigned: statusCount("assigned"),
      onMission: statusCount("on_mission"),
      unavailable: statusCount("unavailable"),
      retired: statusCount("retired"),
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
                ? "ดูเจ้าของ ประวัติ และความถนัดของผู้ติดตาม"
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
            </div>
          </div>
        )}

        {section === "locations" ? (
          <FollowerLocationManager />
        ) : (
        <SplitWorkspace className="follower-workspace" view={view}>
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
                onSelect={(follower) => { setSelected(follower); view.show(); }}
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
        </SplitWorkspace>
        )}
      </section>

      {showCreate && (
        <FollowerFormModal
          onClose={() => setShowCreate(false)}
          onSaved={async (followerId) => {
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
        <FollowerFormModal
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
