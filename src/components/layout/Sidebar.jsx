import {
  LogOut,
} from "lucide-react";
import { STAFF_NAV_GROUPS } from "../../config/staffNavigation";

export function Sidebar({
  activePage,
  onNavigate,
  onSignOut,
  loggingOut,
  staffName,
  workCounts = {},
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" lang="zh">红墙秘史</div>
        <p>ทีมงาน</p>
      </div>

      <nav className="nav-list" aria-label="เมนูหลัก">
        {STAFF_NAV_GROUPS.map((group) => (
          <div className="nav-group" key={group.label}>
            <p className="nav-group-label">{group.label}</p>
            {group.items.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`nav-item ${activePage === id ? "active" : ""}`}
                aria-current={activePage === id ? "page" : undefined}
                onClick={() => onNavigate(id)}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
                {workCounts[id] > 0 && (
                  <small aria-label={`งานค้าง ${workCounts[id]} รายการ`}>{workCounts[id]}</small>
                )}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-foot">
        <div className="sidebar-staff">
          <span>เข้าสู่ระบบในชื่อ</span>
          <strong className="sidebar-staff-name" title={staffName}>{staffName}</strong>
        </div>
        <button type="button" onClick={onSignOut} disabled={loggingOut}>
          <LogOut size={16} />
          <span>{loggingOut ? "กำลังออก..." : "ออกจากระบบ"}</span>
        </button>
      </div>
    </aside>
  );
}
