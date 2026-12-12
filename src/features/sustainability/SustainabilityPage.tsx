import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Heart,
  Info,
  Leaf,
  Lock,
  Recycle,
  RefreshCw,
  Scissors,
  Shirt,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { EmptyState, ErrorState, ProgressBar, SkeletonRows } from '@/components/common/States';
import {
  ActivityTimeline,
  SustainabilityMetricCard,
} from '@/components/sustainability/SustainabilityMetricCard';
import {
  ChartCard,
  ChartTooltip,
  CHART_COLORS,
  activityColor,
} from '@/components/sustainability/ChartCard';
import { Tabs } from '@/components/common/Tabs';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { sustainabilityService, methodologyReferences } from '@/services/sustainability.service';
import { SCORE_RULES, SCORE_LEVELS } from '@/services/demo/sustainability-engine';
import { queryKeys } from '@/lib/query-keys';
import { progressBetweenLevels } from '@/lib/score-progress';
import { cumulativeSeries } from '@/lib/sustainability-series';
import { formatDate, relativeTime } from '@/lib/utils';

export default function SustainabilityPage() {
  const { isDemo } = useDemoMode();
  const [tab, setTab] = useState('overview');

  const summaryQuery = useQuery({
    queryKey: queryKeys.sustainability.summary,
    queryFn: () => sustainabilityService.summary(),
  });

  const activitiesQuery = useQuery({
    queryKey: queryKeys.sustainability.activities,
    queryFn: () => sustainabilityService.listActivities(),
  });

  const wardrobeQuery = useQuery({
    queryKey: ['wardrobe', 'list', {}],
    queryFn: async () => {
      const { wardrobeService } = await import('@/services/wardrobe.service');
      return wardrobeService.list({});
    },
  });

  const summary = summaryQuery.data;
  const activities = activitiesQuery.data ?? [];
  const wardrobe = wardrobeQuery.data ?? [];

  const usageData = useMemo(() => {
    const buckets = [
      { label: 'Never worn', test: (count: number) => count === 0 },
      { label: '1–5 wears', test: (count: number) => count >= 1 && count <= 5 },
      { label: '6–20 wears', test: (count: number) => count >= 6 && count <= 20 },
      { label: '20+ wears', test: (count: number) => count > 20 },
    ];
    return buckets.map((bucket) => ({
      label: bucket.label,
      items: wardrobe.filter((item) => bucket.test(item.wearCount)).length,
    }));
  }, [wardrobe]);

  const seededCount = activities.filter((activity) => activity.origin === 'seeded demo').length;

  if (summaryQuery.isLoading) {
    return (
      <div>
        <PageHeader
          breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Sustainability' }]}
          title="Your Small Actions Create a Better Future"
          description="Loading your circular fashion activity…"
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Card key={index} className="h-32 p-4">
              <div className="skeleton h-full w-full rounded-lg" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (summaryQuery.isError || !summary) {
    return (
      <ErrorState
        title="Sustainability data could not be loaded"
        description="There was a problem building your activity summary."
        onRetry={() => void summaryQuery.refetch()}
      />
    );
  }

  const { score } = summary;
  const nextLevel = score.level.next;
  /*
   * The bar is labelled "<current level> … <next level>", so it must measure the distance between
   * those two thresholds. It used to be `score / nextLevel.threshold`, which is progress from zero:
   * at 57 points with tiers Sprout (40) → Cultivator (90) it drew 63% instead of 34%, and every
   * level below Guardian inflated the same way.
   */
  // The bar runs from this level's threshold to the next one — see src/lib/score-progress.ts.
  // Measured from zero instead, 57 points drew 63% of a bar that should be 34% full.
  const progressToNext = progressBetweenLevels(score.score, score.level, nextLevel);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Sustainability' }]}
        eyebrow="SDG 12 · Responsible consumption"
        title="Your Small Actions Create a Better Future"
        description="A transparent record of the circular actions you have logged in ReWear — with the scoring rules published below."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              void summaryQuery.refetch();
              void activitiesQuery.refetch();
            }}
            loading={summaryQuery.isFetching}
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Refresh
          </Button>
        }
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone="sage" size="md">
            <Leaf className="h-3 w-3" aria-hidden />
            {summary.totalCircular} circular actions recorded
          </Badge>
          <Badge tone="neutral" size="md">
            {score.level.name} level
          </Badge>
          {isDemo && seededCount > 0 && (
            <Badge tone="peach" size="md">
              {seededCount} seeded demo record{seededCount === 1 ? '' : 's'}
            </Badge>
          )}
        </div>
      </PageHeader>

      <div className="mb-5">
        <Tabs
          items={[
            { value: 'overview', label: 'Overview' },
            { value: 'score', label: 'Score & rules' },
            { value: 'achievements', label: 'Achievements', count: summary.achievements.filter((a) => a.unlocked).length },
            { value: 'history', label: 'Activity history', count: activities.length },
            { value: 'method', label: 'Methodology' },
          ]}
          value={tab}
          onChange={setTab}
          ariaLabel="Sustainability sections"
        />
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          <section aria-label="Circular activity summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SustainabilityMetricCard
              label="Items reused"
              value={summary.reused}
              icon={<Shirt className="h-4 w-4" />}
              hint="Wear events logged on existing garments"
              tone="forest"
            />
            <SustainabilityMetricCard
              label="Items repaired"
              value={summary.repaired}
              icon={<Scissors className="h-4 w-4" />}
              hint="Repairs you confirmed as completed"
              tone="sage"
            />
            <SustainabilityMetricCard
              label="Items donated"
              value={summary.donated}
              icon={<Heart className="h-4 w-4" />}
              hint="Donations handed over and confirmed"
              tone="sky"
            />
            <SustainabilityMetricCard
              label="Exchanges completed"
              value={summary.exchanges}
              icon={<RefreshCw className="h-4 w-4" />}
              hint="Two-way swaps recorded as complete"
              tone="peach"
            />
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
            <ChartCard
              title="Monthly circular activity"
              description="Circular actions recorded per month over the last six months"
              height={280}
              footer="Counts are derived from your activity records. Months with no activity show zero rather than an estimate."
            >
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={summary.monthly} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_COLORS.line} vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#737B75' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#737B75' }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <RechartsTooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(40,92,67,0.05)' }} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                  />
                  <Bar
                    dataKey="circular"
                    name="Circular actions"
                    fill={CHART_COLORS.forest}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={34}
                  />
                  <Bar
                    dataKey="outfits"
                    name="Outfits saved"
                    fill={CHART_COLORS.peach}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={34}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Activity by type"
              description="How your circular actions break down"
              height={280}
              footer="Only activity types you have actually recorded appear here."
            >
              {summary.distribution.length === 0 ? (
                <div className="grid h-full place-items-center">
                  <p className="text-[0.8125rem] text-muted">No circular activity recorded yet.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={summary.distribution}
                      dataKey="value"
                      nameKey="type"
                      innerRadius={54}
                      outerRadius={86}
                      paddingAngle={2}
                      strokeWidth={1}
                      stroke="#fff"
                    >
                      {summary.distribution.map((entry, index) => (
                        <Cell key={entry.type} fill={activityColor(entry.type, index)} />
                      ))}
                    </Pie>
                    <RechartsTooltip content={<ChartTooltip />} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: 10, lineHeight: '1.5' }}
                      /* With 9 reuses against 1 repair the small slices are invisible on the ring;
                         the legend carries the counts so the breakdown is still readable. */
                      formatter={(value: string) => {
                        const total = summary.distribution.reduce((sum, row) => sum + row.value, 0);
                        const row = summary.distribution.find((entry) => entry.type === value);
                        const share = row && total ? Math.round((row.value / total) * 100) : 0;
                        return `${value} · ${row?.value ?? 0} (${share}%)`;
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <ChartCard
              title="Wardrobe usage distribution"
              description="How often your catalogued garments have been worn"
              height={240}
              footer="Based on wear events you have logged. Items without recorded wears appear in the first bucket."
            >
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={usageData} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_COLORS.line} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#737B75' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={86}
                    tick={{ fontSize: 11, fill: '#737B75' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <RechartsTooltip content={<ChartTooltip suffix=" items" />} cursor={{ fill: 'rgba(40,92,67,0.05)' }} />
                  <Bar dataKey="items" name="Items" fill={CHART_COLORS.forestLight} radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Score progress"
              description={`${score.score} points · ${score.level.name}`}
              height={240}
              footer={nextLevel ? `${nextLevel.threshold - score.score} more points to reach ${nextLevel.name}.` : 'You have reached the top level.'}
            >
              <div className="flex h-[240px] flex-col justify-center px-2">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="font-serif text-[2.75rem] leading-none text-forest">{score.score}</p>
                    <p className="mt-1 text-xs text-muted">of {score.maxScore} possible points</p>
                  </div>
                  <Badge tone="sage" size="md">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden />
                    {score.level.name}
                  </Badge>
                </div>

                <ProgressBar
                  className="mt-5"
                  value={progressToNext}
                  label="Progress toward the next level"
                />
                <div className="mt-2 flex justify-between text-2xs text-muted">
                  <span>{score.level.name}</span>
                  <span>{nextLevel ? nextLevel.name : 'Max level'}</span>
                </div>

                <ol className="mt-5 space-y-1.5">
                  {SCORE_LEVELS.map((level, index) => (
                    <li key={level.name} className="flex items-center justify-between text-xs">
                      <span className={index <= score.level.index ? 'font-medium text-ink' : 'text-muted'}>
                        {level.name}
                      </span>
                      <span className="tabular-nums text-muted">{level.threshold}+ pts</span>
                    </li>
                  ))}
                </ol>
              </div>
            </ChartCard>
          </div>

          <ChartCard
            title="Progress over time"
            description="Circular actions, saved outfits and analyses, added up over six months"
            height={220}
            footer="A running total: each point is that month’s activity plus every month before it."
          >
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart
                data={cumulativeSeries(summary.monthly)}
                margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_COLORS.forest} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={CHART_COLORS.forest} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={CHART_COLORS.line} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737B75' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#737B75' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <RechartsTooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Cumulative actions"
                  stroke={CHART_COLORS.forest}
                  strokeWidth={2}
                  fill="url(#progressFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
              <span>
                <strong className="text-ink">What these numbers are:</strong> counts of actions you
                recorded in ReWear. They are not an environmental measurement, and ReWear does not
                convert them into CO₂ or water savings —{' '}
                <button
                  type="button"
                  onClick={() => setTab('method')}
                  className="font-medium text-forest underline-offset-2 hover:underline"
                >
                  see the methodology
                </button>
                .
              </span>
            </p>
          </div>
        </div>
      )}

      {tab === 'score' && (
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow mb-1.5">Current score</p>
                <p className="font-serif text-5xl leading-none text-forest">{score.score}</p>
                <p className="mt-2 text-[0.8125rem] text-muted">
                  {score.level.name} level · {score.maxScore} points available across all rules
                </p>
              </div>
              <div className="min-w-[12rem]">
                <ProgressBar value={progressToNext} label="Progress to next level" />
                <p className="mt-1.5 text-2xs text-muted">
                  {nextLevel
                    ? `${nextLevel.threshold - score.score} points to ${nextLevel.name}`
                    : 'Top level reached'}
                </p>
              </div>
            </div>
            <p className="mt-4 rounded-xl bg-cream p-3 text-xs leading-relaxed text-muted">
              {score.disclaimer}
            </p>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-line p-4">
              <h2 className="font-serif text-[1.0625rem]">How points are awarded</h2>
              <p className="mt-0.5 text-xs text-muted">
                Every rule below is applied to your own activity records. Caps prevent any single
                behaviour from dominating the score.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-line bg-cream/60 text-2xs uppercase tracking-[0.1em] text-muted-light">
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Activity
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Points
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Cap
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Your points
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SCORE_RULES.map((rule) => {
                    const earned = score.breakdown.find((row) => row.label === rule.type);
                    return (
                      <tr key={rule.type} className="border-b border-line last:border-0">
                        <td className="px-4 py-2.5 font-medium text-ink">{rule.type}</td>
                        <td className="px-4 py-2.5 tabular-nums text-muted">{rule.points} / action</td>
                        <td className="px-4 py-2.5 tabular-nums text-muted">{rule.cap}</td>
                        <td className="px-4 py-2.5">
                          {earned ? (
                            <Badge tone={earned.points > 0 ? 'success' : 'neutral'}>{earned.points}</Badge>
                          ) : (
                            <span className="text-muted">0</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-line bg-cream/60 px-4 py-3">
              <p className="text-2xs leading-relaxed text-muted">
                Achievements and score levels are computed from the same records — nothing is awarded
                for display purposes only.
              </p>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="mb-2.5 font-serif text-[1.0625rem]">Your contributing activities</h2>
            {score.breakdown.filter((row) => row.points > 0).length === 0 ? (
              <p className="text-[0.8125rem] text-muted">
                No points earned yet. Log a wear, complete a repair or save an outfit to start.
              </p>
            ) : (
              <ul className="space-y-2">
                {score.breakdown
                  .filter((row) => row.points > 0)
                  .map((row) => (
                    <li key={row.label} className="flex items-start justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0">
                      <div>
                        <p className="text-[0.8125rem] font-medium text-ink">{row.label}</p>
                        <p className="text-2xs text-muted">{row.detail}</p>
                      </div>
                      <Badge tone="sage">+{row.points}</Badge>
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'achievements' && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {summary.achievements.map((achievement) => (
            <Card key={achievement.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`grid h-10 w-10 place-items-center rounded-xl ${
                    achievement.unlocked ? 'bg-forest text-white' : 'bg-cream-deep text-muted'
                  }`}
                  aria-hidden
                >
                  {achievement.unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                </span>
                <Badge tone={achievement.unlocked ? 'success' : 'neutral'}>
                  {achievement.unlocked ? 'Unlocked' : 'In progress'}
                </Badge>
              </div>
              <h3 className="mt-3 font-serif text-[1.0625rem] leading-snug">{achievement.title}</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-muted">{achievement.description}</p>
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-2xs text-muted">
                  <span>
                    {achievement.progress} / {achievement.target} {achievement.requirement.label}
                  </span>
                  {achievement.unlockedAt && <span>{formatDate(achievement.unlockedAt)}</span>}
                </div>
                <ProgressBar
                  value={achievement.progress}
                  max={achievement.target}
                  label={`${achievement.title} progress`}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'history' && (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-[1.0625rem]">Activity history</h2>
              <Badge tone="neutral">{activities.length} records</Badge>
            </div>
            {activitiesQuery.isLoading ? (
              <SkeletonRows count={5} />
            ) : activities.length === 0 ? (
              <EmptyState
                compact
                icon={<Leaf className="h-5 w-5" />}
                title="No activity recorded"
                description="Log a wear, save an outfit or complete a repair to build your history."
                action={{ label: 'Open my wardrobe', to: '/app/wardrobe' }}
              />
            ) : (
              <ActivityTimeline
                items={activities.map((activity) => ({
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
          </Card>

          <div className="space-y-4">
            <Card className="p-4">
              <h2 className="mb-2.5 font-serif text-[1.0625rem]">History summary</h2>
              <dl className="space-y-2 text-[0.8125rem]">
                {[
                  ['Total records', activities.length],
                  ['User-recorded', activities.filter((a) => a.origin === 'user activity').length],
                  ['Seeded demo', activities.filter((a) => a.origin === 'seeded demo').length],
                  ['Completed', activities.filter((a) => a.status === 'Completed').length],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex justify-between border-b border-line pb-2 last:border-0 last:pb-0">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-medium tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card className="p-4">
              <p className="flex items-start gap-2 text-2xs leading-relaxed text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                Records marked <Badge tone="peach">Seeded demo</Badge> came with the sample workspace.
                Everything else was created by your own actions.
              </p>
            </Card>
          </div>
        </div>
      )}

      {tab === 'method' && (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage text-forest" aria-hidden>
                <BookOpen className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-serif text-xl">Our measurement policy</h2>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-muted">
                  ReWear reports what you did, not what it might have saved. We only publish
                  environmental estimates where a documented, defensible method exists — and we do not
                  have one that can convert a repair or a re-wear into a verified CO₂ or water saving
                  for an individual garment.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { icon: CheckCircle2, title: 'Reported', body: 'Activity counts, dates and statuses from your own records.' },
                { icon: Info, title: 'Referenced', body: 'Third-party research, cited with its scope and limits.' },
                { icon: Lock, title: 'Withheld', body: 'Per-item CO₂, water and waste savings — no defensible basis.' },
              ].map((item) => (
                <div key={item.title} className="rounded-xl border border-line bg-cream/60 p-3">
                  <item.icon className="h-4 w-4 text-forest" aria-hidden />
                  <p className="mt-1.5 text-[0.8125rem] font-medium">{item.title}</p>
                  <p className="mt-0.5 text-2xs leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-serif text-xl">Why we do not show CO₂ savings</h2>
            <p className="mt-1.5 text-[0.875rem] leading-relaxed text-muted">
              Converting an action into an emissions figure requires knowing the garment's fibre,
              weight, country of manufacture, transport mode, replacement behaviour and care routine.
              ReWear does not collect enough of that data to make the number honest, so we show activity
              counts instead. If a documented factor set becomes available, it will be added here with
              its source and uncertainty range.
            </p>
          </Card>

          <div className="space-y-3">
            <h2 className="font-serif text-xl">Sources we reference</h2>
            {methodologyReferences.map((reference) => (
              <Card key={reference.id} className="p-4 sm:p-5">
                <p className="font-serif text-lg leading-snug">“{reference.claim}”</p>
                <p className="mt-1.5 text-[0.8125rem] font-medium text-forest-800">{reference.source}</p>
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted">{reference.note}</p>
                <a
                  href={reference.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-2.5 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-forest hover:text-forest-800 focus-ring"
                >
                  Read the source
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <h2 className="font-serif text-xl">SDG alignment</h2>
            <ul className="mt-3 space-y-3">
              {[
                { tag: 'SDG 12', text: 'Primary focus — reducing new clothing purchases by making reuse, repair and exchange the easier path.', icon: Leaf },
                { tag: 'SDG 13', text: 'Secondary focus — keeping garments in use avoids the emissions of replacements; we reference research rather than calculate savings.', icon: Recycle },
                { tag: 'SDG 8', text: 'Secondary focus — repair and upcycling listings give local menders a place to advertise their work.', icon: Sparkles },
              ].map((item) => (
                <li key={item.tag} className="flex gap-2.5">
                  <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden />
                  <p className="text-[0.8125rem] leading-relaxed text-ink-soft">
                    <strong className="font-semibold">{item.tag}:</strong> {item.text}
                  </p>
                </li>
              ))}
            </ul>
            <ButtonLink to="/sustainability" variant="outline" size="sm" className="mt-4">
              Public sustainability page
            </ButtonLink>
          </Card>
        </div>
      )}

      <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-forest-200 bg-forest-50 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5">
          <Award className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden />
          <p className="text-[0.8125rem] leading-relaxed text-ink-soft">
            Want to add an action that happened offline? Log a re-wear or repair directly from the
            garment's page in your wardrobe.
          </p>
        </div>
        <ButtonLink to="/app/wardrobe" variant="outline" size="md" className="shrink-0">
          Open wardrobe
        </ButtonLink>
      </div>
    </div>
  );
}
