import { supabase } from "../../supabase";
import { loadOpenAndRecent } from "../../utils/loadOpenAndRecent";

export async function getRpSubmissions() {
  return loadOpenAndRecent(() => supabase
    .from("rp_submissions")
    .select(
      `
        *,
        characters (
          id,
          character_name,
          player_name,
          avatar_url
        )
      `,
    ), ["pending", "revision"], 100);
}

export function getRpRewardGuidelines() {
  return supabase
    .from("rp_reward_guidelines")
    .select("submission_type, recommended_rp, recommended_favor, note")
    .eq("active", true)
    .order("submission_type", { ascending: true });
}

export function getCharactersForSubmission() {
  return supabase
    .from("characters")
    .select("id, character_name, player_name, avatar_url")
    .order("character_name", { ascending: true });
}

export async function createRpSubmission({
  characterId,
  roleUrl,
  submissionType,
  participantNames,
  playerNote,
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) return { data: null, error: userError };

  return supabase
    .from("rp_submissions")
    .insert({
      character_id: characterId,
      requested_by: userData.user.id,
      role_url: roleUrl,
      submission_type: submissionType,
      participant_names: participantNames || null,
      player_note: playerNote || null,
      status: "pending",
    })
    .select("id")
    .single();
}

export async function reviewRpSubmission({
  submissionId,
  status,
  rp,
  favor,
  note,
  expectedUpdatedAt,
}) {
  return supabase.rpc("review_rp_submission_checked", {
    p_submission_id: submissionId,
    p_status: status,
    p_rp: rp,
    p_favor: favor,
    p_note: note,
    p_expected_updated_at: expectedUpdatedAt,
  });
}

export function supersedeRpSubmission({ submissionId, replacementId, note, expectedUpdatedAt }) {
  return supabase.rpc("supersede_rp_submission", {
    p_submission_id: submissionId, p_replacement_id: replacementId,
    p_note: note, p_expected_updated_at: expectedUpdatedAt,
  });
}

export function getRpSubmissionEvents(submissionId) {
  return supabase.from("rp_submission_events").select("id, previous_data, next_data, changed_at")
    .eq("submission_id", submissionId).order("id", { ascending: false });
}

export function countDiscordScene(submissionId, account) {
  return supabase.functions.invoke("count-discord-scene", {
    body: { submissionId, discordUserId: account?.id, discordName: account?.name },
  });
}

export function announceDiscordReview(submissionId) {
  return supabase.functions.invoke("count-discord-scene", { body: { submissionId, action: "announce" } });
}
