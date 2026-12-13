import { ChevronLeft } from "lucide-react";

/** รายการคู่กับรายละเอียด: ลูกตัวแรกคือรายการ ตัวถัดไปคือรายละเอียด */
export function SplitWorkspace({ className, view, onBack = view.close, children }) {
  return (
    <div className={className} data-detail={view.open}>
      <button type="button" className="detail-back" onClick={onBack}>
        <ChevronLeft size={18} /> กลับ
      </button>
      {children}
    </div>
  );
}
