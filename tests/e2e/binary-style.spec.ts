import { expect, test } from "@playwright/test";

const route = "/games/binary-builder";

test("Binary Builder has a blue playfield, cyan guides, orange switches and a score rail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(route);
  const board = page.getByRole("region", {
    name: "Binary playfield",
    exact: true,
  });
  await expect(board).toBeVisible();
  await expect(board).toHaveCSS("background-color", "rgb(0, 80, 115)");
  const guide = board.getByRole("group", {
    name: "Top place-value guide",
    exact: true,
  });
  await expect(guide).toHaveCSS("background-color", "rgb(0, 188, 235)");
  const bits = board
    .locator('[aria-label="Binary place values"]')
    .getByRole("button");
  await expect(bits).toHaveCount(8);
  const boxes = await bits.evaluateAll((buttons) =>
    buttons.map((button) => {
      const r = button.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }),
  );
  expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
  for (const box of boxes) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await bits.first().click();
  await expect(bits.first()).toHaveCSS("background-color", "rgb(251, 171, 24)");
  const rail = page.getByRole("complementary", {
    name: "Binary game score",
    exact: true,
  });
  const b = await board.boundingBox(),
    r = await rail.boundingBox();
  expect(r!.x).toBeGreaterThanOrEqual(b!.x + b!.width);
  for (const name of ["Score", "Level", "Lines left"])
    await expect(rail.getByText(name, { exact: true })).toBeVisible();
});

test("only correctly cleared lines populate the recent-row history and Reset clears it", async ({
  page,
}) => {
  await page.goto(route);
  const game = page.getByRole("region", {
    name: "Binary builder game",
    exact: true,
  });
  const history = game.getByRole("list", {
    name: "Cleared lines",
    exact: true,
  });
  await expect(history).toHaveCount(0);
  const expected: string[] = [];
  for (let i = 0; i < 4; i++) {
    const target = Number(await game.locator("#binary-target").innerText());
    await game.getByRole("button", { name: "Hint", exact: true }).click();
    await expect(history.getByRole("listitem")).toHaveCount(Math.min(i, 3));
    expected.push(`${target.toString(2).padStart(8, "0")} = ${target}`);
    await game.getByRole("button", { name: "Check", exact: true }).click();
    await expect(history.getByRole("listitem")).toHaveCount(Math.min(i + 1, 3));
  }
  expect(
    await history
      .getByRole("listitem")
      .evaluateAll((items) =>
        items.map((item) => item.getAttribute("aria-label")),
      ),
  ).toEqual(expected.slice(-3));
  expect(
    await page.evaluate(() => localStorage.getItem("mata-hub:completed-games")),
  ).toBeNull();
  await game.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(history).toHaveCount(0);
  await expect(game.getByRole("status")).toContainText(
    "Fresh binary challenge.",
  );
});

test("the Cisco-inspired board fits narrow and intermediate widths and remains keyboard usable", async ({
  page,
}) => {
  await page.goto(route);
  const game = page.getByRole("region", {
    name: "Binary builder game",
    exact: true,
  });
  for (const width of [320, 640, 768, 782, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const button of await game.getByRole("button").all()) {
      if (!(await button.isVisible())) continue;
      const box = await button.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 320, height: 800 });
  const first = game.getByRole("button", { name: "Bit 128", exact: true });
  await first.focus();
  await page.keyboard.press("Space");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab");
  await expect(
    game.getByRole("button", { name: "Bit 64", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(first).toBeFocused();
  await game.getByRole("button", { name: "Hint", exact: true }).press("Enter");
  await expect(game.getByRole("status")).toContainText("Hint loaded:");
  await game.locator(".glossary-panel summary").press("Enter");
  await expect(game.locator(".glossary-panel dl")).toBeVisible();
});
