import { NavLink } from 'react-router-dom';
import { ChevronLeft, Leaf, LogOut, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { navSections } from './navigation';
import { Avatar } from '@/components/common/Avatar';
import { Tooltip } from '@/components/common/Tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { useDemoMode } from '@/contexts/DemoModeContext';

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  counts?: { notifications?: number; requests?: number };
  onNavigate?: () => void;
  onSignOut: () => void;
  className?: string;
}

export function Sidebar({
  collapsed,
  onToggleCollapsed,
  counts,
  onNavigate,
  onSignOut,
  className,
}: SidebarProps) {
  const { user } = useAuth();
  const { isDemo } = useDemoMode();

  return (
    <div className={cn('flex h-full flex-col bg-white', className)}>
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-line px-4',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <Logo to="/app" showWordmark={!collapsed} />
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="hidden h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-cream-deep hover:text-ink focus-ring lg:grid"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="px-2 pt-3">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="grid h-8 w-full place-items-center rounded-lg text-muted transition-colors hover:bg-cream-deep hover:text-ink focus-ring"
            aria-label="Expand sidebar"
          >
            <ChevronLeft className="h-4 w-4 rotate-180" aria-hidden />
          </button>
        </div>
      )}

      <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
        {navSections.map((section) => (
          <div key={section.title} className="mb-4 last:mb-0">
            {!collapsed && (
              <p className="px-2.5 pb-1.5 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
                {section.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const count = item.badgeKey ? counts?.[item.badgeKey] ?? 0 : 0;
                const link = (
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-2.5 rounded-xl py-2 text-[0.8125rem] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-1',
                        collapsed ? 'justify-center px-2' : 'px-2.5',
                        isActive
                          ? 'bg-forest text-white shadow-soft'
                          : 'text-ink-soft hover:bg-cream-deep hover:text-ink',
                      )
                    }
                  >
                    <item.icon className="h-[1.05rem] w-[1.05rem] shrink-0" aria-hidden />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {count > 0 && (
                      <span
                        className={cn(
                          'ml-auto grid h-5 min-w-5 place-items-center rounded-full px-1 text-2xs font-semibold tabular-nums',
                          collapsed
                            ? 'absolute -right-0.5 -top-0.5 h-2 w-2 min-w-0 p-0'
                            : 'bg-peach text-forest-900',
                        )}
                        aria-label={`${count} unread`}
                      >
                        {collapsed ? <span className="sr-only">{count}</span> : count}
                      </span>
                    )}
                  </NavLink>
                );

                return (
                  <li key={item.to}>
                    {collapsed ? (
                      <Tooltip content={item.label} side="bottom">
                        {link}
                      </Tooltip>
                    ) : (
                      link
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line p-2.5">
        {!collapsed && isDemo && (
          <div className="mb-2.5 rounded-xl border border-peach-200 bg-peach-100/70 px-3 py-2">
            <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-[#9A5334]">
              <Sparkles className="h-3 w-3" aria-hidden />
              Demo workspace
            </p>
            <p className="mt-1 text-2xs leading-relaxed text-[#8B5B3E]">
              Sample data stored in this browser.
            </p>
          </div>
        )}

        <div className={cn('flex items-center gap-2.5 rounded-xl p-1.5', collapsed && 'justify-center')}>
          <Avatar name={user?.name ?? 'Guest'} src={user?.avatarUrl} size="sm" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.8125rem] font-medium leading-tight text-ink">{user?.name}</p>
              <p className="truncate text-2xs text-muted">{user?.email}</p>
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={onSignOut}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-cream-deep hover:text-[#B4453A] focus-ring"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        {!collapsed && (
          <p className="mt-2 flex items-center gap-1.5 px-1.5 text-2xs text-muted-light">
            <Leaf className="h-3 w-3 text-forest-400" aria-hidden />
            <span>SDG 12 · Responsible consumption</span>
          </p>
        )}
      </div>
    </div>
  );
}
