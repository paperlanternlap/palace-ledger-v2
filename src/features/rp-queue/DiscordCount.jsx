import { useState } from "react";
import { Calculator, RefreshCw } from "lucide-react";
import { countDiscordScene } from "./rpQueueService";
import { savedDiscordCount } from "./discordLink";

const errorText = {
  no_bot_token: "ยังไม่ได้ใส่รหัสบอทใน Supabase",
  not_staff: "บัญชีนี้ไม่ใช่ทีมงาน",
  already_reviewed: "รายการนี้ตรวจไปแล้ว",
  not_discord_link: "ลิงก์นี้ไม่ใช่ลิงก์เธรดดิสคอร์ด",
  wrong_server: "ลิงก์นี้มาจากเซิร์ฟเวอร์อื่น",
  cannot_read_channel: "บอทเปิดห้องนี้ไม่ได้ ให้เพิ่มยศของบอทเข้าห้องนั้น",
  too_many_messages: "เธรดนี้ยาวเกิน 6,000 ข้อความ นับด้วยมือแทน",
  link_failed: "บันทึกบัญชีดิสคอร์ดไม่สำเร็จ",
  discord_failed: "ดิสคอร์ดตอบกลับไม่ได้ ลองใหม่อีกครั้ง",
};

const number = (n) => Number(n || 0).toLocaleString("th-TH");

export function DiscordCount({ submission, characterName, onUse }) {
  const [result, setResult] = useState(() => savedDiscordCount(submission));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onlyAuthor = (data) => (data?.authors?.length === 1 ? data.authors[0].id : "");
  const [pick, setPick] = useState(() => onlyAuthor(savedDiscordCount(submission)));

  async function run(account) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: callError } = await countDiscordScene(submission.id, account);
      if (callError) {
        let code = "";
        try { code = (await callError.context?.json())?.error || ""; } catch { /* ไม่มีรายละเอียด */ }
        setError(errorText[code] || "นับไม่สำเร็จ ลองใหม่อีกครั้ง");
        return;
      }
      setResult(data);
      if (!data.character_user_id) setPick(onlyAuthor(data));
      if (data.suggested_rp != null) onUse(data.suggested_rp);
    } catch {
      setError("เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  const authors = result?.authors || [];
  const needsAccount = result && !result.character_user_id;

  return (
    <div className="discord-count">
      <div className="discord-count-head">
        <strong>นับตัวอักษรจากดิสคอร์ด</strong>
        <button type="button" className="discord-count-run" disabled={busy} onClick={() => run()}>
          {result ? <RefreshCw size={15} /> : <Calculator size={15} />}
          {busy ? "กำลังนับ…" : result ? "นับใหม่" : "นับตัวอักษร"}
        </button>
      </div>
      {error && <p className="review-error">{error}</p>}

      {result && <>
        {result.thread_name && <p className="discord-count-note">เธรด {result.thread_name}
          {result.since_previous ? " · นับเฉพาะข้อความใหม่หลังรายการที่อนุมัติครั้งก่อน" : ""}</p>}
        {result.message_count === 0 && <p className="discord-count-warn">
          {result.since_previous ? "ไม่มีข้อความใหม่ตั้งแต่อนุมัติครั้งก่อน" : "เธรดนี้ยังไม่มีข้อความ"}</p>}
        {result.player_count < 2 && result.message_count > 0 && <p className="discord-count-warn">
          เธรดนี้มีคนโรลคนเดียว ตามเกณฑ์ต้องมีอย่างน้อย 2 คน</p>}

        {needsAccount && authors.length > 0 && <div className="discord-count-link">
          <label>
            บัญชีดิสคอร์ดไหนเป็นของ{characterName}
            <select value={pick} onChange={(event) => setPick(event.target.value)}>
              <option value="">เลือกบัญชี</option>
              {authors.map((author) => <option key={author.id} value={author.id}>
                {author.name} · {number(author.chars)} ตัวอักษร</option>)}
            </select>
          </label>
          <button type="button" disabled={!pick || busy} onClick={() => {
            const author = authors.find((a) => a.id === pick);
            run({ id: pick, name: author?.name });
          }}>บันทึกแล้วนับ</button>
          <small>ยังไม่มีแต้ม เลือกบัญชีแล้วกด "บันทึกแล้วนับ" แต้มจะลงช่อง RP ให้ · เลือกครั้งเดียว ครั้งต่อไประบบจำให้</small>
        </div>}

        {result.character_user_id && <>
          <div className="discord-count-sum">
            <span>{number(result.chars)} ตัวอักษร ได้ {result.blocks} ชุด ชุดละ 200</span>
            {result.suggested_rp != null
              ? <b>แนะนำ {result.suggested_rp} RP <small>({result.blocks} × {result.rate})</small></b>
              : <b>ผลงานประเภทนี้ไม่มีสูตร ให้แต้มเอง</b>}
          </div>
          {result.turns?.length > 0 && <details className="discord-count-turns">
            <summary>ดูทีละเทิร์น ({result.turns.filter((t) => t.counted).length} จาก {result.turns.length} เทิร์นที่นับ)</summary>
            <ol>{result.turns.map((turn, index) => <li key={index} className={turn.counted ? "" : "is-skipped"}>
              <span>{number(turn.chars)} ตัว{turn.parts > 1 ? ` · รวม ${turn.parts} ข้อความ` : ""}
                {turn.counted ? "" : " · ไม่ถึง 200 ไม่นับ"}</span>
              <p>{turn.preview}…</p>
            </li>)}</ol>
          </details>}
        </>}
      </>}
    </div>
  );
}
