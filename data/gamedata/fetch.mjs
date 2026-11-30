import { mkdir, writeFile, readFile, stat } from "node:fs/promises";
import path from "node:path";

const LOCK = path.join(import.meta.dirname, "gamedata.lock.json");
const OUT = path.join(import.meta.dirname, "../.cache/gamedata");
const REPO = "ArknightsAssets/ArknightsGamedata";
const BRANCH = "master";
const TABLES = [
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
];
const update = process.argv.includes("--update");
const force = process.argv.includes("--force") || update;

let lock = await readFile(LOCK, "utf8")
  .then(JSON.parse)
  .catch(() => null);
if (update || !lock) {
  const r = await fetch(
    `https://api.github.com/repos/${REPO}/commits/${BRANCH}`,
  );
  if (!r.ok)
    throw new Error(`cannot resolve ${REPO}@${BRANCH}: HTTP ${r.status}`);
  const j = await r.json();
  lock = {
    repo: REPO,
    branch: BRANCH,
    commit: j.sha,
    date: j.commit.committer.date,
  };
  await writeFile(LOCK, JSON.stringify(lock, null, 2) + "\n");
  console.log(`pin    ${lock.commit.slice(0, 7)} ${lock.date}`);
}

await mkdir(OUT, { recursive: true });
const cached = await readFile(path.join(OUT, "source.json"), "utf8")
  .then(JSON.parse)
  .catch(() => null);
const stale = cached?.commit !== lock.commit;

const pull = async (server, t, name) => {
  const file = path.join(OUT, `${name}.json`);
  if (!force && !stale && (await stat(file).catch(() => null))) {
    console.log(`keep   ${name}`);
    return;
  }
  const url = `https://raw.githubusercontent.com/${lock.repo}/${lock.commit}/${server}/gamedata/excel/${t}.json`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  await writeFile(file, buf);
  console.log(`fetch  ${name}  ${(buf.length / 1e6).toFixed(1)} MB`);
};
for (const t of TABLES) await pull("en", t, t);
await pull("cn", "character_table", "cn_character_table");

await writeFile(
  path.join(OUT, "source.json"),
  JSON.stringify(
    { repo: lock.repo, commit: lock.commit, date: lock.date },
    null,
    2,
  ) + "\n",
);
console.log(`source ${lock.repo}@${lock.commit.slice(0, 7)} (${lock.date})`);
