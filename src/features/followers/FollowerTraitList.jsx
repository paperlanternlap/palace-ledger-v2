const conditionLabels = {
  dark: "ที่มืด/แคบ",
  soldiers: "ที่มีทหาร",
  haunted: "ที่ลือว่ามีผี",
  danger: "ที่อันตราย",
  documents: "ที่มีเอกสาร",
};

export function FollowerTraitList({ traits = [], locationTags = null }) {
  if (!traits.length) return <p className="follower-trait-empty">ยังไม่ได้กำหนดทักษะ/ข้อเสีย</p>;
  const tags = locationTags || [];
  return (
    <ul className="follower-trait-list">
      {traits.map((trait) => {
        const active = locationTags
          ? trait.kind === "talent"
            ? tags.includes(trait.key)
            : !trait.location_tag || tags.includes(trait.location_tag)
          : false;
        return (
          <li key={trait.key} className={`${trait.kind} ${active ? "active" : ""}`}>
            <b>{trait.kind === "talent" ? "+" : "−"} {trait.label}</b>
            {trait.kind === "talent" && active && <em> ตรงสถานที่ +{trait.bonus_percent}%</em>}
            {trait.kind === "flaw" && (
              <em> {trait.location_tag ? `เมื่อไป${conditionLabels[trait.location_tag] || trait.location_tag}` : "ทุกที่"}
                {locationTags && (active ? " · เสี่ยงที่นี่" : " · ไม่เข้าเงื่อนไขที่นี่")}</em>
            )}
            <small>{trait.gm_hint}</small>
          </li>
        );
      })}
    </ul>
  );
}
