import {
  BookOpen,
  ClipboardList,
  Compass,
  Gift,
  Handshake,
  Home,
  LifeBuoy,
  MapPin,
  ScrollText,
  ShoppingBasket,
  UserRoundCheck,
  Users,
} from "lucide-react";

export const STAFF_NAV_GROUPS = [
  {
    label: "งานวันนี้",
    items: [
      { id: "dashboard", label: "ภาพรวม", title: "ภาพรวมงาน", icon: Home },
      { id: "rp-queue", label: "ตรวจผลงาน", title: "คิวตรวจผลงาน", icon: ScrollText },
      { id: "item-requests", label: "ขอใช้ของ", title: "คำร้องขอใช้ของ", icon: ClipboardList },
      { id: "acquisition-requests", label: "ขอซื้อของ", title: "คำร้องขอซื้อของ", icon: ShoppingBasket },
      { id: "exploration-missions", label: "ภารกิจ", title: "ภารกิจสำรวจ", icon: Compass },
    ],
  },
  {
    label: "จัดการโลก",
    items: [
      { id: "characters", label: "ตัวละคร", title: "จัดการตัวละคร", icon: Users },
      { id: "followers", label: "ผู้ติดตาม", title: "จัดการผู้ติดตาม", icon: UserRoundCheck },
      { id: "inventory", label: "คลังของ", title: "คลังของ", icon: Gift },
      { id: "npc-relationships", label: "NPC", title: "ความสัมพันธ์กับ NPC ผู้ขาย", icon: Handshake },
      { id: "exploration-map", label: "แผนที่", title: "แผนที่และพื้นที่สำรวจ", icon: MapPin },
      { id: "story", label: "เนื้อเรื่อง", title: "เนื้อเรื่องและบทแนะนำ", icon: BookOpen },
      { id: "guide", label: "คู่มือ", title: "คู่มือผู้เล่น", icon: LifeBuoy },
    ],
  },
];

const PAGE_TITLES = Object.fromEntries(
  STAFF_NAV_GROUPS.flatMap((group) => group.items).map((item) => [item.id, item.title]),
);

export function getStaffPageTitle(pageId) {
  return PAGE_TITLES[pageId] || PAGE_TITLES.inventory;
}
