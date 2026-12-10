/* eslint-disable react-hooks/rules-of-hooks -- Playwright fixtures use `use`, not React hooks. */
import { randomUUID } from "node:crypto";

import {
  test as base,
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";

export type TestAccount = {
  id: string;
  email: string;
  password: string;
  displayName: string;
  storageState: BrowserContextOptions["storageState"];
};

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

let serial = 0;

const TEST_MOVIES = [
  {
    id: 693134,
    title: "Dune: Part Two",
    year: "2024",
    posterUrl: "https://image.tmdb.org/t/p/w500/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg",
    rating: 8.2,
    voteCount: 5000,
    genres: ["Science Fiction", "Adventure"],
    language: "en",
  },
  {
    id: 872585,
    title: "Oppenheimer",
    year: "2023",
    posterUrl: "https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
    rating: 8.1,
    voteCount: 5000,
    genres: ["Drama", "History"],
    language: "en",
  },
  {
    id: 346698,
    title: "Barbie",
    year: "2023",
    posterUrl: "https://image.tmdb.org/t/p/w500/iuFNMS8U5cb6xfzi51Dbkovj7vM.jpg",
    rating: 7,
    voteCount: 5000,
    genres: ["Comedy", "Adventure"],
    language: "en",
  },
];

/**
 * Creates a real account through the same endpoint the browser uses, then hands
 * back the cookie state. Tests that need a signed-in player do not have to click
 * through the form every time.
 */
export async function registerAccount(baseName = "Test Player"): Promise<TestAccount> {
  serial += 1;
  const password = "password123";
  // Names are unique so a deck card's heading identifies exactly one account.
  const displayName = `${baseName} ${serial}${randomUUID().slice(0, 4)}`.slice(0, 40);
  const email = `player.${Date.now()}.${serial}.${randomUUID().slice(0, 8)}@example.com`;
  const client = await playwrightRequest.newContext({ baseURL });

  try {
    const response = await client.post("/api/auth/register", {
      data: { email, password, displayName },
    });

    if (!response.ok()) {
      throw new Error(
        `Could not register a test account: ${response.status()} ${await response.text()}`,
      );
    }

    const payload = (await response.json()) as { user: { id: string } };

    return {
      id: payload.user.id,
      email,
      password,
      displayName,
      storageState: await client.storageState(),
    };
  } finally {
    await client.dispose();
  }
}

export async function withApi<T>(
  account: TestAccount,
  run: (api: APIRequestContext) => Promise<T>,
): Promise<T> {
  const client = await playwrightRequest.newContext({
    baseURL,
    storageState: account.storageState,
  });

  try {
    return await run(client);
  } finally {
    await client.dispose();
  }
}

/** Saves a complete profile and likes three films through the public API. */
export async function completeOnboarding(account: TestAccount) {
  await withApi(account, async (api) => {
    const profile = await api.put("/api/profile", {
      data: {
        displayName: account.displayName,
        birthDate: "1998-05-12",
        gender: "woman",
        interestedIn: "everyone",
        city: "Kathmandu",
        languages: ["English", "Nepali"],
        occupation: "Test engineer",
        bio: "Looking for someone who also rewatches the credits.",
        photoUrl: "https://i.pravatar.cc/600?img=5",
      },
    });

    if (!profile.ok()) {
      throw new Error(`Could not save a test profile: ${profile.status()} ${await profile.text()}`);
    }

    for (const movie of TEST_MOVIES) {
      const saved = await api.post("/api/interactions", {
        data: { action: "like", movie },
      });

      if (!saved.ok()) {
        throw new Error(`Could not like a test film: ${saved.status()} ${await saved.text()}`);
      }
    }

    const completed = await api.post("/api/profile/complete");
    if (!completed.ok()) {
      throw new Error(
        `Could not complete the test profile: ${completed.status()} ${await completed.text()}`,
      );
    }
  });
}

export async function swipePerson(account: TestAccount, targetId: string, action: "like" | "pass") {
  return withApi(account, async (api) => {
    const response = await api.post(`/api/people/${targetId}/swipe`, { data: { action } });
    if (!response.ok()) {
      throw new Error(`Could not swipe: ${response.status()} ${await response.text()}`);
    }
    return (await response.json()) as { matched: boolean };
  });
}

/**
 * Passes everyone in the current deck ahead of the target, so the next card in
 * the browser is deterministic even when other tests create accounts in
 * parallel.
 */
export async function passUntilFirst(account: TestAccount, targetId: string) {
  await withApi(account, async (api) => {
    const response = await api.get("/api/people");
    if (!response.ok()) {
      throw new Error(`Could not load the test deck: ${response.status()}`);
    }

    const payload = (await response.json()) as { people: { userId: string }[] };
    const index = payload.people.findIndex((person) => person.userId === targetId);
    if (index < 0) {
      throw new Error("The target profile is not in this account's deck.");
    }

    for (const person of payload.people.slice(0, index)) {
      const passed = await api.post(`/api/people/${person.userId}/swipe`, {
        data: { action: "pass" },
      });
      if (!passed.ok()) throw new Error(`Could not pass a profile: ${passed.status()}`);
    }
  });
}

export async function openAs(browser: Browser, account: TestAccount) {
  const context = await browser.newContext({ storageState: account.storageState });
  const page = await context.newPage();

  return { page, context, close: () => context.close() };
}

export async function readPersonName(page: Page) {
  const card = page
    .getByRole("region", { name: /people deck/i })
    .locator("h2")
    .first();
  await expect(card).toBeVisible();
  return ((await card.textContent()) ?? "").split(",")[0]?.trim() ?? "";
}

type Fixtures = {
  account: TestAccount;
  authedPage: Page;
  onboardedAccount: TestAccount;
  onboardedPage: Page;
};

export const test = base.extend<Fixtures>({
  account: async ({}, use) => {
    const account = await registerAccount();
    await use(account);
  },
  authedPage: async ({ browser, account }, use) => {
    const context = await browser.newContext({ storageState: account.storageState });
    const page = await context.newPage();

    await use(page);
    await context.close();
  },
  onboardedAccount: async ({}, use) => {
    const account = await registerAccount("Ready Player");
    await completeOnboarding(account);
    await use(account);
  },
  onboardedPage: async ({ browser, onboardedAccount }, use) => {
    const context = await browser.newContext({ storageState: onboardedAccount.storageState });
    const page = await context.newPage();

    await use(page);
    await context.close();
  },
});

export { expect };
