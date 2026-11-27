// @ts-check
const { expect } = require('@playwright/test');

/**
 * Logs in to SEB Server GUI using the provided credentials (defaults to demo super-admin).
 * @param {import('@playwright/test').Page} page
 * @param {string} username
 * @param {string} password
 */
async function login(page, username = 'super-admin', password = 'admin') {
  await page.goto('/login', { waitUntil: 'networkidle' });
  const userInput = page.getByPlaceholder('Username *');
  const passInput = page.getByPlaceholder('Password *');
  const signInBtn = page.getByRole('button', { name: 'Sign in' });
  await expect(userInput).toBeVisible({ timeout: 10000 });
  await expect(signInBtn).toBeEnabled({ timeout: 10000 });
  await userInput.fill(username);
  await passInput.fill(password);
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/oauth/token'), { timeout: 15000 }).catch(() => null),
    signInBtn.click(),
  ]);
  await expect(page).toHaveURL(/\/(navigation-overview|monitoring|exam)/, { timeout: 20000 });
}

module.exports = { login };
