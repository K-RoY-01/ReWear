import { Link } from 'react-router-dom';
import { Heart, Leaf, Shirt, Sparkles, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SafeImage } from '@/components/common/SafeImage';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import type { ClothingItem, Outfit } from '@/types';

export interface OutfitCardProps {
  outfit: Outfit;
  items: ClothingItem[];
  onOpen: () => void;
  onRemove?: () => void;
  onReplace?: () => void;
  showSavedDate?: boolean;
  className?: string;
}

export function OutfitCard({
  outfit,
  items,
  onOpen,
  onRemove,
  onReplace,
  showSavedDate,
  className,
}: OutfitCardProps) {
  const cover = items[0];
  const secondary = items.slice(1, 4);

  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:shadow-lift',
        className,
      )}
    >
      <div className="relative flex gap-px bg-cream-deep">
        <div className="relative w-[62%] shrink-0">
          <SafeImage
            src={cover?.imageUrl}
            alt={cover?.name ?? outfit.name}
            wrapperClassName="aspect-[3/4] w-full"
            className="transition-transform duration-500 ease-editorial group-hover:scale-[1.03]"
          />
        </div>
        <div className="flex w-[38%] flex-col gap-px">
          {[0, 1, 2].map((index) => {
            const item = secondary[index];
            return item ? (
              <SafeImage
                key={item.id}
                src={item.imageUrl}
                alt={item.name}
                wrapperClassName="w-full flex-1"
              />
            ) : (
              <div
                key={`empty-${index}`}
                className="grid flex-1 place-items-center bg-cream"
                aria-hidden
              >
                <Shirt className="h-4 w-4 text-line-strong" />
              </div>
            );
          })}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-forest-900/75 to-transparent p-2.5 pt-8">
          <Badge tone="ink" className="border-white/20 bg-white/15 text-white">
            <Sparkles className="h-2.5 w-2.5" aria-hidden />
            {outfit.occasion}
          </Badge>
          <Badge tone="ink" className="border-white/20 bg-white/15 text-white">
            {items.length} items
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="line-clamp-2 text-[0.9375rem] font-medium leading-snug text-ink">{outfit.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{outfit.description}</p>

        <div className="mt-2 flex flex-wrap gap-1">
          {items.slice(0, 4).map((item) => (
            <span
              key={item.id}
              className="max-w-[8.5rem] truncate rounded-full bg-cream px-2 py-0.5 text-2xs text-ink-soft"
            >
              {item.name}
            </span>
          ))}
          {items.length > 4 && (
            <span className="rounded-full bg-cream px-2 py-0.5 text-2xs text-muted">
              +{items.length - 4}
            </span>
          )}
        </div>

        <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-forest-50 px-2 py-1.5 text-2xs leading-relaxed text-forest-800">
          <Leaf className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          <span className="line-clamp-2">{outfit.sustainabilityReason}</span>
        </p>

        <div className="mt-auto flex items-center gap-1.5 pt-3">
          <Button size="sm" variant="subtle" className="flex-1" onClick={onOpen}>
            View Details
          </Button>
          {onReplace && (
            <Button size="sm" variant="outline" onClick={onReplace} aria-label="Replace an item">
              Replace
            </Button>
          )}
          {onRemove ? (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={onRemove}
              aria-label={`Remove ${outfit.name} from saved outfits`}
              className="text-muted hover:text-[#B4453A]"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            showSavedDate && (
              <Link
                to={`/app/outfits`}
                className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-cream-deep hover:text-forest focus-ring"
                aria-label="Generate another outfit"
              >
                <Heart className="h-4 w-4" aria-hidden />
              </Link>
            )
          )}
        </div>
      </div>
    </article>
  );
}
