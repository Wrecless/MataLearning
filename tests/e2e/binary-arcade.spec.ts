import { expect, test } from "@playwright/test";

const route = "/games/binary-builder";

test("Arcade is opt-in, starts explicitly, and gives both conversion directions", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.install();
  await page.goto(route);
  const game = page.getByRole("region", { name: "Binary builder game" });
  await expect(game.getByRole("button", { name: "Practice", exact: true })).toHaveAttribute("aria-pressed", "true");
  await game.getByRole("button", { name: "Hint", exact: true }).click();
  const practiceBits = await game.getByText("Your binary").locator("+ strong").innerText();
  const arcadeButton = game.getByRole("button", { name: "Arcade", exact: true });
  await arcadeButton.press("Enter");
  const arcade = game.getByRole("region", { name: "Binary Arcade", exact: true });
  const start = arcade.getByRole("button", { name: "Start arcade" });
  await expect(start).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(start).toBeVisible();
  await start.press("Space");

  const queue = arcade.getByRole("list", { name: "Incoming rows" });
  const rows = queue.getByRole("button");
  const target = Number(await arcade.getByText("Target decimal").locator("+ strong").innerText());
  for (const value of [128, 64, 32, 16, 8, 4, 2, 1]) {
    const bit = arcade.getByRole("button", { name: `Bit ${value}`, exact: true });
    const box = (await bit.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    if (target & value) await bit.press("Space");
  }
  await page.clock.fastForward(12_000);
  await expect(rows).toHaveCount(2);
  await arcade.getByRole("button", { name: "Check answer" }).press("Enter");
  await expect(rows).toHaveCount(1);
  await expect(arcade.getByRole("status")).toContainText("Row 1 cleared");

  const binary = (await rows.first().innerText()).match(/[01]{8}/)![0];
  const answer = arcade.getByRole("textbox", { name: "Decimal answer" });
  await expect(answer).toBeFocused();
  await answer.fill("999");
  await answer.press("Enter");
  await expect(rows).toHaveCount(1);
  await expect(arcade.getByRole("status")).toContainText("0 to 255");
  const learning = () => page.evaluate(() => JSON.parse(localStorage.getItem("mata-hub:learning-progress")!).skills);
  expect(await learning()).toEqual([
    { gameId: "binary", skill: "decimal-to-binary", latest: "independent", best: "independent" },
  ]);
  await answer.fill(String(parseInt(binary, 2)));
  await answer.press("Enter");
  await expect(rows).toHaveCount(0);
  await expect(arcade.getByRole("status")).toContainText("Row 2 cleared");
  expect(await learning()).toContainEqual({ gameId: "binary", skill: "binary-to-decimal", latest: "independent", best: "independent" });
  expect(await page.evaluate(() => localStorage.getItem("mata-hub:completed-games"))).toBeNull();
  await game.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(game.getByText("Your binary").locator("+ strong")).toHaveText(practiceBits);
  await game.getByRole("button", { name: "Check", exact: true }).press("Enter");
  expect(await learning()).toContainEqual({ gameId: "binary", skill: "decimal-to-binary", latest: "assisted", best: "independent" });
});

test("Pause freezes incoming rows; overflow ends the run; restart clears it", async ({ page }) => {
  await page.clock.install();
  await page.goto(route);
  await page.getByRole("button", { name: "Arcade", exact: true }).click();
  const arcade = page.getByRole("region", { name: "Binary Arcade", exact: true });
  await arcade.getByRole("button", { name: "Start arcade" }).press("Enter");
  const rows = arcade.getByRole("list", { name: "Incoming rows" }).getByRole("button");
  await arcade.getByRole("button", { name: "Pause" }).press("Enter");
  await page.clock.fastForward(90_000);
  await expect(rows).toHaveCount(1);
  await expect(arcade.getByRole("status")).toContainText("Paused");
  await arcade.getByRole("button", { name: "Resume" }).press("Enter");
  await page.clock.fastForward(48_000);
  await expect(rows).toHaveCount(5);
  await page.clock.fastForward(12_000);
  await expect(arcade.getByRole("status")).toContainText("Game over");
  await arcade.getByRole("button", { name: "Restart" }).click();
  await expect(rows).toHaveCount(1);
  await expect(arcade.getByRole("status")).toContainText("Run started");
});

test("a Stretch teacher link opens Arcade without starting the clock", async ({ page }) => {
  await page.goto(`${route}?challenge=stretch`);
  await expect(page.getByRole("button", { name: "Arcade", exact: true })).toHaveAttribute("aria-pressed", "true");
  const arcade = page.getByRole("region", { name: "Binary Arcade", exact: true });
  await expect(arcade.getByText(/every 8 seconds/)).toBeVisible();
  await expect(arcade.getByRole("list", { name: "Incoming rows" })).toHaveCount(0);
  await arcade.getByRole("button", { name: "Start arcade" }).press("Enter");
  await expect(arcade.getByRole("button", { name: "Bit 128", exact: true })).toBeFocused();
  const target = Number(await arcade.getByText("Target decimal").locator("+ strong").innerText());
  expect(target).toBeGreaterThanOrEqual(128);
  await page.getByRole("link", { name: "Return to standard game" }).click();
  await expect(page.getByRole("button", { name: "Practice", exact: true })).toHaveAttribute("aria-pressed", "true");
});
