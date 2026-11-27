// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.describe('RBAC, Privilege Escalation & Input Security Tests', () => {
  test('TC-RBAC-01: Exam Supervisor cannot access Server/Institutional Admin routes', async ({ page }) => {
    const uniqueSuffix = Date.now();
    const supUser = `e2e_sup_${uniqueSuffix}`;
    const supPass = 'Supervisor@123';

    // 1. Create an Exam Supervisor account as super-admin
    await login(page, 'super-admin', 'admin');
    await page.goto('/user-account/create');

    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByLabel('Username *').fill(supUser);
    await page.getByLabel('Name *', { exact: true }).fill('Sup');
    await page.getByLabel('Last Name *').fill('User');
    await page.getByLabel('Email').fill(`${supUser}@example.com`);
    await page.getByLabel('Password *', { exact: true }).fill(supPass);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(supPass);

    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item', { hasText: 'Exam Supervisor' }).click();

    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1500);

    // 2. Log out from super-admin
    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });

    // 3. Log in as Exam Supervisor
    await login(page, supUser, supPass);
    await expect(page.getByText('Exam Supervisor')).toBeVisible();

    // 4. Attempt direct navigation to admin-only routes (vertical privilege escalation)
    await page.goto('/institution/create');
    await expect(page.getByText('403')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('You are not allowed to view this page')).toBeVisible();

    await page.goto('/user-account/create');
    await expect(page.getByText('403')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('You are not allowed to view this page')).toBeVisible();
  });

  test('TC-SEC-01: Stored XSS payload in Institution Name is escaped and not executed', async ({ page }) => {
    const xssPayload = `<img src=x onerror="window.__xssTriggered=true">_${Date.now()}`;

    await login(page);
    await page.goto('/institution/create');
    await page.locator('input[type="text"]').first().fill(xssPayload);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1500);

    await page.goto('/institution');
    await page.reload();
    await page.waitForTimeout(1000);

    // Verify script did NOT execute in browser context
    const xssExecuted = await page.evaluate(() => Boolean(window.__xssTriggered));
    expect(xssExecuted).toBe(false);
  });

  test('TC-SEC-02: Whitespace-only Institution Name is rejected by validation', async ({ page }) => {
    await login(page);
    await page.goto('/institution/create');
    await page.locator('input[type="text"]').first().fill('     ');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1000);

    // Should remain on /institution/create and not create a blank institution
    await expect(page).toHaveURL(/\/institution\/create/);
  });
});
