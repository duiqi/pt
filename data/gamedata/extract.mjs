import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { slug } from "../../src/data/slug.ts";
import { deriveAliases } from "../../src/data/alias.ts";

const CACHE = path.join(import.meta.dirname, "../.cache/gamedata");
const OUT = path.join(import.meta.dirname, "../../public/data/operators");
const NAMES = path.join(import.meta.dirname, "../names");
const LMD = "4001";
const FIRST_POTENTIAL_RANK = 2;

const lists = (v) =>
  Array.isArray(v)
    ? v.map(lists)
    : v && typeof v === "object"
      ? Object.keys(v).length
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, lists(x)]))
        : []
      : v;
const T = async (n) =>
  lists(JSON.parse(await readFile(path.join(CACHE, `${n}.json`), "utf8")));
const [
  chars,
  skillTable,
  uniequip,
  battleEquip,
  handbook,
  skinTable,
  items,
  consts,
  favor,
  voices,
  patches,
  rangeTable,
  source,
] = await Promise.all(
  [
    "character_table",
    "skill_table",
    "uniequip_table",
    "battle_equip_table",
    "handbook_info_table",
    "skin_table",
    "item_table",
    "gamedata_const",
    "favor_table",
    "charword_table",
    "char_patch_table",
    "range_table",
    "source",
  ].map(T),
);
const release = JSON.parse(
  await readFile(
    path.join(import.meta.dirname, "../release/release.json"),
    "utf8",
  ),
);
const isOp = (c) =>
  c.profession !== "TOKEN" && c.profession !== "TRAP" && !c.isNotObtainable;
const roster = Object.keys(chars)
  .filter((id) => isOp(chars[id]))
  .sort((a, b) => releaseOf(a).rank - releaseOf(b).rank);
const argIds = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ids = argIds.length ? argIds : roster;

function voiceCast(id) {
  const v = voices.voiceLangDict?.[id];
  if (!v) return [];
  return Object.values(v.dict).map((d) => ({
    lang: d.voiceLangType,
    name: req(
      voices.voiceLangTypeDict,
      `${d.voiceLangType}.name`,
      `${id} voice`,
    ),
    cast: d.cvName,
  }));
}

function rangesOf(id) {
  const ids = new Set();
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      if (typeof v.rangeId === "string") ids.add(v.rangeId);
      Object.values(v).forEach(walk);
    }
  };
  const c = key(chars, id, "character_table");
  walk([
    c.phases,
    c.talents,
    c.skills.map((s) => key(skillTable, s.skillId, "skill_table")),
  ]);
  for (const t of c.displayTokenDict ? Object.keys(c.displayTokenDict) : [])
    if (chars[t]) walk([chars[t].phases, chars[t].talents]);
  const out = {};
  for (const r of ids) {
    const e = key(rangeTable, r, "range_table");
    out[r] = req(e, "grids", `range ${r}`).map((g) => ({
      row: g.row,
      col: g.col,
    }));
  }
  return out;
}

function releaseOf(id) {
  const r = release.operators[id];
  if (!r)
    throw new Error(
      `${id}: not in data/release/release.json; run node data/release/release.mjs`,
    );
  return {
    rank: r.rank,
    rankEn: r.rankEn,
    total: release.total,
    cn: r.cn,
    en: r.en,
  };
}

const req = (obj, dotted, where) => {
  let v = obj;
  for (const k of dotted.split(".")) {
    v = v?.[k];
    if (v === undefined || v === null)
      throw new Error(`${where}: missing ${dotted} (at ${k})`);
  }
  return v;
};

const key = (obj, k, where) => {
  const v = obj?.[k];
  if (v === undefined || v === null) throw new Error(`${where}: missing ${k}`);
  return v;
};

const opt = (obj, dotted) => {
  let v = obj;
  for (const k of dotted.split(".")) {
    v = v?.[k];
    if (v === undefined || v === null) return null;
  }
  return v;
};

const PHASE = (p) => {
  const n = Number(String(p).replace("PHASE_", ""));
  if (!Number.isInteger(n)) throw new Error(`bad phase ${p}`);
  return n;
};
const RARITY = (r) => {
  const n = Number(String(r).replace("TIER_", ""));
  if (!Number.isInteger(n)) throw new Error(`bad rarity ${r}`);
  return n;
};
const stats = (d, where) => ({
  hp: req(d, "maxHp", where),
  atk: req(d, "atk", where),
  def: req(d, "def", where),
  res: req(d, "magicResistance", where),
  cost: req(d, "cost", where),
  block: req(d, "blockCnt", where),
  redeploy: req(d, "respawnTime", where),
  interval: req(d, "baseAttackTime", where),
});
const cond = (c, where) => ({
  phase: PHASE(req(c, "phase", where)),
  level: req(c, "level", where),
});
const bb = (list) =>
  Object.fromEntries((list || []).map((b) => [b.key, b.value]));
