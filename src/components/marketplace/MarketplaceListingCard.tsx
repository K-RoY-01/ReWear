import { Link } from 'react-router-dom';
import { Eye, MapPin, Star } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { SafeImage } from '@/components/common/SafeImage';
import { Badge, ConditionBadge, ListingTypeBadge, StatusBadge } from '@/components/common/Badge';
import { ButtonLink } from '@/components/common/Button';
import type { MarketplaceListing } from '@/types';

export interface MarketplaceListingCardProps {
  listing: MarketplaceListing;
  className?: string;
  showStatus?: boolean;
  compact?: boolean;
  /** Shown on the owner's own listings instead of "View details". */
  ownerView?: boolean;
  onQuickAction?: () => void;
  quickActionLabel?: string;
}

export function MarketplaceListingCard({
  listing,
  className,
  showStatus,
  compact,
  ownerView,
  onQuickAction,
  quickActionLabel,
}: MarketplaceListingCardProps) {
  const price = formatCurrency(listing.price, listing.currency ?? 'BDT');

  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:shadow-lift',
        className,
      )}
    >
      <Link
        to={`/app/marketplace/${listing.id}`}
        className="relative block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
        aria-label={`View listing: ${listing.title}`}
      >
        <SafeImage
          src={listing.images[0]}
          alt={listing.title}
          wrapperClassName={cn('w-full', compact ? 'aspect-square' : 'aspect-[4/5]')}
          className="transition-transform duration-500 ease-editorial group-hover:scale-[1.03]"
        />
        <span className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <ListingTypeBadge type={listing.listingType} />
          {listing.status !== 'Active' && <StatusBadge status={listing.status} />}
        </span>
        {price && (
          <span className="absolute right-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-soft">
            {price}
          </span>
        )}
        {listing.images.length > 1 && (
          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-forest-900/70 px-2 py-0.5 text-2xs font-medium text-white">
            +{listing.images.length - 1} photos
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral">{listing.category}</Badge>
          <ConditionBadge condition={listing.condition} />
          {showStatus && listing.status !== 'Active' && <StatusBadge status={listing.status} />}
        </div>

        <h3 className="line-clamp-2 text-[0.9375rem] font-medium leading-snug text-ink">
          <Link to={`/app/marketplace/${listing.id}`} className="hover:text-forest focus-ring">
            {listing.title}
          </Link>
        </h3>

        {!compact && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{listing.description}</p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-light">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden />
            <span className="truncate">{listing.location}</span>
          </span>
          {listing.size && <span>Size {listing.size}</span>}
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3 w-3" aria-hidden />
            {listing.views}
          </span>
        </div>

        {listing.listingType === 'Exchange' && listing.exchangePreference && (
          <p className="mt-2 rounded-lg bg-forest-50 px-2 py-1.5 text-2xs leading-relaxed text-forest-800">
            <span className="font-semibold">Wants:</span> {listing.exchangePreference}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
          <p className="flex min-w-0 items-center gap-1.5 text-2xs text-muted">
            <span className="truncate">{ownerView ? 'You' : listing.sellerName}</span>
            {listing.sellerRating !== undefined && !ownerView && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[#8A6316]">
                <Star className="h-2.5 w-2.5 fill-current" aria-hidden />
                {listing.sellerRating.toFixed(1)}
              </span>
            )}
          </p>
          {onQuickAction ? (
            <button
              type="button"
              onClick={onQuickAction}
              className="shrink-0 rounded-full border border-line-strong px-2.5 py-1 text-2xs font-medium text-ink transition-colors hover:border-forest-300 hover:bg-forest-50 focus-ring"
            >
              {quickActionLabel ?? 'Manage'}
            </button>
          ) : (
            <ButtonLink to={`/app/marketplace/${listing.id}`} size="sm" variant="subtle" className="h-7 px-3 text-2xs">
              View Details
            </ButtonLink>
          )}
        </div>
      </div>
    </article>
  );
}

export function MarketplaceListingRow({
  listing,
  actions,
}: {
  listing: MarketplaceListing;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:gap-4">
      <Link to={`/app/marketplace/${listing.id}`} className="shrink-0 focus-ring">
        <SafeImage
          src={listing.images[0]}
          alt={listing.title}
          wrapperClassName="h-20 w-16 rounded-xl sm:h-16 sm:w-14"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          to={`/app/marketplace/${listing.id}`}
          className="line-clamp-1 text-[0.875rem] font-medium text-ink hover:text-forest focus-ring"
        >
          {listing.title}
        </Link>
        <p className="mt-0.5 text-xs text-muted">
          {listing.category} · {listing.condition} · {listing.location}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <ListingTypeBadge type={listing.listingType} />
          <StatusBadge status={listing.status} />
          {listing.price != null && (
            <Badge tone="neutral">{formatCurrency(listing.price, listing.currency ?? 'BDT')}</Badge>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{actions}</div>}
    </div>
  );
}
