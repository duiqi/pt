import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";

const DATA = path.join(import.meta.dirname, "..");
const CACHE = path.join(DATA, ".cache/release");
const GAMEDATA = path.join(DATA, ".cache/gamedata");
const LOCK = path.join(DATA, "gamedata/gamedata.lock.json");
const OUT = path.join(import.meta.dirname, "release.json");
const PRTS =
  "https://m.prts.wiki/w/%E5%B9%B2%E5%91%98%E4%B8%8A%E7%BA%BF%E6%97%B6%E9%97%B4%E4%B8%80%E8%A7%88";
const WIKI = "https://arknights.wiki.gg/wiki/Operator/List/Release";
const EN_LAUNCH = "2020-01-16";
const PRTS_NAMES = {
  "阿米娅(近卫)": "char_1001_amiya2",
  "阿米娅(医疗)": "char_1037_amiya3",
};

const exists = (f) =>
  stat(f).then(
    () => true,
    () => false,
  );
const fetchTo = async (url, file) => {
  if (await exists(file)) return;
  const r = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) Firefox/133.0" },
  });
  if (!r.ok)
    throw new Error(`${url}: ${r.status}; fetch it by hand into ${file}`);
  await writeFile(file, await r.text());
};
await mkdir(CACHE, { recursive: true });
const PRTS_FILE = path.join(CACHE, "prts_release.html");
const WIKI_FILE = path.join(CACHE, "wikigg_release.html");
await fetchTo(PRTS, PRTS_FILE);
await fetchTo(WIKI, WIKI_FILE);
const J = async (f) => JSON.parse(await readFile(f, "utf8"));
const [en, consts, lock, cn] = await Promise.all([
  J(path.join(GAMEDATA, "character_table.json")),
  J(path.join(GAMEDATA, "gamedata_const.json")),
  J(LOCK),
  J(path.join(GAMEDATA, "cn_character_table.json")),
]);
const prtsHtml = await readFile(PRTS_FILE, "utf8");
const wikiHtml = await readFile(WIKI_FILE, "utf8");

const isOp = (c) =>
  c.profession !== "TOKEN" && c.profession !== "TRAP" && !c.isNotObtainable;
const roster = Object.keys(en).filter(
  (id) => id.startsWith("char_") && isOp(en[id]),
);
const cnRoster = Object.keys(cn).filter(
  (id) => id.startsWith("char_") && isOp(cn[id]),
);
const rarity = (c) => Number(String(c.rarity).replace("TIER_", ""));
const plain = (s) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
const tableRows = (html, file) => {
  const table = [...html.matchAll(/<table[\s\S]*?<\/table>/g)]
    .map((m) => m[0])
    .sort((a, b) => b.length - a.length)[0];
  if (!table) throw new Error(`no <table> in ${file}; delete it and run again`);
  return [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)]
    .map((m) =>
      [...m[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => plain(c[1])),
    )
    .filter((r) => r.length);
};
const revision = (html) => {
  const m = /wgRevisionId":(\d+)/.exec(html);
  return m ? Number(m[1]) : null;
};

const byCnName = new Map(cnRoster.map((id) => [cn[id].name, id]));
const prts = new Map();
for (const r of tableRows(prtsHtml, PRTS_FILE)) {
  const id = PRTS_NAMES[r[0]] ?? byCnName.get(r[0]);
  const m = /(\d{4})年(\d{1,2})月(\d{1,2})日(?: (\d{1,2}:\d{2}))?/.exec(
    r[2] ?? "",
  );
  if (!id || !m || prts.has(id)) continue;
  prts.set(id, {
    cn: `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`,
    time: m[4] ?? null,
    channel: r[3] || null,
  });
}
const byEnName = new Map(
  roster.map((id) => [en[id].name.replace(/^'|'$/g, ""), id]),
);
const WIKI_NAMES = {
  "Amiya (Guard)": "char_1001_amiya2",
  "Amiya (Medic)": "char_1037_amiya3",
};
const wiki = new Map();
for (const r of tableRows(wikiHtml, WIKI_FILE)) {
  const id = WIKI_NAMES[r[1]] ?? byEnName.get(r[1]);
  if (!id || r.length < 6) continue;
  wiki.set(id, {
    event: r[3] || null,
    en:
      r[3] === "Opening Event"
        ? EN_LAUNCH
        : (/^(\d{4}-\d{2}-\d{2})/.exec(r[5])?.[1] ?? null),
  });
}
const seen = new Map();
const tsv = path.join(CACHE, "first_seen.tsv");
if (await exists(tsv))
  for (const l of (await readFile(tsv, "utf8")).split("\n")) {
    const [id, d] = l.split("\t");
    if (id && d) seen.set(id, d.slice(0, 10));
  }
const firstCommitDay = [...seen.values()].sort()[0];

const order = new Map(roster.map((id, i) => [id, i]));
const cnOrder = new Map(cnRoster.map((id, i) => [id, i]));
for (let i = 1; i < roster.length; i++) {
  const a = roster[i - 1],
    b = roster[i];
  if (cnOrder.has(a) && cnOrder.has(b) && cnOrder.get(a) > cnOrder.get(b))
    throw new Error(
      `the EN and CN character tables disagree on order at ${a} / ${b}`,
    );
}
const starters = new Map(consts.initCharIdList.map((id, i) => [id, i]));

const ops = roster.map((id) => {
  const p = prts.get(id);
  if (!p)
    throw new Error(`${id} (${en[id].name}): no row in the PRTS release list`);
  const w = wiki.get(id);
  const seenDay = seen.get(id);
  return {
    id,
    name: en[id].name,
    rarity: rarity(en[id]),
    ...p,
    en: w?.en ?? null,
    event: w?.event ?? null,
    seen: seenDay && seenDay !== firstCommitDay ? seenDay : null,
    starter: starters.get(id) ?? null,
    order: order.get(id),
  };
});
const within = (a, b) =>
  (a.starter !== null) !== (b.starter !== null)
    ? a.starter !== null
      ? -1
      : 1
    : a.starter !== null
      ? a.starter - b.starter
      : b.rarity - a.rarity || a.order - b.order;
const str = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
ops.sort((a, b) => str(a.cn, b.cn) || within(a, b));
ops.forEach((o, i) => (o.rank = i + 1));
const enKey = (o) => o.en ?? o.cn;
[...ops]
  .sort((a, b) => str(enKey(a), enKey(b)) || str(a.cn, b.cn) || within(a, b))
  .forEach((o, i) => (o.rankEn = i + 1));

const out = {
  source: {
    prts: { url: PRTS, revision: revision(prtsHtml) },
    wiki: { url: WIKI, revision: revision(wikiHtml) },
    cn: { repo: lock.repo, commit: lock.commit },
    en: { repo: lock.repo, commit: lock.commit },
    datamineWalk: seen.size ? { firstCommitDay } : null,
  },
  rule: "see data/README.md#release",
  total: ops.length,
  operators: Object.fromEntries(
    ops.map((o) => [
      o.id,
      {
        name: o.name,
        rarity: o.rarity,
        rank: o.rank,
        rankEn: o.rankEn,
        cn: o.cn,
        time: o.time,
        channel: o.channel,
        en: o.en,
        event: o.event,
        seen: o.seen,
        starter: o.starter,
        order: o.order,
      },
    ]),
  ),
};
await writeFile(OUT, JSON.stringify(out, null, 2) + "\n");
console.log(
  `${ops.length} operators -> ${path.relative(process.cwd(), OUT)}; ${new Set(ops.map((o) => o.cn)).size} release days; ${ops.filter((o) => !o.en).length} without an EN day`,
);
