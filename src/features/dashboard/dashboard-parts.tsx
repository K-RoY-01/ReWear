import { Link } from 'react-router-dom';
import { SafeImage } from '@/components/common/SafeImage';
import { ListingTypeBadge } from '@/components/common/Badge';
import { formatCurrency } from '@/lib/utils';
import type { MarketplaceListing } from '@/types';

/** Compact listing tile used inside dashboard sections. */
export function MarketplaceMiniCard({ listing }: { listing: MarketplaceListing }) {
  const price = formatCurrency(listing.price, listing.currency ?? 'USD');
  return (
    <Link
      to={`/app/marketplace/${listing.id}`}
      className="group overflow-hidden rounded-xl border border-line bg-white transition-all hover:border-forest-200 hover:shadow-soft focus-ring"
    >
      <div className="relative">
        <SafeImage
          src={listing.images[0]}
          alt={listing.title}
          wrapperClassName="aspect-[4/5] w-full"
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <span className="absolute left-1.5 top-1.5">
          <ListingTypeBadge type={listing.listingType} />
        </span>
        {price && (
          <span className="absolute right-1.5 top-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[0.625rem] font-semibold text-ink shadow-soft">
            {price}
          </span>
        )}
      </div>
      <div className="p-2">
        <p className="truncate text-2xs font-medium text-ink">{listing.title}</p>
        <p className="truncate text-[0.625rem] text-muted">{listing.location}</p>
      </div>
    </Link>
  );
}
