import { test } from "node:test";
import assert from "node:assert/strict";
import { aliasKey, slug } from "../../src/data/slug.ts";

test("diacritic normalization + punctuation strip", () => {
  assert.equal(slug("Pozëmka"), "pozemka");
  assert.equal(slug("Młynar"), "mlynar");
  assert.equal(slug("Wiš'adel"), "wisadel");
  assert.equal(slug("Eyjafjalla the Hvít Aska"), "eyjafjalla-the-hvit-aska");
  assert.equal(slug("Nyamu Yūtenji"), "nyamu-yutenji");
  assert.equal(slug("Kal'tsit"), "kaltsit");
  assert.equal(slug("Ch'en the Holungday"), "chen-the-holungday");
});

test("a superscript is not a digit", () => {
  assert.equal(slug("GALLUS²"), "gallus");
  assert.equal(slug("Lancet-2"), "lancet-2");
});

test("the alias key ignores case, spaces and hyphens", () => {
  assert.equal(aliasKey("Skadi Alter"), "skadialter");
  assert.equal(aliasKey("noir-corne-2"), "noircorne2");
  assert.equal(aliasKey("/"), "");
});

test("idempotent canonicalization", () => {
  for (const name of [
    "Pozëmka",
    "Młynar",
    "Wiš'adel",
    "Eyjafjalla the Hvít Aska",
    "GALLUS²",
    "Ch'en the Holungday",
    "Mr. Nothing",
    "'Justice Knight'",
    "Nine-Colored Deer",
  ])
    assert.equal(aliasKey(slug(name)), aliasKey(name));
});
