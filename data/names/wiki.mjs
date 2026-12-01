import { writeFile } from "node:fs/promises";
import path from "node:path";

const API = "https://arknights.wiki.gg/api.php";
const OUT = path.join(import.meta.dirname, "wiki.json");
const UA = { "User-Agent": "ptilopsis-names/0.1" };

const query = async (params) => {
  const url = `${API}?${new URLSearchParams({ ...params, format: "json" })}`;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const d = await r.json();
  if (d.error) throw new Error(`${url}: ${d.error.code}: ${d.error.info}`);
  return d;
};

const paged = async (params, key) => {
  const out = [];
  let next = {};
  do {
    const d = await query({ ...params, ...next });
    out.push(...d.query[key]);
    next = d.continue ?? null;
  } while (next);
  return out;
};

const titlesIn = async (category) =>
  (
    await paged(
      {
        action: "query",
        list: "categorymembers",
        cmtitle: category,
        cmnamespace: "0",
        cmlimit: "500",
      },
      "categorymembers",
    )
  ).map((m) => m.title);

const redirectsInto = async (category) => {
  const pairs = {};
  let next = {};
  do {
    const d = await query({
      action: "query",
      generator: "categorymembers",
      gcmtitle: category,
      gcmnamespace: "0",
      gcmlimit: "500",
      prop: "redirects",
      rdnamespace: "0",
      rdlimit: "500",
      ...next,
    });
    for (const p of Object.values(d.query.pages))
      for (const r of p.redirects ?? []) pairs[r.title] = p.title;
    next = d.continue ?? null;
  } while (next);
  return pairs;
};

const originalsOf = async (titles) => {
  const pairs = {};
  for (let i = 0; i < titles.length; i += 50) {
    const d = await query({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      titles: titles.slice(i, i + 50).join("|"),
    });
    for (const p of Object.values(d.query.pages)) {
      const text = p.revisions?.[0]?.slots?.main?.["*"] ?? "";
      const m = /^\|\s*original\s*=\s*([^|}\n]+)/m.exec(text);
      if (m) pairs[p.title] = m[1].trim();
    }
  }
  return pairs;
};

const sorted = (o) =>
  Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

const [redirects, alternates] = await Promise.all([
  redirectsInto("Category:Operator"),
  originalsOf(await titlesIn("Category:Alternate Operator")),
]);
if (!Object.keys(redirects).length || !Object.keys(alternates).length)
  throw new Error("the wiki answered with nothing; not writing");

await writeFile(
  OUT,
  JSON.stringify(
    { redirects: sorted(redirects), alternates: sorted(alternates) },
    null,
    2,
  ) + "\n",
);
console.log(
  `${OUT}: ${Object.keys(redirects).length} redirects, ${Object.keys(alternates).length} alternates`,
);
