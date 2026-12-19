import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const base = "http://127.0.0.1:3171/";
const authOrigin = "https://qa-auth.invalid";
const id = "7025d7ab-3348-4a1c-996f-b1a12c8a8cd7";
const email = "reader-qa@example.invalid";
const user = {
  id,
  email,
  aud: "authenticated",
  role: "authenticated",
  app_metadata: {},
  user_metadata: {},
  created_at: new Date().toISOString(),
};
const jwt = [
  "eyJhbGciOiJIUzI1NiJ9",
  Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3500, sub: id }),
  ).toString("base64url"),
  "local-fixture",
].join(".");
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const p = await context.newPage();
  let registrations = 0,
    attempts = 0,
    feedReads = 0,
    memberReached = 0;
  let releaseMember, releaseSignup, releaseLogin, releaseRetryLogin;
  const retryLoginDelay = new Promise((resolve) => {
    releaseRetryLogin = resolve;
  });
  const signupDelay = new Promise((resolve) => {
    releaseSignup = resolve;
  });
  const loginDelay = new Promise((resolve) => {
    releaseLogin = resolve;
  });
  let signalFeed;
  const memberDelay = new Promise((resolve) => {
    releaseMember = resolve;
  });
  const firstFeed = new Promise((resolve) => {
    signalFeed = resolve;
  });
  const scripts = [];
  p.on("request", (r) => {
    if (r.resourceType() === "script") scripts.push(r.url());
  });
  await p.route(authOrigin + "/auth/v1/**", async (route) => {
    if (route.request().method() === "OPTIONS")
      return route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "*",
        },
      });
    if (route.request().url().includes("/token")) {
      attempts++;
      if (attempts === 1) {
        await loginDelay;
        return route.fulfill({
          status: 400,
          json: {
            code: "invalid_credentials",
            message: "Fixture sign-in rejected",
          },
        });
      }
      await retryLoginDelay;
      return route.fulfill({
        json: {
          access_token: jwt,
          refresh_token: "local-test-only",
          expires_in: 3600,
          token_type: "bearer",
          user,
        },
      });
    }
    return route.fulfill({ json: user });
  });
  await p.route("**/api/session", async (route) => {
    if (route.request().postDataJSON().signup) {
      registrations++;
      await signupDelay;
      return route.fulfill({ json: { success: true } });
    }
    memberReached++;
    await memberDelay;
    return route.fulfill({ json: { id, username: "qa_reader" } });
  });
  await p.route("**/api/feed", (route) => {
    feedReads++;
    signalFeed();
    return route.fulfill({
      json: {
        items: [
          {
            id: "90b1983a-8e1b-4fd4-a44a-e01b7dda159b",
            title: "TechScroll QA fixture",
            url: "https://example.org/qa",
            description: "Seeded for this test only",
            source_name: "Synthetic source",
            source_type: "rss",
            published_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
            category: "Other",
            liked: false,
            saved: false,
            likes: 0,
          },
        ],
      },
    });
  });
  await p.goto(base, { timeout: 60_000 });
  await p
    .getByRole("heading", { name: "Welcome back" })
    .waitFor({ timeout: 25_000 });
  assert.equal(feedReads, 0);
  assert(!scripts.some((url) => /FeedShell/i.test(url)));
  await p.getByRole("button", { name: "Have an invite? Join now" }).click();
  await p.getByLabel("Username").fill("qa_reader");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password", { exact: true }).fill("test-only-password");
  await p.getByLabel("Invite code").fill("local-only");
  await p.getByRole("button", { name: "Create account" }).click();
  const creating = p.getByRole("button", { name: "Creating account…" });
  await creating.waitFor();
  assert(await creating.isDisabled());
  assert(
    await p
      .getByRole("button", { name: "Already registered? Sign in" })
      .isDisabled(),
  );
  releaseSignup();
  releaseLogin();
  await p
    .getByText("Account created, but sign-in didn’t finish.", { exact: false })
    .waitFor();
  assert.equal(registrations, 1);
  assert.equal(await p.getByLabel("Email").inputValue(), email);
  assert.equal(feedReads, 0);
  await p.getByLabel("Password", { exact: true }).fill("test-only-password");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  const signing = p.getByRole("button", { name: "Signing in…" });
  await signing.waitFor();
  assert(await signing.isDisabled());
  releaseRetryLogin();
  let timer;
  try {
    await Promise.race([
      firstFeed,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(Error("Feed should start before member check finishes")),
          12000,
        );
      }),
    ]);
    await p.waitForFunction(() =>
      document.querySelector("[aria-label='Loading articles']"),
    );
    assert.equal(await p.locator("article").count(), 0);
  } finally {
    clearTimeout(timer);
    releaseMember();
  }
  await p
    .getByText("TechScroll QA fixture", { exact: true })
    .waitFor({ timeout: 30000 });
  assert.equal(memberReached, 1);
  assert.equal(feedReads, 1);
  assert.equal(registrations, 1);
  assert(
    scripts.some((url) => /FeedShell/i.test(url)),
    "FeedShell must load as its own client chunk",
  );
  console.log(
    "PASS: signed-out entry skips feed chunk; failed post-registration sign-in recovers without a second signup; first read overlaps membership without rendering before it; one feed request.",
  );
} finally {
  await browser.close();
}
