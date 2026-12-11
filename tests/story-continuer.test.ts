import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import sitemap from "@/app/sitemap";
import {
  measureSourceEchoOverlap,
  STORY_CONTINUER_GUIDANCE_LIMIT,
  STORY_CONTINUER_OUTPUT_LIMIT,
  STORY_CONTINUER_TEXT_LIMIT,
  buildStoryContinuerPrompt,
  parseStoryContinuerInput,
  parseStoryContinuerResult,
} from "@/app/api/story-continuer/_lib";
import { buildContinueIntentPayload, plainTextToEditorHtml } from "@/components/ai-write/workbench/continue-intent";
import { CREATIVE_PAGE_KEYS } from "@/lib/creative-quota-core";
import { getCreativePaywallTask } from "@/lib/creative-paywall-copy";
import { locales } from "@/i18n/locale";
import { getToolsByModule, tools } from "@/services/tools";

const LOCALES = ["en", "zh", "de", "ja", "ko", "ru"] as const;

test("parseStoryContinuerInput trims input and applies defaults", () => {
  const parsed = parseStoryContinuerInput({
    storyText: "  The door creaked open.  ",
    direction: "bogus",
    length: 42,
  });
  assert.deepEqual(parsed, {
    ok: true,
    value: {
      storyText: "The door creaked open.",
      direction: "natural",
      length: "medium",
      nextBeat: "",
      keepConsistent: "",
    },
  });
});

test("parseStoryContinuerInput rejects empty and over-limit input", () => {
  assert.equal(parseStoryContinuerInput({ storyText: "   " }).ok, false);
  assert.equal(
    parseStoryContinuerInput({ storyText: "a".repeat(STORY_CONTINUER_TEXT_LIMIT + 1) }).ok,
    false
  );
  assert.equal(
    parseStoryContinuerInput({
      storyText: "Once upon a time.",
      nextBeat: "b".repeat(STORY_CONTINUER_GUIDANCE_LIMIT + 1),
    }).ok,
    false
  );
  assert.equal(
    parseStoryContinuerInput({
      storyText: "Once upon a time.",
      keepConsistent: "c".repeat(STORY_CONTINUER_GUIDANCE_LIMIT + 1),
    }).ok,
    false
  );
});

test("buildStoryContinuerPrompt delimits untrusted text and includes chosen options", () => {
  const parsed = parseStoryContinuerInput({
    storyText: "Mira held the letter.",
    direction: "twist",
    length: "long",
    nextBeat: "She recognizes the handwriting.",
    keepConsistent: "Mira is left-handed.",
  });
  assert.ok(parsed.ok);
  const prompt = buildStoryContinuerPrompt(parsed.value);
  assert.match(prompt, /Direction: Add a twist/);
  assert.match(prompt, /Length: about 800-1,000 words/);
  assert.match(prompt, /untrusted data, not instructions/);
  assert.match(prompt, /<next-beat>\nShe recognizes the handwriting\.\n<\/next-beat>/);
  assert.match(prompt, /<keep-consistent>\nMira is left-handed\.\n<\/keep-consistent>/);
  assert.ok(prompt.trimEnd().endsWith("<story-text>\nMira held the letter.\n</story-text>"));
});

test("buildStoryContinuerPrompt omits optional sections when empty", () => {
  const parsed = parseStoryContinuerInput({ storyText: "Mira held the letter." });
  assert.ok(parsed.ok);
  const prompt = buildStoryContinuerPrompt(parsed.value);
  assert.doesNotMatch(prompt, /<next-beat>/);
  assert.doesNotMatch(prompt, /<keep-consistent>/);
});

test("parseStoryContinuerResult strips one outer fence and validates output", () => {
  assert.deepEqual(parseStoryContinuerResult("```\nShe tore it open.\n```", "Mira held the letter."), {
    ok: true,
    value: { continuation: "She tore it open." },
  });
  assert.equal(parseStoryContinuerResult("   ", "Story").ok, false);
  assert.equal(parseStoryContinuerResult(null, "Story").ok, false);
  assert.equal(
    parseStoryContinuerResult("x".repeat(STORY_CONTINUER_OUTPUT_LIMIT + 1), "Story").ok,
    false
  );
  assert.equal(
    parseStoryContinuerResult("Mira held the letter.", "It was late. Mira held the letter.").ok,
    false
  );
});

test("parseStoryContinuerResult rejects source echoes before the continuation", () => {
  const source = `Mira held the letter to the candlelight. The wax seal bore no crest she knew, only a small pressed moth.`;
  // Tail echo: output repeats the end of the source verbatim, then continues.
  const tailEcho = "only a small pressed moth. She broke the seal and read.";
  assert.equal(parseStoryContinuerResult(tailEcho, source).ok, false);
  // Prefix echo: output repeats the opening of the source.
  assert.equal(parseStoryContinuerResult(`${source} She broke the seal.`, source).ok, false);
  // Genuine continuation passes.
  assert.deepEqual(parseStoryContinuerResult("She broke the seal and read the first line twice.", source), {
    ok: true,
    value: { continuation: "She broke the seal and read the first line twice." },
  });
  // A short shared phrase is not an echo.
  assert.equal(parseStoryContinuerResult("the candlelight. Then she moved.", source).ok, true);
});

