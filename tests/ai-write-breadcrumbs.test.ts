import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const LOCALES = ["en", "zh", "de", "ko", "ja", "ru"];

const AI_WRITE_PAGES = [
  "backstory-generator",
  "bedtime-story-generator",
  "book-title-generator",
  "city-nickname-generator",
  "comic-generator",
  "dialogue-generator",
  "dnd-backstory-generator",
  "essay-extender",
  "fanfic-generator",
  "fantasy-generator",
  "incorrect-quote-generator",
  "literature-review-generator",
  "paragraph-rewriter",
  "plot-generator",
  "poem-generator",
  "poem-title-generator",
  "romance-story-generator",
  "story-continuer",
  "story-outline-generator",
  "story-prompt-generator",
  "story-summarizer",
  "tiktok-comment-generator",
  "youtube-name-generator",
  "youtube-title-generator",
  "ai-tools/ai-humanizer",
];

test("shared AI Write breadcrumb links to the ai-write-tool hub with localized label", () => {
  const source = readFileSync(
    "src/components/blocks/breadcrumb/ai-write-breadcrumb.tsx",
    "utf8"
  );
  assert.match(source, /hubHref="\/ai-write-tool"/);
  assert.match(source, /write_tools_hub/);

  for (const locale of LOCALES) {
    const messages = JSON.parse(
      readFileSync(`src/i18n/messages/${locale}.json`, "utf8")
    );
    assert.equal(typeof messages.ai_tools.write_tools_hub, "string");
  }
});

test("all ai-write tool pages include the AI Write Tools breadcrumb level in JSON-LD", () => {
  for (const slug of AI_WRITE_PAGES) {
    const source = readFileSync(
      `src/app/[locale]/(default)/${slug}/page.tsx`,
      "utf8"
    );
    assert.match(source, /write_tools_hub/, `${slug} missing hub name`);
    assert.match(source, /ai-write-tool/, `${slug} missing hub url`);
    assert.match(
      source,
      /"?position"?: \s*3/,
      `${slug} missing current position 3`
    );
  }

  const genreSource = readFileSync(
    "src/components/pages/genre-story-generator-page.tsx",
    "utf8"
  );
  assert.match(genreSource, /write_tools_hub/);
  assert.match(genreSource, /ai-write-tool/);
  assert.match(genreSource, /position:\s*3/);
});

test("fantasy and genre generators render the AI Write breadcrumb visibly", () => {
  for (const file of [
    "src/components/blocks/fantasy-generate/index.tsx",
    "src/components/blocks/genre-story-generate/index.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /AiWriteBreadcrumb/);
    assert.match(source, /<AiWriteBreadcrumb/);
  }
});

test("AI Write Tools and All Tools hub pages render breadcrumbs", () => {
  const cases = [
    ["src/app/[locale]/(default)/ai-write-tool/page.tsx", "write_tools_hub"],
    ["src/app/[locale]/(default)/ai-tools/page.tsx", "tools_hub_nav"],
  ] as const;

  for (const [file, labelKey] of cases) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /PageBreadcrumb/);
    assert.match(source, /BreadcrumbList/);
    assert.match(source, new RegExp(labelKey));
  }

  for (const locale of LOCALES) {
    const messages = JSON.parse(
      readFileSync(`src/i18n/messages/${locale}.json`, "utf8")
    );
    assert.equal(typeof messages.common.home, "string");
  }
});

test("non AI Write tool pages keep their All Tools breadcrumb", () => {
  const source = readFileSync(
    "src/app/[locale]/(default)/ai-tools/npc-generator/page.tsx",
    "utf8"
  );
  assert.match(source, /tools_hub_nav/);
  assert.doesNotMatch(source, /write_tools_hub/);
});
