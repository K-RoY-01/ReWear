import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface DropdownItem {
  label: string;
  onSelect: () => void;
  icon?: React.ReactNode;
  description?: string;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  separatorBefore?: boolean;
}

export interface DropdownMenuProps {
  trigger: (props: { open: boolean; toggle: () => void; id: string }) => React.ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  label?: string;
  className?: string;
  width?: string;
}

export function DropdownMenu({
  trigger,
  items,
  align = 'right',
  label = 'Open menu',
  className,
  width = 'w-56',
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((current) => {
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          const next = (current + delta + items.length) % items.length;
          return next;
        });
        return;
      }
      if (event.key === 'Enter' && activeIndex >= 0) {
        event.preventDefault();
        const item = items[activeIndex];
        if (item && !item.disabled) {
          item.onSelect();
          close();
        }
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeIndex, items]);

  useEffect(() => {
    if (open && activeIndex >= 0) {
      const node = menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[activeIndex];
      node?.focus();
    }
  }, [open, activeIndex]);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {trigger({
        open,
        id: menuId,
        toggle: () => (open ? close() : setOpen(true)),
      })}
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className={cn(
            'absolute z-50 mt-2 animate-scale-in overflow-hidden rounded-xl border border-line bg-white p-1 shadow-lift',
            width,
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item, index) => (
            <div key={item.label}>
              {item.separatorBefore && <div className="my-1 border-t border-line" role="separator" />}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) return;
                  item.onSelect();
                  close();
                }}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[0.8125rem] transition-colors focus:outline-none',
                  item.tone === 'danger'
                    ? 'text-[#B4453A] hover:bg-[#FBEDEB] focus:bg-[#FBEDEB]'
                    : 'text-ink hover:bg-cream-deep focus:bg-cream-deep',
                  item.disabled && 'cursor-not-allowed opacity-45 hover:bg-transparent',
                )}
              >
                {item.icon && <span className="shrink-0 text-current opacity-80">{item.icon}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-tight">{item.label}</span>
                  {item.description && (
                    <span className="mt-0.5 block text-xs font-normal text-muted">{item.description}</span>
                  )}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
