import { expect, test, type Page } from '@playwright/test';

function watchForBrowserFailures(page: Page): string[] {
  const failures: string[] = [];

  page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(`console: ${message.text()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 500) failures.push(`http ${response.status()}: ${response.url()}`);
  });

  return failures;
}

test('reporting endpoints return JSON through the Next.js proxy', async ({ request }) => {
  const dashboard = await request.get('/api/dashboard');
  expect(dashboard.status()).toBe(200);
  expect(dashboard.headers()['content-type']).toContain('application/json');
  expect(await dashboard.json()).toHaveProperty('period.days', 7);

  const conversion = await request.get('/api/reporting/source-conversion');
  expect(conversion.status()).toBe(200);
  expect(conversion.headers()['content-type']).toContain('application/json');
  const payload = await conversion.json();
  expect(Array.isArray(payload.sources)).toBe(true);
  expect(Array.isArray(payload.contractTypes)).toBe(true);
  expect(Array.isArray(payload.workModes)).toBe(true);
  expect(typeof payload.totals.offers).toBe('number');
});

test('all main pages load without browser or server errors', async ({ page }) => {
  const failures = watchForBrowserFailures(page);
  const routes = [
    ['/', 'Tableau de bord'],
    ['/offres', 'Offres'],
    ['/connecteurs', 'Connecteurs'],
    ['/positionnements', 'Positionnements'],
    ['/messages', 'Messagerie'],
    ['/cv', 'Mes CV'],
    ['/profil', 'Profil candidat'],
    ['/parametres', 'Paramètres'],
  ] as const;

  for (const [route, heading] of routes) {
    await page.goto(route);
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();

    if (route === '/offres') {
      await expect(page.getByRole('button', { name: 'Rechercher maintenant' })).toBeVisible();
      await expect(page.getByText('Recherche automatique', { exact: true })).toBeVisible();
      await expect(page.getByLabel('Filtrer par source')).toBeVisible();
    }

    if (route === '/connecteurs') {
      await expect(page.getByRole('heading', { name: 'Historique récent', level: 2 })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Arbeitnow', level: 3 })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Adzuna', level: 3 })).toBeVisible();
    }
  }

  await page.goto('/candidatures');
  await expect(page).toHaveURL(/\/offres$/);
  await expect(page.getByRole('heading', { name: 'Offres', level: 1 })).toBeVisible();

  expect(failures).toEqual([]);
});

test('profile, CV, job preparation, source filtering, Offers consolidation and positioning workflow', async ({ page }, testInfo) => {
  const failures = watchForBrowserFailures(page);
  const uniqueSuffix = `${testInfo.workerIndex}-${Date.now()}-${testInfo.retry}`;
  const cvName = `CV Symfony React FR ${uniqueSuffix}`;
  const jobTitle = `Senior Symfony React Developer ${uniqueSuffix}`;
  const rejectedJobTitle = `Stage PHP ${uniqueSuffix}`;
  const sourceA = `Source A ${uniqueSuffix}`;
  const sourceB = `Source B ${uniqueSuffix}`;
  const positioningTitle = `Mission Symfony React ${uniqueSuffix}`;
  const tenderReference = `AO-E2E-${uniqueSuffix}`;
  const sourceUrl = `https://example.test/jobs/${uniqueSuffix}`;

  await page.goto('/profil');
  await expect(page.getByLabel('Nom complet')).toHaveValue('Demo Candidate');
  await page.getByLabel('Ville').fill('Paris');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Profil enregistré.')).toBeVisible();

  await page.goto('/cv');
  await page.getByLabel('Nom du CV').fill(cvName);
  await page.getByLabel('Tags').fill('Symfony, React, PHP');
  await page.getByLabel('Fichier PDF ou Word').setInputFiles({
    name: `cv-fr-${uniqueSuffix}.pdf`,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n% JobPilot test CV\n'),
  });
  await page.getByLabel('CV par défaut pour cette langue').check();
  await page.getByRole('button', { name: 'Téléverser' }).click();
  await expect(page.getByRole('heading', { name: cvName, level: 3, exact: true })).toBeVisible();

  await page.goto('/offres');
  await page.getByRole('button', { name: 'Ajouter une offre' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ajouter une offre' });
  await dialog.getByLabel('Source', { exact: true }).fill(sourceA);
  await dialog.getByLabel('URL').fill(sourceUrl);
  await dialog.getByLabel('Intitulé').fill(jobTitle);
  await dialog.getByLabel('Entreprise').fill('Example Company');
  await dialog.getByLabel('Lieu').fill('Paris');
  await dialog.getByLabel('Contrat').selectOption({ label: 'Freelance' });
  await dialog.getByLabel('TJM minimum').fill('480');
  await dialog.getByLabel('TJM maximum').fill('600');
  await dialog.getByLabel('Description').fill('Nous recherchons un développeur senior PHP Symfony React TypeScript Docker API Platform avec 11 ans d’expérience.');
  const createdResponse = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/jobs' && response.request().method() === 'POST'
  );
  await dialog.getByRole('button', { name: 'Analyser et enregistrer' }).click();
  const created = await createdResponse;
  expect(created.ok()).toBe(true);
  const createdJob = await created.json();
  const detail = await page.request.get(`/api/jobs/${createdJob.id}`);
  expect(detail.status()).toBe(200);
  expect(detail.headers()['content-type']).toContain('application/json');
  expect(await detail.json()).toMatchObject({ id: createdJob.id, title: jobTitle });

  const jobHeading = page.getByRole('heading', { name: jobTitle, level: 3, exact: true });
  await expect(jobHeading).toBeVisible();
  const jobRow = page.getByRole('listitem').filter({ has: jobHeading });
  await expect(jobRow.getByText('TJM proposé : 500 €')).toBeVisible();
  await expect(jobRow.getByText('PREPARED')).toBeVisible();

  await page.getByRole('button', { name: 'Ajouter une offre' }).click();
  const secondDialog = page.getByRole('dialog', { name: 'Ajouter une offre' });
  await secondDialog.getByLabel('Source', { exact: true }).fill(sourceB);
  await secondDialog.getByLabel('Intitulé').fill(rejectedJobTitle);
  await secondDialog.getByLabel('Entreprise').fill('Second Company');
  await secondDialog.getByLabel('Lieu').fill('Paris');
  await secondDialog.getByLabel('Contrat').selectOption({ label: 'CDD' });
  await secondDialog.getByLabel('Description').fill('Stage junior PHP Symfony.');
  await secondDialog.getByRole('button', { name: 'Analyser et enregistrer' }).click();

  const rejectedHeading = page.getByRole('heading', { name: rejectedJobTitle, level: 3, exact: true });
  await expect(rejectedHeading).toBeVisible();

  const sourceFilter = page.getByLabel('Filtrer par source');
  await sourceFilter.selectOption({ label: sourceA });
  await expect(jobHeading).toBeVisible();
  await expect(rejectedHeading).toBeHidden();
  await sourceFilter.selectOption({ label: sourceB });
  await expect(jobHeading).toBeHidden();
  await expect(rejectedHeading).toBeVisible();
  await sourceFilter.selectOption('all');
  await expect(jobHeading).toBeVisible();

  await page.goto('/candidatures');
  await expect(page).toHaveURL(/\/offres$/);
  await expect(page.getByRole('heading', { name: 'Offres', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: jobTitle, level: 3, exact: true })).toBeVisible();

  await page.goto('/positionnements');
  await page.getByRole('button', { name: 'Nouveau positionnement' }).click();
  const positioningDialog = page.getByRole('dialog', { name: 'Nouveau positionnement' });
  await positioningDialog.getByLabel('Client final').fill('France Télévisions');
  await positioningDialog.getByLabel('Agence / ESN').fill('Agence Test');
  await positioningDialog.getByLabel('Commercial', { exact: true }).fill('Jean Dupont');
  await positioningDialog.getByLabel('Référence appel d’offres').fill(tenderReference);
  await positioningDialog.getByLabel('Intitulé de la mission').fill(positioningTitle);
  await positioningDialog.getByLabel('Description').fill('Mission Symfony React pour une plateforme média.');
  await positioningDialog.getByLabel('TJM fixe').fill('450');
  await positioningDialog.getByLabel('Lieu').fill('Paris');
  await positioningDialog.getByLabel('Statut', { exact: true }).selectOption('AGREEMENT_GIVEN');
  await positioningDialog.getByRole('button', { name: 'Enregistrer' }).click();

  const positioningHeading = page.getByRole('heading', { name: positioningTitle, level: 3, exact: true });
  await expect(positioningHeading).toBeVisible();
  const positioningRow = page.getByRole('listitem').filter({ has: positioningHeading });
  await expect(positioningRow.getByText('450 €')).toBeVisible();

  expect(failures).toEqual([]);
});
