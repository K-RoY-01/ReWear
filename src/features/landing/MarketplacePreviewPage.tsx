import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { Badge, ConditionBadge, ListingTypeBadge } from '@/components/common/Badge';
import { ButtonLink } from '@/components/common/Button';
import { Input, Select, Chip } from '@/components/forms/Field';
import { SafeImage } from '@/components/common/SafeImage';
import { EmptyState } from '@/components/common/States';
import { images } from '@/assets/images';
import { formatCurrency } from '@/lib/utils';
import { LISTING_TYPES, type ClothingCategory, type Condition, type ListingType } from '@/types';
import { CLOTHING_CATEGORIES } from '@/types';

/**
 * Public preview of the marketplace. Uses its own small sample catalogue so
 * anonymous visitors can try the filters without signing in; the real,
 * data-backed marketplace lives behind authentication.
 */
interface PreviewListing {
  id: string;
  title: string;
  category: ClothingCategory;
  condition: Condition;
  listingType: ListingType;
  location: string;
  price?: number;
  meta: string;
  image: string;
  seller: string;
}

const previewListings: PreviewListing[] = [
  {
    id: 'p1',
    title: 'Blue chambray shirt — soft, well loved',
    category: 'Shirts',
    condition: 'Good',
    listingType: 'Exchange',
    location: 'Dhanmondi, Dhaka',
    meta: 'Size M · Muji',
    image: images.chambrayShirt,
    seller: 'Maya Chowdhury',
  },
  {
    id: 'p2',
    title: 'Sage floral midi dress — worn twice',
    category: 'Dresses',
    condition: 'Excellent',
    listingType: 'Donation',
    location: 'Dhanmondi, Dhaka',
    meta: 'Size S',
    image: images.floralDress,
    seller: 'Maya Chowdhury',
  },
  {
    id: 'p3',
    title: 'White leather sneakers — professionally cleaned',
    category: 'Shoes',
    condition: 'Good',
    listingType: 'Sale',
    location: 'Mohammadpur, Dhaka',
    meta: 'EU 40 · Veja',
    price: 42,
    image: images.whiteSneakers,
    seller: 'Rahim Hasan',
  },
  {
    id: 'p4',
    title: 'Knitwear repair & re-knitting service',
    category: 'Others',
    condition: 'Good',
    listingType: 'Repair',
    location: 'Old Dhaka, Dhaka',
    meta: '3–5 day turnaround',
    image: images.terracottaCardigan,
    seller: 'Tanvir Ahmed',
  },
  {
    id: 'p5',
    title: 'Terracotta lambswool cardigan',
    category: 'Tops',
    condition: 'Good',
    listingType: 'Exchange',
    location: 'Gulshan, Dhaka',
    meta: 'Size M',
    image: images.terracottaCardigan,
    seller: 'Maya Chowdhury',
  },
  {
    id: 'p6',
    title: 'Leather satchel — repaired strap',
    category: 'Bags',
    condition: 'Fair',
    listingType: 'Sale',
    location: 'Chattogram',
    meta: 'One size',
    price: 28,
    image: images.leatherSatchel,
    seller: 'Rahim Hasan',
  },
  {
    id: 'p7',
    title: 'Indigo block-print silk scarf',
    category: 'Accessories',
    condition: 'Excellent',
    listingType: 'Donation',
    location: 'Uttara, Dhaka',
    meta: 'One size',
    image: images.indigoScarf,
    seller: 'Tanvir Ahmed',
  },
  {
    id: 'p8',
    title: 'Tan linen blazer — altered at the waist',
    category: 'Jackets',
    condition: 'Excellent',
    listingType: 'Sale',
    location: 'Gulshan, Dhaka',
    meta: 'Size M',
    price: 55,
    image: images.tanLinenBlazer,
    seller: 'Maya Chowdhury',
  },
  {
    id: 'p9',
    title: 'Olive cargo trousers — take-up service included',
    category: 'Trousers',
    condition: 'Good',
    listingType: 'Exchange',
    location: 'Bashundhara, Dhaka',
    meta: 'Waist 32',
    image: images.oliveCargo,
    seller: 'Rahim Hasan',
  },
];

