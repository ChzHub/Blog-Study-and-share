import { test, expect } from '@playwright/test';

for (const width of [1440, 375]) {
  test(`photo card stays in the study at ${width}px`, async ({ page, request }, info) => {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    await page.goto('/');
    const desk = page.locator('.study');
    await expect(desk).toHaveAttribute('data-state', 'idle', { timeout: 15000 });
    await page.locator('.study-hit[data-index="1"]').click();
    await expect(desk).toHaveAttribute('data-state', 'open', { timeout: 10000 });
    const card = page.locator('.postcard');
    await expect(card).toHaveText('↶ 翻回正面');
    await expect(card.locator('a')).toHaveCount(0);
    await card.locator('img').evaluate(img => (img as HTMLImageElement).decode());
    await card.screenshot({ path: info.outputPath('photo.png') });
    await card.locator('button').click();
    await expect(desk).toHaveAttribute('data-state', 'idle', { timeout: 10000 });
    await page.locator('[data-read]').click();
    await expect(page.locator('.study-reader')).toBeVisible();
    await expect(page.locator('a[href="/about/"]')).toHaveCount(0);
    expect((await request.get('/about/')).status()).toBe(404);
  });
}
