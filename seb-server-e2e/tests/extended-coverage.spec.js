// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');
const {
  findInstitutionByName,
  findInstitutionById,
  countInstitutionsById,
  countInstitutionsByName,
} = require('./db-helper');

test.describe('Extended Coverage: Direct MariaDB Verification, Delete, Negative & Network Timeout', () => {
  test('TC-DB-01: Create, Update, Delete Institution with direct MariaDB SQL verification', async ({ page }) => {
    const ts = Date.now();
    const instName = `E2E_DB_${ts}`;
    const updatedName = `E2E_DB_Upd_${ts}`;

    await login(page);

    // 1. Create Institution via UI
    await page.goto('/institution/create');
    await page.locator('input[type="text"]').first().fill(instName);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1500);

    // 2. Direct MariaDB SELECT verification after Create
    const createdRow = findInstitutionByName(instName);
    console.log(`[TC-DB-01] MariaDB after CREATE: "${createdRow}"`);
    expect(createdRow).toContain(instName);
    const instId = createdRow.split('\t')[0];

    // 3. Edit Institution via UI
    await page.goto('/institution');
    await page.locator('input[type="text"]').first().fill(instName);
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.locator('table').getByText(instName)).toBeVisible({ timeout: 10000 });
    await page.locator('table').getByText(instName).first().click();
    await page.waitForTimeout(800);
    const editBtn = page.getByRole('button', { name: /Edit/i });
    if (await editBtn.isVisible()) {
      await editBtn.click();
    }
    await page.locator('input[type="text"]').first().fill(updatedName);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1500);

    // 4. Direct MariaDB SELECT verification after Update
    const updatedRow = findInstitutionById(instId);
    console.log(`[TC-DB-01] MariaDB after UPDATE: "${updatedRow}"`);
    expect(updatedRow).toContain(updatedName);

    // 5. Delete Institution via API (using authenticated admin token) and verify in MariaDB
    const token = await page.evaluate(() => {
      const raw = localStorage.getItem('auth___sebAccessToken');
      try { return JSON.parse(raw)?.access_token || raw; } catch { return raw; }
    });
    const delResp = await page.request.delete(`/api/admin-api/v1/institution/${instId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log(`[TC-DB-01] DELETE /institution/${instId} -> ${delResp.status()}`);
    expect([200, 204]).toContain(delResp.status());

    // 6. Verify in MariaDB that record is removed
    const afterDeleteCount = countInstitutionsById(instId);
    console.log(`[TC-DB-01] MariaDB COUNT(*) after DELETE: ${afterDeleteCount}`);
    expect(afterDeleteCount).toBe(0);
  });

  test('TC-NEG-07: Invalid email format is rejected on User Account creation', async ({ page }) => {
    const ts = Date.now();
    await login(page);
    await page.goto('/user-account/create');

    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByLabel('Username *').fill(`bad_email_${ts}`);
    await page.getByLabel('Name *', { exact: true }).fill('Bad');
    await page.getByLabel('Last Name *').fill('Email');
    await page.getByLabel('Email').fill('not-a-valid-email');
    await page.getByLabel('Password *', { exact: true }).fill('TestUser@123');
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill('TestUser@123');

    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1200);

    await expect(page).toHaveURL(/\/user-account\/create/);
  });

  test('TC-NEG-08: Accessing/updating a nonexistent record returns 404 and handles UI gracefully', async ({ page }) => {
    await login(page);
    const token = await page.evaluate(() => {
      const raw = localStorage.getItem('auth___sebAccessToken');
      try { return JSON.parse(raw)?.access_token || raw; } catch { return raw; }
    });

    const getMissing = await page.request.get('/api/admin-api/v1/institution/99999999', {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log(`[TC-NEG-08] GET nonexistent /institution/99999999 -> ${getMissing.status()}`);
    expect([400, 404]).toContain(getMissing.status());

    await page.goto('/institution/99999999');
    await page.waitForTimeout(1000);
    await expect(page.locator('body')).not.toBeEmpty();
  });

  test('TC-NEG-09: API request timeout during login is handled gracefully without crash', async ({ page }) => {
    await page.goto('/login');
    await page.route('**/oauth/token', (route) => route.abort('timedout'));

    await page.getByPlaceholder('Username *').fill('super-admin');
    await page.getByPlaceholder('Password *').fill('admin');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForTimeout(1500);

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByPlaceholder('Username *')).toBeVisible();
    await page.unroute('**/oauth/token');
  });

  test('TC-NEG-10: Rapid double-click on Save does not create duplicate Institution records', async ({ page }) => {
    const ts = Date.now();
    const instName = `E2E_DblClick_${ts}`;

    await login(page);
    await page.goto('/institution/create');
    await page.locator('input[type="text"]').first().fill(instName);

    const saveBtn = page.getByRole('button', { name: 'Save' });
    await saveBtn.dblclick();
    await page.waitForTimeout(1500);

    const rowCount = countInstitutionsByName(instName);
    console.log(`[TC-NEG-10] MariaDB COUNT(*) after double-click Save: ${rowCount}`);
    expect(rowCount).toBeLessThanOrEqual(1);
  });
});
