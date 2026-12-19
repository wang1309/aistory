import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const hookSource = readFileSync("src/hooks/useGeneratorShortcuts.ts", "utf8");
const hintsSource = readFileSync(
  "src/components/generator-shortcut-hints.tsx",
  "utf8"
);

test("generator shortcuts do not intercept the native Cmd/Ctrl+F find shortcut", () => {
  assert.doesNotMatch(hookSource, /onFocusInput/);
  assert.doesNotMatch(hookSource, /key === "f"/i);
});

test("generator shortcuts keep generate and quick-save bindings", () => {
  assert.match(hookSource, /key === "Enter"/);
  assert.match(hookSource, /key === "s"/);
});

test("generator shortcut hints no longer advertise a focus-input shortcut", () => {
  assert.doesNotMatch(hintsSource, /⌘F|CtrlF|Focus input|聚焦输入框/);
});
