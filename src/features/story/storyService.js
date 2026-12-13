import { supabase } from "../../supabase";

export const BEAT_KINDS = [
  { id: "find", label: "สิ่งของที่อาจได้" },
  { id: "news", label: "ข่าวที่อาจได้" },
  { id: "secret", label: "ความลับใหญ่" },
  { id: "rumor", label: "ข่าวลือเมื่อพลาด" },
  { id: "warning", label: "คำเตือนทีมงาน" },
];

export const OUTCOMES = [
  { id: "critical_success", label: "สำเร็จดี" },
  { id: "success", label: "สำเร็จ" },
  { id: "failure", label: "พลาด" },
  { id: "critical_failure", label: "พลาดหนัก" },
];

const BEAT_COLUMNS =
  "id,location_id,kind,outcomes,open_week,close_week,content,rumor_level,time_of_day,once_per_player,active,sort_order";

export function isMissingStorySchema(error) {
  return Boolean(error && (error.code === "42P01" || error.code === "PGRST205"));
}

export async function getStoryWorkspace() {
  const [state, locations, beats, rooms] = await Promise.all([
    supabase.from("story_state").select("current_week,court_calm,truth_revealed,military_tension").maybeSingle(),
    supabase.from("exploration_locations").select("id,name,short_name,category,map_label,base_success_percent,active").order("sort_order"),
    supabase.from("location_story_beats").select(BEAT_COLUMNS).order("sort_order").order("id"),
    supabase.from("news_level_rooms").select("level,label,rooms,effect").order("sort_order"),
  ]);
  const error = state.error || locations.error || beats.error || rooms.error;
  if (error) return { error, missingSchema: isMissingStorySchema(error) };
  return {
    error: null,
    state: state.data,
    locations: locations.data || [],
    beats: beats.data || [],
    rooms: rooms.data || [],
  };
}

/** เนื้อเรื่องเท่าที่หน้าภารกิจใช้: สัปดาห์ปัจจุบัน รายการของทุกสถานที่ และห้องปล่อยข่าว */
export async function getMissionStory() {
  const [state, beats, rooms] = await Promise.all([
    supabase.from("story_state").select("current_week").maybeSingle(),
    supabase.from("location_story_beats").select(BEAT_COLUMNS).order("sort_order").order("id"),
    supabase.from("news_level_rooms").select("level,label,rooms").order("sort_order"),
  ]);
  return {
    error: state.error || beats.error || rooms.error,
    week: state.data?.current_week ?? 1,
    beats: beats.data || [],
    rooms: rooms.data || [],
  };
}

export function saveStoryState(values) {
  return supabase.from("story_state")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", true)
    .select("current_week,court_calm,truth_revealed,military_tension")
    .single();
}

function beatPayload(form) {
  const week = (value) => (value === "" || value == null ? null : Number(value));
  return {
    location_id: form.locationId,
    kind: form.kind,
    outcomes: form.outcomes,
    open_week: week(form.openWeek),
    close_week: week(form.closeWeek),
    content: form.content.trim(),
    rumor_level: form.rumorLevel || null,
    time_of_day: form.timeOfDay,
    once_per_player: form.oncePerPlayer,
    active: form.active,
    updated_at: new Date().toISOString(),
  };
}

export function saveStoryBeat(beatId, form) {
  const query = beatId
    ? supabase.from("location_story_beats").update(beatPayload(form)).eq("id", beatId)
    : supabase.from("location_story_beats").insert(beatPayload(form));
  return query.select(BEAT_COLUMNS).single();
}

export function deleteStoryBeat(beatId) {
  return supabase.from("location_story_beats").delete().eq("id", beatId);
}

export function saveNewsRoom(level, values) {
  return supabase.from("news_level_rooms").update(values).eq("level", level);
}

/** A beat is live when the story week is inside its open..close range. */
export function isBeatOpen(beat, week) {
  if (beat.open_week != null && week < beat.open_week) return false;
  if (beat.close_week != null && week > beat.close_week) return false;
  return true;
}
