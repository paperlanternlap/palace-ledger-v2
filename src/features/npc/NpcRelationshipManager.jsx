import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import {
  RELATIONSHIP_LEVELS,
  getNpcWorkspace,
  getRelationshipEvents,
  levelLabel,
  saveChannelSchedule,
  sellingState,
  setRelationship,
} from "./npcService";
import "./npc.css";

const SETUP_FILE = "public/setup/enable-followers-items-npc-relationships.sql";

function RelationshipEditor({ character, channel, level, items, onClose, onSaved }) {
  const [nextLevel, setNextLevel] = useState(level ?? 0);
  const [reason, setReason] = useState("");
  const [events, setEvents] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getRelationshipEvents(character.id, channel.id).then(({ data }) => {
      if (!cancelled) setEvents(data || []);
    });
    return () => { cancelled = true; };
  }, [character.id, channel.id]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const { error: saveError } = await setRelationship(character.id, channel.id, nextLevel, reason.trim());
    setSaving(false);
    if (saveError) {
      setError(saveError.message || "บันทึกไม่สำเร็จ");
      return;
    }
    onSaved();
  }

  return (
    <aside className="npc-panel">
      <header>
        <div>
          <h3>{character.character_name} · {channel.npc_name}</h3>
          <p>ตอนนี้: {level == null ? "ยังไม่รู้จัก" : `ระดับ ${level} ${levelLabel(level)}`}</p>
        </div>
        <button type="button" className="npc-icon-button" aria-label="ปิด" onClick={onClose}><X size={16} /></button>
      </header>
      <form onSubmit={submit}>
        <fieldset className="npc-levels">
          <legend>ระดับใหม่</legend>
          {RELATIONSHIP_LEVELS.map((item) => (
            <label key={item.level}>
              <input
                type="radio"
                name="level"
                checked={nextLevel === item.level}
                onChange={() => setNextLevel(item.level)}
              />
              {item.level} {item.label}
            </label>
          ))}
        </fieldset>
        <label>
          เหตุผล (บันทึกในประวัติ)
          <input
            required
            value={reason}
            placeholder="เช่น ช่วยขันทีเด็กที่เขาดูแล / ทำให้เขาเสียหน้า"
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        {error && <p className="npc-error">{error}</p>}
        <button type="submit" className="npc-primary" disabled={saving || !reason.trim()}>
          {saving ? "กำลังบันทึก..." : "บันทึกระดับ"}
        </button>
      </form>
      <section>
        <h4>ซื้อได้เมื่อถึงระดับ</h4>
        {items.length ? (
          <ul className="npc-items">
            {items.map((item) => (
              <li key={item.id} data-unlocked={nextLevel >= item.min_relationship}>
                <b>{item.min_relationship}</b> {item.name}
                {item.open_week ? <small> · เปิดสัปดาห์ {item.open_week}</small> : null}
              </li>
            ))}
          </ul>
        ) : <p className="npc-muted">NPC นี้ยังไม่มีของขาย</p>}
      </section>
      <section>
        <h4>ประวัติ</h4>
        {events.length ? (
          <ul className="npc-events">
            {events.map((item) => (
              <li key={item.id}>
                <b>{item.previous_level ?? "—"} → {item.next_level}</b> {item.reason}
                <small>{new Date(item.changed_at).toLocaleDateString("th-TH")}</small>
              </li>
            ))}
          </ul>
        ) : <p className="npc-muted">ยังไม่มีการเปลี่ยนระดับ</p>}
      </section>
    </aside>
  );
}

function ChannelEditor({ channel, week, items, onClose, onSaved }) {
  const [values, setValues] = useState({
    openWeek: channel.open_week || "",
    closeWeek: channel.close_week || "",
    pausedUntilWeek: channel.paused_until_week || "",
    pauseReason: channel.pause_reason || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const update = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));
  const toWeek = (value) => (value === "" ? null : Number(value));

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const { error: saveError } = await saveChannelSchedule(channel.id, {
      openWeek: toWeek(values.openWeek),
      closeWeek: toWeek(values.closeWeek),
      pausedUntilWeek: toWeek(values.pausedUntilWeek),
      pauseReason: values.pauseReason,
    });
    setSaving(false);
    if (saveError) {
      setError(saveError.message || "บันทึกไม่สำเร็จ");
      return;
    }
    onSaved();
  }

  const state = sellingState(channel, week);
  return (
    <aside className="npc-panel">
      <header>
        <div>
          <h3>{channel.npc_name}</h3>
          <p>{channel.npc_role} · <span className={`npc-sell ${state.id}`}>{state.label}</span></p>
        </div>
        <button type="button" className="npc-icon-button" aria-label="ปิด" onClick={onClose}><X size={16} /></button>
      </header>
      {channel.unlock_method && <p className="npc-hint"><b>สร้างความสัมพันธ์:</b> {channel.unlock_method}</p>}
      <form onSubmit={submit}>
        <div className="npc-row">
          <label>เปิดขายสัปดาห์<input type="number" min="1" max="60" value={values.openWeek} onChange={update("openWeek")} /></label>
          <label>ขายถึงสัปดาห์<input type="number" min="1" max="60" value={values.closeWeek} onChange={update("closeWeek")} /></label>
        </div>
        <div className="npc-row">
          <label>งดขายถึงสัปดาห์<input type="number" min="1" max="60" value={values.pausedUntilWeek} placeholder={`เช่น ${week}`} onChange={update("pausedUntilWeek")} /></label>
          <label>เหตุผลที่งดขาย<input value={values.pauseReason} placeholder="เช่น ถูกทรยศ" onChange={update("pauseReason")} /></label>
        </div>
        {error && <p className="npc-error">{error}</p>}
        <button type="submit" className="npc-primary" disabled={saving}>{saving ? "กำลังบันทึก..." : "บันทึกช่วงขาย"}</button>
      </form>
      <section>
        <h4>ของที่ขาย</h4>
        {items.length ? (
          <ul className="npc-items">
            {items.map((item) => (
              <li key={item.id}><b>{item.min_relationship}</b> {item.name}{item.open_week ? <small> · เปิดสัปดาห์ {item.open_week}</small> : null}</li>
            ))}
          </ul>
        ) : <p className="npc-muted">ยังไม่มีของขาย</p>}
      </section>
    </aside>
  );
}

