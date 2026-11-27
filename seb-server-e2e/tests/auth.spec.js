// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.describe('Authentication & Session Workflows', () => {
  test('TC-AUTH-01: Valid login redirects to navigation overview', async ({ page }) => {
    await login(page, 'super-admin', 'admin');
    await expect(page.getByText('super-admin')).toBeVisible();
    await expect(page.getByText('Institutions').first()).toBeVisible();
  });

  test('TC-AUTH-02: Invalid password keeps user on login page and shows error', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('Username *').fill('super-admin');
    await page.getByPlaceholder('Password *').fill('wrong-password-123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/login/);
    // Expect an error alert or message on failed login
    await expect(page.locator('.v-alert, [role="alert"]').first()).toBeVisible({ timeout: 10000 });
  });

  test('TC-AUTH-03: Logout terminates session and redirects to login', async ({ page }) => {
    await login(page, 'super-admin', 'admin');

    // Open user profile menu and click Log out
    await page.getByRole('button', { name: 'Profile' }).click();
    const logoutBtn = page.getByRole('button', { name: 'Log out' });
    await expect(logoutBtn).toBeVisible({ timeout: 5000 });
    await logoutBtn.click();

    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });

    // Navigating back to protected route should redirect to /login
    await page.goto('/navigation-overview');
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });
});
