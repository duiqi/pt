import sharp from "sharp";
import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { imageName } from "../../src/ui/assets.ts";

const HERE = import.meta.dirname;
const DOCS = path.join(HERE, "../../public/data/operators");
const IMG = path.join(HERE, "../../public/img");
const OUT = path.join(HERE, "../../public/data/heads.json");
const OPAQUE = 128;
const COARSE_W = 128;
const FINE_W = 512;
const HEAD_FRACTION = { min: 0.08, max: 0.45, step: 0.02 };
const REFINE = { span: 0.02, step: 0.005, radius: 12 };
const MIN_HEAD_PX = 4;
const force = process.argv.includes("--force");
const exists = (f) =>
  stat(f).then(
    () => true,
    () => false,
  );

const done = force
  ? []
  : await readFile(OUT, "utf8")
      .then(JSON.parse)
      .catch(() => []);
const measured = new Set(done.map((r) => r.portrait));

const skins = [];
for (const f of await readdir(DOCS)) {
  if (!f.endsWith(".json") || f === "index.json") continue;
  const o = JSON.parse(await readFile(path.join(DOCS, f), "utf8"));
  for (const s of o.skins)
    skins.push({
      op: o.id,
      name: s.name,
      portrait: `public/img/characters/${imageName(s.portraitId)}.png`,
      avatar: `public/img/avatars/${imageName(s.avatarId)}.png`,
    });
}
const abs = (rel) => path.join(HERE, "../..", rel);

const raw = async (src, w) => {
  const im = sharp(src).ensureAlpha();
  const m = await im.metadata();
  const h = Math.round((m.height * w) / m.width);
  const { data } = await im
    .resize(w, h, { kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { w, h, data, W: m.width, H: m.height };
};
async function avatarCrop(src) {
  const { data, info } = await sharp(src)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > OPAQUE) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  return sharp(src)
    .ensureAlpha()
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 });
}
const opaquePoints = (A) => {
  const pts = [];
  for (let y = 0; y < A.h; y++)
    for (let x = 0; x < A.w; x++)
      if (A.data[(y * A.w + x) * 4 + 3] > OPAQUE) pts.push(x, y);
  return pts;
};
function scoreAt(P, A, pts, x, y, limit) {
  let s = 0;
  for (let i = 0; i < pts.length; i += 2) {
    const a = (pts[i + 1] * A.w + pts[i]) * 4,
      p = ((y + pts[i + 1]) * P.w + x + pts[i]) * 4;
    s +=
      Math.abs(A.data[a] - P.data[p]) +
      Math.abs(A.data[a + 1] - P.data[p + 1]) +
      Math.abs(A.data[a + 2] - P.data[p + 2]);
    if (s > limit) break;
  }
  return s / (pts.length / 2) / 3;
}
function search(P, A, win) {
  const pts = opaquePoints(A);
  const n = pts.length / 2;
  if (!n) return null;
  let best = { score: Infinity };
  const xs = win
    ? [Math.max(0, win.x0), Math.min(P.w - A.w, win.x1)]
    : [0, P.w - A.w];
  const ys = win
    ? [Math.max(0, win.y0), Math.min(P.h - A.h, win.y1)]
    : [0, P.h - A.h];
  const cand = [];
  for (let y = ys[0]; y <= ys[1]; y++)
    for (let x = xs[0]; x <= xs[1]; x++) {
      const s = scoreAt(P, A, pts, x, y, best.score * n * 3);
      cand.push([s, x, y]);
      if (s < best.score) best = { score: s, x, y };
    }
  return { best, cand, pts };
}

const out = [...done];
let added = 0;
for (const k of skins) {
  if (measured.has(k.portrait)) continue;
  if (!(await exists(abs(k.portrait))) || !(await exists(abs(k.avatar))))
    continue;
  const A0 = await avatarCrop(abs(k.avatar));
  if (!A0) {
    console.log(k.op.padEnd(16), k.name.padEnd(24), "skip: avatar is blank");
    continue;
  }
  const am = await A0.metadata();
  const P = await raw(abs(k.portrait), COARSE_W);
  let best = null;
  for (
    let f = HEAD_FRACTION.min;
    f <= HEAD_FRACTION.max;
    f += HEAD_FRACTION.step
  ) {
    const aw = Math.max(MIN_HEAD_PX, Math.round(P.w * f)),
      ah = Math.round((am.height * aw) / am.width);
    const { data } = await A0.clone()
      .resize(aw, ah)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const A = { w: aw, h: ah, data };
    const r = search(P, A, null);
    if (!r) continue;
    if (!best || r.best.score < best.score)
      best = { ...r.best, f, aw, ah, A, pts: r.pts, cand: r.cand };
  }
  if (best?.x === undefined) {
    console.log(k.op.padEnd(16), k.name.padEnd(24), "skip: no head found");
    continue;
  }
  const ru = best.cand
    .filter(
      ([, x, y]) =>
        Math.abs(x - best.x) > best.aw / 2 ||
        Math.abs(y - best.y) > best.ah / 2,
    )
    .sort((a, b) => a[0] - b[0])[0];
  const runnerUp = ru
    ? scoreAt(P, best.A, best.pts, ru[1], ru[2], Infinity)
    : null;
  const F = await raw(abs(k.portrait), FINE_W);
  const m = FINE_W / COARSE_W;
  let fine = null;
  for (
    let f = best.f - REFINE.span;
    f <= best.f + REFINE.span;
    f += REFINE.step
  ) {
    const aw = Math.round(F.w * f),
      ah = Math.round((am.height * aw) / am.width);
    const { data } = await A0.clone()
      .resize(aw, ah)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const cx = best.x * m,
      cy = best.y * m;
    const r = search(
      F,
      { w: aw, h: ah, data },
      {
        x0: cx - REFINE.radius,
        x1: cx + REFINE.radius,
        y0: cy - REFINE.radius,
        y1: cy + REFINE.radius,
      },
    );
    if (!r) continue;
    if (!fine || r.best.score < fine.score) fine = { ...r.best, aw, ah };
  }
  if (fine?.x === undefined) {
    console.log(k.op.padEnd(16), k.name.padEnd(24), "skip: refine failed");
    continue;
  }
  const row = {
    op: k.op,
    name: k.name,
    portrait: k.portrait,
    avatar: k.avatar,
    canvas: [P.W, P.H],
    head: [fine.x / F.w, fine.y / F.h, fine.aw / F.w, fine.ah / F.h].map(
      (v) => +v.toFixed(4),
    ),
    score: +best.score.toFixed(1),
    runnerUp: runnerUp === null ? null : +runnerUp.toFixed(1),
  };
  out.push(row);
  added++;
  await writeFile(OUT, JSON.stringify(out, null, 1));
  console.log(
    row.op.padEnd(16),
    row.name.padEnd(24),
    "head",
    row.head.join(" "),
    "score",
    row.score,
    "runner-up",
    row.runnerUp,
  );
}
await writeFile(OUT, JSON.stringify(out, null, 1));
console.log(`heads: ${added} measured, ${out.length} in all`);
