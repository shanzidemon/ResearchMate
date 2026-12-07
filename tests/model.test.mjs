import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contactLink,
  fitReasons,
  matchesSearch,
  safeNext,
  tags,
  dhakaDate,
} from "../lib/model.ts";
const post = {
  title: "বাংলা পণ্য মূল্যায়ন",
  domain: "Data Science",
  subdomain: "NLP",
  skills: ["Annotation"],
  roles: ["Data analysis"],
  hours: 3,
};
test("normalized tags and independent fit explanations", () => {
  assert.deepEqual(fitReasons(post, { skills: [" annotation  "], hours: 4 }), [
    "Skill in common: Annotation",
    "Fits your 4 hours/week",
  ]);
  assert.deepEqual(fitReasons(post, { skills: [], hours: null }), []);
  assert.deepEqual(
    fitReasons({ ...post, hours: null }, { skills: [], hours: 4 }),
    [],
  );
  assert.deepEqual(fitReasons(post, null), []);
  assert.deepEqual(fitReasons(post, { skills: ["annotate"], hours: 2 }), []);
  assert.deepEqual(tags(" A, , B, A"), ["A", "B"]);
});
test("Bangla, mixed case and role search", () => {
  for (const query of ["বাংলা", "বাংলা nlp", "analysis", "ANNOTATION"])
    assert.ok(matchesSearch(post, query));
  assert.equal(matchesSearch(post, "robotics"), false);
});
test("sign-in destinations stay local", () => {
  for (const url of [
    "//outside.test",
    "https://outside.test",
    "/\\outside.test",
    "///outside.test",
  ])
    assert.equal(safeNext(url), "/");
  assert.equal(
    safeNext("/opportunity/123?back=%2F%3Fq%3Dnlp"),
    "/opportunity/123?back=%2F%3Fq%3Dnlp",
  );
});
test("deadline changes at Dhaka midnight", () => {
  assert.equal(dhakaDate(new Date("2026-12-07T17:59:59Z")), "2026-12-07");
  assert.equal(dhakaDate(new Date("2026-12-07T18:00:00Z")), "2026-12-08");
});

test("mail actions encode the selected recipient", () => {
  assert.equal(contactLink("a+b@example.test"), "mailto:a%2Bb@example.test");
  assert.equal(contactLink("a?b@example.test"), "mailto:a%3Fb@example.test");
});
