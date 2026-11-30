import { spawnSync } from "node:child_process";
import path from "node:path";

const HERE = import.meta.dirname;
const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const ids = args.filter((a) => !a.startsWith("--"));

const steps = [
  ["gamedata/fetch.mjs", flags],
  ["gamedata/extract.mjs", [...flags, ...ids]],
  ["images/fetch.mjs", [...flags, ...ids]],
  ["images/heads.mjs", flags],
];

for (const [script, argv] of steps) {
  const r = spawnSync(process.execPath, [path.join(HERE, script), ...argv], {
    stdio: "inherit",
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