const keyframes = (p, w) =>
  req(p, "attributesKeyFrames", w).map((k, j) => ({
    level: req(k, "level", w),
    stats: stats(req(k, "data", `${w}.keyframes[${j}]`), w),
  }));
const trustPercent = (favorPoint) => {
  let pct = 0;
  for (const f of favor.favorFrames)
    if (f.data.favorPoint <= favorPoint) pct = f.data.percent;
  return pct;
};

const TERM_RE = /<\$([^>]+)>/g;

const newCtx = () => ({ items: new Set(), texts: [] });
const cost = (ctx, list, where) =>
  (list || []).map((x) => {
    ctx.items.add(req(x, "id", where));
    return { id: x.id, count: req(x, "count", where) };
  });
const rich = (ctx, s) => {
  const t = s || "";
  ctx.texts.push(t);
  return t;
};

const talentCandidate = (ctx, cd, w) => ({
  phase: PHASE(req(cd, "unlockCondition.phase", w)),
  level: req(cd, "unlockCondition.level", w),
  potential: req(cd, "requiredPotentialRank", w) + 1,
  name: opt(cd, "name"),
  text: rich(ctx, opt(cd, "upgradeDescription") || opt(cd, "description")),
  blackboard: bb(cd.blackboard),
  rangeId: opt(cd, "rangeId"),
  hidden: !!cd.isHideTalent,
});

const talents = (ctx, list, where) =>
  (list || [])
    .map((t, i) => [t, i])
    .filter(([t]) => t.candidates)
    .map(([t, i]) => {
      const w = `${where}.talents[${i}]`;
      return {
        index: i,
        candidates: req(t, "candidates", w).map((cd) =>
          talentCandidate(ctx, cd, w),
        ),
      };
    });

const phases = (ctx, c, rarity, id) =>
  req(c, "phases", id).map((p, i) => {
    const w = `${id}.phases[${i}]`;
    const gold = consts.evolveGoldCost[rarity - 1]?.[i - 1];
    return {
      maxLevel: req(p, "maxLevel", w),
      rangeId: opt(p, "rangeId"),
      keyframes: keyframes(p, w),
      evolveCost:
        i === 0 || !opt(p, "evolveCost")
          ? []
          : cost(
              ctx,
              [
                ...(gold > 0 ? [{ id: LMD, count: gold }] : []),
                ...req(p, "evolveCost", w),
              ],
              w,
            ),
    };
  });

const moduleStage = (ctx, q, ph, w) => {
  const stage = req(ph, "equipLevel", w);
  const ws = `${w}.stage${stage}`;
  return {
    stage,
    trust: trustPercent(req(q, `unlockFavors.${stage}`, ws)),
    cost: cost(ctx, req(q, `itemCost.${stage}`, ws), ws),
    attributes: bb(req(ph, "attributeBlackboard", ws)),
    parts: req(ph, "parts", ws).map((pt) => ({
      target: req(pt, "target", ws),
      token: !!pt.isToken,
      trait: (opt(pt, "overrideTraitDataBundle.candidates") || []).map(
        (cd) => ({
          phase: PHASE(req(cd, "unlockCondition.phase", ws)),
          potential: req(cd, "requiredPotentialRank", ws) + 1,
          text: rich(
            ctx,
            opt(cd, "additionalDescription") || opt(cd, "overrideDescripton"),
          ),
          replaces: !!opt(cd, "overrideDescripton"),
          blackboard: bb(cd.blackboard),
        }),
      ),
      talents: (opt(pt, "addOrOverrideTalentDataBundle.candidates") || []).map(
        (cd) => ({
          index: req(cd, "talentIndex", ws),
          ...talentCandidate(ctx, cd, ws),
        }),
      ),
    })),
  };
};

