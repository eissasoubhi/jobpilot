import { expect, test, type Locator, type Page } from '@playwright/test';

const routes = [
  ['/offres/review', 'Review Queue'],
  ['/offres', 'Offres'],
  ['/crm', 'CRM'],
  ['/messages', 'Messagerie'],
  ['/reporting', 'Reporting candidatures'],
  ['/reporting/sources', 'Conversion'],
  ['/connecteurs', 'Connecteurs'],
] as const;

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  await expect.poll(async () => page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }))).toEqual(await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.clientWidth,
  })));
}

async function expectAAContrast(text: Locator, surface: Locator): Promise<void> {
  const foreground = await text.evaluate(el => getComputedStyle(el).color);
  const background = await surface.evaluate(el => getComputedStyle(el).backgroundColor);
  const luminance = (color: string): number => {
    const channels = color.match(/\d+(?:\.\d+)?/g)!.slice(0, 3).map(Number);
    const [red, green, blue] = channels.map(channel => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const values = [luminance(foreground), luminance(background)];
  expect((Math.max(...values) + 0.05) / (Math.min(...values) + 0.05)).toBeGreaterThanOrEqual(4.5);
}

test.describe('V1 responsive contract', () => {
  test.use({ hasTouch: true });

  for (const viewport of [
    { name: 'tablet', width: 820, height: 1180 },
    { name: 'mobile', width: 390, height: 844 },
  ] as const) {
    test(`${viewport.name} layouts stay usable without horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      for (const [route, heading] of routes) {
        await page.goto(route);
        await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
        await expectNoHorizontalOverflow(page);
      }
    });
  }

  test('legacy Candidatures route redirects to the responsive Offers workspace', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/candidatures');

    await expect(page).toHaveURL(/\/offres$/);
    await expect(page.getByRole('heading', { name: 'Offres', level: 1 })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('mobile connectors keeps the primary refresh action keyboard and touch usable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/connecteurs');

    const refresh = page.getByRole('button', { name: 'Actualiser' });
    await expect(refresh).toBeVisible();
    await refresh.focus();
    await expect(refresh).toBeFocused();

    const refreshBox = await refresh.boundingBox();
    expect(refreshBox).not.toBeNull();
    expect(refreshBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  });
});


test('long diagnostics wrap and remain keyboard accessible on desktop, tablet and mobile', async ({ page }) => {
  const longError = 'Diagnostic-' + 'x'.repeat(1600);
  const longReference = 'Authorization-' + 'y'.repeat(1600);
  await page.route('**/api/connectors', async (route) => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    const connectors = await response.json();
    expect(connectors.length).toBeGreaterThan(0);
    await route.fulfill({
      response,
      json: connectors.map((connector: Record<string, unknown>, index: number) =>
        index === 0 ? { ...connector, lastError: longError } : connector
      ),
    });
  });
  await page.route('**/api/custom-scrapers', async (route) => {
    await route.fulfill({
      json: [{
        id: 900001, name: 'Synthetic diagnostic source', domain: 'example.test',
        listingUrl: 'https://example.test/' + 'z'.repeat(1000),
        detailExampleUrl: null, mode: 'AUTO', enabled: false,
        authorizationConfirmed: false, authorizationCheckedAt: null,
        authorizationReference: longReference, syncIntervalMinutes: 360,
        maxPages: 5, maxDetails: 20,
      }],
    });
  });

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, message] of [
      ['/connecteurs', longError],
      ['/parametres/scraping', longReference],
    ] as const) {
      await page.goto(route);
      const main = page.getByRole('main');
      const diagnostic = route === '/connecteurs'
        ? main.getByRole('list', { name: 'Connecteurs disponibles' })
        : main;
      const content = diagnostic.getByText(message, { exact: true });
      await expect(content).toBeVisible();
      // A clipped message is not a successful responsive layout.
      await expect.poll(() => content.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await expectNoHorizontalOverflow(page);
      const brand = page.locator('.brand-mark');
      await expectAAContrast(brand, brand);
      await expectAAContrast(main.locator('.page-header p'), page.locator('body'));
      if (width === 1440) {
        await expectAAContrast(page.locator('.sidebar-nav-title').first(), page.locator('.sidebar'));
      }

      const action = route === '/connecteurs'
        ? main.getByRole('button', { name: 'Actualiser' })
        : main.getByRole('textbox', { name: 'Nom du site' });
      // Reach the first task control through the actual tab order.
      for (let step = 0; step < 100; step++) {
        await page.keyboard.press('Tab');
        if (await action.evaluate(el => el === document.activeElement)) break;
      }
      await expect(action).toBeFocused();
      await expect(action).toHaveCSS('outline-style', 'solid');
      await test.info().attach(`${width}-${route.split('/').pop()}-keyboard`, {
        body: await page.screenshot(),
        contentType: 'image/png',
      });
    }
  }
});
