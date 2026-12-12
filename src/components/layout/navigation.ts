import {
  Bell,
  Heart,
  LayoutDashboard,
  Leaf,
  ListChecks,
  Package,
  Search,
  Settings,
  Shirt,
  ShoppingBag,
  Sparkles,
  ArrowLeftRight,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  badgeKey?: 'notifications' | 'requests';
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const navSections: NavSection[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Overview', to: '/app', icon: LayoutDashboard, end: true },
      { label: 'My Wardrobe', to: '/app/wardrobe', icon: Shirt },
    ],
  },
  {
    title: 'AI Tools',
    items: [
      { label: 'Clothing Analyzer', to: '/app/analyzer', icon: Sparkles },
      { label: 'Outfit Recommender', to: '/app/outfits', icon: Search },
      { label: 'Saved Outfits', to: '/app/saved-outfits', icon: Heart },
    ],
  },
  {
    title: 'Circular Marketplace',
    items: [
      { label: 'Marketplace', to: '/app/marketplace', icon: ShoppingBag },
      { label: 'My Listings', to: '/app/listings', icon: Package },
      { label: 'My Requests', to: '/app/requests', icon: ListChecks, badgeKey: 'requests' },
      { label: 'Transactions', to: '/app/transactions', icon: ArrowLeftRight },
    ],
  },
  {
    title: 'Account',
    items: [
      { label: 'Sustainability', to: '/app/sustainability', icon: Leaf },
      { label: 'Notifications', to: '/app/notifications', icon: Bell, badgeKey: 'notifications' },
      { label: 'Profile & Settings', to: '/app/settings', icon: Settings },
    ],
  },
];

/** Ordered list used for the mobile bottom bar. */
export const mobilePrimaryNav: NavItem[] = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard, end: true },
  { label: 'Wardrobe', to: '/app/wardrobe', icon: Shirt },
  { label: 'Marketplace', to: '/app/marketplace', icon: ShoppingBag },
  { label: 'Sustainability', to: '/app/sustainability', icon: Leaf },
];

export const mobileSecondaryNav: NavItem[] = navSections
  .flatMap((section) => section.items)
  .filter((item) => !mobilePrimaryNav.some((primary) => primary.to === item.to));
