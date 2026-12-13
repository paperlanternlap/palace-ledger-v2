import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Compass } from "lucide-react";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { scrollDetailTop, useDetailView } from "../../components/layout/useDetailView";
import { ListPagination } from "../../components/ui/ListPagination";
import { useListPagination } from "../../components/ui/useListPagination";
import { getMissionStory } from "../story/storyService";
import { MissionDetail } from "./MissionDetail";
import { missionLocationName } from "./followerLabels";
import {
  getExplorationDrops,
  getExplorationLocationNotes,
  getFollowerExplorations,
  getFollowerRewardItems,
  getFollowerTraitMap,
} from "./followerService";

const filters = [
  { id: "exploring", label: "รอตอบ" },
  { id: "completed", label: "ตอบแล้ว" },
  { id: "cancelled", label: "ยกเลิก" },
];
const statusLabels = { exploring: "รอตอบ", completed: "ตอบแล้ว", cancelled: "ยกเลิก" };
const emptyStory = { week: 1, beats: [], rooms: [] };

export function FollowerMissionQueue({ focus, onWorkChanged }) {
  const view = useDetailView(focus);
  const [missions, setMissions] = useState([]);
  const [filter, setFilter] = useState("exploring");
  const [selectedId, setSelectedId] = useState(focus?.id ?? null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [items, setItems] = useState([]);
  const [itemError, setItemError] = useState("");
  const [locationNotes, setLocationNotes] = useState({});
  const [drops, setDrops] = useState([]);
  const [traitMap, setTraitMap] = useState({ byKey: {}, byFollower: {} });
  const [story, setStory] = useState(emptyStory);

  const loadMissions = useCallback(async () => {
    const [missionResult, itemResult, noteResult, dropResult, traitResult, storyResult] = await Promise.all([
      getFollowerExplorations(),
      getFollowerRewardItems(),
      getExplorationLocationNotes(),
      getExplorationDrops(),
      getFollowerTraitMap(),
      getMissionStory(),
    ]);
    setLoading(false);
    if (missionResult.error) {
      setError("โหลดภารกิจไม่สำเร็จ ลองเปิดหน้านี้ใหม่");
      return false;
    }
    // ข้อมูลประกอบที่โหลดไม่ได้ต้องบอก ไม่อย่างนั้นทีมงานจะคิดว่าไม่มี
    const missing = [
      [noteResult.error, "โน้ตสถานที่"],
      [dropResult.error, "ตารางของที่เจอ"],
      [storyResult.error, "เนื้อเรื่อง"],
      [traitResult.error, "ความถนัดของผู้ติดตาม"],
    ].filter(([failed]) => failed).map(([, label]) => label);
    setError(missing.length ? `โหลด${missing.join(" และ")}ไม่สำเร็จ ลองเปิดหน้านี้ใหม่ก่อนตอบ` : "");
    setMissions(missionResult.data || []);
    setItems(itemResult.data || []);
    setItemError(itemResult.error ? "โหลดคลังของไม่สำเร็จ" : "");
    setLocationNotes(Object.fromEntries((noteResult.data || []).map((entry) => [entry.location_id, entry.note])));
    setDrops(dropResult.data || []);
    setTraitMap(traitResult);
    setStory(storyResult.error ? emptyStory : storyResult);
    return true;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadMissions, 0);
    return () => window.clearTimeout(timer);
  }, [loadMissions]);

  const visible = useMemo(() => {
    const matches = missions.filter((mission) => mission.status === filter);
    // งานค้างเรียงจากเก่าสุด
    return filter === "exploring"
      ? matches.sort((a, b) => new Date(a.started_at) - new Date(b.started_at)) : matches;
  }, [missions, filter]);
  const pages = useListPagination(visible, 8, filter, focus?.id);
  const selected = pages.pageItems.find((mission) => mission.id === selectedId) || pages.pageItems[0] || null;
  const waiting = missions.filter((mission) => mission.status === "exploring").length;

  async function handleResolved() {
    setSelectedId(null);
    onWorkChanged();
    scrollDetailTop();
    const loaded = await loadMissions();
    setMessage(loaded ? "บันทึกแล้ว" : "บันทึกแล้ว แต่โหลดรายการใหม่ไม่สำเร็จ เปิดหน้านี้ใหม่ก่อนทำต่อ");
  }

  return (
    <SplitWorkspace className="mission-workspace" view={view}>
      <aside className="mission-directory">
        <div className="request-turn-filter" role="group" aria-label="แสดงภารกิจ">
          {filters.map((entry) => (
            <button type="button" key={entry.id} aria-pressed={filter === entry.id}
              onClick={() => { setFilter(entry.id); setSelectedId(null); setMessage(""); }}>
              {entry.label} {entry.id === "exploring" && <b>{waiting}</b>}
            </button>
          ))}
        </div>
        {error && <p className="mission-roll-error" role="alert">{error}</p>}
        <div className="mission-list">
          {loading && <p>กำลังโหลดภารกิจ...</p>}
          {!loading && !visible.length && !(error && !missions.length) && (
            <div className="mission-empty">
              <CheckCircle2 size={25} />
              <strong>{filter === "exploring" ? "ไม่มีภารกิจค้าง" : "ยังไม่มีรายการ"}</strong>
            </div>
          )}
          {pages.pageItems.map((mission) => (
            <button type="button" key={mission.id} className={selected?.id === mission.id ? "selected" : ""}
              onClick={() => { setSelectedId(mission.id); setMessage(""); view.show(); }}>
              <Compass size={17} />
              <span>
                <strong>{mission.character?.character_name} ไป{missionLocationName(mission)}</strong>
                <small>
                  {mission.follower?.name ? `ส่ง ${mission.follower.name}` : "ไปด้วยตัวเอง"}
                  {mission.time_of_day === "night" && " ตอนกลางคืน"}
                </small>
              </span>
              <em className={mission.status}>{statusLabels[mission.status]}</em>
            </button>
          ))}
        </div>
        <ListPagination currentPage={pages.currentPage} totalPages={pages.totalPages} onPageChange={pages.setPage} label="หน้ารายการภารกิจสำรวจ" />
      </aside>
      <MissionDetail mission={selected} message={message} missions={missions} story={story} drops={drops}
        items={items} itemError={itemError} traitMap={traitMap}
        locationNote={selected && locationNotes[selected.location_id]} onResolved={handleResolved} />
    </SplitWorkspace>
  );
}