const modules = (ctx, id) =>
  (uniequip.charEquip[id] || []).map((eid) => {
    const q = key(uniequip.equipDict, eid, "uniequip_table.equipDict");
    const b = battleEquip[eid];
    const w = eid;
    return {
      id: eid,
      name: opt(q, "uniEquipName") || "",
      type: q.typeName2
        ? `${req(q, "typeName1", w)}-${q.typeName2}`
        : req(q, "typeName1", w),
      typeIcon: req(q, "typeIcon", w),
      icon: req(q, "uniEquipIcon", w),
      text: opt(q, "uniEquipDesc") || "",
      unlock: {
        phase: PHASE(req(q, "unlockEvolvePhase", w)),
        level: req(q, "unlockLevel", w),
      },
      missions: (q.missionList || []).map((m) =>
        req(
          key(uniequip.missionList, m, "uniequip_table.missionList"),
          "desc",
          m,
        ),
      ),
      stages: b
        ? req(b, "phases", w).map((ph) => moduleStage(ctx, q, ph, w))
        : [],
    };
  });

const tokens = (ctx, c) =>
  Object.keys(c.displayTokenDict || {})
    .filter((tid) => chars[tid])
    .map((tid) => {
      const t = key(chars, tid, "character_table");
      return {
        id: tid,
        name: opt(t, "name") || "",
        text: rich(ctx, opt(t, "description")),
        position: req(t, "position", tid),
        phases: req(t, "phases", tid).map((p, i) => {
          const w = `${tid}.phases[${i}]`;
          return {
            maxLevel: req(p, "maxLevel", w),
            rangeId: opt(p, "rangeId"),
            keyframes: keyframes(p, w),
          };
        }),
        talents: talents(ctx, t.talents, tid),
      };
    });

const archiveUnlock = (u, param, w) => {
  switch (u) {
    case "FAVOR":
      return { kind: "trust", trust: Number(param) };
    case "AWAKE": {
      const [phase, level] = param.split(";");
      return { kind: "phase", phase: Number(phase), level: Number(level || 1) };
    }
    case "DIRECT":
      return { kind: "none" };
    case "PATCH":
      return { kind: "patch", id: param };
  }
  throw new Error(`${w}: unknown unLockType ${u}`);
};

const archive = (id) => {
  const hb = key(handbook.handbookDict, id, "handbook_info_table");
  return req(hb, "storyTextAudio", id).map((s, i) => {
    const w = `${id}.archive[${i}]`;
    const st = req(s, "stories.0", w);
    return {
      title: opt(s, "storyTitle") || "",
      unlock: archiveUnlock(
        req(st, "unLockType", w),
        opt(st, "unLockParam") || "",
        w,
      ),
      text: opt(st, "storyText") || "",
    };
  });
};

const brandOf = (groupId) => {
  const b = Object.values(req(skinTable, "brandList", "skin_table")).find((b) =>
    (b.groupList || []).some((g) => g.skinGroupId === groupId),
  );
  return b
    ? {
        id: req(b, "brandId", groupId),
        name: opt(b, "brandName") || "",
        capital: opt(b, "brandCapitalName") || "",
      }
    : null;
};

const skin = (s, id) => {
  const w = req(s, "skinId", id);
  const d = req(s, "displaySkin", w);
  const groupId = req(d, "skinGroupId", w);
  const elite = /^ILLUST_(\d)$/.exec(groupId)?.[1];
  return {
    id: w,
    name: opt(d, "skinName") || req(d, "skinGroupName", w),
    group: req(d, "skinGroupName", w),
    groupId,
    elite: elite == null ? null : Number(elite),
    brand: brandOf(groupId),
    colors: (d.colorList || []).filter(Boolean),
    portraitId: req(s, "portraitId", w),
    avatarId: req(s, "avatarId", w),
    chibi:
      s.battleSkin?.skinOrPrefabId &&
      s.battleSkin.skinOrPrefabId !== "DefaultSkin"
        ? s.battleSkin.skinOrPrefabId
        : id,
    artists: d.drawerList || [],
    text: (opt(d, "content") || "")
      .replace(/<\/?color[^>]*>/g, "")
      .replace(/^[^.\n]*\/[^.\n]*\.\s*/, "")
      .trim(),
    paid: !!s.isBuySkin,
    released: opt(d, "getTime")
      ? new Date(req(d, "getTime", w) * 1000).toISOString().slice(0, 10)
      : null,
  };
};

const formOf = (tmplId) =>
  patches.patchDetailInfoList?.[tmplId]?.infoParam ?? null;

const skinList = (id) => {
  const list = Object.values(skinTable.charSkins)
    .filter((s) => s.charId === id)
    .map((s) => ({ ...skin(s, id), form: formOf(s.tmplId) }));
  const by = (s) => s.released ?? "";
  list.sort((a, b) => (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0));
  for (const s of list)
    if (s.elite != null) {
      const shared = list.some(
        (o) => o !== s && o.elite === s.elite && o.form !== s.form,
      );
      s.name = shared ? `Elite ${s.elite} ${s.form}` : `Elite ${s.elite}`;
    }
  return list;
};

