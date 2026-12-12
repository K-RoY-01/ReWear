import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { ListingForm } from './ListingForm';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { marketplaceService, draftListingFromItem } from '@/services/marketplace.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import type { ListingFormPayload } from '@/services/listing-types';

export default function CreateListingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const itemId = searchParams.get('itemId');

  const wardrobeQuery = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const linkedItem = useMemo(
    () => (wardrobeQuery.data ?? []).find((item) => item.id === itemId),
    [wardrobeQuery.data, itemId],
  );

  const defaultValues = useMemo(
    () => (linkedItem ? draftListingFromItem(linkedItem) : undefined),
    [linkedItem],
  );

  const mutation = useMutation({
    mutationFn: (payload: ListingFormPayload) => {
      if (!user) throw new Error('You need to be signed in to create a listing.');
      return marketplaceService.create(payload, { id: user.id, name: user.name });
    },
    onSuccess: (listing) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.wardrobe.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      success('Listing published', `“${listing.title}” is now live in the marketplace.`);
      navigate(`/app/marketplace/${listing.id}`);
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : 'Could not publish the listing.';
      setServerError(message);
      toastError('Listing failed', message);
    },
  });

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: 'Marketplace', to: '/app/marketplace' },
          { label: 'Create listing' },
        ]}
        title="Create a listing"
        description="Offer a garment for exchange, donation or resale, or advertise a repair service."
        actions={
          <Button variant="ghost" onClick={() => navigate('/app/marketplace')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back
          </Button>
        }
      >
        {linkedItem && (
          <div className="mt-3">
            <Badge tone="sage" size="md">
              Linked to wardrobe item: {linkedItem.name}
            </Badge>
          </div>
        )}
      </PageHeader>

      <ListingForm
        defaultValues={defaultValues}
        onSubmit={(values) => mutation.mutate(values)}
        submitting={mutation.isPending}
        submitLabel="Publish listing"
        serverError={serverError}
        wardrobeOptions={(wardrobeQuery.data ?? []).map((item) => ({
          id: item.id,
          name: item.name,
          imageUrl: item.imageUrl,
          category: item.category,
        }))}
      />
    </div>
  );
}
