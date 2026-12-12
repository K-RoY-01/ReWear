import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileNavigation, MobileTabBar } from './MobileNavigation';
import { useAuth } from '@/contexts/AuthContext';
import { notificationService } from '@/services/notification.service';
import { requestService } from '@/services/request.service';
import { queryKeys } from '@/lib/query-keys';
import { storedFlag, writeFlag } from '@/lib/preferences';
import type { BreadcrumbItem } from '@/components/common/PageHeader';
import { config } from '@/constants/config';
import { cn } from '@/lib/utils';

const COLLAPSE_KEY = 'sidebar-collapsed';

/** Maps the current pathname to a page title and breadcrumb trail. */
function describeRoute(pathname: string): { title: string; breadcrumbs: BreadcrumbItem[] } {
  const segments = pathname.split('/').filter(Boolean); // ['app', ...]
  const rest = segments.slice(1);

  const base = (title: string, tail?: { label: string; to?: string }): { title: string; breadcrumbs: BreadcrumbItem[] } => ({
    title,
    breadcrumbs: [
      { label: 'ReWear', to: '/app' },
      ...(tail ? [tail] : []),
    ],
  });

  const map: Record<string, string> = {
    '': 'Overview',
    wardrobe: 'My Wardrobe',
    analyzer: 'Clothing Analyzer',
    outfits: 'Outfit Recommender',
    'saved-outfits': 'Saved Outfits',
    marketplace: 'Marketplace',
    listings: 'My Listings',
    requests: 'My Requests',
    transactions: 'Transactions',
    sustainability: 'Sustainability',
    notifications: 'Notifications',
    settings: 'Profile & Settings',
    add: 'Add Item',
    edit: 'Edit',
  };

  if (rest.length === 0) return base('Overview');

  const first = rest[0];
  const title = map[first] ?? 'Workspace';

  if (rest.length === 1) {
    return base(title, { label: title });
  }

  if (first === 'wardrobe' && rest[1] === 'add') {
    return base('Add a clothing item', { label: 'My Wardrobe', to: '/app/wardrobe' });
  }
  if (first === 'wardrobe' && rest[1]) {
    return base('Item details', { label: 'My Wardrobe', to: '/app/wardrobe' });
  }
  if (first === 'marketplace' && rest[1] === 'new') {
    return base('Create a listing', { label: 'Marketplace', to: '/app/marketplace' });
  }
  if (first === 'marketplace' && rest[1]) {
    return base('Listing details', { label: 'Marketplace', to: '/app/marketplace' });
  }
  if (first === 'outfits' && rest[1]) {
    return base('Outfit details', { label: 'Outfit Recommender', to: '/app/outfits' });
  }
  if (first === 'listings' && rest[1] === 'edit') {
    return base('Edit listing', { label: 'My Listings', to: '/app/listings' });
  }

  return base(title, { label: title });
}

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => storedFlag(COLLAPSE_KEY));

  useEffect(() => {
    writeFlag(COLLAPSE_KEY, collapsed);
  }, [collapsed]);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  const { data: notifications } = useQuery({
    queryKey: queryKeys.notifications.list,
    queryFn: () => notificationService.list(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const { data: requestBuckets } = useQuery({
    queryKey: queryKeys.requests.mine,
    queryFn: () => requestService.listMine(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const unreadCount = notifications?.filter((notification) => !notification.read).length ?? 0;
  const pendingReceived =
    requestBuckets?.received.filter((request) => request.status === 'Pending').length ?? 0;

  const { title, breadcrumbs } = describeRoute(location.pathname);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-line bg-white transition-[width] duration-300 ease-editorial lg:block',
          collapsed ? 'w-[4.75rem]' : 'w-[16.5rem]',
        )}
      >
        <Sidebar
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((value) => !value)}
          counts={{ notifications: unreadCount, requests: pendingReceived }}
          onSignOut={() => void handleSignOut()}
        />
      </aside>

      <MobileNavigation
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        counts={{ notifications: unreadCount, requests: pendingReceived }}
        onSignOut={() => void handleSignOut()}
      />

      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-300 ease-editorial',
          collapsed ? 'lg:pl-[4.75rem]' : 'lg:pl-[16.5rem]',
        )}
      >
        <Topbar
          title={title}
          breadcrumbs={breadcrumbs}
          unreadCount={unreadCount}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onSignOut={() => void handleSignOut()}
        />
        <main id="main-content" className="flex-1 pb-24 lg:pb-10">
          <div className="app-container py-6 sm:py-7">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-line px-4 py-5 text-center text-2xs text-muted-light lg:text-left">
          <div className="app-container flex flex-col items-center justify-between gap-1.5 sm:flex-row">
            <p>ReWear · AI-powered circular fashion · University software engineering project</p>
            {/* Say where the data actually lives — claiming "local demo data" while
                talking to the API would be a false statement in the interface. */}
            <p>
              {config.isDemo
                ? 'Demo data is stored locally in your browser.'
                : 'Your data is stored in your ReWear account.'}
            </p>
          </div>
        </footer>
      </div>

      <MobileTabBar notificationsCount={unreadCount} />
    </div>
  );
}