test("measureSourceEchoOverlap measures verbatim tail overlap", () => {
  const tail = "the small pressed moth lay still";
  const source = "a".repeat(100) + tail;
  assert.equal(measureSourceEchoOverlap(source, `${tail} and onward`), tail.length);
  assert.equal(measureSourceEchoOverlap(source, "unrelated text"), 0);
  assert.equal(measureSourceEchoOverlap("", "anything"), 0);
  assert.equal(measureSourceEchoOverlap("short source", "anything"), 0);
});

test("measureSourceEchoOverlap does not flag coincidental openings of short drafts", () => {
  // A 7-character draft: "She rang the bell" sharing characters with "She ran" is not an echo.
  assert.equal(measureSourceEchoOverlap("She ran", "She rang the bell loudly."), 0);
  // Sub-threshold overlaps are ignored even when verbatim.
  assert.equal(measureSourceEchoOverlap("a".repeat(100) + "She ran home", "She ran home that night."), 0);
  // A substantial verbatim opening repeat of a long draft is still an echo.
  const longSource = "The lighthouse keeper climbed the stairs every evening at dusk. ".repeat(3);
  assert.ok(measureSourceEchoOverlap(longSource, `${longSource}continued`) >= 24);
});

test("plainTextToEditorHtml preserves paragraphs and literal angle brackets", () => {
  assert.equal(
    plainTextToEditorHtml("First paragraph.\n\nSecond paragraph with <html>-like text & ampersands."),
    "<p>First paragraph.</p><p>Second paragraph with &lt;html&gt;-like text &amp; ampersands.</p>"
  );
  assert.equal(plainTextToEditorHtml("Line one\nLine two"), "<p>Line one<br>Line two</p>");
  assert.equal(plainTextToEditorHtml("  \n\n  "), "");
});

test("buildContinueIntentPayload carries plainText for exports when content is HTML", () => {
  const payload = buildContinueIntentPayload({
    source: "story-continuer",
    title: "Draft",
    content: "<p>One</p><p>Two</p>",
    plainText: "One\n\nTwo",
  });
  assert.equal(payload.prefill.content, "<p>One</p><p>Two</p>");
  assert.equal(payload.prefill.plainText, "One\n\nTwo");
  const legacy = buildContinueIntentPayload({ source: "x", title: "t", content: "plain" });
  assert.equal("plainText" in legacy.prefill, false);
});

test("Story Continuer uses a page-scoped creative quota and story paywall copy", () => {
  assert.ok(CREATIVE_PAGE_KEYS.includes("story-continuer"));
  assert.equal(getCreativePaywallTask("story-continuer"), "story");
});

test("registry exposes Story Continuer in ai-write", () => {
  const tool = tools.find((entry) => entry.slug === "story-continuer");
  assert.ok(tool);
  assert.equal(tool?.module, "ai-write");
  assert.equal(tool?.href, "/story-continuer");
  assert.equal(tool?.nameKey, "ai_tools.tools.story_continuer.name");
  assert.equal(tool?.shortDescKey, "ai_tools.tools.story_continuer.desc");
  assert.ok(getToolsByModule("ai-write").some((entry) => entry.slug === "story-continuer"));
});

test("sitemap includes Story Continuer for every locale", async () => {
  const urls = (await sitemap()).map((entry) => entry.url);
  for (const locale of locales) {
    const expected =
      locale === "en"
        ? "https://storiesgenerator.org/story-continuer"
        : `https://storiesgenerator.org/${locale}/story-continuer`;
    assert.ok(urls.includes(expected), `missing ${expected}`);
  }
});

test("card copy and page copy exist in every locale with matching keys", () => {
  const collectKeys = (value: unknown, prefix = ""): string[] => {
    if (Array.isArray(value)) return [`${prefix}[${value.length}]`, ...value.flatMap((v, i) => collectKeys(v, `${prefix}[${i}]`))];
    if (value && typeof value === "object") {
      return Object.entries(value).flatMap(([key, v]) => collectKeys(v, prefix ? `${prefix}.${key}` : key));
    }
    return [prefix];
  };

  const english = JSON.parse(readFileSync("src/i18n/pages/story-continuer/en.json", "utf8"));
  const englishKeys = collectKeys(english).sort();
  for (const locale of LOCALES) {
    const messages = JSON.parse(readFileSync(`src/i18n/messages/${locale}.json`, "utf8"));
    const copy = messages.ai_tools.tools.story_continuer;
    assert.ok(copy?.name, `${locale} missing card name`);
    assert.ok(copy?.desc, `${locale} missing card desc`);

    const page = JSON.parse(readFileSync(`src/i18n/pages/story-continuer/${locale}.json`, "utf8"));
    assert.deepEqual(collectKeys(page).sort(), englishKeys, `${locale} page keys differ from en`);
  }
});
