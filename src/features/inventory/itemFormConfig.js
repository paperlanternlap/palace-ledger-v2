export const ITEM_CATEGORIES = [
  { value: "general", label: "ของใช้ทั่วไป" },
  { value: "favor", label: "เพิ่มโปรดปราน" },
  { value: "medicine", label: "ยาและการรักษา" },
  { value: "secret", label: "แผนลับ / ใส่ร้าย" },
  { value: "access", label: "เปิดพื้นที่หรืออีเวนต์" },
  { value: "defense", label: "ป้องกัน" },
  { value: "story", label: "ไอเท็มเนื้อเรื่อง" },
];

export const ACQUISITION_TYPES = [
  { value: "palace_stock", label: "เบิกจากคลังในวัง" },
  { value: "external_legal", label: "สั่งจัดหาจากนอกวัง" },
  { value: "restricted", label: "ติดต่อซื้อจาก NPC" },
  { value: "story_only", label: "ได้รับจากเนื้อเรื่องเท่านั้น" },
];

function normalizeItemTasks(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks
    .map((task) =>
      typeof task === "string"
        ? { label: task, type: "staff_action" }
        : { label: task?.label || "", type: task?.type || "staff_action" },
    )
    .filter((task) => task.label);
}

export const SEVERITY_LABELS = ["ป้องกันตัว", "เบา", "กลาง", "หนัก"];
export const RELATIONSHIP_LABELS = ["รู้จัก", "คุ้นเคย", "ไว้ใจ", "สนิท"];

// รวมสวิตช์เดิม 3 ตัว (active, shop_available, catalog_visibility) เป็นช่องเดียว
export const AVAILABILITY_OPTIONS = [
  { value: "open", label: "เปิดให้แลก" },
  { value: "locked", label: "เห็น แต่ต้องปลดล็อกก่อน" },
  { value: "hidden", label: "ซ่อน ทีมงานมอบเอง" },
  { value: "off", label: "ปิดใช้งาน" },
];

function availabilityOf(item) {
  if (item.active === false) return "off";
  if (item.catalog_visibility === "locked") return "locked";
  return item.shop_available && item.catalog_visibility !== "staff_only" ? "open" : "hidden";
}

export function itemToForm(item) {
  const entry = item || {};
  return {
    name: entry.name || "",
    description: entry.description || "",
    useCategory: entry.use_category || "general",
    cost: entry.cost || 0,
    priceCurrency: entry.price_currency || "rp",
    availability: availabilityOf(entry),
    acquisitionType: entry.acquisition_type || "palace_stock",
    fulfillmentType: entry.fulfillment_type || "inventory",
    acquisitionChannelId: entry.acquisition_channel_id || "",
    minRelationship: entry.min_relationship || 0,
    acquisitionRiskLevel: entry.acquisition_risk_level || 1,
    acquisitionRequiresRoll: Boolean(entry.acquisition_requires_roll),
    acquisitionSuccessPercent: entry.acquisition_success_percent || 70,
    fulfillmentDaysMin: entry.fulfillment_days_min || 0,
    fulfillmentDaysMax: entry.fulfillment_days_max ?? 1,
    autoFulfill: entry.auto_fulfill !== false,
    minimumFavor: entry.minimum_favor || 0,
    openWeek: entry.open_week ?? "",
    closeWeek: entry.close_week ?? "",
    allowedRankGroups: entry.allowed_rank_groups || [],
    severity: entry.severity ?? "",
    defaultChannel: entry.default_channel || "",
    requiresTarget: Boolean(entry.requires_target),
    requiresRoll: Boolean(entry.requires_roll),
    requiresAccess: Boolean(entry.requires_access),
    reusable: Boolean(entry.reusable),
    targetOutcomes: (entry.target_outcomes || []).join("\n"),
    counterItems: entry.counter_items || [],
    counterReduceItems: entry.counter_reduce_items || [],
    counterHint: entry.counter_hint || "",
    isLimited: Boolean(entry.is_limited),
    stockQuantity: entry.stock_quantity || 0,
    lowStockThreshold: entry.low_stock_threshold ?? 1,
    tasks: normalizeItemTasks(entry.action_template),
  };
}

export function applyAcquisitionType(form, type) {
  const next = { ...form, acquisitionType: type, acquisitionRequiresRoll: type === "restricted" };
  if (type === "palace_stock") next.autoFulfill = true;
  if (type === "story_only" && form.availability !== "off") next.availability = "hidden";
  return next;
}

const number = (value) => Math.max(0, Number(value) || 0);
const listOrNull = (list) => (list.length ? list : null);

// แปลงฟอร์มเป็นแถวในตาราง items
export function formToItemRow(form, item) {
  const daysMin = number(form.fulfillmentDaysMin);
  const row = {
    name: form.name.trim(),
    description: form.description.trim() || null,
    use_category: form.useCategory,
    cost: number(form.cost),
    price_currency: form.priceCurrency,
    active: form.availability !== "off",
    acquisition_type: form.acquisitionType,
    fulfillment_type: form.fulfillmentType,
    acquisition_channel_id: Number(form.acquisitionChannelId) || null,
    min_relationship: form.minRelationship,
    acquisition_risk_level: form.acquisitionRiskLevel,
    acquisition_requires_roll: form.acquisitionRequiresRoll,
    acquisition_success_percent: Math.min(95, Math.max(5, Number(form.acquisitionSuccessPercent) || 70)),
    fulfillment_days_min: daysMin,
    fulfillment_days_max: Math.max(daysMin, number(form.fulfillmentDaysMax)),
    auto_fulfill: form.autoFulfill,
    minimum_favor: number(form.minimumFavor),
    open_week: Number(form.openWeek) || null,
    close_week: Number(form.closeWeek) || null,
    allowed_rank_groups: listOrNull(form.allowedRankGroups),
    severity: form.severity === "" ? null : Number(form.severity),
    default_channel: form.defaultChannel.trim() || null,
    requires_target: form.requiresTarget,
    requires_roll: form.requiresRoll,
    requires_access: form.requiresAccess,
    reusable: form.reusable,
    target_outcomes: listOrNull(form.targetOutcomes.split("\n").map((line) => line.trim()).filter(Boolean)),
    counter_items: listOrNull(form.counterItems),
    counter_reduce_items: listOrNull(form.counterReduceItems),
    counter_hint: form.counterHint.trim() || null,
    is_limited: form.isLimited,
    low_stock_threshold: number(form.lowStockThreshold),
    action_template: form.tasks
      .map((task) => ({ ...task, label: task.label.trim() }))
      .filter((task) => task.label),
  };
  if (form.availability !== "off") {
    row.shop_available = form.availability !== "hidden";
    row.catalog_visibility = { open: "public", locked: "locked", hidden: "staff_only" }[form.availability];
  } else if (!item) {
    row.shop_available = false;
    row.catalog_visibility = "staff_only";
  }
  // ของที่จำกัดจำนวนอยู่แล้ว แก้จำนวนผ่าน "ปรับสต็อก" เท่านั้น เพื่อให้มีประวัติ
  if (form.isLimited && !item?.is_limited) row.stock_quantity = number(form.stockQuantity);
  return row;
}