const skillLevel = (ctx, lv, w) => ({
  name: opt(lv, "name") || "",
  text: rich(ctx, opt(lv, "description")),
  skillType: req(lv, "skillType", w),
  durationType: req(lv, "durationType", w),
  spType: req(lv, "spData.spType", w),
  spCost: req(lv, "spData.spCost", w),
  initSp: req(lv, "spData.initSp", w),
  maxCharge: req(lv, "spData.maxChargeTime", w),
  duration: req(lv, "duration", w),
  rangeId: opt(lv, "rangeId"),
  blackboard: bb(lv.blackboard),
});

const skillList = (ctx, c, id) =>
  req(c, "skills", id).map((s, i) => {
    const sid = req(s, "skillId", `${id}.skills[${i}]`);
    const e = key(skillTable, sid, "skill_table");
    return {
      id: sid,
      index: i,
      unlock: cond(req(s, "unlockCond", sid), sid),
      levels: req(e, "levels", sid).map((lv, j) =>
        skillLevel(ctx, lv, `${sid}.levels[${j}]`),
      ),
      masteryCost: req(s, "levelUpCostCond", sid).map((m, j) => ({
        unlock: cond(req(m, "unlockCond", sid), sid),
        seconds: req(m, "lvlUpTime", sid),
        cost: cost(ctx, opt(m, "levelUpCost"), `${sid}.mastery[${j}]`),
      })),
    };
  });

const trustBonus = (c, id) => {
  const d = opt(c, "favorKeyFrames")?.at(-1)?.data;
  const w = `${id}.favorKeyFrames`;
  return d
    ? { hp: req(d, "maxHp", w), atk: req(d, "atk", w), def: req(d, "def", w) }
    : { hp: 0, atk: 0, def: 0 };
};

const inlineItems = (ctx) => {
  const out = {};
  for (const iid of ctx.items) {
    const it = key(items.items, iid, "item_table");
    out[iid] = {
      name: opt(it, "name") || "",
      icon: req(it, "iconId", iid),
      rarity: RARITY(req(it, "rarity", iid)),
    };
  }
  return out;
};

const inlineTerms = (ctx) => {
  const out = {};
  const queue = [];
  const enqueue = (text) => {
    for (const m of text.matchAll(TERM_RE))
      if (!(m[1] in out)) queue.push(m[1]);
  };
  ctx.texts.forEach(enqueue);
  while (queue.length) {
    const k = queue.shift();
    if (k in out) continue;
    const t = key(
      consts.termDescriptionDict,
      k,
      "gamedata_const.termDescriptionDict",
    );
    out[k] = {
      name: opt(t, "termName") || "",
      text: opt(t, "description") || "",
    };
    enqueue(out[k].text);
  }
  return out;
};

function extract(id) {
  const c = chars[id];
  if (!c) throw new Error(`no character ${id}`);
  const ctx = newCtx();
  const rarity = RARITY(req(c, "rarity", id));
  const subProf = key(
    uniequip.subProfDict,
    req(c, "subProfessionId", id),
    "uniequip_table.subProfDict",
  );
  const phaseList = phases(ctx, c, rarity, id);
  const moduleList = modules(ctx, id);
  const tokenList = tokens(ctx, c);
  const description = rich(ctx, opt(c, "description"));
  const trait = (opt(c, "trait.candidates") || []).map((cd) => ({
    phase: PHASE(req(cd, "unlockCondition.phase", `${id}.trait`)),
    potential: req(cd, "requiredPotentialRank", `${id}.trait`) + 1,
    text: rich(ctx, opt(cd, "overrideDescripton")),
    blackboard: bb(cd.blackboard),
  }));
  const talentList = talents(ctx, c.talents, id);
  const skills = skillList(ctx, c, id);
  const skillLevelCost = req(c, "allSkillLvlup", id).map((s, i) => ({
    unlock: cond(req(s, "unlockCond", `${id}.allSkillLvlup[${i}]`), id),
    cost: cost(ctx, opt(s, "lvlUpCost"), id),
  }));
  return {
    source: {
      repo: req(source, "repo", "source.json"),
      commit: req(source, "commit", "source.json"),
      date: req(source, "date", "source.json"),
    },
    id,
    name: req(c, "name", id),
    appellation: (opt(c, "appellation") || "").trim(),
    code: req(c, "displayNumber", id),
    rarity,
    profession: req(c, "profession", id),
    subProfession: {
      id: c.subProfessionId,
      name: opt(subProf, "subProfessionName") || "",
    },
    position: req(c, "position", id),
    tags: c.tagList || [],
    nation: opt(c, "nationId"),
    group: opt(c, "groupId"),
    team: opt(c, "teamId"),
    spTargetType: opt(c, "spTargetType"),
    spTargetId: opt(c, "spTargetId"),
    description,
    itemUsage: opt(c, "itemUsage") || "",
    itemDesc: opt(c, "itemDesc") || "",
    itemObtainApproach: opt(c, "itemObtainApproach"),
    trait,
    phases: phaseList,
    trustBonus: trustBonus(c, id),
    potentials: req(c, "potentialRanks", id).map((p, i) => {
      const w = `${id}.potentialRanks[${i}]`;
      return {
        rank: i + FIRST_POTENTIAL_RANK,
        text: opt(p, "description") || "",
        modifiers: (opt(p, "buff.attributes.attributeModifiers") || []).map(
          (m) => ({
            attribute: req(m, "attributeType", w),
            value: req(m, "value", w),
          }),
        ),
      };
    }),
    talents: talentList,
    skills,
    skillLevelCost,
    modules: moduleList,
    tokens: tokenList,
    skins: skinList(id),
    voice: voiceCast(id),
    release: releaseOf(id),
    ranges: rangesOf(id),
    archive: archive(id),
    items: inlineItems(ctx),
    terms: inlineTerms(ctx),
  };
}

