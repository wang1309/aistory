import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const LOCALES = ["en", "zh", "de", "ko", "ja", "ru"];
const EXPECTED_LINKS = [
  "/fantasy-generator",
  "/plot-generator",
  "/backstory-generator",
  "/story-continuer",
  "/ai-write",
];

function readLanding(locale: string) {
  return JSON.parse(
    readFileSync(`src/i18n/pages/landing/${locale}.json`, "utf8")
  );
}

test("landing marketing sections weave contextual internal links in every locale", () => {
  for (const locale of LOCALES) {
    const page = readLanding(locale);
    const text = [
      page.introduce.description,
      page.feature.items[0].description,
      page.faq.items[5].description,
    ].join(" ");
    for (const link of EXPECTED_LINKS) {
      assert.match(
        text,
        new RegExp(`\\]\\(${link}\\)`),
        `${locale} missing contextual link ${link}`
      );
    }
  }
});

test("benefit and use-case cards no longer use template programming icons", () => {
  const forbidden = ["RiNextjsFill", "RiCodeFill", "RiKey2Fill", "RiCloudy2Fill"];
  for (const locale of LOCALES) {
    const page = readLanding(locale);
    for (const section of [page.benefit, page.feature]) {
      for (const item of section.items) {
        assert.ok(
          !forbidden.includes(item.icon),
          `${locale} still uses ${item.icon}`
        );
      }
    }
  }
});

test("faq credit and differentiation answers reflect the real workflow", () => {
  for (const locale of LOCALES) {
    const page = readLanding(locale);
    const credit = page.faq.items[4].description;
    const differentiation = page.faq.items[5].description;
    assert.ok(credit.length > 80, `${locale} credit answer is too short`);
    if (locale === "en") {
      assert.match(credit, /Fastest model is free and unlimited/i);
    }
    assert.doesNotMatch(differentiation, /Gemini/i);
    assert.match(differentiation, /PDF/);
  }
});

test("story pages cover all locales and link to the matching genre generator", () => {
  const source = readFileSync(
    "src/app/[locale]/(default)/stories/[slug]/page.tsx",
    "utf8"
  );
  assert.match(source, /import \{ locales \} from "@\/i18n\/locale";/);
  assert.match(source, /STORY_GENRE_GENERATORS/);
  assert.match(source, /story_page\.genre_cta/);

  const stories = JSON.parse(
    readFileSync("src/i18n/pages/stories/en.json", "utf8")
  );
  for (const slug of Object.keys(stories)) {
    assert.match(source, new RegExp(`"${slug}"`));
  }

  for (const locale of LOCALES) {
    const messages = JSON.parse(
      readFileSync(`src/i18n/messages/${locale}.json`, "utf8")
    );
    assert.equal(typeof messages.story_page.genre_cta, "string");
  }
});
