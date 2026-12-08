import { expect, test } from "@playwright/test";

test.describe("swipe deck", () => {
  test("renders a film and advances on a keyboard like", async ({ page }) => {
    await page.goto("/");

    const deck = page.getByRole("group", { name: /movie deck/i });
    const firstTitle = await deck.getByRole("heading", { level: 3 }).textContent();

    expect(firstTitle).toBeTruthy();

    await page.keyboard.press("ArrowRight");

    await expect(deck.getByRole("heading", { level: 3 })).not.toHaveText(firstTitle ?? "");
    await expect(page.getByText(/Shortlist · 1/i)).toBeVisible();
  });

  test("undoes the last swipe", async ({ page }) => {
    await page.goto("/");

    const deck = page.getByRole("group", { name: /movie deck/i });
    const firstTitle = (await deck.getByRole("heading", { level: 3 }).textContent()) ?? "";

    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("z");

    await expect(deck.getByRole("heading", { level: 3 })).toHaveText(firstTitle);
  });

  test("opens and closes the details dialog", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: /more about this film/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("filters the deck by genre", async ({ page }) => {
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

    await expect(page.getByRole("heading", { level: 1 })).toContainText("That reel is missing");
  });
});
