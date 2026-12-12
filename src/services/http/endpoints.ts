/**
 * Backend path builders.
 *
 * Every REST path used by the services lives here so a route rename in the API
 * is a one-line change on this side too. Paths are relative to
 * `VITE_API_BASE_URL` (which already ends in `/api`).
 */
export const endpoints = {
  auth: {
    providers: '/auth/providers',
    googleStart: '/auth/google/start',
    register: '/auth/register',
    login: '/auth/login',
    logout: '/auth/logout',
    me: '/auth/me',
    changePassword: '/auth/change-password',
  },
  users: {
    me: '/users/me',
    preferences: '/users/me/preferences',
    notifications: '/users/me/notifications',
  },
  wardrobe: {
    list: '/wardrobe',
    create: '/wardrobe',
    detail: (id: string) => `/wardrobe/${id}`,
    wear: (id: string) => `/wardrobe/${id}/wear`,
    repair: (id: string) => `/wardrobe/${id}/repair`,
    donate: (id: string) => `/wardrobe/${id}/donate`,
    analysis: (id: string) => `/wardrobe/${id}/analysis`,
  },
  ai: {
    analyzeClothing: '/ai/analyze-clothing',
    recommendOutfits: '/ai/recommend-outfits',
  },
  outfits: {
    list: '/outfits',
    detail: (id: string) => `/outfits/${id}`,
  },
  marketplace: {
    listings: '/marketplace/listings',
    mine: '/marketplace/listings/mine',
    detail: (id: string) => `/marketplace/listings/${id}`,
    status: (id: string) => `/marketplace/listings/${id}/status`,
    purchase: (id: string) => `/marketplace/listings/${id}/purchase`,
    locations: '/marketplace/locations',
  },
  requests: {
    mine: '/requests',
    create: '/requests',
    status: (id: string) => `/requests/${id}/status`,
    cancel: (id: string) => `/requests/${id}/cancel`,
  },
  transactions: {
    list: '/transactions',
    status: (id: string) => `/transactions/${id}/status`,
  },
  deliveries: {
    list: '/deliveries',
    summary: '/deliveries/summary',
  },
  sustainability: {
    summary: '/sustainability/summary',
    activities: '/sustainability/activities',
    score: '/sustainability/score',
  },
  notifications: {
    list: '/notifications',
    unreadCount: '/notifications/unread-count',
    read: (id: string) => `/notifications/${id}/read`,
    readAll: '/notifications/read-all',
    remove: (id: string) => `/notifications/${id}`,
  },
  uploads: {
    image: '/uploads/image',
  },
} as const;

/** Shape of the paginated listings response. */
export interface PaginatedListings<T> {
  items: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}
