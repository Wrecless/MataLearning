import { expect, test } from "@playwright/test";

const storageKey = "mata-hub:learning-progress";

function snapshot(latest: "independent" | "assisted") {
  return JSON.stringify({
    version: 1,
    skills: [{ gameId: "hex", skill: "rgb-colours", latest, best: latest }],
  });
}

test("the home dashboard hydrates, updates from another tab, and survives reload", async ({ page, context, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 720 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(({ key, raw }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, raw);
  }, { key: storageKey, raw: snapshot("assisted") });
  await page.goto("/#learning-progress");

  const dashboard = page.getByRole("region", { name: "Your learning progress" });
  await expect(dashboard.getByText("1 skill solved with help")).toBeVisible();
  const summary = dashboard.locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(dashboard.getByRole("heading", { name: "Practice next" })).toBeVisible();
  const practiceLink = dashboard.getByRole("link", { name: "Hexadecimal Hacker" });
  await expect(practiceLink).toHaveAttribute("href", "/games/hexadecimal-hacker");
  await expect(dashboard.getByText("RGB colours", { exact: true }).first()).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(practiceLink).toBeFocused();
  const [sectionBox, linkBox] = await Promise.all([
    dashboard.boundingBox(),
    practiceLink.boundingBox(),
  ]);
  expect(sectionBox!.x).toBeGreaterThanOrEqual(0);
  expect(sectionBox!.x + sectionBox!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(linkBox!.x + linkBox!.width).toBeLessThanOrEqual(sectionBox!.x + sectionBox!.width);

  const otherTab = await context.newPage();
  await otherTab.goto("/");
  await otherTab.evaluate(({ key, raw }) => localStorage.setItem(key, raw), {
    key: storageKey,
    raw: snapshot("independent"),
  });
  await expect(dashboard.getByText("1 skill demonstrated independently")).toBeVisible();
  await expect(dashboard.getByRole("heading", { name: "Practice next" })).toHaveCount(0);
  await page.reload();
  await expect(dashboard.getByText("1 skill demonstrated independently")).toBeVisible();
  await expect(dashboard.getByText("0 skills solved with help")).toBeVisible();
  await otherTab.evaluate((key) => localStorage.removeItem(key), storageKey);
  await expect(dashboard.getByText("No skill results yet.")).toBeVisible();
  expect(errors).toEqual([]);
});
