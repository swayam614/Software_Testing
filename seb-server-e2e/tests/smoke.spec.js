// @ts-check
const { test, expect } = require('@playwright/test');

test('SEB Server GUI loads login page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('input[type="password"]')).toBeVisible({ timeout: 10000 });
});
