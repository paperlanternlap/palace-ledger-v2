import { lazy, Suspense } from "react";
import { SplitWorkspace } from "./SplitWorkspace";
import { useDetailView } from "./useDetailView";

function lazyNamed(loader, exportName) {
  return lazy(() => loader().then((module) => ({ default: module[exportName] })));
}

const AcquisitionRequestQueue = lazyNamed(
  () => import("../../features/acquisition-requests/AcquisitionRequestQueue"),
  "AcquisitionRequestQueue",
);
const CharacterDetail = lazyNamed(
  () => import("../../features/characters/CharacterDetail"),
  "CharacterDetail",
);
const CharacterDirectory = lazyNamed(
  () => import("../../features/characters/CharacterDirectory"),
  "CharacterDirectory",
);
const FollowerManager = lazyNamed(
  () => import("../../features/followers/FollowerManager"),
  "FollowerManager",
);
const FollowerMissionQueue = lazyNamed(
  () => import("../../features/followers/FollowerMissionQueue"),
  "FollowerMissionQueue",
);
const FollowerLocationManager = lazyNamed(
  () => import("../../features/followers/FollowerLocationManager"),
  "FollowerLocationManager",
);
const InventoryManager = lazyNamed(
  () => import("../../features/inventory/InventoryManager"),
  "InventoryManager",
);
const ItemRequestQueue = lazyNamed(
  () => import("../../features/item-requests/ItemRequestQueue"),
  "ItemRequestQueue",
);
const StoryBeatManager = lazyNamed(
  () => import("../../features/story/StoryBeatManager"),
  "StoryBeatManager",
);
const GuideManager = lazyNamed(
  () => import("../../features/guide/GuideManager"),
  "GuideManager",
);
const NpcRelationshipManager = lazyNamed(
  () => import("../../features/npc/NpcRelationshipManager"),
  "NpcRelationshipManager",
);
const StaffOverview = lazyNamed(
  () => import("../../features/overview/StaffOverview"),
  "StaffOverview",
);
const RpQueue = lazyNamed(
  () => import("../../features/rp-queue/RpQueue"),
  "RpQueue",
);

function CharacterWorkspace({ directory, detail }) {
  const view = useDetailView();
  return (
    <SplitWorkspace className="workspace min-h-0 flex-1" view={view}>
      <CharacterDirectory {...directory} onSelect={(character) => { directory.onSelect(character); view.show(); }} />
      <CharacterDetail {...detail} />
    </SplitWorkspace>
  );
}

export function StaffPageContent({ activePage, focus, work, onOpenWork, characterWorkspace }) {
  const queue = { focus, onWorkChanged: work.refresh };
  let content;
  switch (activePage) {
    case "dashboard":
      content = <StaffOverview work={work} onOpen={onOpenWork} />;
      break;
    case "characters":
      content = <CharacterWorkspace {...characterWorkspace} />;
      break;
    case "rp-queue":
      content = <RpQueue {...queue} />;
      break;
    case "item-requests":
      content = <ItemRequestQueue {...queue} />;
      break;
    case "acquisition-requests":
      content = <AcquisitionRequestQueue {...queue} />;
      break;
    case "exploration-missions":
      content = <FollowerMissionQueue {...queue} />;
      break;
    case "exploration-map":
      content = <FollowerLocationManager />;
      break;
    case "story":
      content = <StoryBeatManager />;
      break;
    case "guide":
      content = <GuideManager />;
      break;
    case "npc-relationships":
      content = <NpcRelationshipManager />;
      break;
    case "followers":
      content = <FollowerManager />;
      break;
    case "inventory":
    default:
      content = <InventoryManager />;
  }

  return (
    <Suspense fallback={<div className="request-empty">กำลังเปิดหน้า...</div>}>
      {content}
    </Suspense>
  );
}
