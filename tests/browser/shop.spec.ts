import { test, expect } from '@playwright/test';
import { buildOrderMarkdown } from '../../api/shop-orders.js';

test('shop stays unlisted from homepage and sitemap', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('a[href*="/shop"]')).toHaveCount(0);

  const sitemapRes = await request.get('/sitemap-0.xml');
  expect(sitemapRes.ok()).toBe(true);
  expect(await sitemapRes.text()).not.toContain('/shop/');
});

test('shop verifies passcode via API, saves Markdown to GitHub, renders beautified receipt, and toggles fulfillment', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 375, height: 812 });
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));

  // Mock Vercel /api/shop-orders/ backend cleanly
  const cloudOrders: any[] = [];
  await page.route('**/api/shop-orders/**', async (route) => {
    const req = route.request();
    const passcode = req.headers()['x-shop-passcode'];
    if (passcode !== '520') {
      return route.fulfill({ status: 401, json: { error: '访问密码不正确，请重新输入' } });
    }
    if (req.method() === 'GET') {
      return route.fulfill({ status: 200, json: { orders: cloudOrders, repo: 'ChzHub/shop-orders' } });
    }
    if (req.method() === 'POST') {
      const body = req.postDataJSON();
      const order: any = {
        orderNo: 'NO.20261224-1730-TEST',
        createdAt: '2026-12-24 17:30',
        orderedBy: body.orderedBy || '点单人',
        totalCount: body.totalCount,
        totalCoins: body.totalCoins,
        remainingCoins: body.remainingCoins,
        status: 'pending',
        fulfilledAt: '',
        note: body.note || '',
        items: body.items,
        path: 'orders/2026-12-24-173000-test.md',
        sha: 'sha-initial',
      };
      order.markdown = buildOrderMarkdown(order);
      cloudOrders.unshift(order);
      return route.fulfill({ status: 201, json: { order } });
    }
    if (req.method() === 'PATCH') {
      const body = req.postDataJSON();
      const target = cloudOrders.find((o) => o.path === body.path);
      target.status = body.status;
      target.fulfilledAt = body.status === 'fulfilled' ? '2026-12-24 17:35' : '';
      target.markdown = buildOrderMarkdown(target);
      return route.fulfill({ status: 200, json: { order: target } });
    }
    return route.fulfill({ status: 405 });
  });

  await page.goto('/shop/');

  // Locked initially
  await expect(page.locator('#authGate')).toBeVisible();
  await expect(page.locator('#appShell')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // Wrong passcode rejected by API
  await page.locator('#passInput').fill('123');
  await page.getByRole('button', { name: '进入小店' }).click();
  await expect(page.locator('#authError')).toContainText('密码不正确');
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

  // Checkout with nickname & note
  await page.locator('#goCheckoutBtn').click();
  await page.locator('#orderedByInput').fill('小宝');
  await page.locator('#orderNoteInput').fill('今晚生效');
  await page.locator('#confirmOrderBtn').click();

  // Beautified Markdown receipt modal renders HTML table & summary
  await expect(page.locator('#receiptOverlay')).toHaveClass(/open/);
  await expect(page.locator('#modalMdPath')).toHaveText('orders/2026-12-24-173000-test.md');
  await expect(page.locator('#receiptVisualPanel h1')).toContainText('恋爱点单小店');
  await expect(page.locator('#receiptVisualPanel table')).toContainText('好想你呀');
  await expect(page.locator('#receiptVisualPanel ul')).toContainText('14 金币');

  // Switch to MD raw tab and confirm Markdown content
  await page.locator('.receipt-mode-tab[data-rmode="markdown"]').click();
  const mdText = await page.locator('#receiptMdText').inputValue();
  expect(mdText).toContain('orderedBy: "小宝"');
  expect(mdText).toContain('| 好想你呀 | ×2 | 3 金币 | 6 金币 |');

  // Switch to plain receipt and copy
  await page.locator('.receipt-mode-tab[data-rmode="text"]').click();
  const plainText = await page.locator('#receiptRawText').inputValue();
  await page.locator('#copyReceiptBtn').click();
  await expect(page.locator('#copyReceiptBtn')).toContainText('已复制');
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText.replace(/\r\n/g, '\n')).toBe(plainText);

  // Mark as fulfilled via PATCH and check receipts history tab
  await page.locator('#toggleStatusBtn').click();
  await expect(page.locator('#modalStatusChip')).toContainText('已兑现');
  await page.locator('#closeReceiptBtn').click();

  await page.locator('.nav-btn[data-view="receipts"]').click();
  await expect(page.locator('#syncBadge')).toContainText('ChzHub/shop-orders');
  await expect(page.locator('#filterFulfilledBtn')).toHaveText('已兑现(1)');
  await expect(page.locator('#filterPendingBtn')).toHaveText('待兑现(0)');
  await expect(page.locator('.history-card')).toHaveCount(1);

  // Lock again from wallet tab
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
