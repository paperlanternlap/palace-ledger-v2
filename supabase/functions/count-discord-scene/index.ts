// นับตัวอักษรโรลจากเธรดดิสคอร์ด ให้ทีมงานเรียกจากหน้าตรวจผลงาน
// ต้องมี secret DISCORD_BOT_TOKEN ใน Supabase → Edge Functions → Secrets
// บอทอ่านเธรด และพิมพ์ได้อย่างเดียวคือข้อความ "ตรวจถึงตรงนี้แล้ว" ตอนทีมงานอนุมัติ
// ไม่ลบ ไม่แก้อะไรในดิสคอร์ด

const GUILD_ID = "1515660777451819039";
const MIN_TURN = 200;
const BLOCK = 200;
const MAX_PAGES = 60; // 6,000 ข้อความต่อการนับหนึ่งครั้ง
const CHAT_TYPES = new Set([0, 19]); // ข้อความธรรมดา และข้อความตอบกลับ

export function parseDiscordUrl(url) {
  const m = String(url || "").trim().match(
    /^https?:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/(\d{15,22})\/(\d{15,22})(?:\/(\d{15,22}))?\/?(?:[?#].*)?$/i,
  );
  return m ? { guildId: m[1], channelId: m[2], messageId: m[3] || null } : null;
}

export function cleanText(text) {
  return String(text || "")
    .replace(/\(\([\s\S]*?\)\)/g, "") // ข้อความนอกบท ((...))
    .replace(/https?:\/\/\S+/g, "")
    .replace(/<a?:\w+:\d+>/g, "") // อีโมจิของเซิร์ฟเวอร์
    .replace(/<(?:@[!&]?|#)\d+>/g, "") // แท็กคน ยศ ห้อง
    .replace(/<t:\d+(?::\w)?>/g, "")
    .replace(/[*_~`|>#-]/g, "") // เครื่องหมายจัดรูปแบบ
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f\s]/gu, "");
}

export const countChars = (text) => Array.from(cleanText(text)).length;

const byId = (a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0);

// แบ่งข้อความเป็นเทิร์น: ข้อความของคนเดิมที่พิมพ์ติดกันนับเป็นเทิร์นเดียว
// ข้อความนอกบทล้วน ๆ ไม่นับ และไม่ตัดเทิร์น
export function buildTurns(messages) {
  const turns = [];
  let last = null;
  for (const msg of [...messages].sort(byId)) {
    if (!CHAT_TYPES.has(msg.type ?? 0) || msg.author?.bot) continue;
    const n = countChars(msg.content);
    if (!n) continue;
    const author = msg.author.id;
    if (last && last.author === author) {
      last.chars += n;
      last.parts += 1;
      last.lastId = msg.id;
    } else {
      last = { author, chars: n, parts: 1, firstId: msg.id, lastId: msg.id,
        preview: Array.from(String(msg.content).trim()).slice(0, 90).join("") };
      turns.push(last);
    }
  }
  return turns;
}

export function rateFor(type) {
  if (type === "เข้าร่วมกิจกรรม") return 2;
  if (type === "โรลเพลย์" || type === "โรลทั่วไป") return 1.5;
  return null; // ผลงานแบบอื่นทีมงานให้แต้มเอง
}

export function summarize(messages, { submissionType, characterUserId }) {
  const turns = buildTurns(messages);
  const names = new Map();
  for (const m of messages) {
    if (m.author && !m.author.bot) names.set(m.author.id, m.author.global_name || m.author.username || m.author.id);
  }
  const authors = [...names].map(([id, name]) => {
    const own = turns.filter((t) => t.author === id);
    const counted = own.filter((t) => t.chars >= MIN_TURN);
    return { id, name, turns: own.length, counted_turns: counted.length,
      chars: counted.reduce((s, t) => s + t.chars, 0) };
  }).filter((a) => a.turns > 0).sort((a, b) => b.chars - a.chars);
  const rate = rateFor(submissionType);
  const mine = characterUserId ? turns.filter((t) => t.author === characterUserId) : [];
  const chars = mine.filter((t) => t.chars >= MIN_TURN).reduce((s, t) => s + t.chars, 0);
  const blocks = Math.floor(chars / BLOCK);
  return {
    rate,
    authors,
    player_count: authors.length,
    character_user_id: characterUserId || null,
    turns: mine.map(({ chars, parts, preview }) => ({ chars, parts, preview, counted: chars >= MIN_TURN })),
    chars,
    blocks,
    suggested_rp: characterUserId && rate != null ? Math.ceil(blocks * rate) : null,
    message_count: messages.length,
  };
}

export function announceText(characterName) {
  const name = String(characterName || "ตัวละคร").replace(/[*_~`|>@]/g, "");
  return `📜 ทีมงานตรวจโรลของ **${name}** ถึงตรงนี้แล้ว ข้อความหลังจากนี้นับในรอบหน้า`;
}

async function discord(path, token, body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://discord.com/api/v10${path}`, body ? {
      method: "POST", body: JSON.stringify(body),
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    } : { headers: { Authorization: `Bot ${token}` } });
    if (res.status === 429) {
      const body = await res.json().catch(() => ({}));
      await new Promise((r) => setTimeout(r, Math.ceil((body.retry_after || 1) * 1000)));
      continue;
    }
    if (!res.ok) throw new Error(`discord_${res.status}`);
    return res.json();
  }
  throw new Error("discord_429");
}

async function fetchMessagesAfter(channelId, afterId, token) {
  const all = [];
  let after = afterId || "0";
  for (let page = 0; page < MAX_PAGES; page++) {
    const batch = await discord(`/channels/${channelId}/messages?limit=100&after=${after}`, token);
    if (!batch.length) break;
    all.push(...batch);
    after = batch.reduce((max, m) => (BigInt(m.id) > BigInt(max) ? m.id : max), after);
    if (batch.length < 100) break;
    if (page === MAX_PAGES - 1) throw new Error("too_many_messages");
  }
  return all;
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" } });

async function handle(req) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });
  const env = (k) => globalThis.Deno.env.get(k);
  const token = env("DISCORD_BOT_TOKEN");
  if (!token) return reply(500, { error: "no_bot_token" });

  const { createClient } = await import("npm:@supabase/supabase-js@2");
  const asCaller = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: isStaff } = await asCaller.rpc("is_active_staff");
  if (!isStaff) return reply(403, { error: "not_staff" });
  const { data: { user } } = await asCaller.auth.getUser();
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

  const body = await req.json().catch(() => ({}));
  const submissionId = Number(body.submissionId);
  if (!submissionId) return reply(400, { error: "no_submission" });
  const { data: sub } = await db.from("rp_submissions")
    .select("id, character_id, role_url, submission_type, status, discord_thread_id, discord_last_message_id, discord_count, characters(character_name)")
    .eq("id", submissionId).maybeSingle();
  if (!sub) return reply(404, { error: "submission_not_found" });

  // หลังอนุมัติ บอทตอบในเธรดครั้งเดียว ตรงข้อความสุดท้ายที่นับ
  if (body.action === "announce") {
    if (sub.status !== "approved") return reply(409, { error: "not_approved" });
    if (!sub.discord_thread_id || !sub.discord_last_message_id) return reply(200, { skipped: "not_counted" });
    if (sub.discord_count?.announced_at) return reply(200, { skipped: "already_announced" });
    try {
      await discord(`/channels/${sub.discord_thread_id}/messages`, token, {
        content: announceText(sub.characters?.character_name),
        message_reference: { message_id: sub.discord_last_message_id, fail_if_not_exists: false },
        allowed_mentions: { parse: [], replied_user: false },
      });
    } catch (err) {
      const code = String(err?.message || "");
      return reply(400, { error: code === "discord_403" || code === "discord_404" ? "cannot_post" : "discord_failed" });
    }
    await db.from("rp_submissions").update({
      discord_count: { ...(sub.discord_count || {}), announced_at: new Date().toISOString() } }).eq("id", sub.id);
    return reply(200, { announced: true });
  }
  if (!["pending", "revision"].includes(sub.status)) return reply(409, { error: "already_reviewed" });

  const link = parseDiscordUrl(sub.role_url);
  if (!link) return reply(400, { error: "not_discord_link" });
  if (link.guildId !== GUILD_ID) return reply(400, { error: "wrong_server" });

  // ทีมงานเลือกว่าบัญชีไหนเป็นของตัวละครนี้ ครั้งแรกครั้งเดียว
  if (body.discordUserId) {
    const { error } = await db.from("discord_accounts").upsert({
      discord_user_id: String(body.discordUserId), character_id: sub.character_id,
      discord_name: body.discordName || null, linked_by: user?.id || null, linked_at: new Date().toISOString(),
    });
    if (error) return reply(500, { error: "link_failed" });
  }

  try {
    const channel = await discord(`/channels/${link.channelId}`, token);
    if (channel.guild_id !== GUILD_ID) return reply(400, { error: "wrong_server" });

    const { data: prev } = await db.from("rp_submissions").select("discord_last_message_id")
      .eq("character_id", sub.character_id).eq("discord_thread_id", link.channelId)
      .eq("status", "approved").neq("id", sub.id).not("discord_last_message_id", "is", null);
    const cursor = (prev || []).map((r) => r.discord_last_message_id)
      .reduce((max, id) => (!max || BigInt(id) > BigInt(max) ? id : max), null);

    const messages = await fetchMessagesAfter(link.channelId, cursor, token);
    const { data: accounts } = await db.from("discord_accounts").select("discord_user_id")
      .eq("character_id", sub.character_id);
    const authorIds = new Set(messages.map((m) => m.author?.id));
    const known = (accounts || []).map((a) => a.discord_user_id);
    const characterUserId = known.find((id) => authorIds.has(id)) || null;

    const result = summarize(messages, { submissionType: sub.submission_type, characterUserId });
    const lastId = messages.reduce((max, m) => (!max || BigInt(m.id) > BigInt(max) ? m.id : max), cursor);
    const saved = { ...result, thread_name: channel.name || null, since_previous: Boolean(cursor),
      linked_account: known.length > 0 };
    await db.from("rp_submissions").update({ discord_thread_id: link.channelId,
      discord_last_message_id: lastId, discord_count: saved, discord_counted_at: new Date().toISOString() })
      .eq("id", sub.id);
    return reply(200, saved);
  } catch (err) {
    const code = String(err?.message || "");
    if (code === "discord_403" || code === "discord_404") return reply(400, { error: "cannot_read_channel" });
    if (code === "too_many_messages") return reply(400, { error: "too_many_messages" });
    return reply(502, { error: "discord_failed" });
  }
}

if (globalThis.Deno?.serve) globalThis.Deno.serve(handle);
