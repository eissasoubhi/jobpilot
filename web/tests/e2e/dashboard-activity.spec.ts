import { expect, test, type Page } from '@playwright/test';

import { dashboardPayload } from '../fixtures/dashboard';

type LayoutShiftEvidence = { value: number; startTime: number };

declare global {
  interface Window {
    dashboardLayoutShifts: LayoutShiftEvidence[];
  }
}

async function mockDashboard(page: Page) {
  const requests: string[] = [];
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    requests.push(`${route.request().method()} ${path}`);
    if (path === '/api/dashboard/market-skills') {
      await route.fulfill({ json: { periodDays: 7, matchingThreshold: 85, analyzedJobs: 0, configuredSkillsCount: 0, demanded: [], matching: [], unconfigured: [] } });
    } else {
      await route.fulfill({ status: 404, json: { error: 'Réponse de test' } });
    }
  });
  return requests;
}

for (const width of [390, 768, 1440]) {
  test(`dashboard activity stays readable at ${width}px through delayed loading`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockDashboard(page);
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/dashboard', async route => {
      await pending;
      // Deliberately paint the loading state before simulating a slow read.
      await new Promise(resolve => setTimeout(resolve, 850));
      await route.fulfill({ json: dashboardPayload });
    });
    await page.addInitScript(() => {
      const shifts: LayoutShiftEvidence[] = [];
      window.dashboardLayoutShifts = shifts;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput: boolean; value: number }>) {
          if (!entry.hadRecentInput) shifts.push({ value: entry.value, startTime: entry.startTime });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/');
    const heading = page.getByRole('heading', { name: 'Tableau de bord', level: 1 });
    await expect(heading).toBeVisible();
    await expect(page.getByRole('status', { name: 'Chargement du tableau de bord' })).toBeVisible();
    const initialHeading = await heading.boundingBox();
    release();
    const chart = page.getByRole('region', { name: 'Activité récente' });
    const activity = chart.getByRole('list', { name: 'Activité par jour' });
    await expect(activity.getByRole('listitem')).toHaveCount(7);
    await expect(chart.getByText('Offres détectées', { exact: true })).toBeVisible();
    await expect(chart.getByText('Candidatures envoyées', { exact: true })).toBeVisible();
    const zero = activity.getByRole('listitem').nth(2);
    await expect(zero.locator('time')).toHaveAttribute('datetime', '2026-08-07');
    await expect(zero).toContainText('Offres détectées : 0 / Candidatures envoyées : 0');
    const sizes = await zero.locator('[aria-hidden="true"] > span').evaluateAll(elements => elements.map(el => {
      const rect = el.getBoundingClientRect();
      return Math.min(rect.width, rect.height);
    }));
    expect(sizes).toEqual([0, 0]);
    const finalHeading = await heading.boundingBox();
    expect(finalHeading?.x).toBeCloseTo(initialHeading?.x ?? -1, 0);
    expect(finalHeading?.y).toBeCloseTo(initialHeading?.y ?? -1, 0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await chart.scrollIntoViewIfNeeded();
    await test.info().attach(`activity-${width}`, { body: await chart.screenshot(), contentType: 'image/png' });
    const shifts = await page.evaluate(() => window.dashboardLayoutShifts);
    let cls = 0;
    let windowValue = 0;
    let windowStart = -Infinity;
    let previousShift = -Infinity;
    for (const shift of shifts) {
      if (shift.startTime - previousShift >= 1000 || shift.startTime - windowStart >= 5000) {
        windowStart = shift.startTime;
        windowValue = 0;
      }
      windowValue += shift.value;
      cls = Math.max(cls, windowValue);
      previousShift = shift.startTime;
    }
    await test.info().attach(`layout-shifts-${width}`, { body: JSON.stringify({ cls, shifts }), contentType: 'application/json' });
    expect(cls).toBeLessThanOrEqual(0.1);
  });
}

test('dashboard failure exposes recovery and distinguishes empty activity', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const requests = await mockDashboard(page);
  let attempts = 0;
  await page.route('**/api/dashboard', async route => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 503, json: { error: 'Diagnostic fictif' } });
    } else {
      await route.fulfill({ json: { ...dashboardPayload, trend: [] } });
    }
  });
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  const alert = main.getByRole('alert').filter({ hasText: 'Tableau de bord indisponible' });
  await expect(alert).toBeVisible();
  await expect(alert.getByText('Diagnostic fictif')).not.toBeVisible();
  await test.info().attach('activity-error', { body: await alert.screenshot(), contentType: 'image/png' });
  const retry = alert.getByRole('button', { name: 'Réessayer' });
  for (let step = 0; step < 100; step++) {
    await page.keyboard.press('Tab');
    if (await retry.evaluate(el => el === document.activeElement)) break;
  }
  await expect(retry).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(main.getByText('Aucune donnée d’activité disponible sur cette période.')).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(attempts).toBe(2);
  expect(requests.every(request => request.startsWith('GET '))).toBe(true);
});
