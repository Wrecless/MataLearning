import { expect, test, type Page } from "@playwright/test";

const completionKey = "mata-hub:completed-games";
const learningKey = "mata-hub:learning-progress";
const path = "/games/hexadecimal-hacker";

function readCompletion(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completionKey);
}

function readResults(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{"skills":[]}').skills, learningKey);
}

test("keyboard checks distinguish invalid, retry, and assisted answers", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(path);
  const game = page.getByRole("region", { name: "Hexadecimal Hacker game" });
  const answer = game.getByRole("textbox", { name: "Your hexadecimal answer" });
  const feedback = game.getByRole("status", { name: "Answer feedback" });
  const hint = game.getByRole("button", { name: /^(Show|Hide) hint$/ });
  const check = game.getByRole("button", { name: "Check answer" });
  const next = game.getByRole("button", { name: "Next challenge" });
  await check.press("Enter");
  await expect(feedback).toContainText("Enter an answer");
  await answer.fill("1G");
  await answer.press("Enter");
  await expect(feedback).toContainText("Use 0–9 and A–F");
  expect(await readResults(page)).toEqual([]);
  await answer.fill("26");
  await answer.press("Enter");
  await expect(feedback).toContainText("Not quite");
  await expect(feedback).not.toContainText(/1A/i);
  await expect(next).toBeDisabled();
  await expect.poll(() => readResults(page)).toEqual([
    { gameId: "hex", skill: "decimal-to-hexadecimal", latest: "retry", best: "retry" },
  ]);
  await page.keyboard.press("Tab");
  await expect(check).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(hint).toBeFocused();
  await page.keyboard.press("Space");
  await expect(hint).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Enter");
  await expect(hint).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Shift+Tab");
  await expect(check).toBeFocused();
  await answer.fill("0x1a");
  await answer.press("Enter");
  await expect(feedback).toContainText("26 = 1 × 16 + 10");
  await expect.poll(() => readResults(page)).toEqual([
    { gameId: "hex", skill: "decimal-to-hexadecimal", latest: "assisted", best: "assisted" },
  ]);
  await next.press("Enter");
  await expect(game.getByRole("heading", { name: "Convert hexadecimal to decimal" })).toBeFocused();
  const glossary = game.locator(".glossary-panel");
  await glossary.locator("summary").press("Enter");
  await expect(glossary.getByText("Nibble", { exact: true })).toBeVisible();
});

for (const run of [
  { name: "Standard", suffix: "", answers: ["1A", "12", "100101", "10", "C", "00110110"], wrong: "Red 100 Green 40 Blue 180", correct: "Red 180 Green 40 Blue 100" },
  { name: "Stretch", suffix: "?challenge=stretch", answers: ["BE", "907", "10110110", "173", "157", "001111111101"], wrong: "Red 192 Green 122 Blue 48", correct: "Red 48 Green 122 Blue 192" },
]) {
  test(`${run.name} completes only after checking the RGB match and keeps completion on replay`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
    await page.addInitScript((key) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, '["binary"]');
    }, completionKey);
    await page.goto(path + run.suffix);
    const game = page.getByRole("region", { name: "Hexadecimal Hacker game" });
    const feedback = game.getByRole("status", { name: "Answer feedback" });
    const check = game.getByRole("button", { name: "Check answer" });
    const next = game.getByRole("button", { name: "Next challenge" });
    async function assertControlsFit() {
      for (const control of await game.locator("button:visible, input:visible, summary:visible").all()) {
        const box = await control.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }
    }
    for (const [index, value] of run.answers.entries()) {
      await game.getByRole("textbox", { name: /Your .* answer/ }).fill(value);
      await check.click({ clickCount: 2 });
      await expect(game.getByText(`Solved ${index + 1} / 7`, { exact: true })).toBeVisible();
      await assertControlsFit();
      expect(await readCompletion(page)).toEqual(["binary"]);
      await next.click();
    }
    await game.getByRole("button", { name: run.wrong }).click();
    await check.click();
    await expect(feedback).toContainText("Not quite");
    expect(await readCompletion(page)).toEqual(["binary"]);
    const choice = game.getByRole("button", { name: run.correct });
    await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await check.click();
    await expect(feedback).toContainText("All 7 challenges complete");
    await expect(feedback).not.toContainText(/saved/i);
    await assertControlsFit();
    await expect.poll(() => readCompletion(page)).toEqual(["binary", "hex"]);
    const results = await readResults(page);
    expect(results).toHaveLength(7);
    expect(results.map((result: { latest: string }) => result.latest)).toEqual([
      "independent", "independent", "independent", "independent", "independent", "independent", "assisted",
    ]);
    await game.getByRole("button", { name: "Play again" }).click();
    await expect(game.getByText("Solved 0 / 7", { exact: true })).toBeVisible();
    await game.getByRole("button", { name: "Reset" }).click();
    await page.reload();
    await expect(game.getByText("Solved 0 / 7", { exact: true })).toBeVisible();
    expect(await readCompletion(page)).toEqual(["binary", "hex"]);
  });
}
