import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Heart,
  Leaf,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Shirt,
  UserRound,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { DropdownMenu } from '@/components/common/DropdownMenu';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/forms/Field';
import { useAuth } from '@/contexts/AuthContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import type { BreadcrumbItem } from '@/components/common/PageHeader';
import { Breadcrumbs } from '@/components/common/PageHeader';

export interface TopbarProps {
  breadcrumbs?: BreadcrumbItem[];
  title?: string;
  unreadCount?: number;
  notificationHref?: string;
  onOpenMobileNav: () => void;
  onSignOut: () => void;
  showSearch?: boolean;
}

export function Topbar({
  breadcrumbs,
  title,
  unreadCount = 0,
  notificationHref = '/app/notifications',
  onOpenMobileNav,
  onSignOut,
  showSearch = true,
}: TopbarProps) {
  const { user } = useAuth();
  const { isDemo } = useDemoMode();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    setSearchOpen(false);
    if (value) navigate(`/app/marketplace?q=${encodeURIComponent(value)}`);
    setQuery('');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink transition-colors hover:bg-white focus-ring lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>

        <div className="min-w-0 flex-1">
          {breadcrumbs?.length ? (
            <Breadcrumbs items={breadcrumbs} className="hidden sm:block" />
          ) : (
            <p className="hidden text-xs text-muted sm:block">Workspace</p>
          )}
          <p className="truncate font-serif text-[1.0625rem] leading-tight text-ink sm:mt-0.5">{title}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isDemo && (
            <Badge tone="peach" size="md" className="mr-1 hidden md:inline-flex">
              Demo mode
            </Badge>
          )}

          {showSearch && (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-white focus-ring"
              aria-label="Search the marketplace"
            >
              <Search className="h-[1.05rem] w-[1.05rem]" aria-hidden />
            </button>
          )}

          <Link
            to={notificationHref}
            className="relative grid h-9 w-9 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-white focus-ring"
            aria-label={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : 'Notifications, none unread'
            }
          >
            <Bell className="h-[1.05rem] w-[1.05rem]" aria-hidden />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-peach px-1 text-[0.5625rem] font-bold tabular-nums text-forest-900 ring-2 ring-cream">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <DropdownMenu
            label="Account menu"
            width="w-60"
            items={[
              {
                label: 'Profile & settings',
                icon: <Settings className="h-4 w-4" />,
                onSelect: () => navigate('/app/settings'),
              },
              {
                label: 'My wardrobe',
                icon: <Shirt className="h-4 w-4" />,
                onSelect: () => navigate('/app/wardrobe'),
              },
              {
                label: 'Saved outfits',
                icon: <Heart className="h-4 w-4" />,
                onSelect: () => navigate('/app/saved-outfits'),
              },
              {
                label: 'Sustainability',
                icon: <Leaf className="h-4 w-4" />,
                onSelect: () => navigate('/app/sustainability'),
              },
              {
                label: 'Sign out',
                icon: <LogOut className="h-4 w-4" />,
                tone: 'danger',
                separatorBefore: true,
                onSelect: onSignOut,
              },
            ]}
            trigger={({ toggle, open, id }) => (
              <button
                type="button"
                id={id}
                onClick={toggle}
                aria-haspopup="menu"
                aria-expanded={open}
                className="ml-0.5 flex items-center gap-1.5 rounded-full p-0.5 pr-1 transition-colors hover:bg-white focus-ring"
                aria-label="Open account menu"
              >
                <Avatar name={user?.name ?? 'Guest'} src={user?.avatarUrl} size="sm" />
                <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden />
              </button>
            )}
          />
        </div>
      </div>

      {/* Quick add action row for small screens */}
      <div className="flex items-center gap-2 border-t border-line px-4 py-2 lg:hidden">
        <Link
          to="/app/wardrobe/add"
          className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3 py-1.5 text-xs font-medium text-white"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add item
        </Link>
        <Link
          to="/app/analyzer"
          className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs font-medium text-ink"
        >
          <Search className="h-3.5 w-3.5" aria-hidden />
          Analyze
        </Link>
        <Link
          to="/app/outfits"
          className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs font-medium text-ink"
        >
          <SparkleIcon />
          Style me
        </Link>
      </div>

      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Search ReWear" size="sm">
        <form onSubmit={submitSearch} className="space-y-3">
          <label htmlFor="global-search" className="field-label">
            Search the marketplace
          </label>
          <Input
            id="global-search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try “linen”, “jacket”, “Dhaka”…"
            leadingIcon={<Search className="h-4 w-4" />}
          />
          <p className={cn('text-xs text-muted')}>
            Searches listing titles, descriptions, brands and locations.
          </p>
          <button
            type="submit"
            className="inline-flex h-10 w-full items-center justify-center rounded-full bg-forest px-4 text-sm font-medium text-white transition-colors hover:bg-forest-700"
          >
            Search marketplace
          </button>
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            {['Exchange', 'Donation', 'Repair', 'Linen'].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  navigate(`/app/marketplace?q=${encodeURIComponent(term)}`);
                }}
                className="rounded-full border border-line-strong px-2.5 py-1 text-2xs font-medium text-ink-soft transition-colors hover:border-forest-300 hover:bg-forest-50"
              >
                {term}
              </button>
            ))}
          </div>
        </form>
      </Modal>
    </header>
  );
}

function SparkleIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden fill="currentColor">
      <path d="M8 1.6l1.3 3.4L12.7 6.3 9.3 7.6 8 11l-1.3-3.4L3.3 6.3l3.4-1.3L8 1.6z" />
    </svg>
  );
}

/* Keeps the unused import warning away while documenting available icons. */
export const topbarIcons = { UserRound, Plus };
