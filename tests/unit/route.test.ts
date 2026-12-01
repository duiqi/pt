import { test } from "node:test";
import assert from "node:assert/strict";
import { operatorPath, router } from "../../src/route.ts";

const index = {
  kaltsit: {
    id: "char_003_kalts",
    name: "Kal'tsit",
    profession: "MEDIC",
    rarity: 6,
  },
  "skadi-the-corrupting-heart": {
    id: "char_1012_skadi2",
    name: "Skadi the Corrupting Heart",
    profession: "SUPPORT",
    rarity: 6,
  },
  gallus: { id: "char_x", name: "GALLUS²", profession: "SNIPER", rarity: 5 },
};

const resolve = router(index, {
  skalter: "skadi-the-corrupting-heart",
  skadialter: "skadi-the-corrupting-heart",
  gallus2: "gallus",
});

test("operator routes", () => {
  assert.equal(resolve("/operator/kaltsit"), "kaltsit");
  assert.equal(resolve("/operator/skalter"), "skadi-the-corrupting-heart");
  assert.equal(
    resolve("/operator/Skadi%20Alter/"),
    "skadi-the-corrupting-heart",
  );
  assert.equal(resolve("/operator/Kal'tsit"), "kaltsit");
  assert.equal(resolve("/operator/gallus%C2%B2"), "gallus");
  assert.equal(resolve("/operator/gallus2"), "gallus");
});

test("operator path", () => {
  assert.equal(operatorPath("kaltsit"), "/operator/kaltsit");
});

test("bare routes", () => {
  assert.equal(resolve("/kaltsit"), "kaltsit");
  assert.equal(resolve("/skalter"), "skadi-the-corrupting-heart");
  assert.equal(resolve("/Kal'tsit/"), "kaltsit");
});

test("unknown routes", () => {
  assert.equal(resolve("/"), undefined);
  assert.equal(resolve("/operator/"), undefined);
  assert.equal(resolve("/operator/nobody"), undefined);
  assert.equal(resolve("/operator/constructor"), undefined);
  assert.equal(resolve("/operator/__proto__"), undefined);
});

test("only the first segment names the operator", () => {
  assert.equal(resolve("/operator/kaltsit/2"), "kaltsit");
  assert.equal(resolve("/operator/gallus/2"), "gallus");
  assert.equal(resolve("/skalter/skills"), "skadi-the-corrupting-heart");
});

test("bad encoding", () => {
  assert.equal(resolve("/operator/%E0%A4%A"), undefined);
});
