import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import DashboardPage from '@/app/page';

import { dashboardPayload } from '../fixtures/dashboard';

describe('DashboardPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a smart daily focus with useful KPIs and priorities', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(dashboardPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));

    render(<DashboardPage />);

    await waitFor(() => expect(screen.getByText('Nouvelles offres')).toBeInTheDocument());
    expect(screen.getByText('Focus du jour')).toBeInTheDocument();
    expect(screen.getByText('À faire maintenant')).toBeInTheDocument();
    expect(screen.getByText('Activité récente')).toBeInTheDocument();
    const activity = screen.getByRole('list', { name: 'Activité par jour' });
    expect(within(activity).getAllByRole('listitem')).toHaveLength(7);
    expect(within(activity).getAllByRole('listitem')[2]).toHaveTextContent('Offres détectées : 0 / Candidatures envoyées : 0');
    expect(screen.getByText('Parcours global')).toBeInTheDocument();
    expect(screen.getByText('Performance')).toBeInTheDocument();
    expect(screen.getByText('Actions & configuration')).toBeInTheDocument();
    expect(screen.getByText('Offres à revoir')).toBeInTheDocument();
    expect(screen.getAllByText('Messages à traiter').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Relances dues')).toBeInTheDocument();
    expect(screen.getByText('Connecteurs à vérifier')).toBeInTheDocument();
    expect(screen.getAllByText('57,1 %').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('+33,3 % vs 7 j précédents')).toBeInTheDocument();
    expect(screen.getByText('+100 % vs 7 j précédents')).toBeInTheDocument();
    expect(screen.getByText(/Priorité recommandée :/)).toHaveTextContent('Messages à traiter');
  });

  it('keeps the title while loading and recovers from a read error after retry', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Service indisponible' }), { status: 503, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValue(new Response(JSON.stringify(dashboardPayload), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    render(<DashboardPage />);

    expect(screen.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
    expect(screen.getByRole('status', { name: 'Chargement du tableau de bord' })).toBeInTheDocument();
    await screen.findByText('Tableau de bord indisponible');
    expect(screen.getByText('Voir le diagnostic')).toBeVisible();
    expect(screen.getByText('Service indisponible')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await screen.findByRole('list', { name: 'Activité par jour' });
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/dashboard')).toHaveLength(2);
    expect(screen.queryByText('Tableau de bord indisponible')).not.toBeInTheDocument();
  });

  it('distinguishes an empty series from recorded zero counts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...dashboardPayload, trend: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));
    render(<DashboardPage />);
    expect(await screen.findByText('Aucune donnée d’activité disponible sur cette période.')).toBeVisible();
    expect(screen.queryByRole('list', { name: 'Activité par jour' })).not.toBeInTheDocument();
  });

  it('uses the most urgent pending action as the primary dashboard shortcut', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(dashboardPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));

    render(<DashboardPage />);

    await waitFor(() => expect(screen.getByText('Focus du jour')).toBeInTheDocument());
    expect(screen.getAllByRole('link', { name: /Traiter les messages/i }).some((link) => link.getAttribute('href') === '/messages')).toBe(true);
  });

  it('shows response latency only as a measured Gmail-linked metric', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(dashboardPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));

    render(<DashboardPage />);

    await waitFor(() => expect(screen.getByText('Délai médian 1re réponse')).toBeInTheDocument());
    expect(screen.getByText('1,5 j')).toBeInTheDocument();
    expect(screen.getByText(/calculé sur 3 candidature\(s\) avec une réponse Gmail liée/)).toBeInTheDocument();
  });

  it('shows a compact source performance summary without overstating low-volume signals', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(dashboardPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));

    render(<DashboardPage />);

    await waitFor(() => expect(screen.getByText('Sources qui performent')).toBeInTheDocument());
    expect(screen.getByText(/#1 Free-Work/)).toBeInTheDocument();
    expect(screen.getByText(/#2 France Travail · faible volume/)).toBeInTheDocument();
    expect(screen.getByText(/3 source\(s\) avec candidature\(s\)/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Détail par source/i })).toHaveAttribute('href', '/reporting/sources');
  });

  it('provides direct access to the most relevant work and configuration pages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(dashboardPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));

    render(<DashboardPage />);

    await waitFor(() => expect(screen.getByText('Actions & configuration')).toBeInTheDocument());
    expect(screen.getAllByRole('link', { name: /Review Queue/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Critères de recherche/i })).toHaveAttribute('href', '/criteres-recherche');
    expect(screen.getByRole('link', { name: /Clés API & IA/i })).toHaveAttribute('href', '/parametres/integrations');
    expect(screen.getByRole('link', { name: /Scraping/i })).toHaveAttribute('href', '/parametres/scraping');
    expect(screen.getAllByRole('link', { name: /Reporting/i }).some((link) => link.getAttribute('href') === '/reporting')).toBe(true);
  });
});
