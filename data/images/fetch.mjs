import { readFile, writeFile, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { imageName, img } from "../../src/ui/assets.ts";

const HERE = import.meta.dirname;
const DOCS = path.join(HERE, "../../public/data/operators");
const OUT = path.join(HERE, "../../public/img");
const manifest = JSON.parse(
  await readFile(path.join(HERE, "manifest.json"), "utf8"),
);
const force = process.argv.includes("--force");
const ids = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = ids.length
  ? ids.map((id) => `${id}.json`)
  : (await readdir(DOCS)).filter(
      (f) => f.endsWith(".json") && f !== "index.json",
    );

const wanted = new Set(manifest.ui);
const brandOf = new Map();
for (const f of files) {
  const op = JSON.parse(await readFile(path.join(DOCS, f), "utf8"));
  wanted.add(img.cls(op.profession).replace(/^.*\/img\//, ""));
  wanted.add(`ui/subclass/sub_${op.subProfession.id}_icon.png`);
  if (op.nation) wanted.add(`factions/logo_${op.nation}.png`);
  for (const s of op.skills) wanted.add(`skills/skill_icon_${s.id}.png`);
  for (const m of op.modules)
    if (m.stages.length) {
      wanted.add(`equip/icon/${m.icon}.png`);
      wanted.add(`equip/type/${m.typeIcon}.png`);
    }
  for (const t of op.tokens) wanted.add(`avatars/${t.id}.png`);
  for (const it of Object.values(op.items)) wanted.add(`items/${it.icon}.png`);
  for (const s of op.skins) {
    wanted.add(`avatars/${s.avatarId}.png`);
    wanted.add(`characters/${s.portraitId}.png`);
    if (s.brand)
      for (const v of ["", "_deco"]) {
        const rel = `skingroups/${s.groupId}${v}.png`;
        wanted.add(rel);
        brandOf.set(rel, { brand: s.brand.id, variant: v });
      }
  }
}

let skinTable;
const brandGroups = async (brandId) => {
  skinTable ??= await readFile(
    path.join(HERE, "../.cache/gamedata/skin_table.json"),
    "utf8",
  )
    .then(JSON.parse)
    .catch(() => null);
  return (skinTable?.brandList?.[brandId]?.groupList ?? []).map(
    (g) => g.skinGroupId,
  );
};

let fetched = 0,
  kept = 0;
const unmirrored = [];
for (const rel of [...wanted].sort()) {
  const file = path.join(OUT, imageName(rel));
  if (!force && (await stat(file).catch(() => null))) {
    kept++;
    continue;
  }
  let r = await fetch(`${manifest.mirror}/${rel.replaceAll("#", "%23")}`);
  if (!r.ok && brandOf.has(rel)) {
    const { brand, variant } = brandOf.get(rel);
    for (const g of await brandGroups(brand)) {
      const alt = `skingroups/${g}${variant}.png`;
      if (alt === rel) continue;
      r = await fetch(`${manifest.mirror}/${alt.replaceAll("#", "%23")}`);
      if (r.ok) {
        console.log(`  ${rel} <- ${alt}`);
        break;
      }
    }
  }
  if (!r.ok && manifest.fallback)
    r = await fetch(`${manifest.fallback}/${rel.replaceAll("#", "%23")}`);
  if (!r.ok) {
    unmirrored.push(`${rel} (${r.status})`);
    continue;
  }
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await r.arrayBuffer()));
  fetched++;
}
console.log(
  `images: ${fetched} fetched, ${kept} kept, ${unmirrored.length} not on a mirror (${wanted.size} wanted)`,
);
for (const u of unmirrored) console.log(`  missing ${u}`);
