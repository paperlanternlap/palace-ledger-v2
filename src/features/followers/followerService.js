import { supabase } from "../../supabase";

export async function getFollowers() {
  let [followers, characters] = await Promise.all([
    supabase
      .from("follower_master")
      .select(
        "*, talents:follower_talents(*), bonuses:follower_location_bonuses(bonus_percent, location:exploration_locations(id, name, short_name, map_label))",
      )
      .order("name", { ascending: true }),
    supabase
      .from("characters")
      .select("id, character_name, player_name, avatar_url"),
  ]);

  if (followers.error?.message?.includes("follower_location_bonuses")) {
    followers = await supabase
      .from("follower_master")
      .select("*, talents:follower_talents(*)")
      .order("name", { ascending: true });
  }

  if (
    followers.error &&
    (followers.error.message?.includes("follower_talents") ||
      followers.error.code === "PGRST200")
  ) {
    followers = await supabase
      .from("follower_master")
      .select("*")
      .order("name", { ascending: true });
  }

  if (followers.error) return followers;
  const traitMap = await getFollowerTraitMap();
  if (characters.error) return characters;

  const characterMap = new Map(
    (characters.data || []).map((character) => [
      String(character.id),
      character,
    ]),
  );

  return {
    data: (followers.data || []).map((follower) => {
      const normalizedStatus = (follower.status || "idle").trim();
      const owner = follower.owner_character_id
        ? characterMap.get(String(follower.owner_character_id)) || null
        : null;
      const viewStatus = follower.retired_at
        ? "retired"
        : !follower.active
        ? "unavailable"
        : normalizedStatus !== "idle"
          ? "on_mission"
          : owner
            ? "assigned"
            : "available";
      return {
        ...follower,
        status: normalizedStatus,
        owner,
        view_status: viewStatus,
        traits: traitMap.byFollower[follower.id] || [],
      };
    }),
    error: null,
  };
}

// เพิ่ม (followerId ว่าง) หรือแก้ผู้ติดตาม พร้อมความถนัดในครั้งเดียว
export function saveFollowerProfile(followerId, values, traitKeys) {
  return supabase.rpc("save_follower_profile", {
    p_follower_id: followerId || null,
    p_values: values,
    p_trait_keys: traitKeys,
  });
}

export function getFollowerTraitCatalog() {
  return supabase.from("follower_trait_catalog").select("*").order("sort_order");
}

export async function getAllExplorationLocations() {
  const [locations, notes, secrets] = await Promise.all([
    supabase.from("exploration_locations").select("*").order("sort_order", { ascending: true }),
    supabase.from("exploration_location_notes").select("location_id,note"),
    supabase.from("character_secret_locations").select("location_id,character_id"),
  ]);
  const error = locations.error || notes.error || secrets.error;
  if (error) return { data: [], error };
  const noteById = new Map(notes.data.map((entry) => [entry.location_id, entry.note]));
  return {
    data: locations.data.map((entry) => ({
      ...entry,
      admin_note: noteById.get(entry.id) || "",
      secret_character_ids: secrets.data
        .filter((row) => row.location_id === entry.id)
        .map((row) => row.character_id),
    })),
    error: null,
  };
}

// แก้เฉพาะคนที่เพิ่มหรือเอาออก คนที่ถูกจับแล้วทางปิดระหว่างนี้จะไม่ถูกเปิดคืน
export async function saveSecretLocationAccess(locationId, previousIds, nextIds) {
  const added = nextIds.filter((id) => !previousIds.includes(id));
  const removed = previousIds.filter((id) => !nextIds.includes(id));
  if (removed.length) {
    const result = await supabase.from("character_secret_locations")
      .delete().eq("location_id", locationId).in("character_id", removed);
    if (result.error) return result;
  }
  if (added.length) {
    return supabase.from("character_secret_locations").upsert(
      added.map((id) => ({ character_id: id, location_id: locationId })),
      { onConflict: "character_id,location_id", ignoreDuplicates: true },
    );
  }
  return { error: null };
}

export function saveExplorationLocationNote(locationId, note) {
  return supabase.from("exploration_location_notes").upsert({
    location_id: locationId,
    note,
    updated_at: new Date().toISOString(),
  }, { onConflict: "location_id" });
}

export function saveExplorationLocation(locationId, form) {
  const row = {
    code: form.code,
    zone_number: form.zoneNumber,
    sort_order: form.sortOrder,
    name: form.name.trim(),
    short_name: form.shortName.trim(),
    category: form.category.trim(),
    summary: form.summary.trim() || null,
    tags: form.tags,
    base_success_percent: form.baseSuccessPercent,
    active: form.active,
    map_label: form.mapLabel || null,
    night_kind: form.nightKind,
    self_character_ids: form.selfCharacterIds,
    updated_at: new Date().toISOString(),
  };
  const query = locationId
    ? supabase.from("exploration_locations").update(row).eq("id", locationId)
    : supabase.from("exploration_locations").insert(row);
  return query.select().single();
}

