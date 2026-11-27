// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.describe('Client-Side Negative & Edge-Case Tests', () => {
  test('TC-NEG-01: Unauthorized access to protected routes redirects to login', async ({ page }) => {
    const protectedRoutes = [
      '/navigation-overview',
      '/user-account',
      '/institution',
      '/exam-template',
      '/connection-configuration',
    ];

    for (const route of protectedRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    }
  });

  test('TC-NEG-02: Session data tampering (clearing cookies/storage) invalidates session', async ({ page, context }) => {
    await login(page);
    await expect(page).toHaveURL(/\/navigation-overview/);

    // Clear all cookies and web storage to simulate expired/tampered session
    await context.clearCookies();
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    await page.goto('/user-account');
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });

  test('TC-NEG-03: Form validation - empty login submission does not authenticate', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/\/login/);
  });

  test('TC-NEG-04: Form validation - mismatched passwords on User Account creation', async ({ page }) => {
    await login(page);
    await page.goto('/user-account/create');

    await page.getByLabel('Username *').fill('invalid_pw_user');
    await page.getByLabel('Name *', { exact: true }).fill('Invalid');
    await page.getByLabel('Last Name *').fill('User');
    await page.getByLabel('Password *', { exact: true }).fill('Password@123');
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill('DifferentPassword@456');

    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1000);

    // Must remain on create page and not redirect to list
    await expect(page).toHaveURL(/\/user-account\/create/);
  });

  test('TC-NEG-05: Network failure during login is handled gracefully without crash', async ({ page }) => {
    await page.goto('/login');

    // Intercept API/auth requests and abort with network failure
    await page.route('**/api/**', (route) => route.abort('failed'));
    await page.route('**/oauth/**', (route) => route.abort('failed'));

    await page.getByPlaceholder('Username *').fill('super-admin');
    await page.getByPlaceholder('Password *').fill('admin');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForTimeout(1500);

    // Should stay on login page and still render the form (no blank white-screen crash)
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByPlaceholder('Username *')).toBeVisible();
  });

  test('TC-NEG-06: Backend 500 error on Institutions fetch shows graceful state', async ({ page }) => {
    await login(page);

    // Intercept institution API calls with 500 Internal Server Error
    await page.route('**/institution**', (route) => {
      if (route.request().resourceType() === 'xhr' || route.request().resourceType() === 'fetch') {
        return route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Simulated Internal Server Error' }),
        });
      }
      return route.continue();
    });

    await page.goto('/institution');
    await page.waitForTimeout(1500);

    // App shell should remain intact (no unhandled crash)
    await expect(page.locator('body')).not.toBeEmpty();
  });
});
