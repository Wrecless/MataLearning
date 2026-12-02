import { expect, test } from "@playwright/test";

const completedKey = "mata-hub:completed-games";
const learningKey = "mata-hub:learning-progress";

test("Computer Systems lists both new labs alongside the CPU cycle", async ({ page }) => {
  await page.goto("/#game-library");
  const library = page.getByRole("region", { name: "Game library" });
  await library.getByLabel("Topic", { exact: true }).selectOption("computer-systems");
  await expect(library.getByRole("link")).toHaveCount(3);
  for (const [title, slug] of [["Main Memory Lab", "main-memory-lab"], ["CPU Upgrade Challenge", "cpu-upgrade-challenge"], ["CPU Fetch–Decode–Execute", "cpu-cycle"]]) {
    await expect(library.getByRole("link", { name: `Play ${title}`, exact: true })).toHaveAttribute("href", `/games/${slug}`);
  }
});

test("memory lab power, cache and paging experiments make completion meaningful", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, '["cpu-cycle"]');
  }, completedKey);
  const response = await page.goto("/games/main-memory-lab");
  expect(response?.status()).toBe(200);
  const lab = page.getByRole("region", { name: "Memory workbench" });
  const radio = (name: string) => lab.getByRole("radio", { name, exact: true });
  const action = (name: string) => lab.getByRole("button", { name, exact: true });
  const fits = async () => expect(await lab.evaluate((el) => Array.from(el.querySelectorAll("button, label, h2, [data-lab-board]")).every((node) => {
    const rect = node.getBoundingClientRect();
    return rect.width === 0 || (rect.left >= 0 && rect.right <= innerWidth + 1);
  }))).toBe(true);
  await expect(action("Cut power and check")).toBeDisabled();
  await radio("ROM and the saved file").focus();
  await page.keyboard.press("Space");
  await expect(radio("ROM and the saved file")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(action("Cut power and check")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(lab.getByText("Power off", { exact: true })).toBeVisible();
  await fits();
  await action("Next experiment").click();
  await expect(lab.getByRole("heading", { name: "Run the same read twice" })).toBeFocused();
  await action("Read palette data").click();
  await expect(lab.getByText(/L1 miss → L2 miss → L3 miss → RAM/)).toBeVisible();
  await action("Read palette data again").click();
  await expect(lab.getByText(/L1 hit/)).toBeVisible();
  await radio("The data was already in L1 cache").check();
  await action("Check explanation").click();
  await fits();
  await action("Next experiment").click();
  await action("Open Photo editor").click();
  await expect(lab.getByText(/Text editor → secondary storage/)).toBeVisible();
  await action("Switch back to Text editor").click();
  await expect(lab.getByText(/Text editor → RAM/)).toBeVisible();
  await expect(lab.getByText(/6 ticks from the page file/)).toBeVisible();
  await expect(lab.getByText(/1 tick if already in RAM/)).toBeVisible();
  await radio("The CPU's clock slowed down").check();
  await action("Check explanation").click();
  await expect(lab.getByRole("status", { name: "Answer feedback" })).toContainText("Not quite");
  await expect(action("Finish lab")).toBeDisabled();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completedKey)).toEqual(["cpu-cycle"]);
  await radio("Its page had to be read back from secondary storage").check();
  await action("Check explanation").click();
  await fits();
  await action("Finish lab").click();
  await expect(lab.getByRole("heading", { name: "Lab complete" })).toBeFocused();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completedKey)).toEqual(["cpu-cycle", "main-memory"]);
  const skills = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").skills, learningKey);
  expect(skills).toContainEqual({ gameId: "main-memory", skill: "Virtual memory", best: "assisted", latest: "assisted" });
  await action("Replay lab").click();
  await page.reload();
  await expect(action("Cut power and check")).toBeDisabled();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completedKey)).toEqual(["cpu-cycle", "main-memory"]);
});

test("upgrade bench compares two jobs, enforces budgets and invalidates stale runs", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 });
  const response = await page.goto("/games/cpu-upgrade-challenge");
  expect(response?.status()).toBe(200);
  const bench = page.getByRole("region", { name: "Upgrade bench" });
  const button = (name: string) => bench.getByRole("button", { name, exact: true });
  const radio = (name: string) => bench.getByRole("radio", { name, exact: true });
  const fits = async () => expect(await bench.evaluate((el) => Array.from(el.querySelectorAll("button, label, h2, [data-lab-board]")).every((node) => {
    const rect = node.getBoundingClientRect();
    return rect.width === 0 || (rect.left >= 0 && rect.right <= innerWidth + 1);
  }))).toBe(true);
  await radio("4 GHz").check();
  await radio("8 cores").check();
  await expect(bench.getByText(/4 credits over budget/)).toBeVisible();
  await expect(button("Run both benchmarks")).toBeDisabled();
  await radio("2 cores").check();
  await button("Run both benchmarks").click();
  await expect(bench.getByRole("status", { name: "Benchmark result" })).toContainText("Target met");
  await radio("2 GHz").check();
  await expect(button("Check explanation")).toBeDisabled();
  await button("Run both benchmarks").click();
  await expect(bench.getByRole("status", { name: "Benchmark result" })).toContainText("Target not met");
  await radio("4 GHz").check();
  await button("Run both benchmarks").click();
  await radio("The job can only use one core, so a faster core helps").check();
  await button("Check explanation").click();
  await fits();
  await button("Next brief").click();
  await expect(bench.getByRole("heading", { name: "Render four tiles" })).toBeFocused();
  await radio("4 GHz").check();
  await button("Run both benchmarks").click();
  await expect(bench.getByRole("status", { name: "Benchmark result" })).toContainText("Target met, but you haven’t shown a core-count gain");
  await expect(radio("Independent tiles can run on different cores at the same time")).toBeDisabled();
  await radio("2 GHz").check();
  await radio("8 cores").check();
  await button("Run both benchmarks").click();
  await expect(bench.getByRole("status", { name: "Benchmark result" })).toContainText("With clock speed and cache unchanged: 19 → 11 ticks");
  await radio("Independent tiles can run on different cores at the same time").check();
  await button("Check explanation").click();
  await fits();
  await button("Next brief").click();
  await radio("4 cache slots").check();
  await button("Run both benchmarks").click();
  await expect(bench.getByRole("status", { name: "Benchmark result" })).toContainText("Target met");
  await radio("More of the reused data fits in cache, so fewer reads go to RAM").check();
  await button("Check explanation").click();
  await fits();
  await button("Finish challenge").click();
  await expect(bench.getByRole("heading", { name: "Challenge complete" })).toBeFocused();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), completedKey)).toEqual(["cpu-upgrade"]);
  await button("Replay challenge").click();
  await expect(radio("2 GHz")).toBeChecked();
});