export function NpcRelationshipManager() {
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState(null);

  const load = useCallback(async () => {
    const result = await getNpcWorkspace();
    if (result.error) {
      setError(result);
      return;
    }
    setError(null);
    setWorkspace(result);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const levels = useMemo(() => {
    const map = new Map();
    (workspace?.unlocks || []).forEach((row) => map.set(`${row.character_id}:${row.acquisition_channel_id}`, row.level));
    return map;
  }, [workspace]);

  const itemsByChannel = useMemo(() => {
    const map = new Map();
    (workspace?.items || []).forEach((item) => {
      map.set(item.acquisition_channel_id, [...(map.get(item.acquisition_channel_id) || []), item]);
    });
    return map;
  }, [workspace]);

  const characters = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("th");
    return (workspace?.characters || []).filter((character) =>
      !keyword || [character.character_name, character.player_name, character.position]
        .filter(Boolean).join(" ").toLocaleLowerCase("th").includes(keyword));
  }, [workspace, search]);

  if (error) {
    return (
      <section className="npc-admin">
        <p className="npc-error">
          {error.missingSchema
            ? `ต้องรัน ${SETUP_FILE} ใน Supabase ก่อน`
            : error.error?.message || "โหลดข้อมูลไม่สำเร็จ"}
        </p>
      </section>
    );
  }
  if (!workspace) return <section className="npc-admin"><p className="npc-muted">กำลังโหลด...</p></section>;

  const { channels, week } = workspace;
  const selectedCharacter = selection?.characterId
    ? workspace.characters.find((character) => character.id === selection.characterId)
    : null;
  const selectedChannel = selection ? channels.find((channel) => channel.id === selection.channelId) : null;
  const afterSave = async () => {
    await load();
    setSelection(null);
  };

  return (
    <section className="npc-admin">
      <div className="npc-toolbar">
        <div className="npc-search">
          <Search size={16} />
          <input type="search" value={search} placeholder="ค้นหาตัวละคร ผู้เล่น หรือตำแหน่ง" onChange={(event) => setSearch(event.target.value)} />
        </div>
        <p>
          สัปดาห์ {week} · กดช่องเพื่อแก้ระดับ · กดชื่อ NPC เพื่อตั้งช่วงขาย ·
          ระดับ {RELATIONSHIP_LEVELS.map((item) => `${item.level} ${item.label}`).join(" / ")}
        </p>
      </div>
      <div className="npc-workspace">
        <div className="npc-grid-wrap">
          <table className="npc-grid">
            <thead>
              <tr>
                <th className="npc-sticky">ตัวละคร</th>
                {channels.map((channel) => {
                  const state = sellingState(channel, week);
                  return (
                    <th key={channel.id}>
                      <button type="button" onClick={() => setSelection({ channelId: channel.id })}>
                        <strong>{channel.npc_name}</strong>
                        <span className={`npc-sell ${state.id}`}>{state.label}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {characters.map((character) => (
                <tr key={character.id}>
                  <th className="npc-sticky" scope="row">
                    <strong>{character.character_name}</strong>
                    <small>{[character.position, character.player_name].filter(Boolean).join(" · ")}</small>
                  </th>
                  {channels.map((channel) => {
                    const level = levels.get(`${character.id}:${channel.id}`);
                    const active = selection?.characterId === character.id && selection?.channelId === channel.id;
                    return (
                      <td key={channel.id}>
                        <button
                          type="button"
                          className="npc-cell"
                          data-level={level ?? "none"}
                          aria-pressed={active}
                          title={`${character.character_name} กับ ${channel.npc_name}: ${level == null ? "ยังไม่รู้จัก" : levelLabel(level)}`}
                          onClick={() => setSelection({ characterId: character.id, channelId: channel.id })}
                        >
                          {level == null ? "—" : level}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!characters.length && <p className="npc-muted">ไม่พบตัวละคร</p>}
        </div>
        {selectedChannel && selectedCharacter && (
          <RelationshipEditor
            key={`${selectedCharacter.id}:${selectedChannel.id}`}
            character={selectedCharacter}
            channel={selectedChannel}
            level={levels.get(`${selectedCharacter.id}:${selectedChannel.id}`)}
            items={itemsByChannel.get(selectedChannel.id) || []}
            onClose={() => setSelection(null)}
            onSaved={afterSave}
          />
        )}
        {selectedChannel && !selectedCharacter && (
          <ChannelEditor
            key={selectedChannel.id}
            channel={selectedChannel}
            week={week}
            items={itemsByChannel.get(selectedChannel.id) || []}
            onClose={() => setSelection(null)}
            onSaved={afterSave}
          />
        )}
      </div>
    </section>
  );
}
