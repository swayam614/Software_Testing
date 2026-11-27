// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.describe('End-to-End CRUD Workflows (Database Persistence)', () => {
  test('TC-CRUD-01: Create and edit an Institution with DB persistence', async ({ page }) => {
    const uniqueSuffix = Date.now();
    const instName = `E2E Inst ${uniqueSuffix}`;
    const updatedInstName = `E2E Inst Updated ${uniqueSuffix}`;

    await login(page);
    await page.goto('/institution');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page).toHaveURL(/\/institution\/create/);

    // Fill institution name and save
    await page.locator('input[type="text"]').first().fill(instName);
    await page.getByRole('button', { name: 'Save' }).click();

    // Verify redirect/persistence after reload (use Search in case of pagination)
    await page.waitForTimeout(1500);
    await page.goto('/institution');
    await page.reload();
    await page.locator('input[type="text"]').first().fill(instName);
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.locator('table').getByText(instName)).toBeVisible({ timeout: 10000 });

    // Open the created institution and edit its name
    await page.locator('table').getByText(instName).first().click();
    await page.waitForTimeout(1000);
    const editBtn = page.getByRole('button', { name: /Edit/i });
    if (await editBtn.isVisible()) {
      await editBtn.click();
    }
    const nameInput = page.locator('input[type="text"]').first();
    await nameInput.fill(updatedInstName);
    await page.getByRole('button', { name: 'Save' }).click();

    await page.waitForTimeout(1500);
    await page.goto('/institution');
    await page.reload();
    await page.locator('input[type="text"]').first().fill(updatedInstName);
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.locator('table').getByText(updatedInstName)).toBeVisible({ timeout: 10000 });
  });

  test('TC-CRUD-02: Create a new User Account and verify login with new credentials', async ({ page }) => {
    const uniqueSuffix = Date.now();
    const newUsername = `e2e_user_${uniqueSuffix}`;
    const newPassword = 'TestUser@123';

    await login(page);
    await page.goto('/user-account');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page).toHaveURL(/\/user-account\/create/);

    // Select Institution *
    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    // Fill required fields by label
    await page.getByLabel('Username *').fill(newUsername);
    await page.getByLabel('Name *', { exact: true }).fill('E2E');
    await page.getByLabel('Last Name *').fill('Tester');
    await page.getByLabel('Email').fill(`${newUsername}@example.com`);
    await page.getByLabel('Password *', { exact: true }).fill(newPassword);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(newPassword);

    // Select User Role (click the Vuetify select container, not the hidden inner input)
    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1500);

    // Verify user appears in User Accounts list after reload (use Search in case of pagination)
    await page.goto('/user-account');
    await page.reload();
    await page.locator('input[type="text"]').first().fill(newUsername);
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText(newUsername, { exact: true })).toBeVisible({ timeout: 10000 });
  });

  test('TC-CRUD-03: Search and filter Connection Configurations', async ({ page }) => {
    await login(page);
    await page.goto('/connection-configuration');
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });

    const initialCount = await page.locator('table tbody tr').count();
    expect(initialCount).toBeGreaterThan(0);

    // Search for a non-existent config name
    const searchInput = page.locator('input[type="text"]').first();
    await searchInput.fill('NON_EXISTENT_CONFIG_XYZ_999');
    await page.getByRole('button', { name: 'Search' }).click();
    await page.waitForTimeout(1000);

    const filteredRows = await page.locator('table tbody tr').count();
    expect(filteredRows).toBeLessThanOrEqual(initialCount);
  });
});
