import { useEffect, useRef, useState } from "react";
import { Home, Inbox, LayoutGrid, LogOut, X } from "lucide-react";
import { STAFF_NAV_GROUPS } from "../../config/staffNavigation";

const [WORK_GROUP, MANAGE_GROUP] = STAFF_NAV_GROUPS;
const SHEETS = {
  work: {
    label: "งานรอตรวจ",
    icon: Inbox,
    items: WORK_GROUP.items.filter((item) => item.id !== "dashboard"),
  },
  manage: { label: "จัดการ", icon: LayoutGrid, items: MANAGE_GROUP.items },
};

/** แถบล่างบนจอเล็ก: สามปุ่ม แต่ละหมวดเปิดเป็นแผ่นเลือกหน้า */
export function MobileNav({ activePage, onNavigate, onSignOut, loggingOut, staffName, workCounts = {} }) {
  const [openSheet, setOpenSheet] = useState(null);
  const dialogRef = useRef(null);
  const sheet = SHEETS[openSheet];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (openSheet && !dialog.open) dialog.showModal();
    if (!openSheet && dialog.open) dialog.close();
  }, [openSheet]);

  // หมุนจอหรือขยายหน้าต่างจนเป็นเมนูด้านข้างแล้ว แผ่นต้องไม่ค้าง
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 820px)");
    const handleChange = () => !narrow.matches && setOpenSheet(null);
    narrow.addEventListener("change", handleChange);
    return () => narrow.removeEventListener("change", handleChange);
  }, []);

  function go(page) {
    setOpenSheet(null);
    if (page === activePage) return;
    onNavigate(page);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <nav className="mobile-nav" aria-label="เมนูหลัก">
        <button
          type="button"
          className={`mobile-tab ${activePage === "dashboard" ? "active" : ""}`}
          aria-current={activePage === "dashboard" ? "page" : undefined}
          onClick={() => go("dashboard")}
        >
          <Home size={20} strokeWidth={1.8} />
          <span>ภาพรวม</span>
        </button>
        {Object.entries(SHEETS).map(([key, { label, icon: Icon, items }]) => {
          const waiting = items.reduce((sum, item) => sum + (workCounts[item.id] || 0), 0);
          return (
            <button
              key={key}
              type="button"
              className={`mobile-tab ${items.some((item) => item.id === activePage) ? "active" : ""}`}
              aria-haspopup="dialog"
              aria-expanded={openSheet === key}
              onClick={() => setOpenSheet(key)}
            >
              <Icon size={20} strokeWidth={1.8} />
              <span>{label}</span>
              {waiting > 0 && <small aria-label={`รอทีมงาน ${waiting} งาน`}>{waiting}</small>}
            </button>
          );
        })}
      </nav>

      <dialog
        ref={dialogRef}
        className="mobile-sheet"
        aria-label={sheet?.label}
        onClose={() => setOpenSheet(null)}
        onClick={(event) => event.target === event.currentTarget && setOpenSheet(null)}
      >
        {sheet && (
          <div className="mobile-sheet-body">
            <header>
              <h2>{sheet.label}</h2>
              <button type="button" aria-label="ปิดเมนู" onClick={() => setOpenSheet(null)}><X size={20} /></button>
            </header>
            <div className="mobile-sheet-grid">
              {sheet.items.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={activePage === id ? "active" : ""}
                  aria-current={activePage === id ? "page" : undefined}
                  onClick={() => go(id)}
                >
                  <Icon size={20} strokeWidth={1.8} />
                  <span>{label}</span>
                  {workCounts[id] > 0 && <small aria-label={`รอทีมงาน ${workCounts[id]} งาน`}>{workCounts[id]}</small>}
                </button>
              ))}
            </div>
            {openSheet === "manage" && (
              <footer>
                <span title={staffName}>{staffName}</span>
                <button type="button" onClick={onSignOut} disabled={loggingOut}>
                  <LogOut size={16} />
                  {loggingOut ? "กำลังออก..." : "ออกจากระบบ"}
                </button>
              </footer>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
