import test from "node:test";
import assert from "node:assert/strict";
import { parseDiscordUrl, countChars, buildTurns, summarize } from "../supabase/functions/count-discord-scene/index.ts";

let n = 1000000000000000000n;
const msg = (author, content, extra = {}) => ({ id: String(n++), type: 0, content, author: { id: author, username: author }, ...extra });
const long = (k) => "ก".repeat(k);

test("parses thread and message links from our server only shape", () => {
  assert.deepEqual(parseDiscordUrl("https://discord.com/channels/1515660777451819039/1520000000000000000"),
    { guildId: "1515660777451819039", channelId: "1520000000000000000", messageId: null });
  assert.equal(parseDiscordUrl("https://discord.com/channels/1/2/3/4"), null);
  assert.equal(parseDiscordUrl("https://example.com/channels/1515660777451819039/1520000000000000000"), null);
  assert.equal(parseDiscordUrl("https://canary.discord.com/channels/1515660777451819039/1520000000000000000/1520000000000000001").messageId,
    "1520000000000000001");
});

test("counts Thai marks, skips spaces, links, emoji, mentions and out-of-character notes", () => {
  assert.equal(countChars("ที่"), 3);
  assert.equal(countChars("ก ข\nค"), 3);
  assert.equal(countChars("ก https://x.y/z ((ไปกินข้าว)) <@123456> <:hua:99999> 🌸 ข"), 2);
  assert.equal(countChars("**ตัวหนา** _เอียง_"), 11);
});

test("joins one person's back-to-back messages into one turn", () => {
  const turns = buildTurns([msg("a", long(150)), msg("a", long(100)), msg("b", long(300)), msg("a", "((แป๊บ))"), msg("a", long(50))]);
  assert.equal(turns.length, 3);
  assert.deepEqual(turns.map((t) => [t.author, t.chars, t.parts]), [["a", 250, 2], ["b", 300, 1], ["a", 50, 1]]);
});

test("ignores bots and system messages", () => {
  const turns = buildTurns([msg("a", long(300)), msg("bot", long(500), { author: { id: "bot", bot: true } }), msg("c", long(400), { type: 7 })]);
  assert.equal(turns.length, 1);
});

test("suggests 1.5 or 2 RP per full 200 characters, short turns dropped, rounded up", () => {
  const scene = [msg("a", long(450)), msg("b", long(300)), msg("a", long(120)), msg("b", long(250)), msg("a", long(400))];
  const g = summarize(scene, { submissionType: "โรลเพลย์", characterUserId: "a" });
  assert.equal(g.chars, 850);
  assert.equal(g.blocks, 4);
  assert.equal(g.suggested_rp, 6);
  assert.deepEqual(g.turns.map((t) => t.counted), [true, false, true]);
  assert.equal(g.player_count, 2);
  const e = summarize(scene, { submissionType: "เข้าร่วมกิจกรรม", characterUserId: "b" });
  assert.equal(e.suggested_rp, 4);
  const odd = summarize([msg("a", long(600)), msg("b", long(200))], { submissionType: "โรลเพลย์", characterUserId: "a" });
  assert.equal(odd.suggested_rp, 5); // 3 × 1.5 = 4.5 ปัดขึ้น
});

test("no suggestion until the account is known, or for non-roleplay types", () => {
  const scene = [msg("a", long(400)), msg("b", long(400))];
  assert.equal(summarize(scene, { submissionType: "โรลเพลย์", characterUserId: null }).suggested_rp, null);
  assert.equal(summarize(scene, { submissionType: "งานวาด / งานสร้างสรรค์", characterUserId: "a" }).suggested_rp, null);
  assert.deepEqual(summarize(scene, { submissionType: "โรลเพลย์" }).authors.map((a) => a.chars), [400, 400]);
});

test("thread reply names the character without pinging anyone", async () => {
  const { announceText } = await import("../supabase/functions/count-discord-scene/index.ts");
  assert.equal(announceText("ซูเหมย"), "📜 ทีมงานตรวจโรลของ **ซูเหมย** ถึงตรงนี้แล้ว ข้อความหลังจากนี้นับในรอบหน้า");
  assert.ok(!announceText("@everyone").includes("@"));
});
