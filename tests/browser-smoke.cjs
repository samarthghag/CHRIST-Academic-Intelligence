const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

async function smoke() {
  const base = new URL(process.env.SMOKE_FRONTEND_URL || "http://localhost:5173");
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_BROWSER_PATH || undefined,
    headless: true,
  });
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(10000);
      await page.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
      await page.goto(base.href, { waitUntil: "domcontentloaded" });
      await page.getByRole("heading", { level: 1, name: /academic\s*intelligence/i }).waitFor();
      assert(await page.getByRole("contentinfo").getByText("Samarth Ghag").isVisible());
      assert.equal(await page.getByRole("link", { name: "Open staff workspace" }).getAttribute("href"), "/sign-in");
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Skip to content");
      await page.getByText("Head of department", { exact: true }).click();
      assert(await page.getByRole("radio", { name: "Head of department" }).isChecked());
      await page.getByRole("heading", { name: "Marks review" }).waitFor();
      await page.getByText("Administrator", { exact: true }).click();
      await page.getByRole("heading", { name: "User access" }).waitFor();
      await page.getByRole("navigation", { name: "Main navigation" }).getByText("Access help").click();
      assert.equal(new URL(page.url()).hash, "#support");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await page.goto(new URL("/workspace", base).href, { waitUntil: "domcontentloaded" });
      await page.getByRole("heading", { name: /sign-in is being configured|welcome back/i }).waitFor();
      assert.equal(await page.getByRole("navigation", { name: "Workspace" }).count(), 0);
      await page.goto(new URL("/tests/assessment-chart.html", base).href, { waitUntil: "domcontentloaded" });
      await page.getByRole("group", { name: "Dataset" }).getByLabel("Course offering").selectOption("1");
      await page.getByRole("group", { name: "Dataset" }).getByRole("combobox", { name: /^Assessment\b/ }).selectOption("1");
      await page.getByText("62.5%", { exact: true }).waitFor();
      assert(await page.getByText("Marks version 1 (ID 5)", { exact: false }).isVisible());
      assert.equal(await page.getByRole("meter", { name: "60–<80%" }).getAttribute("value"), "2");
      await page.getByLabel("Published assessments (select at least three)").selectOption(["1", "2", "3"]);
      await page.getByRole("button", { name: "Analyze longitudinal trend" }).click();
      await page.getByRole("img", { name: /Longitudinal normalized average/ }).waitFor();
      await page.getByRole("img", { name: /Learner assessment comparison scatter plot/ }).waitFor();
      const studio = page.locator(".studio");
      await studio.getByLabel("Course offering").selectOption("1");
      await studio.getByLabel("Thread title").fill("Synthetic AI thread");
      await studio.getByRole("button", { name: "Create thread" }).click();
      const aiAssessment = studio.getByRole("combobox", { name: /^Assessment/ });
      await aiAssessment.waitFor();
      assert.deepEqual(await aiAssessment.locator("option").allTextContents(), [
        "Select a published assessment",
        "Synthetic assessment A · Version ID 5",
        "Synthetic assessment B · Version ID 6",
        "Synthetic assessment C · Version ID 7",
      ]);
      const aiComparison = studio.getByRole("combobox", { name: "Comparison assessment" });
      await aiAssessment.selectOption("1");
      assert.deepEqual(await aiComparison.locator("option").allTextContents(), [
        "None", "Synthetic assessment B · Version ID 6", "Synthetic assessment C · Version ID 7",
      ]);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

smoke().then(() => console.log("Desktop and mobile navigation, route protection, trend line and comparison scatter charts passed.")).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
