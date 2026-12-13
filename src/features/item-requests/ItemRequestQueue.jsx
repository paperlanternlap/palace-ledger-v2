import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, EyeOff, PackageCheck, Plus, RefreshCw, Search } from "lucide-react";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { scrollDetailTop, useDetailView } from "../../components/layout/useDetailView";
import { ListPagination } from "../../components/ui/ListPagination";
import { useListPagination } from "../../components/ui/useListPagination";
import { waitingText } from "../overview/workEntries";
import { CreateItemRequestModal } from "./CreateItemRequestModal";
import { RequestDetail } from "./RequestDetail";
import { compareRequests, getRequestFlow } from "./itemRequestFlow";
import { getItemUseRequests } from "./itemRequestService";

const PAGE_SIZE = 8;
const filters = [
  { id: "staff", label: "ทีมงานต้องทำ" },
  { id: "player", label: "รอผู้เล่น" },
  { id: "closed", label: "ปิดแล้ว" },
];
const emptyText = {
  staff: ["ไม่มีงานค้าง", "คำร้องใหม่จะขึ้นที่นี่"],
  player: ["ไม่มีคำร้องที่รอผู้เล่น", "คำร้องที่ส่งให้ทอยหรือตอบจะขึ้นที่นี่"],
  closed: ["ยังไม่มีคำร้องที่ปิดแล้ว", ""],
};

function matchesKeyword(request, keyword) {
  return [
    request.requester?.character_name,
    request.requester?.player_name,
    request.target?.character_name,
    request.item?.name,
    request.desired_effect,
  ].filter(Boolean).join(" ").toLocaleLowerCase("th").includes(keyword);
}

function RequestRow({ request, flow, selected, onSelect }) {
  return (
    <button type="button" className={`item-request-row ${selected ? "selected" : ""}`} onClick={onSelect}>
      <div className="request-row-icon">
        {request.requester?.avatar_url
          ? <img src={request.requester.avatar_url} alt="" loading="lazy" decoding="async" />
          : <PackageCheck size={19} />}
      </div>
      <span className="request-row-copy">
        <span>
          <strong>{request.requester?.character_name || "ไม่พบตัวละคร"}</strong>
          {request.secrecy_level !== "normal" && <EyeOff size={12} aria-label="คำร้องลับ" />}
        </span>
        <small>{request.item?.name || "ไม่พบไอเท็ม"} ×{request.quantity}</small>
        <small>{request.desired_effect}</small>
      </span>
      <span className="request-row-meta">
        <span className={`item-request-status turn-${flow.turn}`}>{flow.label}</span>
        {flow.turn !== "closed" && <small>{waitingText(request.submitted_at)}</small>}
      </span>
    </button>
  );
}

export function ItemRequestQueue({ focus, onWorkChanged }) {
  const view = useDetailView(focus);
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState(focus?.id ?? null);
  const [filter, setFilter] = useState(focus?.filter || "staff");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const loadRequests = useCallback(async () => {
    const { data, error } = await getItemUseRequests();
    setLoading(false);
    setLoadError(error ? "โหลดคำร้องไม่สำเร็จ ลองกดโหลดใหม่" : "");
    if (error) return null;
    setRequests(data || []);
    return data || [];
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadRequests, 0);
    return () => window.clearTimeout(timer);
  }, [loadRequests]);

  const entries = useMemo(
    () => requests.map((request) => ({ id: request.id, request, flow: getRequestFlow(request) })),
    [requests],
  );
  const visible = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("th");
    const matches = entries.filter(({ request, flow }) => flow.turn === filter && matchesKeyword(request, keyword));
    // งานค้างเรียงจากเก่าสุด ส่วนที่ปิดแล้วเรียงจากใหม่สุดตามที่โหลดมา
    return filter === "closed" ? matches : matches.sort((a, b) => compareRequests(a.request, b.request));
  }, [entries, filter, search]);
  const pages = useListPagination(visible, PAGE_SIZE, `${filter}|${search}`, focus?.id);
  const selected = requests.find((request) => request.id === selectedId) || null;
  const countOf = (turn) => entries.filter(({ flow }) => flow.turn === turn).length;

  function select(requestId) {
    setSelectedId(requestId);
    setMessage("");
    view.show();
  }

  async function handleChanged(requestId, text) {
    onWorkChanged();
    const data = await loadRequests();
    if (!data) {
      setMessage("บันทึกแล้ว แต่โหลดรายการใหม่ไม่สำเร็จ กดโหลดใหม่ก่อนทำต่อ");
      return;
    }
    if (!text) return;
    const updated = data.find((request) => request.id === requestId);
    if (updated && getRequestFlow(updated).turn !== "closed") {
      setMessage(text);
      scrollDetailTop();
      return;
    }
    const next = data.filter((request) => getRequestFlow(request).turn === "staff").sort(compareRequests)[0];
    setFilter("staff");
    setSearch("");
    setSelectedId(next?.id ?? null);
    scrollDetailTop();
    setMessage(`${text} ${next ? "นี่คือคำร้องถัดไป" : "ไม่มีงานค้างแล้ว"}`);
  }

  return (
    <>
      <SplitWorkspace className="item-request-workspace" view={view}>
        <aside className="item-request-directory">
          <div className="item-request-tools">
            <div className="request-directory-heading">
              <button type="button" onClick={loadRequests}><RefreshCw size={13} /> โหลดใหม่</button>
              <button type="button" onClick={() => setShowCreate(true)}><Plus size={14} /> เพิ่มคำร้อง</button>
            </div>
            <div className="request-turn-filter" role="group" aria-label="แสดงคำร้อง">
              {filters.map((entry) => (
                <button type="button" key={entry.id} aria-pressed={filter === entry.id} onClick={() => setFilter(entry.id)}>
                  {entry.label} {entry.id !== "closed" && <b>{countOf(entry.id)}</b>}
                </button>
              ))}
            </div>
            <div className="search-box">
              <Search size={17} />
              <input type="search" value={search} placeholder="ค้นหาตัวละครหรือไอเท็ม" onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
          {loadError && <p className="request-message" role="alert">{loadError}</p>}
          {loading && <p className="request-message">กำลังโหลดคำร้อง...</p>}
          {!loading && !loadError && !visible.length && (
            <div className="request-empty">
              <ClipboardList size={26} />
              <strong>{search ? "ไม่พบคำร้องที่ค้นหา" : emptyText[filter][0]}</strong>
              {!search && <span>{emptyText[filter][1]}</span>}
            </div>
          )}
          <div className="item-request-list">
            {pages.pageItems.map(({ request, flow }) => (
              <RequestRow key={request.id} request={request} flow={flow} selected={selectedId === request.id} onSelect={() => select(request.id)} />
            ))}
          </div>
          <ListPagination currentPage={pages.currentPage} totalPages={pages.totalPages} onPageChange={pages.setPage} label="หน้ารายการคำร้อง" />
        </aside>
        <RequestDetail key={selected?.id || "empty"} request={selected} message={message} onChanged={handleChanged} />
      </SplitWorkspace>
      {showCreate && (
        <CreateItemRequestModal
          onClose={() => setShowCreate(false)}
          onCreated={async (requestId) => {
            setShowCreate(false);
            setFilter("staff");
            onWorkChanged();
            await loadRequests();
            select(requestId);
          }}
        />
      )}
    </>
  );
}
