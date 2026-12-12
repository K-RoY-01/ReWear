import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Plus, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { ButtonLink } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { ConfirmDialog } from '@/components/common/Modal';
import { EmptyState, ErrorState, SkeletonGrid } from '@/components/common/States';
import { OutfitCard } from '@/components/outfits/OutfitCard';
import { useToast } from '@/contexts/ToastContext';
import { outfitService } from '@/services/outfit.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import type { Outfit } from '@/types';

export default function SavedOutfitsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [pendingRemoval, setPendingRemoval] = useState<Outfit | null>(null);

  const outfitsQuery = useQuery({
    queryKey: queryKeys.outfits.list,
    queryFn: () => outfitService.listSaved(),
  });

  const wardrobeQuery = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const itemsById = useMemo(
    () => new Map((wardrobeQuery.data ?? []).map((item) => [item.id, item])),
    [wardrobeQuery.data],
  );

  const removeMutation = useMutation({
    mutationFn: (id: string) => outfitService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.outfits.all });
      setPendingRemoval(null);
      success('Outfit removed', 'It is no longer in your saved collection.');
    },
    onError: () => toastError('Could not remove the outfit', 'Please try again.'),
  });

  const outfits = outfitsQuery.data ?? [];
  const missingItems = outfits.reduce(
    (count, outfit) => count + outfit.itemIds.filter((id) => !itemsById.has(id)).length,
    0,
  );

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Saved Outfits' }]}
        title="Saved Outfits"
        description="Outfit combinations you have kept, built entirely from clothes you already own."
        actions={
          <>
            <ButtonLink to="/app/wardrobe" variant="outline">
              Open wardrobe
            </ButtonLink>
            <ButtonLink to="/app/outfits">
              <Plus className="h-4 w-4" aria-hidden />
              Generate new outfit
            </ButtonLink>
          </>
        }
      >
        {outfits.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone="neutral" size="md">
              <Heart className="h-3 w-3" aria-hidden />
              {outfits.length} saved
            </Badge>
            {missingItems > 0 && (
              <Badge tone="warning" size="md">
                {missingItems} referenced item{missingItems === 1 ? '' : 's'} no longer in your wardrobe
              </Badge>
            )}
          </div>
        )}
      </PageHeader>

      {outfitsQuery.isLoading || wardrobeQuery.isLoading ? (
        <SkeletonGrid count={4} className="lg:grid-cols-3 xl:grid-cols-3" />
      ) : outfitsQuery.isError ? (
        <ErrorState
          title="Saved outfits could not be loaded"
          description="There was a problem fetching your collection."
          onRetry={() => void outfitsQuery.refetch()}
        />
      ) : outfits.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No saved outfits yet"
          description="Generate outfit recommendations from your wardrobe and save the combinations you like. They will appear here."
          action={{ label: 'Generate an outfit', to: '/app/outfits' }}
          secondaryAction={{ label: 'Add clothing first', to: '/app/wardrobe/add' }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {outfits.map((outfit) => {
            const items = outfit.itemIds
              .map((id) => itemsById.get(id))
              .filter((item): item is NonNullable<typeof item> => Boolean(item));

            if (items.length < 2) {
              return (
                <div
                  key={outfit.id}
                  className="surface flex flex-col justify-between p-4"
                >
                  <div>
                    <p className="text-[0.9375rem] font-medium">{outfit.name}</p>
                    <p className="mt-1 text-xs text-muted">
                      The items in this outfit are no longer in your wardrobe, so it cannot be
                      previewed.
                    </p>
                  </div>
                  <ButtonLink
                    to="/app/outfits"
                    variant="outline"
                    size="sm"
                    className="mt-3 self-start"
                  >
                    Generate a replacement
                  </ButtonLink>
                </div>
              );
            }

            return (
              <OutfitCard
                key={outfit.id}
                outfit={outfit}
                items={items}
                showSavedDate
                onOpen={() => navigate(`/app/outfits/${outfit.id}`)}
                onRemove={() => setPendingRemoval(outfit)}
              />
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingRemoval)}
        onClose={() => setPendingRemoval(null)}
        onConfirm={() => {
          if (pendingRemoval) removeMutation.mutate(pendingRemoval.id);
        }}
        loading={removeMutation.isPending}
        title="Remove this saved outfit?"
        description={
          pendingRemoval
            ? `“${pendingRemoval.name}” will be removed from your collection. Your wardrobe items stay untouched.`
            : undefined
        }
        confirmLabel="Remove outfit"
      />
    </div>
  );
}
