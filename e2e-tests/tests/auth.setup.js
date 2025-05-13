import { test as setup } from '@playwright/test';

setup('authenticate', async ({ page }) => {
  await page.goto('/signin');

  // NOTE: assumes test user is created in Authentication service
  await page.fill('#email', 'test@tyce.io');
  await page.fill('#password', 'test123123');

  // Click the sign in button
  await page.click('button[type="submit"]');

  // Wait for navigation to complete
  await page.waitForURL('/home');

  // Store the authentication state for the next tests
  await page.context().storageState({ path: 'playwright/.auth/user.json' });
});
