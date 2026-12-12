import { supabase } from "../../supabase";

export function getCatalogItems() {
  return supabase
    .from("items")
    .select("*, acquisition_channel:acquisition_channels(id, npc_name, npc_role, risk_level)")
    .order("active", { ascending: false })
    .order("name", { ascending: true });
}

export function getAcquisitionChannels() {
  return supabase
    .from("acquisition_channels")
    .select("*")
    .eq("active", true)
    .order("npc_name", { ascending: true });
}

export function adjustItemStock(itemId, quantityChange, note) {
  return supabase.rpc("adjust_item_stock", {
    p_item_id: itemId,
    p_quantity_change: quantityChange,
    p_note: note || null,
  });
}

export function deleteCatalogItem(itemId) {
  return supabase.rpc("delete_catalog_item", {
    p_item_id: itemId,
  });
}

// แก้ของเดิมต้องผ่าน RPC ก่อน เพราะคลังของผู้เล่นอ้างไอเท็มด้วยชื่อ
async function updateExistingItem(item, row) {
  const details = await supabase.rpc("update_catalog_item_details", {
    p_item_id: item.id,
    p_name: row.name,
    p_description: row.description,
    p_cost: row.cost,
    p_use_category: row.use_category,
    p_default_channel: row.default_channel,
    p_requires_target: row.requires_target,
    p_requires_roll: row.requires_roll,
    p_action_template: row.action_template,
    p_active: row.active,
  });
  if (details.error) return details;
  return supabase.from("items").update(row).eq("id", item.id).select("id").single();
}

// ของชิ้นอื่นที่อ้างชื่อเดิมเป็นตัวป้องกัน ต้องเปลี่ยนตาม ไม่งั้นจะกันไม่ได้
async function renameInCounters(items, oldName, newName) {
  for (const entry of items) {
    const changes = {};
    for (const field of ["counter_items", "counter_reduce_items"]) {
      if (entry[field]?.includes(oldName)) {
        changes[field] = entry[field].map((name) => (name === oldName ? newName : name));
      }
    }
    if (!Object.keys(changes).length) continue;
    const result = await supabase.from("items").update(changes).eq("id", entry.id);
    if (result.error) return result;
  }
  return { error: null };
}

// note เป็น null = ไม่แตะโน้ตทีมงาน
export async function saveCatalogItem({ item, row, note, items }) {
  const saved = item
    ? await updateExistingItem(item, row)
    : await supabase.from("items").insert(row).select("id").single();
  if (saved.error) return saved;

  if (item && item.name !== row.name) {
    const renamed = await renameInCounters(
      items.filter((entry) => entry.id !== item.id), item.name, row.name,
    );
    if (renamed.error) return renamed;
  }
  if (note === null || (!item && !note)) return saved;
  const noteResult = await saveItemGmNote(saved.data.id, note);
  // สร้างใหม่แล้วโน้ตพลาด ห้ามบอกว่าสร้างไม่สำเร็จ เพราะจะกดสร้างซ้ำ
  if (noteResult.error && !item) {
    window.alert("สร้างไอเท็มแล้ว แต่บันทึกโน้ตทีมงานไม่สำเร็จ เปิดไอเท็มแล้วใส่โน้ตอีกครั้ง");
    return saved;
  }
  return noteResult.error ? noteResult : saved;
}

export function getItemGmNote(itemId) {
  return supabase.from("item_gm_notes").select("note").eq("item_id", itemId).maybeSingle();
}

function saveItemGmNote(itemId, note) {
  return supabase
    .from("item_gm_notes")
    .upsert({ item_id: itemId, note, updated_at: new Date().toISOString() });
}
