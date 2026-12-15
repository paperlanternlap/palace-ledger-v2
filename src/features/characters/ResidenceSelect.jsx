import { useEffect, useState } from "react";
import { getResidences, residenceFits } from "./residenceService";

const CUSTOM = "__custom__";

function optionText(residence) {
  const who = residence.residents.length ? ` · ${residence.residents.join(", ")}` : "";
  if (residence.full) return `${residence.name} (เต็ม)${who}`;
  if (residence.capacity == null) return residence.name;
  return `${residence.name} (ว่าง ${residence.capacity - residence.residents.length})${who}`;
}

/**
 * เลือกตำหนักจากรายชื่อ พร้อมบอกว่าใครอยู่และเหลือกี่ที่
 * keepLabel = ข้อความของตัวเลือกว่าง · allowCustom = พิมพ์ชื่อนอกรายชื่อได้
 */
export function ResidenceSelect({ characterId, position, value, onChange, keepLabel, allowCustom = false, required = false }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [custom, setCustom] = useState(false);

  useEffect(() => {
    let current = true;
    getResidences(characterId).then(({ data: loaded, error }) => {
      if (!current) return;
      if (error) setFailed(true);
      else setData(loaded);
    });
    return () => { current = false; };
  }, [characterId]);

  if (!data && !failed) return <select disabled><option>กำลังโหลด...</option></select>;

  const residences = data?.residences || [];
  const listed = residences.some((residence) => residence.name === value);
  const typing = allowCustom && (failed || custom || (value && !listed));
  const fitting = residences.filter((residence) => residenceFits(residence, position, data.rankGroups));
  const others = residences.filter((residence) => !fitting.includes(residence));
  const compounds = [...new Set(others.map((residence) => residence.compound))];
  const option = (residence) => (
    <option key={residence.name} value={residence.name} disabled={residence.full}>{optionText(residence)}</option>
  );

  return (
    <>
      {!failed && (
        <select
          value={typing ? CUSTOM : value}
          required={required}
          onChange={(event) => {
            const next = event.target.value;
            setCustom(next === CUSTOM);
            onChange(next === CUSTOM ? "" : next);
          }}
        >
          <option value="">{keepLabel}</option>
          {fitting.length > 0 && <optgroup label="ตรงกับตำแหน่ง">{fitting.map(option)}</optgroup>}
          {compounds.map((compound) => (
            <optgroup key={compound} label={compound}>
              {others.filter((residence) => residence.compound === compound).map(option)}
            </optgroup>
          ))}
          {allowCustom && <option value={CUSTOM}>พิมพ์ชื่อเอง</option>}
        </select>
      )}
      {typing && (
        <input value={value} placeholder="ชื่อตำหนัก" aria-label="ชื่อตำหนัก" onChange={(event) => onChange(event.target.value)} />
      )}
      {failed && !allowCustom && <small className="form-hint">โหลดรายชื่อตำหนักไม่ได้ จะให้อยู่ที่เดิมไปก่อน</small>}
    </>
  );
}

/** ช่องย้ายตำหนักตอนเปลี่ยนตำแหน่ง เตือนเมื่อที่อยู่เดิมไม่ตรงกับตำแหน่งใหม่ */
export function MoveResidenceField({ character, position, value, onChange }) {
  const [needsMove, setNeedsMove] = useState(false);

  useEffect(() => {
    let current = true;
    getResidences(character.id).then(({ data }) => {
      if (!current || !data) return;
      const hasHouse = data.residences.some((residence) => residenceFits(residence, position, data.rankGroups));
      const home = data.residences.find((residence) => residence.name === character.palace);
      setNeedsMove(hasHouse && !residenceFits(home, position, data.rankGroups));
    });
    return () => { current = false; };
  }, [character.id, character.palace, position]);

  return (
    <label>
      ตำหนัก
      <ResidenceSelect
        characterId={character.id}
        position={position}
        value={value}
        onChange={onChange}
        keepLabel={character.palace ? `อยู่ที่เดิม (${character.palace})` : "ยังไม่จัดตำหนัก"}
      />
      {needsMove && !value && <small className="form-hint">ที่อยู่เดิมไม่ตรงกับตำแหน่งใหม่ เลือกเรือนให้ตอนนี้หรือจัดทีหลังก็ได้</small>}
    </label>
  );
}
