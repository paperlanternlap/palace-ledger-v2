import { useEffect, useLayoutEffect, useRef, useState } from "react";

// ต้องตรงกับ @media ใน styles/split.css
const isNarrow = () => window.matchMedia("(max-width: 920px)").matches;

/** งานที่ทำเสร็จแล้วเปลี่ยนเป็นงานถัดไป ต้องเริ่มอ่านจากบนสุด */
export function scrollDetailTop() {
  if (isNarrow()) window.scrollTo(0, 0);
}

/**
 * จอเล็กแสดงทีละหน้า: รายการ หรือรายละเอียดเต็มจอ
 * ปุ่มย้อนกลับของโทรศัพท์จะพากลับไปที่รายการ ไม่ออกจากแอป
 */
export function useDetailView(startOpen = false) {
  const [open, setOpen] = useState(Boolean(startOpen));
  const listScroll = useRef(0);

  useLayoutEffect(() => {
    if (isNarrow()) window.scrollTo(0, open ? 0 : listScroll.current);
  }, [open]);

  useEffect(() => {
    if (!open || !isNarrow()) return undefined;
    let pushed = false;
    const handleBack = () => {
      pushed = false;
      setOpen(false);
    };
    const timer = window.setTimeout(() => {
      window.history.scrollRestoration = "manual";
      window.history.pushState({ staffDetail: true }, "");
      pushed = true;
      window.addEventListener("popstate", handleBack);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", handleBack);
      if (pushed) window.history.back();
    };
  }, [open]);

  return {
    open,
    show() {
      if (!open) listScroll.current = window.scrollY;
      setOpen(true);
    },
    close: () => setOpen(false),
  };
}
