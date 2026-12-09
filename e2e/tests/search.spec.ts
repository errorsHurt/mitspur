import { test, expect } from '@playwright/test';
test('loads the production app and searches with swapped route fields', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();
  const origin = page.locator('input[name="origin"]');
  const destination = page.locator('input[name="destination"]');
  await origin.fill('Berlin');
  await destination.fill('Leipzig');
  await page.getByRole('button', { name: 'Start und Ziel tauschen' }).click();
  await expect(origin).toHaveValue('Leipzig');
  await expect(destination).toHaveValue('Berlin');
  const response = page.waitForResponse(r => r.url().includes('/api/rides?') && r.request().method() === 'GET');
  await page.getByRole('button', { name: 'Fahrten suchen', exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Suchergebnisse' })).toBeVisible();
  expect(errors).toEqual([]);
});
