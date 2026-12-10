import { supabase } from "../../supabase";

export const RELATIONSHIP_LEVELS = [
  { level: 0, label: "รู้จัก" },
  { level: 1, label: "คุ้นเคย" },
  { level: 2, label: "ไว้ใจ" },
  { level: 3, label: "สนิท" },
];

export function levelLabel(level) {
  return RELATIONSHIP_LEVELS.find((item) => item.level === level)?.label || "ยังไม่รู้จัก";
}

export function isMissingNpcSchema(error) {
  return Boolean(
    error && (error.code === "42P01" || error.code === "PGRST205" || error.code === "42703"),
  );
}

export async function getNpcWorkspace() {
  const [channels, characters, unlocks, items, state] = await Promise.all([
    supabase
      .from("acquisition_channels")
      .select("id,code,npc_name,npc_role,unlock_method,open_week,close_week,paused_until_week,pause_reason,active")
      .eq("active", true)
      .order("open_week", { nullsFirst: true })
      .order("npc_name"),
    supabase
      .from("characters")
      .select("id,character_name,player_name,position")
      .order("character_name"),
    supabase
      .from("character_acquisition_channel_unlocks")
      .select("character_id,acquisition_channel_id,level"),
    supabase
      .from("items")
      .select("id,name,min_relationship,acquisition_channel_id,open_week")
      .not("acquisition_channel_id", "is", null)
      .eq("active", true)
      .order("min_relationship"),
    supabase.from("story_state").select("current_week").maybeSingle(),
  ]);
  const error = channels.error || characters.error || unlocks.error || items.error || state.error;
  if (error) return { error, missingSchema: isMissingNpcSchema(error) };
  return {
    error: null,
    channels: channels.data || [],
    characters: characters.data || [],
    unlocks: unlocks.data || [],
    items: items.data || [],
    week: state.data?.current_week || 1,
  };
}

export function getRelationshipEvents(characterId, channelId) {
  return supabase
    .from("npc_relationship_events")
    .select("id,previous_level,next_level,reason,changed_at")
    .eq("character_id", characterId)
    .eq("acquisition_channel_id", channelId)
    .order("changed_at", { ascending: false })
    .limit(10);
}

export function setRelationship(characterId, channelId, level, reason) {
  return supabase.rpc("set_npc_relationship", {
    p_character_id: characterId,
    p_acquisition_channel_id: channelId,
    p_level: level,
    p_reason: reason,
  });
}

export function saveChannelSchedule(channelId, values) {
  return supabase
    .from("acquisition_channels")
    .update({
      open_week: values.openWeek || null,
      close_week: values.closeWeek || null,
      paused_until_week: values.pausedUntilWeek || null,
      pause_reason: values.pauseReason?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", channelId);
}

export function sellingState(channel, week) {
  if (channel.open_week && week < channel.open_week) return { id: "soon", label: `เปิดสัปดาห์ ${channel.open_week}` };
  if (channel.close_week && week > channel.close_week) return { id: "closed", label: "ปิดแล้ว" };
  if (channel.paused_until_week && week <= channel.paused_until_week) {
    return { id: "paused", label: `งดขายถึงสัปดาห์ ${channel.paused_until_week}` };
  }
  return { id: "open", label: "ขายอยู่" };
}
