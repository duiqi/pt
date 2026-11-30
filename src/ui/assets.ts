export const ASSET_BASE = (
  (import.meta.env?.VITE_ASSET_BASE as string | undefined) ?? ""
).replace(/\/$/, "");
const at = (path: string) => `${ASSET_BASE}${path}`;
export const cors = ASSET_BASE ? ("anonymous" as const) : undefined;

export const imageName = (id: string) => id.replace(/#/g, "-");
const e = imageName;
const CLASS_FILE: Record<string, string> = {
  PIONEER: "vanguard",
  WARRIOR: "guard",
  TANK: "defender",
  SUPPORT: "supporter",
  SPECIAL: "specialist",
};

export const img = {
  elite: (n: number) => at(`/img/ui/elite/${n}.png`),
  skill: (skillId: string) => at(`/img/skills/skill_icon_${skillId}.png`),
  item: (icon: string) => at(`/img/items/${icon}.png`),
  equip: (icon: string) => at(`/img/equip/icon/${icon}.png`),
  avatar: (id: string) => at(`/img/avatars/${e(id)}.png`),
  art: (portraitId: string) => at(`/img/characters/${e(portraitId)}.png`),
  cls: (profession: string) =>
    at(
      `/img/classes/class_${CLASS_FILE[profession] ?? profession.toLowerCase()}.png`,
    ),
  sub: (subProfessionId: string) =>
    at(`/img/ui/subclass/sub_${subProfessionId}_icon.png`),
  moduleIcon: (icon: string) => at(`/img/equip/icon/${icon}.png`),
  moduleType: (typeIcon: string) => at(`/img/equip/type/${typeIcon}.png`),
  faction: (id: string) => at(`/img/factions/logo_${id}.png`),
  dialog: at("/img/avg/backgrounds/bg_rhodescom.png"),
  skinGroup: (groupId: string, deco = false) =>
    at(`/img/skingroups/${e(groupId)}${deco ? "_deco" : ""}.png`),
};
