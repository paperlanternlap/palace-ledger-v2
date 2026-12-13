/**
 * โหลดงานที่ยังไม่ปิดทั้งหมด รวมกับงานที่ปิดแล้วล่าสุดตามจำนวนที่กำหนด
 * งานค้างเก่าจึงไม่หลุดหายเมื่อมีงานใหม่เข้ามามาก
 */
export async function loadOpenAndRecent(createQuery, openStatuses, closedLimit) {
  const [open, closed] = await Promise.all([
    createQuery().in("status", openStatuses).order("submitted_at", { ascending: false }),
    createQuery().not("status", "in", `(${openStatuses.join(",")})`)
      .order("submitted_at", { ascending: false }).limit(closedLimit),
  ]);
  const error = open.error || closed.error;
  if (error) return { data: null, error };
  const data = [...open.data, ...closed.data]
    .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));
  return { data, error: null };
}
