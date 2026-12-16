import { test, expect } from '@playwright/test';

for (const width of [1440, 375]) {
  test(`open the Ten Days atlas from the archive at ${width}px`, async ({ page }, info) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    const desk = page.locator('.study');
    await expect(desk).toHaveAttribute('data-state', 'idle', { timeout: 20000 });
    await page.locator('.study-hit[data-index="2"]').click();
    await expect(desk).toHaveAttribute('data-state', 'open', { timeout: 15000 });
    const link = page.locator('.archive a[href="/ten-days/"]');
    await expect(link).toBeInViewport();
    await page.locator('.archive').screenshot({ path: info.outputPath('archive.png') });
    await link.click();
    await expect(page).toHaveURL(/\/ten-days\/$/);
    await expect(page.locator('h1')).toContainText('十日终焉');
    await page.screenshot({ path: info.outputPath('atlas.png') });
    const characters = page.locator('.nav-tab[data-view="characters"]');
    await characters.click();
    await expect(characters).toHaveClass(/active/);
    expect(errors).toEqual([]);
  });
}
