import { supabase } from "../../supabase";
import { loadOpenAndRecent } from "../../utils/loadOpenAndRecent";
import { OPEN_ITEM_REQUEST_STATUSES } from "./itemRequestFlow";

export function getItemUseRequests() {
  return loadOpenAndRecent(() => supabase
    .from("item_use_requests")
    .select(`
      id, status, quantity, request_type, actor_name, use_channel,
      desired_effect, details, role_url, secrecy_level, item_reserved,
      staff_note, submitted_at, access_method,
      target_status, target_notice, target_choice, target_deadline,
      bypass_taster, target_game_day, defense_roll, defense_result,
      use_roll_percent, use_roll, use_roll_result,
      fate_required, fate_choice,
      requester:characters!item_use_requests_requester_character_id_fkey (
        id,
        character_name,
        player_name,
        avatar_url
      ),
      target:characters!item_use_requests_target_character_id_fkey (
        id,
        character_name,
        player_name,
        avatar_url
      ),
      item:items (
        id,
        name,
        requires_roll,
        severity,
        food_poison,
        needle_detects,
        counter_items,
        counter_reduce_items,
        counter_follower_types,
        target_outcomes
      ),
      tasks:item_request_tasks (
        id,
        label,
        task_type,
        status,
        sort_order,
        completed_at
      )
    `), OPEN_ITEM_REQUEST_STATUSES, 100);
}

/** ของในคลัง ผู้ติดตาม และการตรวจอาหารของเป้าหมาย ใช้ดูว่ามีอะไรกันได้บ้าง */
export async function getTargetDefenseData(characterId, gameDay) {
  const [inventory, followers, guard] = await Promise.all([
    supabase.from("character_inventory").select("item_name, quantity").eq("character_id", characterId).gt("quantity", 0),
    supabase.from("follower_master").select("name, follower_type, active, retired_at")
      .eq("owner_character_id", characterId).is("retired_at", null),
    supabase.from("character_daily_guards").select("id").eq("character_id", characterId).eq("game_day", gameDay).limit(1),
  ]);
  return {
    data: { inventory: inventory.data || [], followers: followers.data || [], guarded: Boolean(guard.data?.length) },
    error: inventory.error || followers.error || guard.error,
  };
}

export async function getItemRequestFormOptions() {
  const [characters, items, inventory] = await Promise.all([
    supabase
      .from("characters")
      .select("id, character_name, player_name")
      .order("character_name"),
    supabase
      .from("items")
      .select("id, name, requires_target, default_channel, active")
      .eq("active", true)
      .order("name"),
    supabase
      .from("character_inventory")
      .select("character_id, item_name, quantity")
      .gt("quantity", 0),
  ]);

  return { characters, items, inventory };
}

export function createStaffItemUseRequest(values) {
  return supabase.rpc("create_staff_item_use_request", {
    p_requester_character_id: values.requesterCharacterId,
    p_item_id: values.itemId,
    p_quantity: values.quantity,
    p_request_type: values.requestType,
    p_target_character_id: values.targetCharacterId || null,
    p_actor_name: values.actorName || null,
    p_use_channel: values.useChannel || null,
    p_desired_effect: values.desiredEffect,
    p_details: values.details || null,
    p_role_url: values.roleUrl || null,
    p_secrecy_level: values.secrecyLevel,
  });
}

export function setItemRequestTaskStatus(taskId, status) {
  return supabase.rpc("set_item_request_task_status", {
    p_task_id: taskId,
    p_status: status,
  });
}

export function reviewItemUseRequest(requestId, status, staffNote) {
  return supabase.rpc("review_item_use_request", {
    p_request_id: requestId,
    p_status: status,
    p_staff_note: staffNote || null,
  });
}

export function sendItemTargetNotice(requestId, notice, hours) {
  return supabase.rpc("send_item_target_notice", {
    p_request_id: requestId,
    p_notice: notice,
    p_hours: hours,
  });
}

export function setBypassTaster(requestId, bypass) {
  return supabase.rpc("set_item_request_bypass_taster", {
    p_request_id: requestId,
    p_bypass: bypass,
  });
}

export function setItemUseRoll(requestId, percent) {
  return supabase.rpc("set_item_use_roll", { p_request_id: requestId, p_percent: percent });
}
