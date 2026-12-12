import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  CircleSlash,
  Info,
  MapPin,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { ConfirmDialog } from '@/components/common/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Tabs } from '@/components/common/Tabs';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { transactionService } from '@/services/transaction.service';
import { queryKeys } from '@/lib/query-keys';
import { formatDate, relativeTime } from '@/lib/utils';
import type { CircularTransaction } from '@/types';

const TYPE_LABEL: Record<string, string> = {
  Exchange: 'Exchange',
  Donation: 'Donation',
  'Resale Interest': 'Resale intent',
  'Repair Service': 'Repair',
};

export default function TransactionsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError, info } = useToast();

  const [tab, setTab] = useState('all');
  const [completeTarget, setCompleteTarget] = useState<CircularTransaction | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CircularTransaction | null>(null);

  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => transactionService.list(),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => transactionService.complete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sustainability.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      setCompleteTarget(null);
      success('Transaction completed', 'A circular activity has been recorded in your sustainability log.');
    },
    onError: (error) =>
      toastError('Could not complete the transaction', error instanceof Error ? error.message : 'Try again.'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => transactionService.cancel(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
      setCancelTarget(null);
      info('Transaction cancelled', 'No circular activity was recorded for it.');
    },
    onError: (error) =>
      toastError('Could not cancel the transaction', error instanceof Error ? error.message : 'Try again.'),
  });

  const transactions = transactionsQuery.data ?? [];

  const counts = useMemo(
    () => ({
      all: transactions.length,
      Active: transactions.filter((transaction) => transaction.status === 'Active').length,
      Completed: transactions.filter((transaction) => transaction.status === 'Completed').length,
      Cancelled: transactions.filter((transaction) => transaction.status === 'Cancelled').length,
    }),
    [transactions],
  );

  const visible = tab === 'all' ? transactions : transactions.filter((transaction) => transaction.status === tab);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Transactions' }]}
        title="Transactions"
        description="Active and completed circular transactions: exchanges, donations, resale handovers and repair jobs."
        actions={
          <ButtonLink to="/app/requests" variant="outline">
            My requests
          </ButtonLink>
        }
      >
        <div className="mt-4">
          <Tabs
            items={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'Active', label: 'Active', count: counts.Active },
              { value: 'Completed', label: 'Completed', count: counts.Completed },
              { value: 'Cancelled', label: 'Cancelled', count: counts.Cancelled },
            ]}
            value={tab}
            onChange={setTab}
            ariaLabel="Filter transactions by status"
          />
        </div>
      </PageHeader>

      {transactionsQuery.isLoading ? (
        <SkeletonRows count={3} />
      ) : transactionsQuery.isError ? (
        <ErrorState
          title="Transactions could not be loaded"
          description="There was a problem fetching your transactions."
          onRetry={() => void transactionsQuery.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="h-6 w-6" />}
          title={tab === 'all' ? 'No transactions yet' : `No ${tab.toLowerCase()} transactions`}
          description={
            tab === 'all'
              ? 'A transaction opens when a listing owner accepts a request. Complete it once the handover or repair has actually happened.'
              : 'Try another status tab to see the rest of your transactions.'
          }
          action={
            tab === 'all'
              ? { label: 'Browse the marketplace', to: '/app/marketplace' }
              : { label: 'Show all', onClick: () => setTab('all') }
          }
        />
      ) : (
        <div className="space-y-3">
          {visible.map((transaction) => {
            const isParticipant = Boolean(user && transaction.participantIds.includes(user.id));
            const counterparty =
              transaction.participantNames.find((name) => name !== user?.name) ?? 'another member';

            return (
              <Card key={transaction.id} className="p-3.5 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link to={`/app/marketplace/${transaction.listingId}`} className="shrink-0 focus-ring">
                    <SafeImage
                      src={transaction.listingImage}
                      alt={transaction.listingTitle}
                      wrapperClassName="h-20 w-16 rounded-xl"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={transaction.status} />
                      <Badge tone="neutral">{TYPE_LABEL[transaction.type] ?? transaction.type}</Badge>
                      {transaction.isSeed && <Badge tone="peach">Seeded demo record</Badge>}
                    </div>

                    <Link
                      to={`/app/marketplace/${transaction.listingId}`}
                      className="mt-1.5 block text-[0.9375rem] font-medium hover:text-forest focus-ring"
                    >
                      {transaction.listingTitle}
                    </Link>

                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" aria-hidden />
                        {transaction.participantNames.join(' · ')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" aria-hidden />
                        Started {formatDate(transaction.startedAt)}
                      </span>
                      {transaction.completedAt && (
                        <span className="inline-flex items-center gap-1 text-forest-800">
                          <Check className="h-3 w-3" aria-hidden />
                          Completed {formatDate(transaction.completedAt)}
                        </span>
                      )}
                      {transaction.handoverMethod && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" aria-hidden />
                          {transaction.handoverMethod}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs text-muted">
                      With <span className="font-medium text-ink">{counterparty}</span>
                      {transaction.status === 'Active' && ' · awaiting confirmation that the handover happened'}
                    </p>

                    {transaction.status === 'Active' && isParticipant && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Button size="sm" onClick={() => setCompleteTarget(transaction)}>
                          <Check className="h-3.5 w-3.5" aria-hidden />
                          Mark as completed
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setCancelTarget(transaction)}>
                          <CircleSlash className="h-3.5 w-3.5" aria-hidden />
                          Cancel transaction
                        </Button>
                        <ButtonLink to="/app/requests" size="sm" variant="ghost">
                          View request
                        </ButtonLink>
                      </div>
                    )}

                    {transaction.status === 'Completed' && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-forest-50 px-2.5 py-1.5 text-2xs text-forest-800">
                        <Check className="h-3 w-3" aria-hidden />
                        Recorded in your sustainability activity log on{' '}
                        {formatDate(transaction.completedAt)}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-5 rounded-xl border border-line bg-white p-4">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
          ReWear does not process payments, arrange delivery or verify handovers. A transaction only
          becomes completed when a participant marks it complete, and only then is it counted as a
          circular activity.
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        onConfirm={() => {
          if (completeTarget) completeMutation.mutate(completeTarget.id);
        }}
        loading={completeMutation.isPending}
        tone="primary"
        title="Confirm this transaction is complete"
        description="Only confirm once the exchange, donation, sale or repair has actually taken place. This records a circular activity in your sustainability log."
        confirmLabel="Yes, it is complete"
      >
        {completeTarget && (
          <div className="flex items-center gap-3 rounded-xl border border-line bg-cream p-3">
            <SafeImage
              src={completeTarget.listingImage}
              alt={completeTarget.listingTitle}
              wrapperClassName="h-14 w-12 rounded-lg"
            />
            <div>
              <p className="text-[0.8125rem] font-medium">{completeTarget.listingTitle}</p>
              <p className="text-xs text-muted">
                {TYPE_LABEL[completeTarget.type]} · started {relativeTime(completeTarget.startedAt)}
              </p>
            </div>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget.id);
        }}
        loading={cancelMutation.isPending}
        title="Cancel this transaction?"
        description="The transaction will be closed without recording any circular activity."
        confirmLabel="Cancel transaction"
        cancelLabel="Keep it open"
      />
    </div>
  );
}
