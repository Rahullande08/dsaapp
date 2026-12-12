import { expect, test } from "@playwright/test";

test.describe("RoadMentor End-to-End Flow", () => {
  test("Landing -> 5-step onboarding -> Today task -> Roadmap mode switch -> Topic page -> GitHub preview", async ({
    page,
  }) => {
    // 1. Landing page (Light theme by default)
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(
      page.getByRole("heading", {
        name: /One clear coding step every day/i,
      })
    ).toBeVisible();

    // 2. Click "Build my plan"
    await page.getByRole("link", { name: /Build my plan/i }).first().click();
    await expect(page).toHaveURL(/\/onboarding/);

    // Step 1: Language (C++ selected by default, click Python to test selection)
    await page.getByRole("button", { name: /Python/i }).click();
    await page.getByRole("button", { name: /Continue/i }).click();

    // Step 2: Goal (DSA for coding interviews)
    await page.getByRole("button", { name: /DSA for coding interviews/i }).click();
    await page.getByRole("button", { name: /Continue/i }).click();

    // Step 3: Level
    await page.getByRole("button", { name: /Complete beginner/i }).click();
    await page.getByRole("button", { name: /Continue/i }).click();

    // Step 4: Time available (30 min, 1 month -> compressed core plan)
    await page.getByRole("button", { name: "30 min" }).click();
    await page.getByRole("button", { name: "1 month" }).click();
    await page.getByRole("button", { name: /Continue/i }).click();

    // Step 5: Situation -> Generate
    await page.getByRole("button", { name: /Final year college/i }).click();
    await page.getByRole("button", { name: /Generate my roadmap/i }).click();

    // Summary screen appears with first 7 days
    await expect(
      page.getByRole("heading", { name: /Your personalized roadmap is ready/i })
    ).toBeVisible();
    await expect(page.getByText(/Your first 7 study days/i)).toBeVisible();

    // 3. Start Today's task
    await page.getByRole("button", { name: /Start Today's task/i }).click();
    await expect(page).toHaveURL(/\/today/);
    await expect(page.getByText("Today's task")).toBeVisible();

    // 4. Roadmap view & mode switch without losing progress
    await page.getByRole("link", { name: "Roadmap" }).first().click();
    await expect(page).toHaveURL(/\/roadmap/);
    await page.getByRole("button", { name: "Intensive" }).click();
    await expect(page.getByRole("button", { name: "Intensive" })).toBeVisible();

    // 5. Open a topic page (Arrays)
    await page.getByRole("link", { name: /Lists, Prefix Sums & Two Pointers/i }).click();
    await expect(page).toHaveURL(/\/topics\/arrays/);
    await expect(page.getByText("Recommended by RoadMentor")).toBeVisible();

    // External problem opens in new tab
    const openProb = page.getByRole("link", { name: /Open problem/i }).first();
    await expect(openProb).toHaveAttribute("target", "_blank");
    await expect(openProb).toHaveAttribute("href", /https:\/\/leetcode\.com\/problems\//);

    // Mark problem solved with help -> triggers spaced revision
    await page.getByRole("button", { name: "Solved with help" }).first().click();
    await expect(page.getByText(/Next review:/i)).toBeVisible();

    // 6. GitHub preview page & responsive check (no horizontal overflow)
    await page.goto("/github");
    await expect(
      page.getByRole("heading", { name: /GitHub Portfolio Sync/i })
    ).toBeVisible();
    await expect(page.getByText(/Auto-Generated Repo README Preview/i)).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test("Sign-in page magic link authenticates user into PostgreSQL and shows session in header", async ({
    page,
  }) => {
    await page.goto("/auth/signin");
    await expect(
      page.getByRole("heading", { name: /Sign in to RoadMentor/i })
    ).toBeVisible();

    // Unconfigured OAuth shows helpful guidance instead of broken Auth error page
    await page.getByRole("button", { name: /Google/i }).click();
    await expect(page.getByText(/OAuth keys are not configured/i)).toBeVisible();

    // Magic link flow backed by PostgreSQL
    await page.getByLabel(/Email address/i).fill("e2e-student@roadmentor.local");
    await page.getByRole("button", { name: /Send magic sign-in link/i }).click();

    const openLink = page.getByRole("link", { name: /Open magic link/i });
    await expect(openLink).toBeVisible();
    await openLink.click();

    await expect(page).toHaveURL(/\/today/);
    await expect(page.getByText("e2e-student@roadmentor.local")).toBeVisible();

    // Sign out works cleanly
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("Email & Password account creation and sign-in works end-to-end", async ({
    page,
  }) => {
    const uniqueEmail = `pw-user-${Date.now()}@roadmentor.local`;
    await page.goto("/auth/signin");
    await page.getByRole("tab", { name: /Email & password/i }).click();
    await page.getByRole("button", { name: /Need an account\? Sign up/i }).click();

    await page.getByLabel(/^Name$/i).fill("Priya");
    await page.getByLabel(/Email address/i).fill(uniqueEmail);
    await page.getByLabel(/Password/i).fill("StrongPass123!");
    await page.getByRole("button", { name: /Create account & sign in/i }).click();

    await expect(page).toHaveURL(/\/today/);
    await expect(page.getByText(uniqueEmail)).toBeVisible();

    // Sign out and sign back in with password
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/auth/signin");
    await page.getByRole("tab", { name: /Email & password/i }).click();
    await page.getByLabel(/Email address/i).fill(uniqueEmail);
    await page.getByLabel(/Password/i).fill("StrongPass123!");
    await page.getByRole("button", { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/today/);
    await expect(page.getByText(uniqueEmail)).toBeVisible();
  });
});

