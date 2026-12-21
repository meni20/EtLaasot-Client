import { test, expect } from '@playwright/test';

test('legacy ID-first login stops waiting on identify and retries with the same ID', async ({ page }) => {
  let attempts = 0;
  await page.route('**/auth/identify', async route => {
    attempts++;
    expect(route.request().postDataJSON()).toEqual({ identifier: '123456782' });
    if (attempts === 1) return; // Exercise the real Axios deadline.
    await route.fulfill({ json: { next: 'PASSWORD' } });
  });
  await page.goto('/phase4-demo.html');
  await page.getByLabel(/^תעודת זהות/).fill('123456782');
  await page.getByRole('button', { name: 'המשך', exact: true }).click();
  const retry = page.getByRole('button', { name: 'ניסיון נוסף', exact: true });
  await expect(retry).toBeEnabled({ timeout: 9000 });
  await expect(page.getByRole('alert').filter({ hasText: 'נסו שוב' })).toBeVisible();
  expect(attempts).toBe(1);
  await retry.click();
  await expect(page.getByRole('heading', { name: 'הזנת סיסמה' })).toBeVisible();
  expect(attempts).toBe(2);
});
