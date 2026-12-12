import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { ErrorState, PageLoader } from '@/components/common/States';
import { ListingForm } from './ListingForm';
import { useToast } from '@/contexts/ToastContext';
import { marketplaceService } from '@/services/marketplace.service';
import { queryKeys } from '@/lib/query-keys';
import type { ListingFormPayload } from '@/services/listing-types';
import type { MarketplaceListing } from '@/types';

function toDefaults(listing: MarketplaceListing): Partial<ListingFormPayload> {
  return {
    title: listing.title,
    description: listing.description,
    category: listing.category,
    condition: listing.condition,
    listingType: listing.listingType,
    location: listing.location,
    price: listing.price ?? undefined,
    exchangePreference: listing.exchangePreference ?? '',
    donationNote: listing.donationNote ?? '',
    repairServiceType: listing.repairDetails?.serviceType ?? '',
    repairTurnaround: listing.repairDetails?.turnaround ?? '',
    size: listing.size,
    brand: listing.brand,
    images: listing.images,
    wardrobeItemId: listing.wardrobeItemId ?? null,
  };
}

export default function EditListingPage() {
  const { listingId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const listingQuery = useQuery({
    queryKey: queryKeys.marketplace.detail(listingId),
    queryFn: () => marketplaceService.get(listingId),
  });

  const mutation = useMutation({
    mutationFn: (payload: ListingFormPayload) => marketplaceService.update(listingId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      success('Listing updated', 'Your changes are live.');
      navigate('/app/listings');
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : 'Could not save the listing.';
      setServerError(message);
      toastError('Update failed', message);
    },
  });

  if (listingQuery.isLoading) return <PageLoader label="Loading listing…" />;

  if (listingQuery.isError || !listingQuery.data) {
    return (
      <ErrorState
        title="Listing not found"
        description="This listing may have been removed."
        onRetry={() => navigate('/app/listings')}
      />
    );
  }

  const listing = listingQuery.data;

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: 'My Listings', to: '/app/listings' },
          { label: 'Edit' },
        ]}
        title="Edit listing"
        description={listing.title}
        actions={
          <Button variant="ghost" onClick={() => navigate('/app/listings')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to my listings
          </Button>
        }
      >
        {listing.status !== 'Active' && (
          <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-[#EFDCB8] bg-[#FBF3E2] px-2.5 py-2 text-2xs text-[#8A6316]">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
            This listing is {listing.status.toLowerCase()} — editing does not change its status.
          </p>
        )}
      </PageHeader>

      <ListingForm
        defaultValues={toDefaults(listing)}
        onSubmit={(values) => mutation.mutate(values)}
        submitting={mutation.isPending}
        submitLabel="Save changes"
        serverError={serverError}
      />
    </div>
  );
}
