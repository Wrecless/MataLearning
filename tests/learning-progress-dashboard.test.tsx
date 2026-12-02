import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import LearningProgress, { LearningProgressDashboard } from "../src/components/LearningProgress";

test("the dashboard server-renders an empty, linkable progress section", () => {
  const html = renderToStaticMarkup(createElement(LearningProgress));
  assert.match(html, /id="learning-progress"/);
  assert.match(html, /Your learning progress/);
  assert.match(html, /No skill results yet/);
  assert.match(html, /href="#game-library"/);
});

test("legacy completions never imply independent or assisted skill practice", () => {
  const html = renderToStaticMarkup(createElement(LearningProgressDashboard, {
    progress: [],
    completedGames: new Set(["logic", "unknown"]),
  }));
  assert.match(html, /1 game completed/);
  assert.match(html, /No skill results yet/);
  assert.match(html, /not every game records skill results/i);
  assert.doesNotMatch(html, /Practice next|skills demonstrated independently|skills solved with help/);
});

test("the dashboard recommends latest retry and assisted skills without erasing independent evidence", () => {
  const html = renderToStaticMarkup(createElement(LearningProgressDashboard, {
    progress: [
      { gameId: "binary", skill: "place-values", latest: "retry", best: "independent" },
      { gameId: "binary", skill: "decimal-to-binary", latest: "assisted", best: "assisted" },
      { gameId: "logic", skill: "truth-tables", latest: "independent", best: "independent" },
      { gameId: "unknown", skill: "unknown-skill", latest: "retry", best: "retry" },
    ],
    completedGames: new Set(["logic"]),
  }));
  assert.match(html, /2 skills demonstrated independently/);
  assert.match(html, /1 skill solved with help/);
  assert.match(html, /<details\b/);
  const practiceSection = html.slice(html.indexOf("Practice next"), html.indexOf("Skill details"));
  assert.match(practiceSection, /href="\/games\/binary-builder"[^>]*>Binary Builder/);
  assert.match(practiceSection, /Place values/);
  assert.match(practiceSection, /Decimal to binary/);
  assert.doesNotMatch(practiceSection, /Truth tables|unknown skill/i);
  assert.match(html, /Place values[\s\S]*?Latest: Try again[\s\S]*?Best: Independent/);
});
