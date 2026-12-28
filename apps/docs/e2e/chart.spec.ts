import { expect, test } from "./fixtures";

// Recharts sizes the value axis from its labels. The labels must still fit
// after the web font replaces the fallback they were first measured in.
for (const scenario of ["line-chart/default", "area-chart/default", "bar-chart/horizontal"]) {
  test(`axis labels fit when fonts load late: ${scenario}`, async ({ page }) => {
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\.woff2(\?|$)/, async (route) => {
      await released;
      await route.continue();
    });
    // A much narrower fallback on every OS: macOS' system font is as wide as Inter.
    await page.addInitScript(() => {
      document.addEventListener("readystatechange", () => {
        if (document.getElementById("narrow-fallback")) return;
        const style = document.createElement("style");
        style.id = "narrow-fallback";
        style.textContent = `svg text { font-family: "Inter Variable", serif !important }`;
        document.head.append(style);
      });
    });

    const labels = page.locator(".recharts-yAxis-tick-labels text");
    const widest = () =>
      labels.evaluateAll((all) => Math.max(...all.map((label) => label.getBoundingClientRect().width)));
    await page.goto(`/preview/${scenario}?theme=light`);
    await labels.first().waitFor();
    const fallback = await widest();

    release();
    await expect.poll(widest).toBeGreaterThan(fallback + 1);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const left = document.querySelector(".recharts-surface")!.getBoundingClientRect().left;
          return Math.min(
            ...[...document.querySelectorAll(".recharts-yAxis-tick-labels text")].map(
              (label) => label.getBoundingClientRect().left - left,
            ),
          );
        }),
      )
      .toBeGreaterThanOrEqual(-0.5);
  });
}
