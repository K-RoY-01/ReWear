import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SafeImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'onError'> {
  src?: string;
  alt: string;
  fallbackLabel?: string;
  wrapperClassName?: string;
}

/**
 * Every image in the app goes through this component so a broken or missing
 * URL degrades into a labelled, on-brand placeholder instead of a broken icon.
 */
export function SafeImage({
  src,
  alt,
  className,
  wrapperClassName,
  fallbackLabel,
  ...props
}: SafeImageProps) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>(src ? 'loading' : 'error');
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setState(src ? 'loading' : 'error');
  }, [src]);

  /**
   * Data URLs (and cached images) can finish decoding before React attaches
   * its onLoad handler, which would leave the image stuck at opacity 0. Check
   * `complete` after mount and after every src change to cover that case.
   */
  useEffect(() => {
    const node = imgRef.current;
    if (!node || !src) return;
    if (node.complete) {
      setState(node.naturalWidth > 0 ? 'loaded' : 'error');
      return;
    }
    let raf = 0;
    const check = () => {
      if (node.complete) {
        setState(node.naturalWidth > 0 ? 'loaded' : 'error');
      } else {
        raf = requestAnimationFrame(check);
      }
    };
    raf = requestAnimationFrame(check);
    return () => cancelAnimationFrame(raf);
  }, [src]);

  return (
    <span className={cn('relative block overflow-hidden bg-cream-deep', wrapperClassName)}>
      {state !== 'error' && src && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-500',
            state === 'loaded' ? 'opacity-100' : 'opacity-0',
            className,
          )}
          {...props}
        />
      )}
      {state === 'loading' && <span className="absolute inset-0 skeleton" aria-hidden />}
      {state === 'error' && (
        <span
          className={cn(
            'absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-cream-deep to-sage px-3 text-center',
            className,
          )}
          role="img"
          aria-label={alt}
        >
          <ImageOff className="h-5 w-5 text-forest-400" aria-hidden />
          <span className="line-clamp-2 text-[0.6875rem] font-medium leading-tight text-muted">
            {fallbackLabel ?? alt}
          </span>
        </span>
      )}
    </span>
  );
}
