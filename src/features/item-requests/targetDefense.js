import { hasOtherTarget } from "./itemRequestFlow.js";

/** เป้าหมายต้องทอยรับมือหรือไม่ เงื่อนไขเดียวกับ roll_player_target_defense ในฐานข้อมูล */
export function targetMustRoll(request) {
  return hasOtherTarget(request) && (request.item?.severity ?? 0) >= 2
    && (request.item?.target_outcomes || []).length > 0;
}

/** วันในเกมเปลี่ยนตอน 22:00 เวลาไทย ต้องตรงกับ current_game_day ในฐานข้อมูล */
export function currentGameDay(now = Date.now()) {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 10);
}

/**
 * ตัวช่วยที่เป้าหมายมีอยู่จริงตอนนี้ เรียงจากกันได้มากไปน้อย
 * blocks = กันได้ทั้งหมดโดยไม่ต้องทำอะไร, choice = เป้าหมายเลือกเองว่าจะใช้
 */
export function findTargetDefenses(request, { inventory = [], followers = [], guarded = false }) {
  const item = request.item || {};
  const working = followers.filter((follower) => !follower.retired_at && follower.active !== false);
  const stock = (name) => inventory
    .filter((entry) => entry.item_name === name)
    .reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
  const found = [];

  if (item.food_poison) {
    working.filter((follower) => follower.follower_type === "food_taster").slice(0, 1).forEach((taster) => found.push({
      key: "taster",
      name: `${taster.name} ผู้ตรวจพิษ`,
      effect: request.bypass_taster ? "ถูกติดสินบนแล้ว กันไม่ได้" : "กันได้ทั้งหมด เว้นแต่ถูกติดสินบน",
      blocks: !request.bypass_taster,
    }));
    if (item.needle_detects && guarded) {
      found.push({ key: "needle", name: "ตรวจอาหารด้วยเข็มเงินไว้แล้ว", effect: "กันได้ทั้งหมดในวันนั้น", blocks: true });
    } else if (item.needle_detects && stock("เข็มเงินตรวจพิษ") > 0) {
      found.push({
        key: "needle",
        name: `เข็มเงินตรวจพิษ มี ${stock("เข็มเงินตรวจพิษ")} เล่ม`,
        effect: "วันนี้ยังไม่ได้ใช้ตรวจอาหาร จึงยังไม่กัน",
        blocks: false,
      });
    }
  }
  for (const [names, effect] of [
    [item.counter_items, "กันได้ทั้งหมด ถ้าเป้าหมายเลือกใช้"],
    [item.counter_reduce_items, "ลดผลลง 1 ระดับ ถ้าเป้าหมายเลือกใช้"],
  ]) {
    for (const name of names || []) {
      if (stock(name) > 0) found.push({ key: name, name: `${name} มี ${stock(name)} ชิ้น`, effect, blocks: false, choice: true });
    }
  }
  // นับคนเดียวแม้มีหลายคนที่ตรงงาน
  const helpers = working.filter((follower) => (item.counter_follower_types || []).includes(follower.follower_type));
  if (helpers.length > 0) {
    found.push({
      key: "followers",
      name: helpers.map((helper) => helper.name).join(", "),
      effect: `ผู้ติดตามที่ตรงงาน ลดแต้มทอย 1 แต้ม${helpers.length > 1 ? " (นับแค่คนเดียว)" : ""}`,
      blocks: false,
    });
  }
  return found;
}
