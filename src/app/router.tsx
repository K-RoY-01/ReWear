import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { AppLayout } from '@/components/layout/AppLayout';
import { RequireAuth, RedirectIfAuthed, RequireOnboardingEntry } from './RouteGuards';
import { PageLoader } from '@/components/common/States';
import { ErrorState } from '@/components/common/States';

/* ------------------------------ public pages ------------------------------ */
const LandingPage = lazy(() => import('@/features/landing/LandingPage'));
const HowItWorksPage = lazy(() => import('@/features/landing/HowItWorksPage'));
const FeaturesPage = lazy(() => import('@/features/landing/FeaturesPage'));
const SustainabilityPublicPage = lazy(() => import('@/features/landing/SustainabilityPublicPage'));
const MarketplacePreviewPage = lazy(() => import('@/features/landing/MarketplacePreviewPage'));
const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const SignUpPage = lazy(() => import('@/features/auth/SignUpPage'));
const OnboardingPage = lazy(() => import('@/features/auth/OnboardingPage'));
const NotFoundPage = lazy(() => import('@/features/landing/NotFoundPage'));

/* ------------------------------- app pages -------------------------------- */
const OverviewPage = lazy(() => import('@/features/dashboard/OverviewPage'));
const WardrobePage = lazy(() => import('@/features/wardrobe/WardrobePage'));
const WardrobeItemPage = lazy(() => import('@/features/wardrobe/WardrobeItemPage'));
const AddClothingPage = lazy(() => import('@/features/wardrobe/AddClothingPage'));
const AnalyzerPage = lazy(() => import('@/features/clothing-analysis/AnalyzerPage'));
const AnalyzerResultPage = lazy(() => import('@/features/clothing-analysis/AnalyzerResultPage'));
const OutfitRecommenderPage = lazy(
  () => import('@/features/outfit-recommender/OutfitRecommenderPage'),
);
const OutfitDetailPage = lazy(() => import('@/features/outfit-recommender/OutfitDetailPage'));
const SavedOutfitsPage = lazy(() => import('@/features/outfit-recommender/SavedOutfitsPage'));
const MarketplacePage = lazy(() => import('@/features/marketplace/MarketplacePage'));
const ListingDetailPage = lazy(() => import('@/features/marketplace/ListingDetailPage'));
const CheckoutPage = lazy(() => import('@/features/marketplace/CheckoutPage'));
const CreateListingPage = lazy(() => import('@/features/marketplace/CreateListingPage'));
const EditListingPage = lazy(() => import('@/features/marketplace/EditListingPage'));
const MyListingsPage = lazy(() => import('@/features/marketplace/MyListingsPage'));
const RequestsPage = lazy(() => import('@/features/requests/RequestsPage'));
const TransactionsPage = lazy(() => import('@/features/transactions/TransactionsPage'));
const SustainabilityPage = lazy(() => import('@/features/sustainability/SustainabilityPage'));
const NotificationsPage = lazy(() => import('@/features/notifications/NotificationsPage'));
const SettingsPage = lazy(() => import('@/features/profile/SettingsPage'));

function withSuspense(node: React.ReactNode) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-[50vh] place-items-center">
          <PageLoader />
        </div>
      }
    >
      {node}
    </Suspense>
  );
}

/* `BASE_URL` is `/` locally and `/<repo>/` when deployed to GitHub Pages, so the
   router keeps working under a sub-path without touching any route strings. */
const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <PublicLayout />,
      errorElement: (
        <div className="grid min-h-screen place-items-center bg-cream p-6">
          <ErrorState
            title="This page could not be loaded"
            description="Something interrupted the page. Reload the app to continue."
            onRetry={() => window.location.assign('/')}
          />
        </div>
      ),
      children: [
        { index: true, element: withSuspense(<LandingPage />) },
        { path: 'how-it-works', element: withSuspense(<HowItWorksPage />) },
        { path: 'features', element: withSuspense(<FeaturesPage />) },
        {
          path: 'sustainability',
          element: withSuspense(<SustainabilityPublicPage />),
        },
        {
          path: 'marketplace-preview',
          element: withSuspense(<MarketplacePreviewPage />),
        },
        {
          path: 'login',
          element: withSuspense(
            <RedirectIfAuthed>
              <LoginPage />
            </RedirectIfAuthed>,
          ),
        },
        {
          path: 'signup',
          element: withSuspense(
            <RedirectIfAuthed>
              <SignUpPage />
            </RedirectIfAuthed>,
          ),
        },
        {
          path: 'onboarding',
          element: withSuspense(
            <RequireOnboardingEntry>
              <OnboardingPage />
            </RequireOnboardingEntry>,
          ),
        },
        // Password reset is a dialog on the sign-in page; keep the old URL alive.
        { path: 'forgot-password', element: <Navigate to="/login?reset=1" replace /> },
        { path: '*', element: withSuspense(<NotFoundPage />) },
      ],
    },
    {
      path: '/app',
      element: (
        <RequireAuth>
          <AppLayout />
        </RequireAuth>
      ),
      children: [
        { index: true, element: withSuspense(<OverviewPage />) },
        { path: 'wardrobe', element: withSuspense(<WardrobePage />) },
        /*
         * Common URL guesses get a redirect rather than falling through to
         * `wardrobe/:itemId`, which would try to load an item called "new".
         */
        { path: 'wardrobe/new', element: <Navigate to="/app/wardrobe/add" replace /> },
        { path: 'wardrobe/add', element: withSuspense(<AddClothingPage />) },
        {
          path: 'wardrobe/:itemId',
          element: withSuspense(<WardrobeItemPage />),
        },
        { path: 'analyzer', element: withSuspense(<AnalyzerPage />) },
        {
          path: 'analyzer/result',
          element: withSuspense(<AnalyzerResultPage />),
        },
        { path: 'outfits', element: withSuspense(<OutfitRecommenderPage />) },
        {
          path: 'outfits/:outfitId',
          element: withSuspense(<OutfitDetailPage />),
        },
        { path: 'saved-outfits', element: withSuspense(<SavedOutfitsPage />) },
        { path: 'marketplace', element: withSuspense(<MarketplacePage />) },
        {
          path: 'marketplace/new',
          element: withSuspense(<CreateListingPage />),
        },
        {
          path: 'marketplace/:listingId',
          element: withSuspense(<ListingDetailPage />),
        },
        {
          path: 'checkout/:listingId',
          element: withSuspense(<CheckoutPage />),
        },
        { path: 'listings', element: withSuspense(<MyListingsPage />) },
        {
          path: 'listings/edit/:listingId',
          element: withSuspense(<EditListingPage />),
        },
        { path: 'requests', element: withSuspense(<RequestsPage />) },
        { path: 'transactions', element: withSuspense(<TransactionsPage />) },
        {
          path: 'sustainability',
          element: withSuspense(<SustainabilityPage />),
        },
        { path: 'notifications', element: withSuspense(<NotificationsPage />) },
        { path: 'settings', element: withSuspense(<SettingsPage />) },
        // Profile and settings were merged; keep the old path working.
        { path: 'profile', element: <Navigate to="/app/settings" replace /> },
        { path: '*', element: withSuspense(<NotFoundPage />) },
      ],
    },
    { path: '/home', element: <Navigate to="/" replace /> },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