export default function MarketplacePreviewPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ClothingCategory>('All');
  const [type, setType] = useState<'All' | ListingType>('All');
  const [sort, setSort] = useState('newest');

  const results = useMemo(() => {
    const search = query.trim().toLowerCase();
    const filtered = previewListings.filter((listing) => {
      if (category !== 'All' && listing.category !== category) return false;
      if (type !== 'All' && listing.listingType !== type) return false;
      if (
        search &&
        ![listing.title, listing.category, listing.location, listing.seller, listing.meta]
          .join(' ')
          .toLowerCase()
          .includes(search)
      )
        return false;
      return true;
    });

    if (sort === 'price-low') {
      return [...filtered].sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    }
    if (sort === 'price-high') {
      return [...filtered].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    }
    if (sort === 'az') {
      return [...filtered].sort((a, b) => a.title.localeCompare(b.title));
    }
    return filtered;
  }, [query, category, type, sort]);

  const reset = () => {
    setQuery('');
    setCategory('All');
    setType('All');
    setSort('newest');
  };

  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="public-container py-14 sm:py-16">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow mb-3">Marketplace preview</p>
              <h1 className="display-2">Fashion finds a new life here</h1>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-soft">
                A preview of the ReWear marketplace: exchange, donation, resale-intent and repair
                listings from members. Sign in to view full listing details and send requests.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="peach" size="md">
                Preview · sample listings
              </Badge>
              <ButtonLink to="/login" size="md">
                Sign in to participate
                <ArrowRight className="h-4 w-4" aria-hidden />
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <section className="public-container py-10">
        <div className="surface p-4 sm:p-5">
          <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <label htmlFor="preview-search" className="field-label">
                Search listings
              </label>
              <Input
                id="preview-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search titles, brands, locations…"
                leadingIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div>
              <label htmlFor="preview-category" className="field-label">
                Category
              </label>
              <Select
                id="preview-category"
                value={category}
                onChange={(event) => setCategory(event.target.value as 'All' | ClothingCategory)}
              >
                <option value="All">All categories</option>
                {CLOTHING_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="preview-type" className="field-label">
                Listing type
              </label>
              <Select
                id="preview-type"
                value={type}
                onChange={(event) => setType(event.target.value as 'All' | ListingType)}
              >
                <option value="All">All types</option>
                {LISTING_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item === 'Sale' ? 'Sale / Resale' : item}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="preview-sort" className="field-label">
                Sort by
              </label>
              <Select id="preview-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="newest">Featured</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="az">Title A–Z</option>
              </Select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-muted" aria-hidden />
            <Chip active={category === 'All'} onClick={() => setCategory('All')}>
              All
            </Chip>
            {(['Tops', 'Shirts', 'Dresses', 'Jackets', 'Shoes'] as ClothingCategory[]).map((item) => (
              <Chip key={item} active={category === item} onClick={() => setCategory(item)}>
                {item}
              </Chip>
            ))}
            <span className="ml-auto text-xs text-muted">
              {results.length} of {previewListings.length} listings
            </span>
          </div>
        </div>

        {results.length === 0 ? (
          <EmptyState
            className="mt-6"
            icon={<Search className="h-6 w-6" />}
            title="No listings match those filters"
            description="Try a different category or clear your search to see the full preview catalogue."
            action={{ label: 'Clear filters', onClick: reset }}
          />
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {results.map((listing) => (
              <article
                key={listing.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:shadow-lift"
              >
                <div className="relative">
                  <SafeImage
                    src={listing.image}
                    alt={listing.title}
                    wrapperClassName="aspect-[4/5] w-full"
                    className="transition-transform duration-500 ease-editorial group-hover:scale-[1.03]"
                  />
                  <span className="absolute left-2.5 top-2.5">
                    <ListingTypeBadge type={listing.listingType} />
                  </span>
                  {listing.price !== undefined && (
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-white/95 px-2 py-0.5 text-2xs font-semibold text-ink shadow-soft">
                      {formatCurrency(listing.price)}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <Badge tone="neutral">{listing.category}</Badge>
                    <ConditionBadge condition={listing.condition} />
                  </div>
                  <h2 className="line-clamp-2 text-[0.9375rem] font-medium leading-snug text-ink">
                    {listing.title}
                  </h2>
                  <p className="mt-1 text-xs text-muted">{listing.meta}</p>
                  <p className="mt-2 flex items-center gap-1 text-2xs text-muted-light">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                    <span className="truncate">{listing.location}</span>
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                    <p className="truncate text-2xs text-muted">by {listing.seller}</p>
                    <Link
                      to="/login"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full text-2xs font-medium text-forest hover:text-forest-800 focus-ring"
                    >
                      <Lock className="h-3 w-3" aria-hidden />
                      View
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-forest-200 bg-forest-50 p-6 text-center">
          <p className="max-w-lg text-[0.9375rem] leading-relaxed text-ink-soft">
            Full listing details — including exchange preferences, repair scope, seller profiles and
            the request flow — are available once you sign in.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink to="/login" size="md">
              Sign in to the demo workspace
            </ButtonLink>
            <ButtonLink to="/signup" size="md" variant="outline">
              Create an account
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
