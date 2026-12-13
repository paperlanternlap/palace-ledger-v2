import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getStaffWork } from "./overviewService";

/** งานค้างทั้งหมดของทีมงาน ใช้ร่วมกันทั้งเลขข้างเมนูและหน้าภาพรวม */
export function useStaffWork(activePage) {
  const [work, setWork] = useState({ byPage: {}, failed: [], loaded: false });
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const call = ++latest.current;
    setLoading(true);
    const result = await getStaffWork();
    if (call !== latest.current) return;
    // หน้าที่โหลดไม่สำเร็จให้คงของเดิมไว้ ไม่ให้ดูเหมือนงานหมด
    setWork((current) => ({
      byPage: { ...current.byPage, ...result.byPage },
      failed: result.failed,
      loaded: true,
    }));
    setLoading(false);
  }, []);

  // โหลดใหม่เมื่อเปลี่ยนหน้า และทุก 2 นาที
  useEffect(() => {
    const first = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 120000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [activePage, refresh]);

  const entries = useMemo(() => Object.values(work.byPage).flat(), [work.byPage]);
  return { entries, failed: work.failed, loaded: work.loaded, loading, refresh };
}
