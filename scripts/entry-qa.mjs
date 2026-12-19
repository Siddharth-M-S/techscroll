import { chromium } from "playwright-core";
const base = process.env.TECHSCROLL_QA_URL || "https://techscroll.vercel.app/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (let i = 0; i < 7; i++) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.qaLcp = 0;
      window.qaVisible = 0;
      new PerformanceObserver((list) => {
        window.qaLcp = list.getEntries().at(-1).startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new MutationObserver(() => {
        if (
          !window.qaVisible &&
          document.querySelector("input[type=password], article")
        )
          window.qaVisible = performance.now();
      }).observe(document, { subtree: true, childList: true });
    });
    try {
      const response = await page.goto(base, {
        waitUntil: "load",
        timeout: 35000,
      });
      await page
        .locator(
          base.includes("127.0.0.1") ? "article" : "input[type=password]",
        )
        .first()
        .waitFor({ timeout: 30000 });
      await page.waitForTimeout(500);
      const data = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const js = performance
          .getEntriesByType("resource")
          .filter(
            (x) =>
              /\.js(?:\?|$)/.test(x.name) &&
              new URL(x.name).origin === location.origin,
          );
        return {
          ttfbMs: Math.round(nav.responseStart),
          loadMs: Math.round(nav.loadEventEnd),
          lcpMs: Math.round(window.qaLcp),
          visibleMs: Math.round(window.qaVisible),
          scripts: js.length,
          encodedJsBytes: js.reduce((s, x) => s + x.encodedBodySize, 0),
          decodedJsBytes: js.reduce((s, x) => s + x.decodedBodySize, 0),
          publicArticles: document.querySelectorAll("article").length,
        };
      });
      console.log(JSON.stringify({ status: response.status(), ...data }));
    } catch (e) {
      console.log(String(e));
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
