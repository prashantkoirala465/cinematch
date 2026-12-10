import { expect, openAs, registerAccount, test } from "./fixtures";

test.describe("live rooms", () => {
  test("two signed-in players match on the same film", async ({ browser }) => {
    test.slow();

    const stamp = Date.now();
    const hostAccount = await registerAccount(`Host ${stamp}`);
    const guestAccount = await registerAccount(`Guest ${stamp}`);
    const host = await openAs(browser, hostAccount);
    const guest = await openAs(browser, guestAccount);

    try {
      await host.page.goto("/?tab=match");
      await host.page.getByRole("button", { name: /start a room/i }).click();
      await host.page.waitForURL(/\/rooms\/[A-Z0-9]+/);

      const roomUrl = host.page.url();

      await guest.page.goto(roomUrl);

      const hostDeck = host.page.getByRole("group", { name: /movie deck/i });
      const guestDeck = guest.page.getByRole("group", { name: /movie deck/i });

      const firstTitle = await hostDeck.getByRole("heading", { level: 3 }).textContent();
      expect(firstTitle).toBeTruthy();
      await expect(guestDeck.getByRole("heading", { level: 3 })).toBeVisible();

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

  test("a player can find a waiting room and join it", async ({ browser }) => {
    test.slow();

    const stamp = Date.now();
    const hostAccount = await registerAccount(`Host ${stamp}`);
    const guestAccount = await registerAccount(`Guest ${stamp}`);
    const host = await openAs(browser, hostAccount);
    const guest = await openAs(browser, guestAccount);

    try {
      await host.page.goto("/?tab=match");
      await host.page.getByRole("button", { name: /start a room/i }).click();
      await host.page.waitForURL(/\/rooms\/[A-Z0-9]+/);
      const roomUrl = host.page.url();
      const roomCode = roomUrl.split("/rooms/")[1] ?? "";

      await guest.page.goto("/?tab=match");

      const waitingRoom = guest.page
        .getByRole("listitem")
        .filter({ hasText: hostAccount.displayName });

      await expect(waitingRoom).toBeVisible();
      await waitingRoom.getByRole("button", { name: "Join" }).click();

      await expect(guest.page).toHaveURL(new RegExp(`/rooms/${roomCode}$`));
      await expect(guest.page.getByRole("group", { name: /movie deck/i })).toBeVisible();
      await expect(host.page.getByText(guestAccount.displayName)).toBeVisible({ timeout: 15_000 });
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
