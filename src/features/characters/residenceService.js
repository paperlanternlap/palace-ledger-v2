import { supabase } from "../../supabase";

// นับเฉพาะพระสนมที่อยู่เรือนนั้นเอง ให้ตรงกับที่ฐานข้อมูลนับ
export async function getResidences(exceptCharacterId) {
  const [residences, characters, positions] = await Promise.all([
    supabase.from("residences").select("name, compound, rank_group, position, capacity, note").eq("active", true).order("sort_order"),
    supabase.from("characters").select("id, character_name, role, palace, serves_character_id"),
    supabase.from("position_catalog").select("position, rank_group"),
  ]);
  const error = residences.error || characters.error || positions.error;
  if (error) return { error };
  return {
    data: {
      rankGroups: Object.fromEntries(positions.data.map((row) => [row.position, row.rank_group])),
      residences: residences.data.map((residence) => {
        const residents = characters.data.filter((row) => (
          row.palace === residence.name && row.role === "พระสนม"
          && !row.serves_character_id && row.id !== exceptCharacterId
        )).map((row) => row.character_name);
        return {
          ...residence,
          residents,
          full: residence.capacity != null && residents.length >= residence.capacity,
        };
      }),
    },
  };
}

export function residenceFits(residence, position, rankGroups) {
  return Boolean(residence?.rank_group)
    && residence.rank_group === rankGroups[position]
    && (!residence.position || residence.position === position);
}
