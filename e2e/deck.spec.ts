import {
  completeOnboarding,
  expect,
  passUntilFirst,
  registerAccount,
  swipePerson,
  test,
  withApi,
} from "./fixtures";

test.describe("access", () => {
  test("sends signed-out visitors to sign in", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/sign in/i);
  });

  test("sends a brand new account to onboarding", async ({ authedPage: page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/basics/i);
    await expect(page.getByText("1 of 4 · Basics")).toBeVisible();
  });
});

test.describe("onboarding", () => {
  test("builds a profile and finishes on the people deck", async ({ authedPage: page }) => {
    await page.goto("/onboarding");

    // Step 1 — basics
    await page.getByLabel("First name").fill("Nisha");
    await page.getByLabel("Date of birth").fill("1997-04-18");
    await page.getByRole("radio", { name: "Woman", exact: true }).click();
    await page.getByRole("radio", { name: "Everyone", exact: true }).click();
    await page.getByRole("button", { name: /continue/i }).click();

    // Step 2 — about you
    await expect(page.getByText("2 of 4 · About you")).toBeVisible();
    await page.getByLabel("City").fill("Kathmandu");
    await page.getByLabel("Occupation").fill("Architect");
    await page.getByRole("button", { name: "English", exact: true }).click();
    await page.getByRole("button", { name: "Nepali", exact: true }).click();
    await page.getByLabel("Bio").fill("Will travel for a good IMAX seat.");
    await page.getByRole("button", { name: /continue/i }).click();

    // Step 3 — photo
    await expect(page.getByText("3 of 4 · Photo")).toBeVisible();
    await page.getByRole("button", { name: "Portrait option 3" }).click();
    await page.getByRole("button", { name: /continue/i }).click();

    // Step 4 — movie taste, minimum three likes
    await expect(page.getByText("4 of 4 · Movie taste")).toBeVisible();
    const likeFilm = page.getByRole("button", { name: "Like this film" });

    for (let index = 0; index < 3; index += 1) {
      const saved = page.waitForResponse(
        (response) =>
          response.url().includes("/api/interactions") &&
          response.request().method() === "POST" &&
          response.status() === 201,
      );
      await likeFilm.click();
      await saved;
    }

    await expect(page.getByText(/3 films liked/i)).toBeVisible();

    const finished = page.waitForResponse(
      (response) =>
        response.url().includes("/api/profile/complete") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: /finish setup/i }).click();
    await finished;

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("region", { name: /people deck/i })).toBeVisible();
  });

  test("will not finish without three liked films", async ({ authedPage: page }) => {
    await page.goto("/onboarding");

    await page.getByLabel("First name").fill("Nisha");
    await page.getByLabel("Date of birth").fill("1997-04-18");
    await page.getByRole("radio", { name: "Woman", exact: true }).click();
    await page.getByRole("radio", { name: "Everyone", exact: true }).click();
    await page.getByRole("button", { name: /continue/i }).click();

    await page.getByLabel("City").fill("Kathmandu");
    await page.getByRole("button", { name: "English", exact: true }).click();
    await page.getByRole("button", { name: /continue/i }).click();

    await page.getByRole("button", { name: "Portrait option 1", exact: true }).click();
    await page.getByRole("button", { name: /continue/i }).click();

    await expect(page.getByText("4 of 4 · Movie taste")).toBeVisible();
    await expect(page.getByRole("button", { name: /finish setup/i })).toBeDisabled();
  });
});

test.describe("people deck", () => {
  test("shows a person card and advances on a keyboard like", async ({ onboardedPage: page }) => {
    await page.goto("/");

    const deck = page.getByRole("region", { name: /people deck/i });
    await expect(deck).toBeVisible();

    const firstHeading = await deck.getByRole("heading", { level: 2 }).first().textContent();
    expect(firstHeading).toBeTruthy();

    await page.keyboard.press("ArrowRight");

    await expect(deck.getByRole("heading", { level: 2 }).first()).not.toHaveText(
      firstHeading ?? "",
    );
  });

  test("undoes the last swipe", async ({ onboardedPage: page }) => {
    await page.goto("/");

    const deck = page.getByRole("region", { name: /people deck/i });
    const firstHeading =
      (await deck.getByRole("heading", { level: 2 }).first().textContent()) ?? "";

    const saved = page.waitForResponse(
      (response) =>
        response.url().includes("/swipe") &&
        response.request().method() === "POST" &&
        response.ok(),
    );

    await page.keyboard.press("ArrowLeft");
    await expect(deck.getByRole("heading", { level: 2 }).first()).not.toHaveText(firstHeading);
    await saved;

    const removed = page.waitForResponse(
      (response) =>
        response.url().includes("/swipe") &&
        response.request().method() === "DELETE" &&
        response.ok(),
    );

    await page.keyboard.press("z");
    await removed;

    await expect(deck.getByRole("heading", { level: 2 }).first()).toHaveText(firstHeading);
  });

  test("opens the full profile dialog", async ({ onboardedPage: page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: /full profile/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/movie match/i)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("matches when both people swipe right", async ({ browser }) => {
    const first = await registerAccount("First Person");
    await completeOnboarding(first);

    const second = await registerAccount("Second Person");
    await completeOnboarding(second);

    // First already likes Second; Second now likes First from the deck.
    await swipePerson(first, second.id, "like");
    await passUntilFirst(second, first.id);

    const context = await browser.newContext({ storageState: second.storageState });
    const page = await context.newPage();

    try {
      await page.goto("/");

      const deck = page.getByRole("region", { name: /people deck/i });
      await expect(deck.getByRole("heading", { level: 2 }).first()).toContainText("First Person");

      await page.getByRole("button", { name: "Like", exact: true }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText(/it's a match/i)).toBeVisible();
      await expect(dialog.getByText(/liked each other/i)).toBeVisible();

      await dialog.getByRole("link", { name: /see your matches/i }).click();
      await expect(page).toHaveURL(/\/matches$/);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/your matches/i);
      await expect(page.getByText("First Person")).toBeVisible();
      await expect(page.getByText(/films you both liked/i)).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test("shows the empty state once the deck is finished", async ({ onboardedAccount, browser }) => {
    const account = onboardedAccount;

    // Pass on everyone in the deck through the API. The endpoint returns a page
    // at a time, so keep going until it comes back empty.
    await withApi(account, async (api) => {
      for (let page = 0; page < 25; page += 1) {
        const response = await api.get("/api/people");
        const payload = (await response.json()) as { people: { userId: string }[] };
        if (payload.people.length === 0) return;

        for (const person of payload.people) {
          const passed = await api.post(`/api/people/${person.userId}/swipe`, {
            data: { action: "pass" },
          });
          if (!passed.ok()) throw new Error(`Could not pass a profile: ${passed.status()}`);
        }
      }

      throw new Error("The deck never ran out of people.");
    });

    const context = await browser.newContext({ storageState: account.storageState });
    const page = await context.newPage();

    try {
      await page.goto("/");
      await expect(page.getByText(/seen everyone for now/i)).toBeVisible();
      await expect(page.getByRole("link", { name: /see matches/i })).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

test.describe("film detail", () => {
  test("shows metadata and credits", async ({ page }) => {
    await page.goto("/movie/693134");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Dune");
    await expect(page.getByText("Denis Villeneuve")).toBeVisible();
    await expect(page.getByText(/availability for your region/i)).toBeVisible();
  });

  test("returns a not found page for an unknown film", async ({ page }) => {
    await page.goto("/movie/9999999");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Film not found");
  });
});
