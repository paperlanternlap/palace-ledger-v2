import { useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, ClipboardList, Compass, RefreshCw, ScrollText, ShoppingBasket } from "lucide-react";
import { ListPagination } from "../../components/ui/ListPagination";
import { useListPagination } from "../../components/ui/useListPagination";
import { getStaffPageTitle } from "../../config/staffNavigation";
import { entriesFor, waitingText } from "./workEntries";

const icons = {
  "rp-queue": ScrollText,
  "item-requests": ClipboardList,
  "acquisition-requests": ShoppingBasket,
  "exploration-missions": Compass,
};
const turns = [
  { id: "staff", label: "รอทีมงาน" },
  { id: "player", label: "รอผู้เล่น" },
];
const emptyText = {
  staff: "ไม่มีงานค้าง",
  player: "ไม่มีงานที่รอผู้เล่น",
};

export function StaffOverview({ work, onOpen }) {
  const [turn, setTurn] = useState("staff");
  const lists = useMemo(() => ({
    staff: entriesFor(work.entries, "staff"),
    player: entriesFor(work.entries, "player"),
  }), [work.entries]);
  const visible = lists[turn];
  const pages = useListPagination(visible, 10, turn);

  let summary = "กำลังโหลดงาน...";
  if (work.loaded) {
    summary = lists.staff.length
      ? `มี ${lists.staff.length} งานที่ทีมงานต้องทำ เรียงจากที่ค้างนานสุด`
      : "ตอนนี้ทีมงานไม่มีงานที่ต้องทำ";
  }
  if (work.failed.length && !lists.staff.length) summary = "ยังโหลดงานได้ไม่ครบ";

  return (
    <section className="staff-overview">
      <div className="overview-welcome">
        <div>
          <h2>งานวันนี้</h2>
          <p>{summary}</p>
        </div>
        <button type="button" onClick={work.refresh} disabled={work.loading}>
          <RefreshCw size={15} className={work.loading ? "spinning" : ""} />
          โหลดใหม่
        </button>
      </div>

      {work.failed.length > 0 && (
        <p className="overview-error" role="alert">
          โหลด{work.failed.map(getStaffPageTitle).join(" และ")}ไม่สำเร็จ รายการอาจไม่ครบ ลองกดโหลดใหม่
        </p>
      )}

      <div className="overview-work">
        <div className="request-turn-filter" role="group" aria-label="แสดงงาน">
          {turns.map(({ id, label }) => (
            <button type="button" key={id} aria-pressed={turn === id} onClick={() => setTurn(id)}>
              {label} {work.loaded && <b>{lists[id].length}</b>}
            </button>
          ))}
        </div>
        {work.loaded && !work.failed.length && !visible.length && (
          <div className="overview-empty">
            <CheckCircle2 size={26} />
            <strong>{emptyText[turn]}</strong>
          </div>
        )}
        <ul className="overview-list">
          {pages.pageItems.map((entry) => {
            const Icon = icons[entry.page];
            return (
              <li key={`${entry.page}-${entry.id}`}>
                <button type="button" onClick={() => onOpen(entry)}>
                  <Icon size={19} aria-hidden="true" />
                  <span className="overview-entry-copy">
                    <strong>{entry.title}</strong>
                    <small>{entry.detail}</small>
                  </span>
                  <span className={`item-request-status turn-${entry.turn}`}>{entry.label}</span>
                  <time dateTime={entry.since}>{waitingText(entry.since)}</time>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        <ListPagination currentPage={pages.currentPage} totalPages={pages.totalPages} onPageChange={pages.setPage} label="หน้ารายการงาน" />
      </div>
    </section>
  );
}
