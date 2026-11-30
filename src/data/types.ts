export interface Stats {
  hp: number;
  atk: number;
  def: number;
  res: number;
  cost: number;
  block: number;
  redeploy: number;
  interval: number;
}
export type StatKey = keyof Stats;

export interface Cost {
  id: string;
  count: number;
}
export interface Item {
  name: string;
  icon: string;
  rarity: number;
}

export interface Keyframe {
  level: number;
  stats: Stats;
}
export interface Phase {
  maxLevel: number;
  rangeId: string | null;
  keyframes: Keyframe[];
  evolveCost: Cost[];
}

export interface Unlock {
  phase: number;
  level: number;
}

export type Blackboard = Record<string, number>;

export interface Rich {
  text: string;
  blackboard: Blackboard;
}

export interface TraitCandidate extends Rich {
  phase: number;
  potential: number;
}

export interface TalentCandidate extends Rich {
  phase: number;
  level: number;
  potential: number;
  name: string | null;
  rangeId: string | null;
  hidden: boolean;
}
export interface Talent {
  index: number;
  candidates: TalentCandidate[];
}

export interface SkillLevel extends Rich {
  name: string;
  skillType: string;
  durationType: string;
  spType: string;
  spCost: number;
  initSp: number;
  maxCharge: number;
  duration: number;
  rangeId: string | null;
}
export interface Skill {
  id: string;
  index: number;
  unlock: Unlock;
  levels: SkillLevel[];
  masteryCost: { unlock: Unlock; seconds: number; cost: Cost[] }[];
}

export interface ModuleTrait extends Rich {
  phase: number;
  potential: number;
  replaces: boolean;
}
export interface ModuleTalent extends TalentCandidate {
  index: number;
}
export interface ModulePart {
  target: string;

  token: boolean;
  trait: ModuleTrait[];
  talents: ModuleTalent[];
}
export interface ModuleStageEntry {
  stage: number;
  trust: number;
  cost: Cost[];
  attributes: Blackboard;
  parts: ModulePart[];
}
export interface Module {
  id: string;
  name: string;
  type: string;
  typeIcon: string;
  icon: string;
  text: string;
  unlock: Unlock;
  missions: string[];
  stages: ModuleStageEntry[];
}

export interface Token {
  id: string;
  name: string;
  text: string;
  position: string;
  phases: Omit<Phase, "evolveCost">[];
  talents: Talent[];
}

export interface Skin {
  id: string;
  name: string;
  group: string;

  form: string | null;
  groupId: string;
  elite: number | null;
  brand: { id: string; name: string; capital: string } | null;
  colors: string[];
  portraitId: string;
  avatarId: string;
  chibi: string;
  artists: string[];
  text: string;
  paid: boolean;
  released: string | null;
}

export type ArchiveUnlock =
  | { kind: "none" }
  | { kind: "trust"; trust: number }
  | { kind: "phase"; phase: number; level: number }
  | { kind: "patch"; id: string };
export interface ArchiveFile {
  title: string;
  unlock: ArchiveUnlock;
  text: string;
}

export interface PotentialRank {
  rank: number;
  text: string;
  modifiers: { attribute: string; value: number }[];
}

export type OperatorIndex = Record<
  string,
  { id: string; name: string; profession: string; rarity: number }
>;

export interface Voice {
  lang: string;
  name: string;
  cast: string[];
}

export interface Release {
  rank: number;
  rankEn: number;
  total: number;
  cn: string;
  en: string | null;
}

export interface OperatorDoc {
  source: { repo: string; commit: string; date: string };
  id: string;
  name: string;
  appellation: string;
  code: string;
  rarity: number;
  profession: string;
  subProfession: { id: string; name: string };
  position: string;
  tags: string[];
  nation: string | null;
  group: string | null;
  team: string | null;
  spTargetType: string | null;
  spTargetId: string | null;
  description: string;
  itemUsage: string;
  itemDesc: string;
  itemObtainApproach: string | null;
  trait: TraitCandidate[];
  phases: Phase[];
  trustBonus: { hp: number; atk: number; def: number };
  potentials: PotentialRank[];
  talents: Talent[];
  skills: Skill[];
  skillLevelCost: { unlock: Unlock; cost: Cost[] }[];
  modules: Module[];
  tokens: Token[];
  skins: Skin[];
  voice: Voice[];
  release: Release;

  ranges: Record<string, { row: number; col: number }[]>;
  archive: ArchiveFile[];
  items: Record<string, Item>;
  terms: Record<string, { name: string; text: string }>;
}
