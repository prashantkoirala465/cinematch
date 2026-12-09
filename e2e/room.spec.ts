import { expect, test, type Browser, type Page } from "@playwright/test";

async function signUp(
  browser: Browser,
  name: string,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = `${name.toLowerCase()}.${Date.now()}@example.com`;

  await page.goto("/login");
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByLabel("Display name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL((url) => url.pathname === "/");

  return { page, close: () => context.close() };
}

test.describe("live rooms", () => {
  test("two signed-in players match on the same film", async ({ browser }) => {
    test.slow();

    const host = await signUp(browser, "Alex");
    const guest = await signUp(browser, "Sam");

    try {
      await host.page.getByRole("button", { name: /create match room/i }).click();
      await host.page.waitForURL(/\/rooms\/[A-Z0-9]+/);

      const roomUrl = host.page.url();

      await guest.page.goto(roomUrl);

      const hostDeck = host.page.getByRole("group", { name: /movie deck/i });

      const firstTitle = await hostDeck.getByRole("heading", { level: 3 }).textContent();
      expect(firstTitle).toBeTruthy();

      await host.page.getByRole("button", { name: "Like", exact: true }).click();
      await guest.page.getByRole("button", { name: "Like", exact: true }).click();

      const guestDialog = guest.page.getByRole("dialog");
      await expect(guestDialog).toBeVisible();
      await expect(guestDialog).toContainText(/It's a match/i);
      await expect(guestDialog).toContainText(firstTitle ?? "");

      // The host learns about the match from the server-sent event stream.
      const hostDialog = host.page.getByRole("dialog");
      await expect(hostDialog).toBeVisible({ timeout: 15_000 });

      await expect(host.page.getByRole("heading", { name: /mutual matches/i })).toContainText("1");
    } finally {
      await host.close();
      await guest.close();
    }
  });

  test("sends anonymous room visitors to sign in", async ({ page }) => {
    await page.goto("/rooms/TEST99");

    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/sign in/i);
  });
});
