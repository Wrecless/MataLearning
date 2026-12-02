import { expect, test, type Locator, type Page } from "@playwright/test";

const completeKey = "mata-hub:completed-games";
const evidenceKey = "mata-hub:learning-progress";
const route = "/games/build-a-network";

function panel(page: Page) {
  return page.getByRole("region", { name: "Build a Network game", exact: true });
}

function cable(game: Locator, name: string) {
  return game.getByRole("combobox", { name: `${name} cable`, exact: true });
}

async function fitAt320(page: Page, game: Locator) {
  if (page.viewportSize()?.width !== 320) return;
  const overflow = await game.locator("h1, h2, figure, select, input, button, summary").evaluateAll((elements) =>
    elements.filter((element) => {
      const box = element.getBoundingClientRect();
      return box.width && (box.left < 0 || box.right > window.innerWidth);
    }).map((element) => element.textContent),
  );
  expect(overflow).toEqual([]);
}

for (const denied of [false, true]) {
  test(`starter network playthrough (${denied ? "storage denied" : "persisted"})`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
    if (denied) await page.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException("Storage full", "QuotaExceededError"); };
    });
    await page.goto(route);
    const game = panel(page);
    const check = game.getByRole("button", { name: "Test connection", exact: true });
    const next = game.getByRole("button", { name: "Next challenge", exact: true });
    const feedback = game.getByRole("status", { name: "Connection test", exact: true });
    const stored = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completeKey);
    await expect(game.getByRole("heading", { level: 1 })).toHaveText("Build a Network");
    await check.click();
    await expect(feedback).toContainText("PC 1 has no cable");
    await expect(next).toBeDisabled();
    if (!denied) {
      const readEvidence = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"skills":[]}').skills, evidenceKey);
      await expect.poll(readEvidence).toEqual([
        { gameId: "network-builder", skill: "local-network", latest: "retry", best: "retry" },
      ]);
    }
    await game.getByRole("button", { name: "Show hint" }).click();
    await expect(game.getByRole("button", { name: "Hide hint" })).toHaveAttribute("aria-expanded", "true");
    for (const pc of ["PC 1", "PC 2"]) await cable(game, pc).selectOption("a");
    await expect(game.getByRole("img", { name: "Current network wiring" })).toHaveAccessibleDescription(/PC 1 to Switch A.*PC 2 to Switch A/);
    await check.click();
    await expect(feedback).toContainText("communicate directly through Switch A");
    await expect(game.getByText("Solved 1 / 3", { exact: true })).toBeVisible();
    await fitAt320(page, game);
    expect(await stored()).toEqual([]);
    await next.click();
    await expect(game.getByRole("heading", { name: "Fix an address conflict" })).toBeFocused();
    await expect(game.getByRole("button", { name: "Show hint" })).toHaveAttribute("aria-expanded", "false");
    await check.click();
    await expect(feedback).toContainText("Two devices have the same IP address");
    await game.getByLabel("PC 2 IPv4 address").fill("192.168.10.99");
    await check.click();
    await expect(feedback).toContainText("communicate directly");
    await fitAt320(page, game);
    await next.click();
    await fitAt320(page, game);
    await check.click();
    await expect(feedback).toContainText("Router Port 1 has no cable");
    await cable(game, "Router Port 1").selectOption("a");
    await cable(game, "Router Port 2").selectOption("b");
    await game.getByLabel("PC 1 default gateway").fill("192.168.10.1");
    await game.getByLabel("PC 2 default gateway").fill("192.168.10.1");
    await check.click();
    await expect(feedback).toContainText("PC 2 needs the IP address of Router Port 2");
    expect(await stored()).toEqual([]);
    await game.getByLabel("PC 2 default gateway").fill("192.168.20.1");
    await check.click();
    await expect(feedback).toContainText("All 3 challenges complete.");
    await expect(feedback).not.toContainText(/saved/i);
    await fitAt320(page, game);
    await expect.poll(stored).toEqual(denied ? [] : ["network-builder"]);
    if (!denied) {
      await expect.poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"skills":[]}').skills, evidenceKey)).toEqual([
        { gameId: "network-builder", skill: "local-network", latest: "assisted", best: "assisted" },
        { gameId: "network-builder", skill: "network-addressing", latest: "assisted", best: "assisted" },
        { gameId: "network-builder", skill: "default-gateway", latest: "assisted", best: "assisted" },
      ]);
    }
    await game.getByRole("button", { name: "Play again" }).click();
    await expect(game.getByRole("heading", { name: "Wire the classroom" })).toBeFocused();
    await game.getByRole("button", { name: "Reset" }).click();
    await page.reload();
    await expect(game.getByText("Solved 0 / 3", { exact: true })).toBeVisible();
    expect(await stored()).toEqual(denied ? [] : ["network-builder"]);
  });
}

test("the stretch link loads a different network and supports native keyboard controls", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${route}?challenge=stretch`);
  const game = panel(page);
  await expect(game.getByRole("heading", { name: "Rejoin the computer lab" })).toBeVisible();
  const hint = game.getByRole("button", { name: "Show hint" });
  await hint.focus();
  await page.keyboard.press("Space");
  await expect(game.getByRole("button", { name: "Hide hint" })).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  const glossary = game.locator("summary");
  await expect(glossary).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(game.getByText("Subnet mask", { exact: true })).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await expect(game.getByRole("button", { name: "Hide hint" })).toBeFocused();
  await cable(game, "PC 2").focus();
  await page.keyboard.press("ArrowUp");
  await expect(cable(game, "PC 2")).toHaveValue("a");
  await game.getByLabel("PC 2 IPv4 address").fill("10.42.8.21");
  await game.getByRole("button", { name: "Test connection" }).press("Enter");
  const next = game.getByRole("button", { name: "Next challenge" });
  const check = game.getByRole("button", { name: "Test connection" });
  const feedback = game.getByRole("status", { name: "Connection test" });
  await expect(next).toBeFocused();
  await fitAt320(page, game);
  await next.press("Enter");
  await expect(game.getByRole("heading", { name: "Repair a bad host setup" })).toBeFocused();
  await check.click();
  await expect(feedback).toContainText("PC 2 needs a /24 subnet mask");
  await game.getByLabel("PC 2 subnet mask").fill("255.255.255.0");
  await check.click();
  await expect(feedback).toContainText("PC 2 uses a reserved address");
  await game.getByLabel("PC 2 IPv4 address").fill("10.42.8.22");
  await check.click();
  await fitAt320(page, game);
  await next.click();
  await check.click();
  await expect(feedback).toContainText("PC 1 cannot reach Router Port 1");
  // Keep the reversed router cables and move the PCs to the matching switches instead.
  await cable(game, "PC 1").selectOption("b");
  await cable(game, "PC 2").selectOption("a");
  await game.getByLabel("PC 1 default gateway").fill("10.42.8.254");
  await game.getByLabel("PC 2 default gateway").fill("10.42.9.254");
  await check.click();
  await expect(feedback).toContainText("All 3 challenges complete.");
  await fitAt320(page, game);
});
