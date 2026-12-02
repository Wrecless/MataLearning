import { expect, test } from "@playwright/test";

test("a teacher link opens the selected game and preset", async ({ page }) => {
  await page.goto("/#teacher-challenges");
  const share = page.getByRole("region", { name: "Teacher challenge links" });
  await share
    .getByLabel("Game", { exact: true })
    .selectOption("subnet-challenge");
  await share.getByLabel("Question set").selectOption("stretch");
  await expect(share.getByLabel("Shareable link")).toHaveValue(
    /\/games\/subnet-challenge\?challenge=stretch$/,
  );
  await share.getByRole("link", { name: "Open challenge" }).click();
  await expect(page).toHaveURL(/\/games\/subnet-challenge\?challenge=stretch$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Subnet Challenge" }),
  ).toBeVisible();
  await expect(
    page.getByText("Teacher challenge: Stretch", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Teacher challenge: Stretch", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Return to standard game" }).click();
  await expect(page).toHaveURL(/\/games\/subnet-challenge$/);
  await expect(
    page.getByText("Teacher challenge: Stretch", { exact: true }),
  ).toHaveCount(0);
});

test("unsupported and duplicate challenge values do not change the game", async ({
  page,
}) => {
  for (const url of [
    "/games/bubble-sort?challenge=starter",
    "/games/binary-builder?challenge=starter&challenge=stretch",
  ]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/^Teacher challenge:/)).toHaveCount(0);
  }
});
