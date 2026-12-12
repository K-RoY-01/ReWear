import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { LogOut, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { navSections } from './navigation';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { useAuth } from '@/contexts/AuthContext';
import { useDemoMode } from '@/contexts/DemoModeContext';

export interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
  counts?: { notifications?: number; requests?: number };
  onSignOut: () => void;
}

/** Full-height slide-over drawer used below the `lg` breakpoint. */
export function MobileNavigation({ open, onClose, counts, onSignOut }: MobileNavigationProps) {
  const { user } = useAuth();
  const { isDemo } = useDemoMode();

  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = original;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] lg:hidden">
      <div className="absolute inset-0 animate-fade-in bg-forest-900/40" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className="absolute inset-y-0 left-0 flex w-[86%] max-w-[20rem] animate-slide-in-right flex-col bg-white shadow-lift"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
          <Logo to="/app" onClick={onClose} />
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-cream-deep hover:text-ink focus-ring"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {navSections.map((section) => (
            <div key={section.title} className="mb-5 last:mb-0">
              <p className="px-2 pb-1.5 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
                {section.title}
              </p>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const count = item.badgeKey ? counts?.[item.badgeKey] ?? 0 : 0;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onClose}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-medium transition-colors',
                            isActive ? 'bg-forest text-white' : 'text-ink-soft hover:bg-cream-deep',
                          )
                        }
                      >
                        <item.icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
                        <span className="flex-1">{item.label}</span>
                        {count > 0 && (
                          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-peach px-1 text-2xs font-semibold text-forest-900">
                            {count}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-line p-3 pb-safe">
          {isDemo && (
            <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-peach-200 bg-peach-100/70 p-2.5">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A5334]" aria-hidden />
              <div>
                <Badge tone="peach">Demo workspace</Badge>
                <p className="mt-1 text-2xs leading-relaxed text-[#8B5B3E]">
                  Sample data saved in this browser only.
                </p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-2.5">
            <Avatar name={user?.name ?? 'Guest'} src={user?.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.8125rem] font-medium">{user?.name}</p>
              <p className="truncate text-2xs text-muted">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-cream-deep hover:text-[#B4453A] focus-ring"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Thumb-reachable bottom bar for the four most used destinations. */
export function MobileTabBar({
  notificationsCount = 0,
}: {
  notificationsCount?: number;
}) {
  const items = [
    { label: 'Overview', to: '/app', icon: navSections[0].items[0].icon, end: true },
    { label: 'Wardrobe', to: '/app/wardrobe', icon: navSections[0].items[1].icon },
    { label: 'Market', to: '/app/marketplace', icon: navSections[2].items[0].icon },
    { label: 'Impact', to: '/app/sustainability', icon: navSections[3].items[0].icon },
  ];
  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur-md lg:hidden pb-safe"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 py-2.5 text-2xs font-medium transition-colors',
                  isActive ? 'text-forest' : 'text-muted',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <item.icon className={cn('h-5 w-5', isActive && 'stroke-[2.2]')} aria-hidden />
                    {item.to === '/app/notifications' && notificationsCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-peach" />
                    )}
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
