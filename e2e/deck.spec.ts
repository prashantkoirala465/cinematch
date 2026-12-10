import { expect, test } from "./fixtures";

test.describe("access", () => {
  test("sends signed-out visitors to sign in", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/sign in/i);
  });
});

test.describe("swipe deck", () => {
  test("renders a film and advances on a keyboard like", async ({ authedPage: page }) => {
    await page.goto("/");

    const deck = page.getByRole("group", { name: /movie deck/i });
    const firstTitle = await deck.getByRole("heading", { level: 3 }).textContent();

    expect(firstTitle).toBeTruthy();

    await page.keyboard.press("ArrowRight");

    await expect(deck.getByRole("heading", { level: 3 })).not.toHaveText(firstTitle ?? "");
    await expect(page.getByText(/Shortlist · 1/i)).toBeVisible();
  });

  test("undoes the last swipe", async ({ authedPage: page }) => {
    await page.goto("/");

    const deck = page.getByRole("group", { name: /movie deck/i });
    const firstTitle = (await deck.getByRole("heading", { level: 3 }).textContent()) ?? "";

    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("z");

    await expect(deck.getByRole("heading", { level: 3 })).toHaveText(firstTitle);
  });

  test("keeps the shortlist after a reload", async ({ authedPage: page }) => {
    await page.goto("/");

    const saved = page.waitForResponse(
      (response) =>
        response.url().includes("/api/interactions") &&
        response.request().method() === "POST" &&
        response.status() === 201,
    );

    await page.getByRole("button", { name: "Like", exact: true }).click();
    await saved;

    await page.reload();

    await expect(page.getByText(/Shortlist · 1/i)).toBeVisible();
    await expect(page.getByRole("group", { name: /movie deck/i })).toBeVisible();
  });

  test("opens and closes the details dialog", async ({ authedPage: page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: /more about this film/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("filters the deck by genre", async ({ authedPage: page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: "Horror", exact: true }).click();

    await expect(page).toHaveURL(/\?genre=horror/);
    await expect(page.getByRole("link", { name: "Horror", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );

    const deck = page.getByRole("group", { name: /movie deck/i });
    await expect(deck.getByRole("heading", { level: 3 })).toBeVisible();
  });

  test("opens the matching panel", async ({ authedPage: page }) => {
    await page.goto("/");

    await page.getByRole("tab", { name: "Match", exact: true }).click();

    await expect(page.getByRole("button", { name: /start a room/i })).toBeVisible();
    await expect(page.getByText(/waiting for a partner/i)).toBeVisible();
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
