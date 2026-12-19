import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
try {
  // Separate the local WASM seed/route compilation from UI behavior testing.
  const setup = await context.request.post(
    "http://127.0.0.1:3170/api/session",
    { data: {}, timeout: 70000 },
  );
  assert.equal(setup.status(), 200);
  const seed = await context.request.post("http://127.0.0.1:3170/api/feed", {
    data: {},
    timeout: 70000,
  });
  assert.equal(seed.status(), 200);
  const p = await context.newPage();
  // Run against the local app and its real seeded feed, with one injected
  // item to model the result of ingestion. No production account or data.
  let mode = "original";
  let original;
  let failures = 0;
  await p.route("**/api/feed", async (route) => {
    const request = route.request().postDataJSON();
    if (
      request.cursor ||
      request.kind ||
      request.id ||
      request.list ||
      request.search ||
      request.trending
    )
      return route.continue();
    if (mode === "failed") {
      failures++;
      return route.fulfill({ status: 503, json: { reason: "Fixture outage" } });
    }
    if (!original) {
      const upstream = await route.fetch();
      if (!upstream.ok()) return route.fulfill({ response: upstream });
      original = await upstream.json();
    }
    if (mode === "original") return route.fulfill({ json: original });
    const sample = {
      ...original.items[0],
      id: "75c7081d-2687-43aa-b8db-9358f1d141d9",
      title: "QA fixture: new publisher update",
      url: "https://example.org/qa-new",
      image_url: undefined,
      published_at: new Date().toISOString(),
    };
    return route.fulfill({
      json: { ...original, items: [sample, ...original.items.slice(0, 19)] },
    });
  });
  await p.goto("http://127.0.0.1:3170/", { timeout: 60_000 });
  await p.locator("article").nth(5).waitFor({ timeout: 50_000 });
  const old = await p.locator("article").first().innerText();
  await p.clock.install();
  await p.evaluate(() => window.scrollTo(0, 600));
  await p.waitForFunction(() => window.scrollY > 200);
  const scroll = await p.evaluate(() => window.scrollY);
  mode = "new";
  await p.clock.fastForward(31_000);
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  await p.getByRole("button", { name: "New updates" }).waitFor();
  assert.equal(await p.locator("article").first().innerText(), old);
  assert(Math.abs((await p.evaluate(() => window.scrollY)) - scroll) <= 5);
  await p.getByRole("button", { name: "New updates" }).click();
  await p
    .getByText("QA fixture: new publisher update", { exact: true })
    .waitFor();
  await p.waitForFunction(() => window.scrollY === 0);
  assert.equal(await p.getByRole("button", { name: "New updates" }).count(), 0);
  mode = "failed";
  await p.getByRole("button", { name: "Check for updates" }).click();
  await p
    .getByText("Couldn’t check for updates. Your feed is still here.")
    .waitFor();
  assert.equal(failures, 1);
  assert(
    await p
      .getByText("QA fixture: new publisher update", { exact: true })
      .isVisible(),
  );
  await context.setOffline(true);
  await p.getByText("Offline. Showing the last loaded feed.").waitFor();
  assert(
    await p.getByRole("button", { name: "Check for updates" }).isDisabled(),
  );
  mode = "new";
  await context.setOffline(false);
  await p
    .getByText("Offline. Showing the last loaded feed.")
    .waitFor({ state: "hidden" });
  await p.getByRole("button", { name: "Check for updates" }).waitFor();
  const scrollPage = await context.newPage();
  await scrollPage.goto("http://127.0.0.1:3170/");
  await scrollPage.locator("article").first().waitFor();
  const frames = await scrollPage.evaluate(async () => {
    const durations = [];
    let previous;
    for (let i = 0; i < 120; i++) {
      const at = await new Promise(requestAnimationFrame);
      if (previous !== undefined) durations.push(at - previous);
      previous = at;
      window.scrollBy(0, 14);
    }
    durations.sort((a, b) => a - b);
    return {
      samples: durations.length,
      p95Ms: durations[Math.ceil(durations.length * 0.95) - 1],
    };
  });
  console.log(
    "PASS: resume detects updates; no scroll jump before opt-in; failed refresh preserves cards; offline and reconnect recover.",
  );
  console.log(JSON.stringify(frames));
} finally {
  await browser.close();
}
