import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OverviewPage from '@/features/dashboard/OverviewPage';

/*
 * A brand-new account arrives at the dashboard with nothing in it. Every section has to say what
 * is missing instead of rendering an empty shell, and the wardrobe section has to offer the one
 * action worth taking. These were true when written; the test exists so they stay true.
 */

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user_1', name: 'New Member', email: 'new@rewear.app' },
    isAuthenticated: true,
    isLoading: false,
  }),
}));

vi.mock('@/contexts/DemoModeContext', () => ({
  useDemoMode: () => ({ isDemo: false, isDemoMode: false, setDemoMode: vi.fn() }),
}));

vi.mock('@/services/wardrobe.service', () => ({
  wardrobeService: { list: vi.fn().mockResolvedValue([]) },
}));

vi.mock('@/services/outfit.service', () => ({
  outfitService: { listSaved: vi.fn().mockResolvedValue([]) },
}));

vi.mock('@/services/marketplace.service', () => ({
  marketplaceService: { list: vi.fn().mockResolvedValue([]) },
}));

vi.mock('@/services/request.service', () => ({
  requestService: { listMine: vi.fn().mockResolvedValue({ sent: [], received: [] }) },
}));

vi.mock('@/services/sustainability.service', () => ({
  sustainabilityService: {
    summary: vi.fn().mockResolvedValue({
      score: { score: 0, maxScore: 100, level: { name: 'Starter', next: null } },
      totalCircular: 0,
      repaired: 0,
      donated: 0,
      exchanges: 0,
    }),
    listActivities: vi.fn().mockResolvedValue([]),
  },
}));

const renderDashboard = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/app']}>
        <OverviewPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Dashboard — empty workspace', () => {
  it('tells a new account that the wardrobe is empty and offers the next step', async () => {
    renderDashboard();

    expect(await screen.findByText(/your wardrobe is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add your first item/i })).toHaveAttribute(
      'href',
      '/app/wardrobe/add',
    );
  });

  it('shows an explicit empty state instead of a blank panel in every section', async () => {
    renderDashboard();

    expect(await screen.findByText(/no activity recorded yet/i)).toBeInTheDocument();
    expect(await screen.findByText(/no pending incoming requests/i)).toBeInTheDocument();
    expect(await screen.findByText(/no listings from other members yet/i)).toBeInTheDocument();
  });

  it('does not invent counts or activity for a workspace with nothing in it', async () => {
    renderDashboard();

    expect(await screen.findByText(/your wardrobe is empty/i)).toBeInTheDocument();
    expect(screen.queryByText(/recently added pieces/i)).not.toBeInTheDocument();
    expect(screen.getByText('Wardrobe items')).toBeInTheDocument();
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
  });
});
