import { expect, test } from "@playwright/test";

test("classroom display gives the game more room and restores navigation without resetting play", async ({
  page,
  isMobile,
}) => {
  await page.goto("/games/logic-gates");
  const main = page.getByRole("main");
  const sidebar = page
    .getByRole("complementary")
    .filter({ hasText: "Learning Hub" });
  const enter = page.getByRole("button", { name: "Classroom display", exact: true });
  const exit = page.getByRole("button", { name: "Exit classroom display" });
  const output = main.getByRole("button", { name: "Output 1" });
  const feedback = main.getByRole("status");
  const check = main.getByRole("button", { name: "Check answer" });

  await expect(sidebar).toBeVisible();
  if (isMobile) {
    await sidebar.getByRole("button", { name: "Toggle games menu" }).click();
  }
  const navigation = sidebar.getByRole("navigation", { name: "Games" });
  await expect(navigation).toBeVisible();
  await output.click();
  await expect(output).toHaveAttribute("aria-pressed", "true");
  const normalWidth = (await main.boundingBox())!.width;
  const normalHeight = (await check.boundingBox())!.height;
  const fontSize = () =>
    feedback.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const normalTextSize = await fontSize();

  await enter.press("Space");
  await expect(exit).toBeFocused();
  await expect(sidebar).toBeHidden();
  await expect(output).toHaveAttribute("aria-pressed", "true");
  expect(await fontSize()).toBeGreaterThan(normalTextSize);
  if (!isMobile) {
    expect((await main.boundingBox())!.width).toBeGreaterThan(normalWidth);
    expect((await check.boundingBox())!.height).toBeGreaterThan(normalHeight);
  }

  await exit.press("Enter");
  await expect(enter).toBeFocused();
  await expect(navigation).toBeVisible();
  await expect(output).toHaveAttribute("aria-pressed", "true");
  expect((await main.boundingBox())!.width).toBe(normalWidth);
});

test("the tab remembers its display choice after navigating and reloading", async ({ page }) => {
  await page.goto("/");
  const enter = page.getByRole("button", { name: "Classroom display", exact: true });
  const exit = page.getByRole("button", { name: "Exit classroom display" });
  await enter.click();

  await page.getByRole("link", { name: "Launch Bubble Sort Lab" }).click();
  await expect(page).toHaveURL(/\/games\/bubble-sort$/);
  await expect(exit).toBeVisible();
  await page.reload();
  await expect(exit).toBeEnabled();
  await exit.click();
  await page.reload();
  await expect(enter).toBeEnabled();
});

test("classroom display works when the browser blocks session storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("Storage is blocked", "SecurityError");
      },
    });
  });
  await page.goto("/games/logic-gates");
  const enter = page.getByRole("button", { name: "Classroom display", exact: true });
  const exit = page.getByRole("button", { name: "Exit classroom display" });
  await enter.click();
  await expect(exit).toBeVisible();
  await exit.click();
  await expect(enter).toBeVisible();
});

test("classroom display fits at 320px and the skip link still goes to the game", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/games/logic-gates");
  await page.getByRole("button", { name: "Classroom display", exact: true }).click();
  const exit = page.getByRole("button", { name: "Exit classroom display" });
  await expect(exit).toBeVisible();

  const main = page.getByRole("main");
  const heading = main.getByRole("heading", { name: "Logic Gates", exact: true });
  const check = main.getByRole("button", { name: "Check answer" });
  for (const locator of [exit, heading, check]) {
    const bounds = (await locator.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  }
  await page.keyboard.press("Shift+Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(main).toBeFocused();
});
