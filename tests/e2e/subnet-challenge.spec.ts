import { expect, test } from "@playwright/test";

const path = "/games/subnet-challenge";
const completedKey = "mata-hub:completed-games";
const learningKey = "mata-hub:learning-progress";

const sets = [
  {
    preset: "starter",
    initial: "192.0.2.172/24",
    answers: ["192.0.2.0", "198.51.100.127", "203.0.113.65", "192.0.2.190", "198.51.100.128", "62"],
    finalWrong: "64",
  },
  {
    preset: "stretch",
    initial: "192.0.2.228/27",
    answers: ["192.0.2.224", "198.51.100.127", "203.0.113.253", "192.0.2.222", "30", "203.0.112.0"],
    finalWrong: "203.0.113.0",
  },
];
const scenarios = [
  ...sets.map((set) => ({ ...set, blocked: false })),
  { ...sets[0], blocked: true },
];

for (const { preset, initial, answers, finalWrong, blocked } of scenarios) {
  test(`subnet ${preset} completes only after the final correct check${blocked ? " with storage blocked" : ""}`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
    await page.addInitScript(({ key, blocked }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, '["ipv4"]');
      if (blocked) {
        Storage.prototype.setItem = () => {
          throw new DOMException("Storage full", "QuotaExceededError");
        };
      }
    }, { key: completedKey, blocked });
    const completed = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completedKey);
    await page.goto(`${path}?challenge=${preset}`);
    const game = page.getByRole("region", { name: "Subnet game" });
    await expect(game.getByRole("heading", { level: 1, name: "Subnet Challenge", exact: true })).toBeVisible();
    await expect(game.getByText(initial, { exact: true })).toBeVisible();
    const input = game.getByRole("textbox");
    const feedback = game.getByRole("status", { name: "Answer feedback" });
    const check = game.getByRole("button", { name: "Check answer" });
    const next = game.getByRole("button", { name: "Next challenge" });
    const replay = game.getByRole("button", { name: "Play again" });
    for (const [index, answer] of answers.entries()) {
      await expect(input).toHaveValue("");
      expect(await completed()).toEqual(["ipv4"]);
      if (index === answers.length - 1) {
        await input.fill(finalWrong);
        await check.click();
        await expect(feedback).toContainText("Not quite.");
        expect(await completed()).toEqual(["ipv4"]);
      }
      await input.fill(answer);
      await check.click();
      await expect(feedback).toContainText("Correct.");
      await expect(game.getByText(`Solved ${index + 1} / ${answers.length}`, { exact: true })).toBeVisible();
      const heading = game.getByRole("region", { name: "Current challenge" }).getByRole("heading");
      for (const control of [heading, input, check, index === answers.length - 1 ? replay : next]) {
        const box = await control.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
        if (control !== heading) expect(box!.height).toBeGreaterThanOrEqual(44);
      }
      if (index < answers.length - 1) {
        expect(await completed()).toEqual(["ipv4"]);
        await next.click();
      }
    }
    await expect(feedback).toContainText("All 6 challenges complete.");
    await expect(feedback).not.toContainText(/saved/i);
    const expected = blocked ? ["ipv4"] : ["ipv4", "subnets"];
    await expect.poll(completed).toEqual(expected);
    await replay.click();
    await expect(game.getByText("Solved 0 / 6", { exact: true })).toBeVisible();
    await game.getByRole("button", { name: "Reset", exact: true }).click();
    await page.reload();
    await expect(game.getByText(initial, { exact: true })).toBeVisible();
    expect(await completed()).toEqual(expected);
  });
}

test("subnet feedback, hints and skill evidence work from the keyboard", async ({ page }) => {
  await page.goto(path);
  const game = page.getByRole("region", { name: "Subnet game" });
  const input = game.getByRole("textbox");
  const feedback = game.getByRole("status", { name: "Answer feedback" });
  const next = game.getByRole("button", { name: "Next challenge" });
  await input.press("Enter");
  await expect(feedback).toContainText("Enter an answer first.");
  await input.fill("192.0.2.999");
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(feedback).toContainText("four decimal octets");
  await expect(next).toBeDisabled();
  const hint = game.getByRole("button", { name: "Show hint" });
  await hint.press("Space");
  const hide = game.getByRole("button", { name: "Hide hint" });
  await expect(hide).toHaveAttribute("aria-expanded", "true");
  await hide.press("Space");
  await expect(hint).toHaveAttribute("aria-expanded", "false");
  await input.fill("192.0.2.0");
  await input.press("Enter");
  await expect(next).toBeFocused();
  await next.press("Enter");
  await expect(game.getByRole("heading", { name: "Find the broadcast address" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(game.getByRole("button", { name: "Check answer" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(input).toBeFocused();
  await input.fill("198.51.100.126");
  await input.press("Enter");
  await expect(feedback).toContainText("Not quite.");
  const skills = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{"skills":[]}').skills, learningKey);
  await expect.poll(skills).toEqual(expect.arrayContaining([
    { gameId: "subnets", skill: "broadcast-address", latest: "retry", best: "retry" },
  ]));
  await input.fill("198.51.100.127");
  await input.press("Enter");
  await expect(feedback).toContainText("Correct.");
  await expect.poll(skills).toEqual(expect.arrayContaining([
    { gameId: "subnets", skill: "network-address", latest: "assisted", best: "assisted" },
    { gameId: "subnets", skill: "broadcast-address", latest: "assisted", best: "assisted" },
  ]));
  await game.locator(".glossary-panel summary").press("Enter");
  await expect(game.locator(".glossary-panel dl")).toBeVisible();
});
