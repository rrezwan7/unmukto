import test from "node:test";
import assert from "node:assert/strict";
import { parseContent, sections, pathFor, whatsApp } from "../src/lib/website";
import { contact, questions, startingContent } from "../src/lib/website-defaults";

test("all bilingual starting content is valid and routes are unique", () => {
  for (const key of sections)
    assert.deepEqual(parseContent(key, JSON.stringify(startingContent[key])), startingContent[key]);
  assert.equal(new Set(sections.map(pathFor)).size, 7);
});
test("a draft can be incomplete but a public article requires both languages", () => {
  const data = JSON.stringify({ en: "Some text", bn: " " });
  assert.ok(parseContent("privacy", data, true));
  assert.equal(parseContent("privacy", data), null);
  for (const bad of ["{}", "{", JSON.stringify({ bn: "টেস্ট", en: "a".repeat(18001) })])
    assert.equal(parseContent("about", bad), null);
});
test("FAQ editing preserves ordering and hidden flags and validates visible translations", () => {
  const rows = [questions[2], { ...questions[0], hidden: true }];
  assert.deepEqual(parseContent("faq", JSON.stringify(rows)), rows);
  for (const bad of [{ category: 100 }, { question: { en: "", bn: "কি" } }, { hidden: "yes" }]) {
    assert.equal(parseContent("faq", JSON.stringify([{ ...questions[0], ...bad }])), null);
  }
});
test("contact fields cannot inject arbitrary links or email headers", () => {
  for (const change of [
    { email: "a@example.com?bcc=b@example.com" },
    { whatsapp: "123" },
    { phone: "javascript:alert(1)" },
    { email: "a@example.com\nBCC:bad" },
  ])
    assert.equal(parseContent("contact", JSON.stringify({ ...contact, ...change })), null);
  const message = "ট্যুর & booking #2";
  const link = new URL(whatsApp(contact, message));
  assert.equal(link.pathname, "/8801712621585");
  assert.equal(link.searchParams.get("text"), message);
});

test("social links are optional and checked against the corresponding platform", () => {
  const links = {
    ...contact,
    whatsapp: "",
    facebook: "https://www.facebook.com/example",
    group: "https://facebook.com/groups/example/",
    instagram: "https://instagram.com/example/",
    youtube: "https://www.youtube.com/@example",
  };
  assert.deepEqual(parseContent("contact", JSON.stringify(links)), links);
  assert.deepEqual(parseContent("contact", JSON.stringify({ ...contact, instagram: "" })), contact);
  for (const change of [
    { group: "https://facebook.com/example" },
    { facebook: "https://facebook.com.evil.invalid/page" },
    { facebook: "https://facebook.com/l.php?u=https://bad.invalid" },
    { youtube: "https://example.org@youtube.com/@example" },
    { instagram: "http://instagram.com/example" },
    { youtube: "javascript:alert(1)" },
    { group: "https://youtube.com/@example" },
  ])
    assert.equal(parseContent("contact", JSON.stringify({ ...links, ...change })), null);
});
