import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { Button, ButtonLink } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { useAuth } from '@/contexts/AuthContext';
import { useDemoMode } from '@/contexts/DemoModeContext';

const publicLinks = [
  { label: 'Home', to: '/' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Features', to: '/features' },
  { label: 'Sustainability', to: '/sustainability' },
  { label: 'Marketplace', to: '/marketplace-preview' },
];

function PublicNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();
  const { isDemo } = useDemoMode();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b transition-all duration-300',
        scrolled ? 'border-line bg-cream/90 backdrop-blur-md' : 'border-transparent bg-cream',
      )}
    >
      <div className="public-container flex h-[4.25rem] items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Logo />
          {isDemo && (
            <Badge tone="peach" className="hidden sm:inline-flex">
              Demo
            </Badge>
          )}
        </div>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {publicLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-2 text-[0.8125rem] font-medium transition-colors focus-ring',
                  isActive ? 'bg-white text-forest shadow-soft' : 'text-ink-soft hover:text-forest',
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <ButtonLink to="/app" size="sm" className="hidden sm:inline-flex">
              Go to workspace
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </ButtonLink>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-full px-3.5 py-2 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-forest focus-ring sm:inline-flex"
              >
                Sign In
              </Link>
              <ButtonLink to="/signup" size="sm" className="hidden sm:inline-flex">
                Get Started
              </ButtonLink>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="grid h-10 w-10 place-items-center rounded-full border border-line-strong bg-white text-ink transition-colors hover:bg-cream-deep focus-ring lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-line bg-cream lg:hidden">
          <nav aria-label="Mobile primary" className="public-container py-3">
            <ul className="space-y-1">
              {publicLinks.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive ? 'bg-white text-forest shadow-soft' : 'text-ink-soft hover:bg-white/70',
                      )
                    }
                  >
                    {link.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid gap-2 border-t border-line pt-3">
              {user ? (
                <ButtonLink to="/app" fullWidth>
                  Go to workspace
                </ButtonLink>
              ) : (
                <>
                  <ButtonLink to="/signup" fullWidth>
                    Get Started
                  </ButtonLink>
                  <ButtonLink to="/login" variant="outline" fullWidth>
                    Sign In
                  </ButtonLink>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

function PublicFooter() {
  const { isDemo } = useDemoMode();
  return (
    <footer className="border-t border-line bg-white">
      <div className="public-container py-12 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo to="/" />
            <p className="mt-3 max-w-xs text-[0.8125rem] leading-relaxed text-muted">
              ReWear is an AI-powered circular fashion platform: organise your wardrobe, extend the
              life of your clothes, and keep textiles in circulation.
            </p>
            {isDemo && (
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-peach-200 bg-peach-100/70 px-2.5 py-1 text-2xs font-medium text-[#9A5334]">
                <Sparkles className="h-3 w-3" aria-hidden />
                Demo mode · sample data
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-3 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
              Platform
            </h3>
            <ul className="space-y-2 text-[0.8125rem]">
              {publicLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-ink-soft transition-colors hover:text-forest focus-ring">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
              Features
            </h3>
            <ul className="space-y-2 text-[0.8125rem]">
              {[
                { label: 'Clothing Analyzer', to: '/features#analyzer' },
                { label: 'Outfit Recommender', to: '/features#outfits' },
                { label: 'Marketplace', to: '/features#marketplace' },
                { label: 'Sustainability Dashboard', to: '/features#dashboard' },
              ].map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="text-ink-soft transition-colors hover:text-forest focus-ring">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
              Get started
            </h3>
            <ul className="space-y-2 text-[0.8125rem]">
              <li>
                <Link to="/signup" className="text-ink-soft transition-colors hover:text-forest focus-ring">
                  Create an account
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-ink-soft transition-colors hover:text-forest focus-ring">
                  Sign in
                </Link>
              </li>
              <li>
                <Link
                  to="/sustainability"
                  className="text-ink-soft transition-colors hover:text-forest focus-ring"
                >
                  Our SDG commitments
                </Link>
              </li>
              <li>
                <a
                  href="mailto:hello@rewear.app"
                  className="text-ink-soft transition-colors hover:text-forest focus-ring"
                >
                  hello@rewear.app
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 sm:flex-row sm:items-center">
          <p className="text-2xs text-muted">
            © {new Date().getFullYear()} ReWear. Built as a university software engineering project.
          </p>
          <p className="text-2xs text-muted-light">
            Aligned with UN SDG 12 (Responsible Consumption), SDG 13 (Climate Action) and SDG 8
            (Decent Work).
          </p>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-forest focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <PublicNav />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
}

/** Kept for reuse by in-page marketing sections. */
export function SectionCTA({
  label,
  to,
  variant = 'primary',
}: {
  label: string;
  to: string;
  variant?: 'primary' | 'outline';
}) {
  return (
    <ButtonLink to={to} size="lg" variant={variant}>
      {label}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </ButtonLink>
  );
}

export { Button };
