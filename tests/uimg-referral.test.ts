import assert from "node:assert/strict";
import test from "node:test";

import {
  buildUimgReferralUrl,
  buildUimgVisualPrompt,
} from "@/lib/uimg-referral";

test("buildUimgVisualPrompt creates an image-to-image story prompt", () => {
  const prompt = buildUimgVisualPrompt({
    idea: "A lonely cartographer discovers a map that redraws itself every night.",
    kind: "story",
  });

  assert.match(prompt, /Transform the reference image/);
  assert.match(prompt, /cinematic story cover or scene illustration/);
  assert.match(prompt, /lonely cartographer/);
  assert.match(prompt, /preserving the reference image's main subject/);
  assert.ok(prompt.length < 1000);
});

test("buildUimgVisualPrompt creates a comic panel prompt and normalizes whitespace", () => {
  const prompt = buildUimgVisualPrompt({
    idea: "Two rivals\nmeet unexpectedly   on a rooftop during a storm.",
    kind: "comic",
  });

  assert.match(prompt, /comic panel or storyboard frame/);
  assert.match(prompt, /Two rivals meet unexpectedly on a rooftop/);
  assert.doesNotMatch(prompt, /\n/);
  assert.ok(prompt.length < 1000);
});

test("buildUimgReferralUrl only carries utm_source attribution", () => {
  const url = new URL(buildUimgReferralUrl());

  assert.equal(url.origin, "https://uimg.app");
  assert.equal(url.pathname, "/");
  assert.equal(url.hash, "#generator");
  assert.equal(url.searchParams.get("utm_source"), "aistory");
  assert.deepEqual(Array.from(url.searchParams.keys()), ["utm_source"]);
  assert.equal(url.searchParams.has("prompt"), false);
});

test("buildUimgReferralUrl uses the Chinese uimg locale for Chinese users", () => {
  const url = new URL(buildUimgReferralUrl({ locale: "zh" }));

  assert.equal(url.pathname, "/zh");
  assert.equal(url.searchParams.get("utm_source"), "aistory");
});

test("buildUimgVisualPrompt caps very long ideas", () => {
  const prompt = buildUimgVisualPrompt({
    idea: ` ${"很长的故事创意".repeat(200)} `,
    kind: "story",
  });

  assert.ok(Array.from(prompt).length < 1000);
});
