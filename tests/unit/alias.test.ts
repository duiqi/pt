import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveAliases } from "../../src/data/alias.ts";

const slugs = [
  "chen",
  "chen-the-holungday",
  "chen-the-dawnstreak",
  "kaltsit",
  "kaltsit-esperanta",
  "noir-corne",
  "rathalos-s-noir-corne",
  "yato",
  "kirin-r-yato",
  "fang",
  "fang-the-fire-sharpened",
  "gallus",
];

const forms = {
  chen: ["chen-the-holungday", "chen-the-dawnstreak"],
  kaltsit: ["kaltsit-esperanta"],
  "noir-corne": ["rathalos-s-noir-corne"],
  yato: ["kirin-r-yato"],
  fang: ["fang-the-fire-sharpened"],
};

const row = (alias: string, slug: string, source = "nicknames") => ({
  alias,
  slug,
  source,
});

test("digit and alter suffixes select forms", () => {
  const { aliases, errors } = deriveAliases(slugs, forms, []);
  assert.deepEqual(errors, []);
  assert.equal(aliases.chen2, "chen-the-holungday");
  assert.equal(aliases.chen3, "chen-the-dawnstreak");
  assert.equal(aliases.chenalter, "chen-the-holungday");
  assert.equal(aliases.chenalteralter, "chen-the-dawnstreak");
  assert.equal(aliases.noircorne2, "rathalos-s-noir-corne");
});

test("suffixes stop after the last form", () => {
  const { aliases } = deriveAliases(slugs, forms, []);
  assert.equal(aliases.chen4, undefined);
  assert.equal(aliases.chenalteralteralter, undefined);
  assert.equal(aliases.kaltsit3, undefined);
});

test("nicknames inherit suffixes", () => {
  const named = [
    row("kal", "kaltsit", "wiki"),
    row("noir", "noir-corne"),
    row("chalter", "chen-the-holungday"),
  ];
  const { aliases } = deriveAliases(slugs, forms, named);
  assert.equal(aliases.kal2, "kaltsit-esperanta");
  assert.equal(aliases.kalalter, "kaltsit-esperanta");
  assert.equal(aliases.noir2, "rathalos-s-noir-corne");
  assert.equal(aliases.chalteralter, "chen-the-dawnstreak");
  assert.equal(aliases.chalter2, undefined);
});

test("derived suffixes do not compound", () => {
  const { aliases } = deriveAliases(slugs, forms, [row("kal", "kaltsit")]);
  assert.equal(aliases.chen2alter, undefined);
  assert.equal(aliases.chenalter2, undefined);
  assert.equal(aliases.chentheholungdayalter, "chen-the-dawnstreak");
  assert.equal(aliases.kal2alter, undefined);
});

test("matching spellings across sources are allowed", () => {
  const named = [
    row("Yato alter", "kirin-r-yato", "wiki"),
    row("yalter", "kirin-r-yato"),
    row("Yalter", "kirin-r-yato", "wiki"),
  ];
  const { aliases, errors } = deriveAliases(slugs, forms, named);
  assert.deepEqual(errors, []);
  assert.equal(aliases.yatoalter, "kirin-r-yato");
  assert.equal(aliases.yalter, "kirin-r-yato");
});

test("conflicting spellings are rejected", () => {
  const named = [
    row("falter", "fang-the-fire-sharpened"),
    row("Falter", "kirin-r-yato", "wiki"),
  ];
  const { errors } = deriveAliases(slugs, forms, named);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /fang-the-fire-sharpened/);
  assert.match(errors[0], /kirin-r-yato/);
});

test("nicknames cannot shadow another slug", () => {
  const { errors } = deriveAliases(slugs, forms, [row("gallus", "chen")]);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /gallus/);
  assert.match(errors[0], /chen/);
});

test("unknown operators are rejected", () => {
  const typo = deriveAliases(slugs, forms, [row("ghost", "nobody")]);
  assert.equal(typo.errors.length, 1);
  assert.match(typo.errors[0], /nobody/);

  const badForm = deriveAliases(
    slugs,
    { ...forms, kaltsit: ["kaltsit-esparanta"] },
    [],
  );
  assert.equal(badForm.errors.length, 1);
  assert.match(badForm.errors[0], /kaltsit-esparanta/);

  const badBase = deriveAliases(slugs, { ...forms, theresa: ["chen"] }, []);
  assert.equal(badBase.errors.length, 1);
  assert.match(badBase.errors[0], /theresa/);
});

test("self-aliases are omitted", () => {
  const named = [row("Noir Corne", "noir-corne", "wiki")];
  const { aliases } = deriveAliases(slugs, forms, named);
  assert.equal("noircorne" in aliases, false);
});
