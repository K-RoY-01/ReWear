import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  CircleSlash,
  Info,
  MapPin,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge, DeliveryBadge, StatusBadge } from '@/components/common/Badge';
import { ConfirmDialog, Modal } from '@/components/common/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Field, Input, Textarea } from '@/components/forms/Field';
import { Tabs } from '@/components/common/Tabs';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { transactionService } from '@/services/transaction.service';
import { queryKeys } from '@/lib/query-keys';
import { deliveryService } from '@/services/delivery.service';
import { deliverySchema, type DeliveryValues } from '@/lib/validation';
import { formatCurrency, formatDate, relativeTime } from '@/lib/utils';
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
  const [addressTarget, setAddressTarget] = useState<CircularTransaction | null>(null);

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
      // An exchange moves garments between wardrobes, so both lists are now stale.
      void queryClient.invalidateQueries({ queryKey: queryKeys.wardrobe.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      setCompleteTarget(null);
      success(
        'Transaction completed',
        'The handover is recorded. Any exchanged garments have moved between wardrobes.',
      );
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

  const dispatchMutation = useMutation({
    mutationFn: (id: string) => transactionService.dispatch(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      success('Marked as dispatched', 'The buyer confirms receipt, and that is what closes the sale.');
    },
    onError: (error) =>
      toastError(
        'Could not mark the order dispatched',
        error instanceof Error ? error.message : 'Try again.',
      ),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DeliveryValues>({
    resolver: zodResolver(deliverySchema),
    defaultValues: {
      recipientName: user?.name ?? '',
      phone: '',
      addressLine1: '',
      addressLine2: '',
      city: 'Dhaka',
      postcode: '',
      landmark: '',
      instructions: '',
    },
  });

  /*
   * A seller can accept a resale request without any address, so the buyer still has to say where the
   * item goes. Without this step the sale could never be closed — the courier would have nowhere to go.
   */
  const addressMutation = useMutation({
    mutationFn: (values: DeliveryValues) => {
      if (!addressTarget) throw new Error('No order selected.');
      return deliveryService.bookForTransaction(addressTarget, values);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.deliveries.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      setAddressTarget(null);
      reset();
      success('Delivery booked', 'The seller has your address and will send it cash on delivery.');
    },
    onError: (error) =>
      toastError(
        'Could not book the delivery',
        error instanceof Error ? error.message : 'Try again.',
      ),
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
              ? 'Accepting a request only opens a transaction — nothing moves until it is marked complete. Complete it once the handover or repair has actually happened.'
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
                      {transaction.delivery && <DeliveryBadge state={transaction.delivery.status} />}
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

                    {transaction.type === 'Resale Interest' && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-2xs leading-relaxed text-muted">
                        <Wallet className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                        {transaction.delivery
                          ? transaction.delivery.status === 'Delivered'
                            ? `${formatCurrency(transaction.delivery.amount, transaction.delivery.currency)} collected on delivery`
                            : transaction.delivery.status === 'Cancelled'
                              ? 'Delivery cancelled — no cash is due'
                              : `Cash on delivery: ${formatCurrency(transaction.delivery.amount, transaction.delivery.currency)} due when it arrives`
                          : 'No delivery booked yet — the buyer gives an address before it ships.'}
                      </p>
                    )}

                    {transaction.delivery && transaction.delivery.status !== 'Cancelled' && (
                      <div className="mt-2 rounded-xl border border-line bg-cream p-2.5">
                        <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-muted">
                          <Truck className="h-3 w-3" aria-hidden /> Delivery address
                        </p>
                        <p className="mt-1 text-[0.8125rem] font-medium">
                          {transaction.delivery.recipientName} · {transaction.delivery.phone}
                        </p>
                        <p className="text-[0.8125rem] leading-relaxed text-ink-soft">
                          {transaction.delivery.addressLine1}
                          {transaction.delivery.addressLine2
                            ? `, ${transaction.delivery.addressLine2}`
                            : ''}
                          , {transaction.delivery.city}
                          {transaction.delivery.postcode ? ` ${transaction.delivery.postcode}` : ''}
                          {transaction.delivery.landmark
                            ? ` · near ${transaction.delivery.landmark}`
                            : ''}
                        </p>
                        {transaction.delivery.instructions && (
                          <p className="mt-1 text-2xs text-muted">
                            Note: {transaction.delivery.instructions}
                          </p>
                        )}
                      </div>
                    )}

                    {transaction.status === 'Active' && isParticipant && (() => {
                      /*
                       * A sale is the only handover a courier carries, and it takes both people: the
                       * seller sends it, the buyer confirms it arrived. Showing either action to the
                       * other person is what let one side close a sale nobody had received.
                       */
                      const isSale = transaction.type === 'Resale Interest';
                      const isSeller = transaction.ownerId === user?.id;
                      const deliveryState = transaction.delivery?.status;
                      const canAddAddress = isSale && !isSeller && !deliveryState;
                      const canDispatch = isSale && isSeller && deliveryState === 'Due';
                      const canConfirmReceipt = isSale && !isSeller && deliveryState === 'Dispatched';
                      const canCompleteOffline = !isSale;
                      const waitingOn =
                        isSale && !canAddAddress && !canDispatch && !canConfirmReceipt
                          ? isSeller
                            ? 'Waiting for the buyer to confirm receipt.'
                            : 'Waiting for the seller to mark the order dispatched.'
                          : null;

                      return (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {canAddAddress && (
                            <Button size="sm" onClick={() => setAddressTarget(transaction)}>
                              <Truck className="h-3.5 w-3.5" aria-hidden />
                              Add delivery address
                            </Button>
                          )}
                          {canDispatch && (
                            <Button size="sm" onClick={() => dispatchMutation.mutate(transaction.id)}>
                              <Truck className="h-3.5 w-3.5" aria-hidden />
                              Mark dispatched
                            </Button>
                          )}
                          {(canConfirmReceipt || canCompleteOffline) && (
                            <Button size="sm" onClick={() => setCompleteTarget(transaction)}>
                              <Check className="h-3.5 w-3.5" aria-hidden />
                              {canConfirmReceipt ? 'Confirm receipt' : 'Mark as completed'}
                            </Button>
                          )}
                          {(canCompleteOffline || canConfirmReceipt) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setCancelTarget(transaction)}
                            >
                              <CircleSlash className="h-3.5 w-3.5" aria-hidden />
                              {canConfirmReceipt ? 'Decline and return it' : 'Cancel transaction'}
                            </Button>
                          )}
                          {waitingOn && (
                            <span className="text-2xs text-muted">{waitingOn}</span>
                          )}
                          <ButtonLink to="/app/requests" size="sm" variant="ghost">
                            View request
                          </ButtonLink>
                        </div>
                      );
                    })()}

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
          ReWear takes no payment and arranges no courier: a sale is paid in cash on delivery, and
          the money changes hands between the two of you. What the app does record is the order — the
          exact address, the amount due, and whether it actually arrived. A sale cannot be closed
          before a delivery is booked, and a transaction only counts as a circular activity once it
          is completed.
        </p>
      </div>

      <Modal
        open={Boolean(addressTarget)}
        onClose={() => setAddressTarget(null)}
        title="Where should this go?"
        description="The seller sees exactly this address. Cash is collected when it arrives."
        dismissible={!addressMutation.isPending}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setAddressTarget(null)}
              disabled={addressMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit((values) => addressMutation.mutate(values))}
              loading={addressMutation.isPending}
              loadingLabel="Booking…"
            >
              Save address
            </Button>
          </>
        }
      >
        {addressTarget && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-cream p-3">
              <div className="min-w-0">
                <p className="truncate text-[0.8125rem] font-medium">{addressTarget.listingTitle}</p>
                <p className="text-2xs text-muted">Cash on delivery to {addressTarget.participantNames[0]}</p>
              </div>
              <p className="shrink-0 font-serif text-lg">
                {formatCurrency(addressTarget.delivery?.amount, 'BDT') ?? 'Set by the listing'}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Recipient name" htmlFor="addr-name" required error={errors.recipientName?.message}>
                <Input
                  id="addr-name"
                  invalid={Boolean(errors.recipientName)}
                  {...register('recipientName')}
                />
              </Field>
              <Field label="Phone number" htmlFor="addr-phone" required error={errors.phone?.message}>
                <Input
                  id="addr-phone"
                  inputMode="tel"
                  placeholder="01XXXXXXXXX"
                  invalid={Boolean(errors.phone)}
                  {...register('phone')}
                />
              </Field>
              <Field
                label="Address line 1"
                htmlFor="addr-line1"
                required
                error={errors.addressLine1?.message}
                hint="House / flat number, road, area."
                className="sm:col-span-2"
              >
                <Input
                  id="addr-line1"
                  placeholder="Flat 5B, House 27, Road 11, Banani"
                  invalid={Boolean(errors.addressLine1)}
                  {...register('addressLine1')}
                />
              </Field>
              <Field label="City" htmlFor="addr-city" required error={errors.city?.message}>
                <Input id="addr-city" placeholder="Dhaka" invalid={Boolean(errors.city)} {...register('city')} />
              </Field>
              <Field
                label="Landmark"
                htmlFor="addr-landmark"
                optionalLabel="optional"
                error={errors.landmark?.message}
              >
                <Input id="addr-landmark" placeholder="Opposite Kemal Ataturk Avenue" {...register('landmark')} />
              </Field>
              <Field
                label="Delivery instructions"
                htmlFor="addr-instructions"
                optionalLabel="optional"
                error={errors.instructions?.message}
                className="sm:col-span-2"
              >
                <Textarea
                  id="addr-instructions"
                  rows={2}
                  placeholder="Call before arriving, deliver after 5pm…"
                  {...register('instructions')}
                />
              </Field>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        onConfirm={() => {
          if (completeTarget) completeMutation.mutate(completeTarget.id);
        }}
        loading={completeMutation.isPending}
        tone="primary"
        title={
          completeTarget?.type === 'Resale Interest'
            ? 'Confirm this order was delivered'
            : 'Confirm this transaction is complete'
        }
        description={
          completeTarget?.type === 'Resale Interest'
            ? 'Only confirm once the item has actually arrived and the cash was collected. This closes the order and records a circular activity.'
            : 'Only confirm once the exchange, donation, sale or repair has actually taken place. This records a circular activity in your sustainability log.'
        }
        confirmLabel={
          completeTarget?.type === 'Resale Interest' ? 'Yes, it was delivered' : 'Yes, it is complete'
        }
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
