import { expect, test, type Locator } from "@playwright/test";

const slug = "/games/logic-circuit-builder";
const completionKey = "mata-hub:completed-games";
const evidenceKey = "mata-hub:learning-progress";

async function gate(game: Locator, slot: number, kind: string, a: string, b?: string) {
  await game.getByLabel(`Gate ${slot} type`, { exact: true }).selectOption(kind);
  await game.getByLabel(`Gate ${slot} input 1`, { exact: true }).selectOption(a);
  if (b) await game.getByLabel(`Gate ${slot} input 2`, { exact: true }).selectOption(b);
}

test("starter gives row-specific feedback and saves completion only after the last correct circuit", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${slug}?challenge=starter`);
  const game = page.getByRole("region", { name: "Logic Circuit Builder game" });
  await expect(game.getByRole("heading", { name: "Logic Circuit Builder", exact: true })).toBeVisible();
  const check = game.getByRole("button", { name: "Check circuit" });
  const next = game.getByRole("button", { name: "Next challenge" });
  const status = game.getByRole("status");
  await check.click();
  await expect(status).toContainText("Connect output Y to a gate.");
  await expect(next).toBeDisabled();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), evidenceKey)).toBeNull();

  await gate(game, 1, "OR", "A", "B");
  await game.getByLabel("Output Y source", { exact: true }).selectOption("G1");
  await check.click();
  await expect(status).toContainText("A = 0, B = 1: expected 0, got 1.");
  await expect(next).toBeDisabled();
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").skills, evidenceKey)).toContainEqual({
    gameId: "circuit-builder", skill: "door-alarm", latest: "retry", best: "retry",
  });

  const hint = game.getByRole("button", { name: "Show hint" });
  await hint.focus();
  await page.keyboard.press("Space");
  await expect(game.getByRole("button", { name: "Hide hint" })).toHaveAttribute("aria-expanded", "true");
  await gate(game, 1, "AND", "A", "B");
  await check.click();
  await expect(status).toContainText("Matches all 4 rows.");
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").skills, evidenceKey)).toContainEqual({
    gameId: "circuit-builder", skill: "door-alarm", latest: "assisted", best: "assisted",
  });
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), completionKey)).toBeNull();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(game.getByRole("heading", { name: "Quiet hours" })).toBeFocused();
  await expect(game.getByRole("button", { name: "Show hint" })).toHaveAttribute("aria-expanded", "false");

  await gate(game, 1, "NOT", "B");
  await expect(game.getByLabel("Gate 1 input 2", { exact: true })).toHaveCount(0);
  await gate(game, 2, "AND", "G1", "A");
  await game.getByLabel("Output Y source", { exact: true }).selectOption("G1");
  await check.click();
  await expect(status).toContainText("A = 0, B = 0: expected 0, got 1.");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), completionKey)).toBeNull();
  await game.getByLabel("Output Y source", { exact: true }).selectOption("G2");
  await check.click();
  await expect(status).toContainText("Both Starter challenges complete.");
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").skills, evidenceKey)).toContainEqual({
    gameId: "circuit-builder", skill: "quiet-hours", latest: "assisted", best: "assisted",
  });
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completionKey)).toEqual(["circuit-builder"]);
  await game.getByRole("button", { name: "Play again" }).click();
  await expect(game.getByRole("heading", { name: "Door alarm" })).toBeFocused();
  await page.reload();
  await expect(game.getByLabel("Gate 1 type", { exact: true })).toHaveValue("");
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completionKey)).toEqual(["circuit-builder"]);
});

test("stretch has distinct multi-gate builds and fits the working controls on narrow screens", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${slug}?challenge=stretch`);
  const game = page.getByRole("region", { name: "Logic Circuit Builder game" });
  await expect(game.getByRole("heading", { name: "Exactly one sensor" })).toBeVisible();
  await expect(game.getByLabel("Gate 1 type").locator("option[value=XOR]")).toHaveCount(0);
  await expect(game.getByLabel("Gate 2 input 1").locator("option[value=G2]")).toHaveCount(0);
  await gate(game, 1, "OR", "A", "B");
  await gate(game, 2, "NAND", "A", "B");
  await gate(game, 3, "AND", "G1", "G2");
  await game.getByLabel("Output Y source").selectOption("G3");
  await game.getByRole("button", { name: "Check circuit" }).click();
  await expect(game.getByRole("status")).toContainText("Matches all 4 rows.");
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").skills, evidenceKey)).toContainEqual({
    gameId: "circuit-builder", skill: "one-sensor", latest: "independent", best: "independent",
  });
  await game.getByRole("button", { name: "Next challenge" }).click();
  await expect(game.getByRole("heading", { name: "Backup alarm" })).toBeVisible();
  await gate(game, 1, "OR", "B", "C");
  await gate(game, 2, "AND", "A", "G1");
  await game.getByLabel("Output Y source").selectOption("G2");
  await game.getByRole("button", { name: "Check circuit" }).click();
  await expect(game.getByRole("status")).toContainText("Matches all 8 rows.");
  await expect(game.getByRole("table").getByRole("row")).toHaveCount(9);
  expect(await game.locator("select, table, h1").evaluateAll((elements) => elements.every((element) => {
    const { left, right } = element.getBoundingClientRect();
    return left >= 0 && right <= document.documentElement.clientWidth;
  }))).toBe(true);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completionKey)).toEqual(["circuit-builder"]);
});
