import { test, expect } from '@playwright/test';

test('shop stays unlisted from homepage and sitemap', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('a[href*="/shop"]')).toHaveCount(0);

  const sitemapRes = await request.get('/sitemap-0.xml');
  expect(sitemapRes.ok()).toBe(true);
  expect(await sitemapRes.text()).not.toContain('/shop/');
});

test('shop requires passcode 520, enforces 52 coins, and generates a copyable receipt', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 375, height: 812 });
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('/shop/');

  // Locked initially
  await expect(page.locator('#authGate')).toBeVisible();
  await expect(page.locator('#appShell')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // Wrong passcode stays locked
  await page.locator('#passInput').fill('123');
  await page.getByRole('button', { name: '进入小店' }).click();
  await expect(page.locator('#authError')).toContainText('密码不对');
  await expect(page.locator('#appShell')).toBeHidden();

  // Correct passcode 520 unlocks the shop
  await page.locator('#passInput').fill('520');
  await page.getByRole('button', { name: '进入小店' }).click();
  await expect(page.locator('#authGate')).toBeHidden();
  await expect(page.locator('#appShell')).toBeVisible();
  await expect(page.locator('#headerAvailableCoins')).toHaveText('52');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // Add items within 52 coins (3*2 + 2*1 + 6*1 = 14 -> 38 left)
  await page.locator('[data-action="inc"][data-id="sj-1"]').click();
  await page.locator('[data-action="inc"][data-id="sj-1"]').click();
  await page.locator('[data-action="inc"][data-id="sj-3"]').click();
  await page.locator('[data-action="inc"][data-id="dr-1"]').click();
  await expect(page.locator('#headerAvailableCoins')).toHaveText('38');

  // Checkout with note and verify copyable receipt
  await page.locator('#goCheckoutBtn').click();
  await page.locator('#orderNoteInput').fill('今晚生效');
  await page.locator('#confirmOrderBtn').click();

  await expect(page.locator('#receiptOverlay')).toHaveClass(/open/);
  const receiptText = await page.locator('#receiptRawText').inputValue();
  expect(receiptText).toContain('好想你呀 ×2');
  expect(receiptText).toContain('本次消费：14 金币');
  expect(receiptText).toContain('剩余金币：38 / 52 金币');
  expect(receiptText).toContain('订单备注：今晚生效');

  await page.locator('#copyReceiptBtn').click();
  await expect(page.locator('#copyReceiptBtn')).toContainText('已复制');
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText.replace(/\r\n/g, '\n')).toBe(receiptText);

  // Lock again from wallet tab
  await page.locator('#closeReceiptBtn').click();
  await page.locator('.nav-btn[data-view="wallet"]').click();
  await page.locator('#lockShopBtn').click();
  await expect(page.locator('#authGate')).toBeVisible();
  await expect(page.locator('#appShell')).toBeHidden();

  expect(errors).toEqual([]);
});

test('shop fits desktop viewport at 1440px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/shop/');
  await page.locator('#passInput').fill('520');
  await page.getByRole('button', { name: '进入小店' }).click();
  await expect(page.locator('#appShell')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
