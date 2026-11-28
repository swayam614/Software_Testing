// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.describe('Exam Template Wizard Critical Workflow', () => {
  test('TC-WIZ-01: Step through Exam Template creation wizard and verify DB persistence', async ({ page }) => {
    const templateName = `E2E Template ${Date.now()}`;

    await login(page);
    await page.goto('/exam-template/create');
    await expect(page.getByPlaceholder('Enter a name for the exam template')).toBeVisible({ timeout: 10000 });

    // Step 1: Define Basic Settings
    await page.getByPlaceholder('Enter a name for the exam template').fill(templateName);
    await page.getByPlaceholder('Describe the exam template').fill('Created by Playwright E2E test');

    // Select Exam Type
    const typeSelect = page.locator('.v-select', { hasText: 'Exam Type' });
    await typeSelect.click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    // Select Connection Configuration * if required
    const connSelect = page.locator('.v-select', { hasText: 'Connection Configuration *' });
    await connSelect.click();
    await page.waitForTimeout(400);
    const connOption = page.locator('.v-overlay .v-list-item').first();
    if (await connOption.isVisible()) {
      await connOption.click();
    }

    // Step 1 -> Step 2 (SEB Settings) -> Step 3 (Add Exam Supervisors)
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.waitForTimeout(500);

    // Step 3: Select an Exam Supervisor if Next is disabled
    const nextStep3 = page.getByRole('button', { name: 'Next', exact: true });
    if (await nextStep3.isDisabled()) {
      await page.locator('.v-chip, button:has-text("User Sup")').first().click();
      await page.waitForTimeout(400);
    }

    // Step 3 -> 4 -> 5 -> 6 -> Save
    for (let step = 3; step <= 6; step++) {
      const saveBtn = page.getByRole('button', { name: 'Save', exact: true });
      const nextBtn = page.getByRole('button', { name: 'Next', exact: true });

      if (await saveBtn.isVisible() && await saveBtn.isEnabled()) {
        await saveBtn.click();
        break;
      } else if (await nextBtn.isVisible() && await nextBtn.isEnabled()) {
        await nextBtn.click();
        await page.waitForTimeout(600);
      }
    }

    await page.waitForTimeout(1500);
    await page.goto('/exam-template');
    await page.reload();
    const searchInput = page.getByRole('textbox', { name: 'Search' });
    await expect(searchInput).toBeVisible({ timeout: 10000 });
    await searchInput.fill(templateName);
    const searchBtn = page.getByRole('button', { name: 'Search', exact: true });
    await expect(searchBtn).toBeEnabled({ timeout: 5000 });
    await searchBtn.click();
    await expect(page.locator('table').getByText(templateName).first()).toBeVisible({ timeout: 10000 });
  });

  test('TC-WIZ-02: Exam Template wizard blocks advancing when required Name is empty', async ({ page }) => {
    await login(page);
    await page.goto('/exam-template/create');
    await expect(page.getByPlaceholder('Enter a name for the exam template')).toBeVisible({ timeout: 10000 });

    // Next button should be disabled when required Name is empty
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  });
});
