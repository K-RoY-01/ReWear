import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from '@/features/auth/LoginPage';

const navigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

const signIn = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    signIn,
    signInAsDemo: vi.fn(),
    user: null,
    isAuthenticated: false,
    isLoading: false,
  }),
}));

const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
vi.mock('@/contexts/ToastContext', () => ({
  useToast: () => toast,
}));

// Keep the real config, but pin demo mode so the page renders its demo banner.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});

vi.mock('@/contexts/DemoModeContext', () => ({
  useDemoMode: () => ({ isDemoMode: false, setDemoMode: vi.fn() }),
}));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/login']}>
      <LoginPage />
    </MemoryRouter>,
  );

describe('Login page', () => {
  beforeEach(() => {
    signIn.mockReset();
    navigate.mockReset();
  });

  it('renders the sign-in form with accessible labels', () => {
    renderPage();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password\s*\*?$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^sign in$/i })).toBeInTheDocument();
  });

  it('blocks submission and shows field errors for an empty form', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('rejects an invalid email format before calling the API', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/email address/i), 'not-an-email');
    await user.type(screen.getByLabelText(/^password\s*\*?$/i), 'rewear123');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    });
    expect(signIn).not.toHaveBeenCalled();
  });

  it('signs in with valid credentials and navigates to the app', async () => {
    const user = userEvent.setup();
    signIn.mockResolvedValue({ demo: false });
    renderPage();

    await user.type(screen.getByLabelText(/email address/i), 'ayesha@rewear.app');
    await user.type(screen.getByLabelText(/^password\s*\*?$/i), 'rewear123');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'ayesha@rewear.app', password: 'rewear123' }),
      );
    });
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/app', { replace: true }));
  });

  it('shows the server message when the credentials are rejected', async () => {
    const user = userEvent.setup();
    signIn.mockRejectedValue(new Error('That email and password combination is not correct.'));
    renderPage();

    await user.type(screen.getByLabelText(/email address/i), 'ayesha@rewear.app');
    await user.type(screen.getByLabelText(/^password\s*\*?$/i), 'wrongpass1');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalled();
    });
    expect(navigate).not.toHaveBeenCalledWith('/app', expect.anything());
  });

  it('toggles password visibility without losing the value', async () => {
    const user = userEvent.setup();
    renderPage();

    const password = screen.getByLabelText(/^password\s*\*?$/i) as HTMLInputElement;
    await user.type(password, 'rewear123');
    expect(password.type).toBe('password');

    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect((screen.getByLabelText(/^password\s*\*?$/i) as HTMLInputElement).type).toBe('text');
    expect((screen.getByLabelText(/^password\s*\*?$/i) as HTMLInputElement).value).toBe('rewear123');
  });
});
