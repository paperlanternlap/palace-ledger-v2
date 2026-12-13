import { useMemo, useState } from "react";

/** startId: เปิดมาที่หน้าซึ่งมีรายการนี้อยู่ จนกว่าจะเปลี่ยนหน้าหรือตัวกรองเอง */
export function useListPagination(items, pageSize, resetKey = "", startId = null) {
  const [pagination, setPagination] = useState({
    page: null,
    key: resetKey,
  });
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const startPage = startId === null ? 1
    : Math.floor(Math.max(0, items.findIndex((item) => item.id === startId)) / pageSize) + 1;
  const requestedPage =
    pagination.key === resetKey ? pagination.page ?? startPage : 1;
  const currentPage = Math.min(requestedPage, totalPages);

  const pageItems = useMemo(
    () =>
      items.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      ),
    [currentPage, items, pageSize],
  );

  return {
    pageItems,
    currentPage,
    totalPages,
    setPage: (page) => setPagination({ page, key: resetKey }),
  };
}
