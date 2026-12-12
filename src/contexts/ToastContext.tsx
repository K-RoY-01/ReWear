import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn, uid } from '@/lib/utils';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  duration: number;
}

interface ToastContextValue {
  toasts: Toast[];
  toast: (input: Omit<Toast, 'id' | 'duration' | 'variant'> & { variant?: ToastVariant; duration?: number }) => string;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastVariant, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

const STYLES: Record<ToastVariant, string> = {
  success: 'border-forest-200 bg-white text-ink',
  error: 'border-[#EFCFC9] bg-white text-ink',
  info: 'border-line bg-white text-ink',
  warning: 'border-peach-200 bg-white text-ink',
};

const ICON_STYLES: Record<ToastVariant, string> = {
  success: 'text-forest',
  error: 'text-[#B4453A]',
  info: 'text-sky',
  warning: 'text-clay',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback<ToastContextValue['toast']>(
    ({ title, description, variant = 'info', duration = 4800 }) => {
      const id = uid('toast');
      setToasts((current) => [...current.slice(-3), { id, title, description, variant, duration }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration),
      );
      return id;
    },
    [dismiss],
  );

  useEffect(
    () => () => {
      timers.current.forEach((timer) => clearTimeout(timer));
      timers.current.clear();
    },
    [],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      toast,
      dismiss,
      success: (title, description) => toast({ title, description, variant: 'success' }),
      error: (title, description) => toast({ title, description, variant: 'error', duration: 6500 }),
      info: (title, description) => toast({ title, description, variant: 'info' }),
      warning: (title, description) => toast({ title, description, variant: 'warning' }),
    }),
    [toasts, toast, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-0 bottom-[4.5rem] z-[120] flex flex-col items-center gap-2 p-4 lg:bottom-auto lg:inset-x-auto lg:right-4 lg:top-[4.75rem] lg:items-end"
      >
        <div aria-live="polite" aria-atomic="false" className="contents">
          {toasts.map((item) => {
            const Icon = ICONS[item.variant];
            return (
              <div
                key={item.id}
                className={cn(
                  'pointer-events-auto flex w-full max-w-sm animate-slide-in-right items-start gap-3 rounded-xl border p-3.5 shadow-lift',
                  STYLES[item.variant],
                )}
              >
                <Icon className={cn('mt-0.5 h-4.5 w-4.5 shrink-0', ICON_STYLES[item.variant])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted">{item.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="-m-1 rounded-md p-1 text-muted transition-colors hover:bg-cream-deep hover:text-ink focus-ring"
                  aria-label={`Dismiss notification: ${item.title}`}
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
}
