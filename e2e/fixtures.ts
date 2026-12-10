/* eslint-disable react-hooks/rules-of-hooks -- Playwright fixtures use `use`, not React hooks. */
import { randomUUID } from "node:crypto";

import {
  test as base,
  expect,
  request as playwrightRequest,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";

export type TestAccount = {
  email: string;
  password: string;
  displayName: string;
  storageState: BrowserContextOptions["storageState"];
};

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

let serial = 0;

/**
 * Creates a real account through the same endpoint the browser uses, then hands
 * back the cookie state. Tests that need a signed-in player do not have to click
 * through the form every time.
 */
export async function registerAccount(displayName = "Test Player"): Promise<TestAccount> {
  serial += 1;
  const password = "password123";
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

    return {
      email,
      password,
      displayName,
      storageState: await client.storageState(),
    };
  } finally {
    await client.dispose();
  }
}

export async function openAs(browser: Browser, account: TestAccount) {
  const context = await browser.newContext({ storageState: account.storageState });
  const page = await context.newPage();

  return { page, context, close: () => context.close() };
}

type Fixtures = {
  account: TestAccount;
  authedPage: Page;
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
});

export { expect };
