import { supabase } from "../../supabase";
import { ACTIVE_ACQUISITION_STATUSES } from "../acquisition-requests/acquisitionRequestConfig";
import { OPEN_ITEM_REQUEST_STATUSES } from "../item-requests/itemRequestFlow";
import { toWorkEntries } from "./workEntries";

// โหลดเฉพาะงานที่ยังไม่ปิดและเฉพาะช่องที่ใช้แสดง เพราะเรียกซ้ำทุก 2 นาที
const queries = {
  "rp-queue": () => supabase
    .from("rp_submissions")
    .select("id, status, submission_type, submitted_at, characters (character_name)")
    .in("status", ["pending", "revision"]),
  "item-requests": () => supabase
    .from("item_use_requests")
    .select(`
      id, status, request_type, item_reserved, staff_note, submitted_at,
      target_status, target_deadline, use_roll_percent, use_roll, use_roll_result,
      fate_required, fate_choice,
      requester:characters!item_use_requests_requester_character_id_fkey (id, character_name),
      target:characters!item_use_requests_target_character_id_fkey (id),
      item:items (name, severity, requires_roll)
    `)
    .in("status", OPEN_ITEM_REQUEST_STATUSES),
  "acquisition-requests": () => supabase
    .from("item_acquisition_requests")
    .select("id, status, quantity, submitted_at, character:characters (character_name), item:items (name)")
    .eq("auto_delivery", false)
    .in("status", ACTIVE_ACQUISITION_STATUSES),
  "exploration-missions": () => supabase
    .from("follower_explorations")
    .select("id, status, destination, time_of_day, started_at, character:characters (character_name), location:exploration_locations (short_name)")
    .eq("status", "exploring"),
};

/** คืนงานแยกตามหน้า และรายชื่อหน้าที่โหลดไม่สำเร็จ */
export async function getStaffWork() {
  const pages = Object.keys(queries);
  const results = await Promise.all(pages.map((page) => queries[page]()));
  const byPage = {};
  const failed = [];
  results.forEach(({ data, error }, index) => {
    if (error) failed.push(pages[index]);
    else byPage[pages[index]] = toWorkEntries(pages[index], data);
  });
  return { byPage, failed };
}