await mkdir(OUT, { recursive: true });
for (const id of ids) {
  const doc = extract(id);
  const file = path.join(OUT, `${id}.json`);
  await writeFile(file, JSON.stringify(doc, null, 1) + "\n");
  console.log(
    `${id} -> ${path.relative(process.cwd(), file)} (${doc.skills.length} skills, ${doc.modules.length} modules, ${doc.skins.length} skins, ${doc.archive.length} files, ${Object.keys(doc.items).length} items, ${Object.keys(doc.terms).length} terms)`,
  );
}

const index = {};
for (const id of roster) {
  const c = key(chars, id, "character_table");
  const name = req(c, "name", id);
  const s = slug(name);
  if (index[s])
    throw new Error(`slug ${s}: ${index[s].id} and ${id} are both "${name}"`);
  index[s] = {
    id,
    name,
    profession: req(c, "profession", id),
    rarity: RARITY(req(c, "rarity", id)),
  };
}
await writeFile(
  path.join(OUT, "index.json"),
  JSON.stringify(index, null, 1) + "\n",
);
console.log(`index.json (${Object.keys(index).length} operators)`);

const wiki = JSON.parse(await readFile(path.join(NAMES, "wiki.json"), "utf8"));
const byName = Object.fromEntries(
  Object.entries(index).map(([s, { name }]) => [name, s]),
);
const forms = {};
for (const [s, { name }] of Object.entries(index)) {
  const original = wiki.alternates[name];
  if (original === undefined) continue;
  if (!Object.hasOwn(byName, original)) {
    console.warn(
      `wiki: "${name}" is paired with "${original}", not an operator`,
    );
    continue;
  }
  (forms[byName[original]] ??= []).push(s);
}
for (const [name, original] of Object.entries(wiki.alternates))
  if (!Object.hasOwn(byName, name))
    console.warn(`wiki: "${name}" (of ${original}) is not in the roster yet`);
const paired = new Set(Object.values(forms).flat());
for (const [s, { id }] of Object.entries(index))
  if (/^char_10\d\d_/.test(id) && !paired.has(s))
    console.warn(`wiki: ${id} ${s} looks like an alternate it has not paired`);
for (const [alias, name] of Object.entries(wiki.redirects))
  if (!Object.hasOwn(byName, name))
    console.warn(`wiki: "${alias}" redirects to "${name}", not an operator`);
const named = [
  ...Object.entries(index).map(([s, { name }]) => ({
    alias: name.normalize("NFKD"),
    slug: s,
    source: "name",
  })),
  ...Object.entries(wiki.redirects)
    .filter(([, name]) => Object.hasOwn(byName, name))
    .map(([alias, name]) => ({ alias, slug: byName[name], source: "wiki" })),
];
const { aliases, errors } = deriveAliases(Object.keys(index), forms, named);
if (errors.length) throw new Error(`aliases:\n  ${errors.join("\n  ")}`);
await writeFile(
  path.join(OUT, "aliases.json"),
  JSON.stringify(aliases, null, 1) + "\n",
);
console.log(
  `aliases.json (${Object.keys(aliases).length} aliases, ${paired.size} alternate forms)`,
);
