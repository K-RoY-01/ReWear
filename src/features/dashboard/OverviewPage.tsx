import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Heart,
  Leaf,
  ListChecks,
  Package,
  Plus,
  ScanLine,
  Shirt,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { ButtonLink } from '@/components/common/Button';
import { Card, CardHeader, ViewAllLink } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { SkeletonGrid, SkeletonRows, ErrorState, ProgressBar } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { ActivityTimeline } from '@/components/sustainability/SustainabilityMetricCard';
import { MarketplaceMiniCard } from './dashboard-parts';
import { useAuth } from '@/contexts/AuthContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { wardrobeService } from '@/services/wardrobe.service';
import { outfitService } from '@/services/outfit.service';
import { marketplaceService } from '@/services/marketplace.service';
import { requestService } from '@/services/request.service';
import { sustainabilityService } from '@/services/sustainability.service';
import { queryKeys } from '@/lib/query-keys';
import { formatDate, relativeTime } from '@/lib/utils';
import { CIRCULAR_ACTIVITY_TYPES } from '@/types';

const quickActions = [
  {
    label: 'Analyze clothing',
    description: 'Upload a photo for a lifecycle report',
    icon: ScanLine,
    to: '/app/analyzer',
  },
  {
    label: 'Add to wardrobe',
    description: 'Catalogue a garment manually',
    icon: Plus,
    to: '/app/wardrobe/add',
  },
  {
    label: 'Generate an outfit',
    description: 'Style what you already own',
    icon: Sparkles,
    to: '/app/outfits',
  },
  {
    label: 'Explore marketplace',
    description: 'Exchange, donate, repair, resell',
    icon: ShoppingBag,
    to: '/app/marketplace',
  },
];

