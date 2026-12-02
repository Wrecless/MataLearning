import { expect, test, type Locator } from "@playwright/test";

const completionKey = "mata-hub:completed-games";
const learningKey = "mata-hub:learning-progress";
const fetchSteps = ["Copy PC to MAR", "Read memory into MDR; advance PC", "Copy MDR to CIR"];

async function fetchInstruction(game: Locator) {
  for (const step of fetchSteps) await game.getByRole("button", { name: step, exact: true }).click();
}

function register(game: Locator, name: string) {
  return game.locator("dt").filter({ hasText: new RegExp(`^${name}$`) }).locator("+ dd");
}

test("CPU starter traces registers, records learning, and completes only on HALT", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/games/cpu-cycle");
  const game = page.getByRole("region", { name: "CPU cycle game" });
  await expect(game.getByRole("heading", { level: 1, name: "CPU Fetch–Decode–Execute" })).toBeVisible();
  const first = game.getByRole("button", { name: "Copy MDR to CIR", exact: true });
  await game.getByRole("heading", { name: "Which transfer tells memory where to look?" }).focus();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await page.keyboard.press("Space");
  await expect(game.getByRole("status")).toContainText("No registers changed");
  await game.getByRole("button", { name: "Show hint", exact: true }).click();
  await expect(game.getByRole("button", { name: "Hide hint", exact: true })).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Shift+Tab");
  await expect(game.getByRole("button", { name: "Read memory into MDR; advance PC", exact: true })).toBeFocused();
  await fetchInstruction(game);
  await expect(game.getByRole("heading", { name: "What does LOAD mean?" })).toBeFocused();
  await expect(game.getByRole("button", { name: "Show hint", exact: true })).toHaveAttribute("aria-expanded", "false");

  const completed = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completionKey);
  const instructions = [
    ["Copy a memory value into ACC", "Load from memory address 6", "4"],
    ["Add a memory value to ACC", "Add from memory address 7", "7"],
    ["Copy ACC to memory", "Store at memory address 8", "7"],
    ["Stop fetching instructions", "Halt the CPU", "7"],
  ];
  for (const [index, [decode, execute, acc]] of instructions.entries()) {
    if (index > 0) await fetchInstruction(game);
    await game.getByRole("button", { name: decode, exact: true }).click();
    expect(await completed()).not.toContain("cpu-cycle");
    if (index === 3) {
      await game.getByRole("button", { name: "Add to ACC", exact: true }).click();
      await expect(game.getByRole("status")).toContainText("No registers changed");
      expect(await completed()).not.toContain("cpu-cycle");
    }
    await game.getByRole("button", { name: execute, exact: true }).click();
    await expect(register(game, "ACC")).toHaveText(acc);
    const bounds = await game.locator("h1, h2, table, button").evaluateAll((nodes) => nodes.map((node) => {
      const { left, right } = node.getBoundingClientRect();
      return left >= 0 && right <= window.innerWidth;
    }));
    expect(bounds).not.toContain(false);
  }
  await expect(game.getByRole("status")).toContainText("Program complete");
  await expect.poll(completed).toEqual(["cpu-cycle"]);
  const learning: { gameId: string; skill: string; latest: string }[] = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{"skills":[]}').skills, learningKey);
  expect(learning.map(({ gameId, skill }) => [gameId, skill])).toEqual([["cpu-cycle", "fetch"], ["cpu-cycle", "decode"], ["cpu-cycle", "execute"]]);
  expect(learning.find(({ skill }) => skill === "execute")?.latest).toBe("retry");
  await game.getByRole("button", { name: "Run again", exact: true }).press("Enter");
  await expect(game.getByRole("heading", { name: "Which transfer tells memory where to look?" })).toBeFocused();
  expect(await completed()).toEqual(["cpu-cycle"]);
  await page.reload();
  await expect(game.getByRole("heading", { name: "Which transfer tells memory where to look?" })).toBeVisible();
  expect(await completed()).toEqual(["cpu-cycle"]);
  const glossary = game.locator("summary").filter({ hasText: "Glossary: what do these words mean?" });
  await glossary.press("Enter");
  await expect(game.getByText("Current instruction register (CIR)", { exact: true })).toBeVisible();
});

test("Stretch repeats subtraction until zero and completes with storage writes blocked", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Storage full", "QuotaExceededError"); };
  });
  await page.goto("/games/cpu-cycle?challenge=stretch");
  const game = page.getByRole("region", { name: "CPU cycle game" });
  const choose = (name: string) => game.getByRole("button", { name, exact: true }).click();
  await expect(game.getByText("Stretch program", { exact: true })).toBeVisible();
  await fetchInstruction(game);
  await choose("Copy a memory value into ACC");
  await choose("Load from memory address 6");
  for (const acc of [2, 1, 0]) {
    await fetchInstruction(game);
    await choose("Subtract a memory value from ACC");
    await choose("Subtract using memory address 7");
    await expect(register(game, "ACC")).toHaveText(String(acc));
    await fetchInstruction(game);
    await choose("Jump if ACC is not zero");
    await choose(acc > 0 ? "Set PC to address 1" : "Keep the next address in PC");
    await expect(register(game, "PC")).toHaveText(acc > 0 ? "1" : "3");
  }
  await fetchInstruction(game);
  await choose("Copy ACC to memory");
  await choose("Store at memory address 8");
  const output = game.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "8", exact: true }) });
  await expect(output.getByRole("cell", { name: "0", exact: true })).toBeVisible();
  await fetchInstruction(game);
  await choose("Stop fetching instructions");
  await choose("Halt the CPU");
  await expect(game.getByRole("status")).toContainText("Program complete: 9 instructions executed.");
  await expect(game.getByRole("status")).not.toContainText(/saved/i);
  expect(await page.evaluate((key) => localStorage.getItem(key), completionKey)).toBeNull();
  await choose("Run again");
  await expect(game.getByText("Stretch program", { exact: true })).toBeVisible();
  await expect(output.getByRole("cell", { name: "99", exact: true })).toBeVisible();
});
