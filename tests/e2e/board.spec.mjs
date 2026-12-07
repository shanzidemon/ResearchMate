import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
test("browse, focus, search and return with filters intact", async ({
  page,
}, info) => {
  const exceptions = [];
  page.on("pageerror", (e) => exceptions.push(e.name));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Opportunity board" }),
  ).toBeVisible();
  await page.keyboard.press(
    info.project.use.browserName === "webkit" ? "Alt+Tab" : "Tab",
  );
  await expect(page.getByText("Skip to content")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(
    page
      .getByRole("link", {
        name: "Detecting misleading Bangla product reviews",
      })
      .first(),
  ).toBeVisible();
  await page.evaluate(() => {
    document.activeElement.blur();
    window.scrollTo(0, 0);
    return document.fonts.ready;
  });
  await mkdir("test-results/evidence", { recursive: true });
  await page.screenshot({
    path: "test-results/evidence/" + info.project.name + ".png",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (
    info.project.name === "chromium-desktop" ||
    info.project.name === "chromium-360"
  ) {
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((v) => v.id)).toEqual([]);
  }
  await page.getByRole("searchbox").fill("বাংলা");
  await expect(
    page.getByRole("heading", {
      name: "বাংলা শিক্ষাসামগ্রী খুঁজে পাওয়ার অভিজ্ঞতা",
    }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("unmatched-z9z9");
  await expect(page.getByText("No matching opportunities")).toBeVisible();
  await page.getByRole("searchbox").fill("annotation");
  if (info.project.use.viewport.width < 671)
    await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Academic field").selectOption("Data Science");
  await page
    .getByRole("combobox", { name: "Subdomain", exact: true })
    .selectOption("NLP");
  await page
    .getByRole("link", { name: "Detecting misleading Bangla product reviews" })
    .first()
    .click();
  await expect(
    page.getByRole("link", { name: "Sign in with student email" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Request to join" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to Explore" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("annotation");
  await page.reload();
  await expect(page).toHaveURL(/domain=Data\+Science/);
  expect(exceptions).toEqual([]);
});