export function getCharactersForFollowerAssignment() {
  return supabase
    .from("characters")
    .select("id, character_name, player_name")
    .order("character_name", { ascending: true });
}

export function assignFollower(followerId, characterId) {
  return supabase.rpc("assign_follower_to_character", {
    p_follower_id: followerId,
    p_character_id: characterId,
  });
}

export function releaseFollower(followerId) {
  return supabase.rpc("release_follower", {
    p_follower_id: followerId,
  });
}

export async function getFollowerExplorations() {
  let result = await supabase
    .from("follower_explorations")
    .select(`
      *,
      follower:follower_master (name),
      character:characters (character_name, player_name),
      location:exploration_locations (code, short_name, name, category, tags, base_success_percent, night_kind),
      reward:items (name)
    `)
    .order("status", { ascending: false })
    .order("started_at", { ascending: false });

  if (
    result.error &&
    (result.error.message?.includes("exploration_locations") ||
      result.error.code === "PGRST200")
  ) {
    result = await supabase
      .from("follower_explorations")
      .select(`
        *,
        follower:follower_master (name),
        character:characters (character_name, player_name),
        reward:items (name)
      `)
      .order("status", { ascending: false })
      .order("started_at", { ascending: false });
  }
  return result;
}

export function getFollowerRewardItems() {
  return supabase
    .from("items")
    .select("id, name, is_limited, stock_quantity")
    .eq("active", true)
    .order("name", { ascending: true });
}

export function getExplorationLocationNotes() {
  return supabase.from("exploration_location_notes").select("location_id,note");
}

export function resolveFollowerExploration({
  missionId,
  resultSummary,
  resultDetails,
  rewardItemId,
  rewardQuantity,
}) {
  return supabase.rpc("resolve_follower_exploration", {
    p_mission_id: missionId,
    p_result_summary: resultSummary,
    p_result_details: resultDetails || null,
    p_reward_item_id: rewardItemId || null,
    p_reward_quantity: rewardItemId ? rewardQuantity : 0,
  });
}

export function cancelFollowerExploration(missionId, reason) {
  return supabase.rpc("cancel_follower_exploration", {
    p_mission_id: missionId,
    p_reason: reason || null,
  });
}

export function getExplorationDrops(locationId) {
  let query = supabase
    .from("exploration_drops")
    .select("id, location_id, roll_min, roll_max, item_id, quantity, news, time_of_day, item:items(name)")
    .order("roll_min");
  if (locationId) query = query.eq("location_id", locationId);
  return query;
}

export function saveExplorationDrop(drop) {
  const values = {
    location_id: drop.location_id,
    roll_min: Number(drop.roll_min),
    roll_max: Number(drop.roll_max),
    item_id: drop.item_id ? Number(drop.item_id) : null,
    quantity: Number(drop.quantity) || 1,
    news: drop.news?.trim() || null,
    time_of_day: drop.time_of_day || "any",
  };
  return drop.id
    ? supabase.from("exploration_drops").update(values).eq("id", drop.id).select().single()
    : supabase.from("exploration_drops").insert(values).select().single();
}

export function deleteExplorationDrop(id) {
  return supabase.from("exploration_drops").delete().eq("id", id);
}

export function findDropForRoll(drops, locationId, roll, timeOfDay = "day") {
  if (roll == null) return null;
  return drops.find((drop) => drop.location_id === locationId
    && ["any", timeOfDay].includes(drop.time_of_day || "any")
    && roll >= drop.roll_min && roll <= drop.roll_max) || null;
}

// ทักษะและข้อเสีย: โหลดแยก ถ้ายังไม่ได้รัน SQL จะได้แผนที่ว่างโดยไม่พังหน้าอื่น
export async function getFollowerTraitMap() {
  const [catalog, traits] = await Promise.all([
    supabase.from("follower_trait_catalog").select("*").order("sort_order"),
    supabase.from("follower_traits").select("follower_id, trait_key"),
  ]);
  const byKey = Object.fromEntries((catalog.data || []).map((entry) => [entry.key, entry]));
  const byFollower = {};
  for (const row of traits.data || []) {
    const entry = byKey[row.trait_key];
    if (!entry) continue;
    (byFollower[row.follower_id] ||= []).push(entry);
  }
  for (const list of Object.values(byFollower)) list.sort((a, b) => a.sort_order - b.sort_order);
  return { byKey, byFollower, error: catalog.error || traits.error };
}

export const flawEffectLabels = {
  news_only: "ได้แค่ข่าว ไม่ได้ของ",
  item_lost: "ของหาย/ถูกยึด ได้แค่ข่าว",
  news_leak: "ได้ผลตามปกติ แต่ข่าวรั่ว มีคนรู้ว่าใครส่งมา",
  news_garbled: "ข่าวเพี้ยน จริงปนเท็จ",
};
