import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 980 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  p.on("pageerror", (e) => console.log(e.message.slice(0, 120)));
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().slice(0, 75));
  });
  await p.goto("http://127.0.0.1:3170/", { timeout: 90000 });
  await p.locator("article").nth(19).waitFor({ timeout: 60000 });
  await p
    .waitForFunction(
      () => [...document.images].slice(0, 3).every((i) => i.complete),
      null,
      { timeout: 15000 },
    )
    .catch(() => {});
  for (const w of [1440, 768, 390, 360]) {
    await p.setViewportSize({ width: w, height: w > 1000 ? 980 : 844 });
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/scroll" + w + ".png" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = async (name) => button(name).click({ timeout: 5000 });
  if ((await button("Like").getAttribute("aria-pressed")) === "false")
    await click("Like");
  await p.waitForTimeout(700);
  if ((await button("Bookmark").getAttribute("aria-pressed")) === "false")
    await click("Bookmark");
  await p.waitForTimeout(700);
  await click("Copy share link");
  assert(
    (await p.evaluate(() => navigator.clipboard.readText())).includes("?item="),
  );
  await click("Profile");
  await p.locator("article").first().waitFor({ timeout: 5000 });
  await click("Liked");
  await p.locator("article").first().waitFor({ timeout: 5000 });
  await click("Explore");
  await p.getByLabel("Category").selectOption("AI");
  await p.locator("main input[type=search]").fill("Transformer");
  await p.waitForTimeout(1100);
  assert.equal(await p.locator("article").count(), 2);
  await click("Toggle theme");
  await click("Submit link");
  await p.locator("input[type=url]").fill("http://127.0.0.1/");
  await p.locator("form button").click();
  await p.locator("form [role=alert]").waitFor({ timeout: 25000 });
  console.log(await p.locator("form [role=alert]").innerText());
  console.log("Mobile actions passed");
} finally {
  await b.close();
}
