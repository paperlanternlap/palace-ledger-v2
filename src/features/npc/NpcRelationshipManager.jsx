import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { useDetailView } from "../../components/layout/useDetailView";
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
  const view = useDetailView();
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState(null);
  const [channelId, setChannelId] = useState(null);
  const [npcSearch, setNpcSearch] = useState("");
  const [addSearch, setAddSearch] = useState("");
  const [panel, setPanel] = useState(null); // { characterId } | { schedule: true }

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

  const { channels, characters, week } = workspace;
  const channel = channels.find((entry) => entry.id === channelId) || channels[0];
  const knownCount = (id) => characters.filter((character) => levels.has(`${character.id}:${id}`)).length;
  const npcKeyword = npcSearch.trim().toLocaleLowerCase("th");
  const shownChannels = channels.filter((entry) => !npcKeyword || `${entry.npc_name} ${entry.npc_role}`.toLocaleLowerCase("th").includes(npcKeyword));
  const known = channel ? characters
    .filter((character) => levels.has(`${character.id}:${channel.id}`))
    .sort((a, b) => levels.get(`${b.id}:${channel.id}`) - levels.get(`${a.id}:${channel.id}`) || a.character_name.localeCompare(b.character_name, "th")) : [];
  const addKeyword = addSearch.trim().toLocaleLowerCase("th");
  const addResults = channel && addKeyword ? characters
    .filter((character) => !levels.has(`${character.id}:${channel.id}`))
    .filter((character) => [character.character_name, character.player_name, character.position].filter(Boolean).join(" ").toLocaleLowerCase("th").includes(addKeyword))
    .slice(0, 8) : [];
  const panelCharacter = panel?.characterId ? characters.find((character) => character.id === panel.characterId) : null;
  const afterSave = async () => {
    await load();
    setPanel(null);
    setAddSearch("");
  };
  const choose = (id) => { setChannelId(id); setPanel(null); setAddSearch(""); view.show(); };

  return (
    <section className="npc-admin">
      <div className="npc-toolbar">
        <p>สัปดาห์ {week} · ระดับ {RELATIONSHIP_LEVELS.map((item) => `${item.level} ${item.label}`).join(" / ")}</p>
      </div>
      <SplitWorkspace className="npc-workspace npc-split" view={view} onBack={() => (panel ? setPanel(null) : view.close())}>
        <nav className="npc-list" aria-label="รายชื่อ NPC">
          <div className="npc-search">
            <Search size={16} />
            <input type="search" value={npcSearch} placeholder="ค้นหา NPC" onChange={(event) => setNpcSearch(event.target.value)} />
          </div>
          {shownChannels.map((entry) => {
            const state = sellingState(entry, week);
            return (
              <button key={entry.id} type="button" className="npc-list__item" aria-pressed={entry.id === channel?.id} onClick={() => choose(entry.id)}>
                <span><strong>{entry.npc_name}</strong><small>{entry.npc_role}</small></span>
                <span className="npc-list__meta"><b>{knownCount(entry.id)}</b><span className={`npc-sell ${state.id}`}>{state.label}</span></span>
              </button>
            );
          })}
        </nav>

        {channel && (
          <div className="npc-main">
            <header className="npc-main__head">
              <div>
                <h3>{channel.npc_name}</h3>
                <p>{channel.npc_role} · <span className={`npc-sell ${sellingState(channel, week).id}`}>{sellingState(channel, week).label}</span> · รู้จัก {known.length} คน</p>
              </div>
              <button type="button" className="npc-ghost" onClick={() => setPanel({ schedule: true })}>ตั้งช่วงขาย</button>
            </header>

            <div className="npc-add">
              <div className="npc-search">
                <Search size={16} />
                <input type="search" value={addSearch} placeholder={`+ ให้ตัวละครรู้จัก ${channel.npc_name}: ค้นหาชื่อ ผู้เล่น หรือตำแหน่ง`} onChange={(event) => setAddSearch(event.target.value)} />
              </div>
              {addKeyword && (
                <div className="npc-add__results">
                  {addResults.map((character) => (
                    <button key={character.id} type="button" onClick={() => setPanel({ characterId: character.id })}>
                      <strong>{character.character_name}</strong>
                      <small>{[character.position, character.player_name].filter(Boolean).join(" · ")}</small>
                    </button>
                  ))}
                  {!addResults.length && <p className="npc-muted">ไม่พบ หรือรู้จักกันแล้ว</p>}
                </div>
              )}
            </div>

            <ul className="npc-known">
              {known.map((character) => {
                const level = levels.get(`${character.id}:${channel.id}`);
                return (
                  <li key={character.id}>
                    <button type="button" aria-pressed={panel?.characterId === character.id} onClick={() => setPanel({ characterId: character.id })}>
                      <span><strong>{character.character_name}</strong><small>{[character.position, character.player_name].filter(Boolean).join(" · ")}</small></span>
                      <span className="npc-dots" data-level={level}>
                        {RELATIONSHIP_LEVELS.map((item) => <i key={item.level} data-on={item.level <= level} />)}
                        <em>{level} {levelLabel(level)}</em>
                      </span>
                    </button>
                  </li>
                );
              })}
              {!known.length && <li className="npc-muted npc-known__empty">ยังไม่มีตัวละครที่รู้จัก {channel.npc_name} · ค้นหาด้านบนเพื่อเพิ่ม</li>}
            </ul>
          </div>
        )}

        {channel && panelCharacter && (
          <RelationshipEditor
            key={`${panelCharacter.id}:${channel.id}`}
            character={panelCharacter}
            channel={channel}
            level={levels.get(`${panelCharacter.id}:${channel.id}`)}
            items={itemsByChannel.get(channel.id) || []}
            onClose={() => setPanel(null)}
            onSaved={afterSave}
          />
        )}
        {channel && panel?.schedule && (
          <ChannelEditor
            key={channel.id}
            channel={channel}
            week={week}
            items={itemsByChannel.get(channel.id) || []}
            onClose={() => setPanel(null)}
            onSaved={afterSave}
          />
        )}
      </SplitWorkspace>
    </section>
  );
}
