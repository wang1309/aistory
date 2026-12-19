import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const footerSource = readFileSync(
  "src/components/blocks/footer/index.tsx",
  "utf8"
);
const footerColumnSource = readFileSync(
  "src/components/blocks/footer/footer-column.tsx",
  "utf8"
);

test("footer no longer renders hidden duplicate text links for friendship badges", () => {
  assert.doesNotMatch(footerSource, /sr-only/);
});

test("footer friendship badges and external column links are nofollowed", () => {
  assert.match(footerSource, /rel="noopener noreferrer nofollow"/);
  assert.match(footerColumnSource, /isExternal/);
  assert.match(footerColumnSource, /noopener noreferrer nofollow/);
});

test("landing friendship links have unique titles and valid http urls", () => {
  for (const locale of ["en", "zh", "de", "ko", "ja", "ru"]) {
    const page = JSON.parse(
      readFileSync(`src/i18n/pages/landing/${locale}.json`, "utf8")
    );
    const items = page.footer.friendshipLinks.items as Array<{
      title: string;
      url: string;
    }>;
    const titles = items.map((item) => item.title);
    assert.equal(
      new Set(titles).size,
      titles.length,
      `${locale} has duplicate friendship link titles`
    );
    for (const item of items) {
      assert.match(
        item.url,
        /^https?:\/\//,
        `${locale} ${item.title} should use an http(s) url`
      );
    }
  }
});
