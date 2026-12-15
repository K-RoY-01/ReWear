import { cn } from '@/lib/utils';

export type BadgeTone =
  | 'neutral'
  | 'forest'
  | 'sage'
  | 'peach'
  | 'clay'
  | 'sky'
  | 'success'
  | 'warning'
  | 'danger'
  | 'ink';

const TONES: Record<BadgeTone, string> = {
  neutral: 'border-line-strong bg-cream text-ink-soft',
  forest: 'border-forest-200 bg-forest-50 text-forest-800',
  sage: 'border-forest-200 bg-sage text-forest-800',
  peach: 'border-peach-200 bg-peach-100 text-[#9A5334]',
  clay: 'border-[#E4D3C2] bg-[#F8EFE6] text-[#8A5732]',
  sky: 'border-[#CFDDE4] bg-[#EDF3F6] text-[#3E6072]',
  success: 'border-[#C3DBC9] bg-[#EDF6EF] text-[#1E6B43]',
  warning: 'border-[#EFDCB8] bg-[#FBF3E2] text-[#8A6316]',
  danger: 'border-[#E8C7C2] bg-[#FBEDEB] text-[#96382E]',
  ink: 'border-forest-800 bg-forest-800 text-white',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  /** Adds a leading dot so status is never communicated by colour alone. */
  dot?: boolean;
}

export function Badge({
  tone = 'neutral',
  size = 'sm',
  icon,
  dot,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium',
        size === 'sm' ? 'px-2 py-0.5 text-2xs' : 'px-2.5 py-1 text-xs',
        TONES[tone],
        className,
      )}
      {...props}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {icon}
      {children}
    </span>
  );
}

/* -------------------------- domain-specific badges ------------------------- */

const LIFECYCLE_TONES: Record<string, BadgeTone> = {
  Reuse: 'success',
  Repair: 'warning',
  Donate: 'sky',
  Exchange: 'forest',
  Resell: 'clay',
  Upcycle: 'peach',
  Recycle: 'neutral',
  'Needs Manual Review': 'danger',
};

export function LifecycleBadge({ action, size = 'sm' }: { action: string; size?: 'sm' | 'md' }) {
  return (
    <Badge tone={LIFECYCLE_TONES[action] ?? 'neutral'} size={size} dot>
      {action}
    </Badge>
  );
}

const STATUS_TONES: Record<string, BadgeTone> = {
  Pending: 'warning',
  Accepted: 'success',
  Rejected: 'danger',
  Cancelled: 'neutral',
  Completed: 'forest',
  Active: 'forest',
  Inactive: 'neutral',
};

export function StatusBadge({ status, size = 'sm' }: { status: string; size?: 'sm' | 'md' }) {
  return (
    <Badge tone={STATUS_TONES[status] ?? 'neutral'} size={size} dot>
      {status}
    </Badge>
  );
}

const CONDITION_TONES: Record<string, BadgeTone> = {
  'New with tags': 'forest',
  Excellent: 'success',
  Good: 'sage',
  Fair: 'warning',
  Worn: 'neutral',
};

export function ConditionBadge({ condition, size = 'sm' }: { condition: string; size?: 'sm' | 'md' }) {
  return (
    <Badge tone={CONDITION_TONES[condition] ?? 'neutral'} size={size}>
      {condition}
    </Badge>
  );
}

const TYPE_TONES: Record<string, BadgeTone> = {
  Exchange: 'forest',
  Donation: 'sky',
  Sale: 'clay',
  Repair: 'peach',
  'Resale Interest': 'clay',
  'Repair Service': 'peach',
};

export function ListingTypeBadge({ type, size = 'sm' }: { type: string; size?: 'sm' | 'md' }) {
  return (
    <Badge tone={TYPE_TONES[type] ?? 'neutral'} size={size} dot>
      {type}
    </Badge>
  );
}

const LIFECYCLE_STATUS_TONES: Record<string, BadgeTone> = {
  'In wardrobe': 'sage',
  'Needs repair': 'warning',
  Listed: 'forest',
  Donated: 'sky',
  Exchanged: 'forest',
  Resold: 'clay',
  Recycled: 'neutral',
};

export function LifecycleStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={LIFECYCLE_STATUS_TONES[status] ?? 'neutral'} dot>
      {status}
    </Badge>
  );
}

const DELIVERY_STATE_TONES: Record<string, BadgeTone> = {
  Due: 'warning',
  Dispatched: 'info',
  Delivered: 'success',
  Returned: 'neutral',
  Cancelled: 'neutral',
};

/** Delivery state, shown next to the sale it belongs to. */
export function DeliveryBadge({ state, size = 'sm' }: { state: string; size?: 'sm' | 'md' }) {
  const label =
    state === 'Due'
      ? 'Cash on delivery'
      : state === 'Dispatched'
        ? 'On its way'
        : state;
  return (
    <Badge tone={DELIVERY_STATE_TONES[state] ?? 'neutral'} size={size} dot>
      {label}
    </Badge>
  );
}
