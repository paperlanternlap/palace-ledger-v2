import { RefreshCw, TriangleAlert } from "lucide-react";

export function LoadError({ message, onRetry }) {
  return (
    <div className="load-error" role="alert">
      <TriangleAlert size={26} aria-hidden="true" />
      <strong>{message}</strong>
      <button type="button" onClick={() => onRetry()}><RefreshCw size={15} /> โหลดใหม่</button>
    </div>
  );
}
