import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { HOME_STORY_TABS, getToolsBySlugs } from "@/services/tools";

const homePageSource = readFileSync(
  "src/app/[locale]/(default)/page.tsx",
  "utf8"
);
const explorerSource = readFileSync(
  "src/components/blocks/module-tools/tools-explorer.tsx",
  "utf8"
);
const sectionSource = readFileSync(
  "src/components/blocks/module-tools/index.tsx",
  "utf8"
);
const gridSource = readFileSync(
  "src/components/blocks/module-tools/animated-tools-grid.tsx",
  "utf8"
);
const layoutSource = readFileSync("src/app/[locale]/layout.tsx", "utf8");
const legacyStructuredDataSource = readFileSync(
  "src/components/seo/structured-data.tsx",
  "utf8"
);

const LOCALES = ["en", "zh", "de", "ko", "ja", "ru"];

test("home story tabs keep the three story-loop groups in order", () => {
  assert.deepEqual(
    HOME_STORY_TABS.map((tab) => tab.id),
    ["genres", "plot-continuation", "characters-formats"]
  );
  assert.deepEqual(
    HOME_STORY_TABS.map((tab) => tab.slugs.length),
    [6, 4, 5]
  );
});

test("home story tabs only reference registered ai-write tools without duplicates", () => {
  const slugs = HOME_STORY_TABS.flatMap((tab) => tab.slugs);
  assert.equal(new Set(slugs).size, slugs.length);
  const resolved = getToolsBySlugs(slugs);
  assert.equal(resolved.length, slugs.length);
  for (const tool of resolved) {
    assert.equal(
      tool.module,
      "ai-write",
      `${tool.slug} should belong to ai-write`
    );
  }
});

test("home story tab labels exist in every locale", () => {
  for (const locale of LOCALES) {
    const messages = JSON.parse(
      readFileSync(`src/i18n/messages/${locale}.json`, "utf8")
    );
    for (const tab of HOME_STORY_TABS) {
      const key = tab.labelKey.replace(/^ai_tools\./, "");
      assert.equal(
        typeof messages.ai_tools[key],
        "string",
        `${locale} missing ${tab.labelKey}`
      );
    }
  }
});

test("home page renders curated story tabs without search", () => {
  assert.match(
    homePageSource,
    /import \{[^}]*HOME_STORY_TABS[^}]*\} from "@\/services\/tools";/
  );
  assert.match(homePageSource, /showSearch=\{false\}/);
  assert.match(homePageSource, /curatedTabs=\{HOME_STORY_TABS\}/);
});

test("explorer supports curated tabs without count badges", () => {
  assert.match(explorerSource, /curatedTabs\?: HomeStoryTab\[\]/);
  assert.match(explorerSource, /showCounts=\{!isCurated\}/);
  assert.match(sectionSource, /curatedTabs=\{curatedTabs\}/);
});

test("curated tabs render all panels in SSR HTML and toggle them with hidden", () => {
  assert.match(explorerSource, /curatedPanels\.map\(/);
  assert.match(explorerSource, /hidden=\{panel\.id !== activeCategory\}/);
  assert.match(explorerSource, /animateIn=\{false\}/);
  assert.match(explorerSource, /idPrefix=\{isCurated \? "home-story" : undefined\}/);
});

test("tools grid can skip in-view animation for SSR-persistent panels", () => {
  assert.match(gridSource, /animateIn\?: boolean/);
  assert.match(gridSource, /animateIn = true/);
  assert.match(gridSource, /return animateIn \? \(/);
});

test("homepage emits one consistent JSON-LD graph for SEO", () => {
  assert.match(homePageSource, /"@graph": \[/);
  assert.match(homePageSource, /"@type": "Organization"/);
  assert.match(homePageSource, /"@type": "WebSite"/);
  assert.match(homePageSource, /"@type": "WebApplication"/);
  assert.match(homePageSource, /"@type": "FAQPage"/);
  assert.match(homePageSource, /"@type": "ItemList"/);
  assert.match(homePageSource, /sameAs/);
  assert.match(homePageSource, /featureList/);
  assert.match(homePageSource, /page\.faq\?\.items/);
  assert.doesNotMatch(homePageSource, /aggregateRating/);
  assert.doesNotMatch(homePageSource, /structured_data_faq/);
});

test("layout no longer emits conflicting site-level JSON-LD", () => {
  assert.doesNotMatch(layoutSource, /"@type": "Organization"/);
  assert.doesNotMatch(layoutSource, /"@type": "WebSite"/);
});

test("legacy structured-data component stays locale-aware without fake ratings", () => {
  assert.match(legacyStructuredDataSource, /getTranslations\(\{ locale \}\)/);
  assert.doesNotMatch(legacyStructuredDataSource, /aggregateRating/);
  assert.doesNotMatch(legacyStructuredDataSource, /structured_data_faq/);
});
