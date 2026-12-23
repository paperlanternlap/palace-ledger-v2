export const discordLink = /^https?:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/\d+\/(\d+)/i;

export function isDiscordSubmission(submission) {
  return discordLink.test(submission?.role_url || "");
}

// ผลนับที่บันทึกไว้ ใช้ได้เฉพาะเมื่อยังเป็นเธรดเดียวกับลิงก์ในรายการ
export function savedDiscordCount(submission) {
  const thread = (submission?.role_url || "").match(discordLink)?.[1];
  return thread && submission.discord_thread_id === thread ? submission.discord_count : null;
}