export default function OverviewPage() {
  const { user } = useAuth();
  const { isDemo } = useDemoMode();
  const firstName = user?.name.split(' ')[0] ?? 'there';

  const wardrobeQuery = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const outfitsQuery = useQuery({
    queryKey: queryKeys.outfits.list,
    queryFn: () => outfitService.listSaved(),
  });

  const listingsQuery = useQuery({
    queryKey: queryKeys.marketplace.list({}),
    queryFn: () => marketplaceService.list({}),
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.requests.mine,
    queryFn: () => requestService.listMine(),
  });

  const sustainabilityQuery = useQuery({
    queryKey: queryKeys.sustainability.summary,
    queryFn: () => sustainabilityService.summary(),
  });

  const activitiesQuery = useQuery({
    queryKey: queryKeys.sustainability.activities,
    queryFn: () => sustainabilityService.listActivities(),
  });

  const wardrobe = wardrobeQuery.data ?? [];
  const outfits = outfitsQuery.data ?? [];
  const listings = listingsQuery.data ?? [];
  const requests = requestsQuery.data;
  const summary = sustainabilityQuery.data;
  const activities = activitiesQuery.data ?? [];

  const circularActions = useMemo(
    () => activities.filter((activity) => CIRCULAR_ACTIVITY_TYPES.includes(activity.type)),
    [activities],
  );

  const thisMonth = useMemo(() => {
    const now = new Date();
    return circularActions.filter((activity) => {
      const date = new Date(activity.date);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    }).length;
  }, [circularActions]);

  const recentActivity = activities.slice(0, 5);
  const pendingRequests = requests?.received.filter((request) => request.status === 'Pending') ?? [];
  const sentPending = requests?.sent.filter((request) => request.status === 'Pending') ?? [];

  const recommendedListings = useMemo(
    () =>
      listings
        .filter((listing) => listing.sellerId !== user?.id)
        .slice(0, 4),
    [listings, user?.id],
  );

  const loading =
    wardrobeQuery.isLoading || outfitsQuery.isLoading || sustainabilityQuery.isLoading;
  const hasError =
    wardrobeQuery.isError || outfitsQuery.isError || sustainabilityQuery.isError;

  const score = summary?.score;
  const nextLevel = score?.level.next;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${firstName}!`}
        description="Make the most of what you already own — here is where your wardrobe stands today."
        actions={
          <>
            <ButtonLink to="/app/wardrobe/add" variant="outline" size="md">
              <Plus className="h-4 w-4" aria-hidden />
              Add item
            </ButtonLink>
            <ButtonLink to="/app/analyzer" size="md">
              <ScanLine className="h-4 w-4" aria-hidden />
              Analyze clothing
            </ButtonLink>
          </>
        }
      >
        {isDemo && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-peach-200 bg-peach-100/50 px-3.5 py-2.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#9A5334]" aria-hidden />
            <p className="text-xs leading-relaxed text-[#8B5B3E]">
              <strong className="font-semibold">Demo workspace.</strong> Sample wardrobe, listings and
              activity are pre-loaded and labelled. Everything you add is saved to this browser only.
            </p>
          </div>
        )}
      </PageHeader>

      {/* ---------------------------------------------------------------- summary */}
      <section aria-label="Workspace summary">
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="surface h-[7.5rem] p-4">
                <div className="skeleton h-full w-full rounded-lg" />
              </div>
            ))}
          </div>
        ) : hasError ? (
          <ErrorState
            compact
            description="We could not load your workspace summary."
            onRetry={() => {
              void wardrobeQuery.refetch();
              void outfitsQuery.refetch();
              void sustainabilityQuery.refetch();
            }}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              icon={Shirt}
              label="Wardrobe items"
              value={wardrobe.length}
              hint={`${wardrobe.filter((item) => item.lifeCycleStatus === 'Needs repair').length} need repair`}
              to="/app/wardrobe"
              tone="sage"
            />
            <SummaryCard
              icon={Heart}
              label="Saved outfits"
              value={outfits.length}
              hint={outfits.length ? `Last saved ${relativeTime(outfits[0]?.savedAt)}` : 'None saved yet'}
              to="/app/saved-outfits"
              tone="peach"
            />
            <SummaryCard
              icon={Package}
              label="Marketplace activity"
              value={(requests?.sent.length ?? 0) + (requests?.received.length ?? 0)}
              hint={`${pendingRequests.length} incoming · ${sentPending.length} outgoing pending`}
              to="/app/requests"
              tone="cream"
            />
            <SummaryCard
              icon={Leaf}
              label="Circular activities"
              value={summary?.totalCircular ?? 0}
              hint={`${thisMonth} logged this month`}
              to="/app/sustainability"
              tone="forest"
            />
          </div>
        )}
      </section>

      {/* ----------------------------------------------------------- quick actions */}
      <section aria-label="Quick actions">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="group surface flex items-center gap-3 p-3.5 transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:border-forest-200 hover:shadow-lift focus-ring"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage text-forest transition-colors group-hover:bg-forest group-hover:text-white" aria-hidden>
                <action.icon className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8125rem] font-medium text-ink">{action.label}</span>
                <span className="block truncate text-2xs text-muted">{action.description}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-light transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-forest" aria-hidden />
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          {/* ------------------------------------------------------- wardrobe preview */}
          <Card>
            <CardHeader
              title="Your wardrobe"
              description={
                wardrobe.length
                  ? `Recently added pieces from your ${wardrobe.length}-item wardrobe`
                  : 'Add a few garments to unlock outfit recommendations'
              }
              icon={<Shirt className="h-4 w-4" />}
              action={<ViewAllLink to="/app/wardrobe" label="Manage wardrobe" />}
            />
            <div className="px-5 pb-5">
              {wardrobeQuery.isLoading ? (
                <SkeletonGrid count={4} className="lg:grid-cols-4 xl:grid-cols-4" />
              ) : wardrobe.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line-strong p-6 text-center">
                  <p className="text-sm text-muted">Your wardrobe is empty.</p>
                  <ButtonLink to="/app/wardrobe/add" size="sm" className="mt-3">
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    Add your first item
                  </ButtonLink>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {wardrobe.slice(0, 4).map((item) => (
                    <Link
                      key={item.id}
                      to={`/app/wardrobe/${item.id}`}
                      className="group overflow-hidden rounded-xl border border-line bg-white transition-all hover:border-forest-200 hover:shadow-soft focus-ring"
                    >
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.name}
                        wrapperClassName="aspect-[4/5] w-full"
                        className="transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <div className="p-2">
                        <p className="truncate text-2xs font-medium text-ink">{item.name}</p>
                        <p className="truncate text-[0.625rem] text-muted">{item.category}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* --------------------------------------------------------- recent activity */}
          <Card>
            <CardHeader
              title="Recent activity"
              description="Every record below came from your own actions or the labelled demo seed"
              icon={<CalendarDays className="h-4 w-4" />}
              action={<ViewAllLink to="/app/sustainability" label="Full history" />}
            />
            <div className="px-5 pb-5">
              {activitiesQuery.isLoading ? (
                <SkeletonRows count={4} />
              ) : recentActivity.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line-strong p-6 text-center text-sm text-muted">
                  No activity recorded yet. Analyse a garment or save an outfit to get started.
                </p>
              ) : (
                <ActivityTimeline
                  items={recentActivity.map((activity) => ({
                    id: activity.id,
                    type: activity.type,
                    itemName: activity.itemName,
                    date: activity.date,
                    status: activity.status,
                    details: activity.details,
                    timestampLabel: relativeTime(activity.date),
                    origin: activity.origin,
                  }))}
                />
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          {/* ----------------------------------------------------------- sustainability */}
          <Card>
            <CardHeader
              title="Sustainability progress"
              description="Rule-based activity score"
              icon={<Leaf className="h-4 w-4" />}
              action={<ViewAllLink to="/app/sustainability" label="Details" />}
            />
            <div className="px-5 pb-5">
              {sustainabilityQuery.isLoading || !summary || !score ? (
                <div className="skeleton h-40 w-full rounded-xl" />
              ) : (
                <>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="font-serif text-[2.5rem] leading-none text-forest">{score.score}</p>
                      <p className="mt-1 text-xs text-muted">
                        {score.level.name}
                        {nextLevel ? ` · ${nextLevel.threshold - score.score} points to ${nextLevel.name}` : ' · top level'}
                      </p>
                    </div>
                    <Badge tone="sage">
                      <TrendingUp className="h-3 w-3" aria-hidden />
                      {thisMonth} this month
                    </Badge>
                  </div>

                  <ProgressBar
                    className="mt-4"
                    value={score.score}
                    max={nextLevel?.threshold ?? score.maxScore}
                    label="Progress toward the next level"
                  />

                  <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
                    {[
                      { label: 'Repairs', value: summary.repaired },
                      { label: 'Donated', value: summary.donated },
                      { label: 'Exchanges', value: summary.exchanges },
                    ].map((stat) => (
                      <div key={stat.label}>
                        <dd className="font-serif text-lg leading-none tabular-nums">{stat.value}</dd>
                        <dt className="mt-0.5 text-2xs text-muted">{stat.label}</dt>
                      </div>
                    ))}
                  </dl>

                  <p className="mt-3 rounded-lg bg-cream px-2.5 py-2 text-2xs leading-relaxed text-muted">
                    An application activity metric, not a certified environmental measurement.
                  </p>
                </>
              )}
            </div>
          </Card>

          {/* -------------------------------------------------------------- requests */}
          <Card>
            <CardHeader
              title="Requests needing you"
              description={
                pendingRequests.length
                  ? `${pendingRequests.length} incoming request${pendingRequests.length === 1 ? '' : 's'} to review`
                  : 'No incoming requests right now'
              }
              icon={<ListChecks className="h-4 w-4" />}
              action={<ViewAllLink to="/app/requests" label="All requests" />}
            />
            <div className="px-5 pb-5">
              {requestsQuery.isLoading ? (
                <SkeletonRows count={2} />
              ) : pendingRequests.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line-strong p-4 text-center text-[0.8125rem] text-muted">
                  You have no pending incoming requests.{' '}
                  <Link to="/app/marketplace" className="font-medium text-forest hover:underline">
                    Browse the marketplace
                  </Link>
                  .
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {pendingRequests.slice(0, 3).map((request) => (
                    <li key={request.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                      <SafeImage
                        src={request.listingImage}
                        alt={request.listingTitle}
                        wrapperClassName="h-11 w-9 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.8125rem] font-medium">{request.listingTitle}</p>
                        <p className="truncate text-2xs text-muted">
                          {request.type} from {request.requesterName}
                        </p>
                      </div>
                      <Link
                        to="/app/requests"
                        className="shrink-0 rounded-full border border-line-strong px-2.5 py-1 text-2xs font-medium text-forest transition-colors hover:bg-forest-50 focus-ring"
                      >
                        Review
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ------------------------------------------------- marketplace recommendations */}
      <Card>
        <CardHeader
          title="Marketplace picks near you"
          description="Recently listed circular items from other members"
          icon={<ShoppingBag className="h-4 w-4" />}
          action={<ViewAllLink to="/app/marketplace" label="Explore marketplace" />}
        />
        <div className="px-5 pb-5">
          {listingsQuery.isLoading ? (
            <SkeletonGrid count={4} className="lg:grid-cols-4 xl:grid-cols-4" />
          ) : recommendedListings.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line-strong p-6 text-center text-sm text-muted">
              No listings from other members yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {recommendedListings.map((listing) => (
                <MarketplaceMiniCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-forest-200 bg-forest-50 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-forest" aria-hidden />
          <div>
            <p className="text-[0.9375rem] font-medium text-ink">Want the full picture?</p>
            <p className="text-[0.8125rem] text-muted">
              Charts, score rules, achievements and your complete activity history live on the
              sustainability page.
            </p>
          </div>
        </div>
        <ButtonLink to="/app/sustainability" variant="outline" size="md" className="shrink-0">
          Open sustainability
          <ArrowRight className="h-4 w-4" aria-hidden />
        </ButtonLink>
      </div>

      <p className="text-center text-2xs text-muted-light">
        Data shown as of {formatDate(new Date().toISOString(), { day: 'numeric', month: 'long', year: 'numeric' })}
      </p>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
  to,
  tone,
}: {
  icon: typeof Shirt;
  label: string;
  value: number;
  hint: string;
  to: string;
  tone: 'sage' | 'peach' | 'cream' | 'forest';
}) {
  const tones = {
    sage: 'bg-sage text-forest',
    peach: 'bg-peach-100 text-[#9A5334]',
    cream: 'bg-cream-deep text-ink-soft',
    forest: 'bg-forest text-white',
  };
  return (
    <Link
      to={to}
      className="group surface flex flex-col gap-2 p-4 transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:border-forest-200 hover:shadow-lift focus-ring"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[0.8125rem] font-medium text-muted">{label}</p>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${tones[tone]}`} aria-hidden>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="font-serif text-[1.875rem] leading-none tabular-nums text-ink">{value}</p>
      <p className="text-2xs leading-snug text-muted">{hint}</p>
    </Link>
  );
}

