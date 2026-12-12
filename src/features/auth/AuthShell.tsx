import { Link } from 'react-router-dom';
import { ArrowLeft, Leaf, ShieldCheck, Sparkles } from 'lucide-react';
import { images } from '@/assets/images';
import { SafeImage } from '@/components/common/SafeImage';
import { Logo } from '@/components/layout/Logo';
import { Badge } from '@/components/common/Badge';
import { useDemoMode } from '@/contexts/DemoModeContext';

export interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  image?: string;
  imageAlt?: string;
  quote?: { text: string; attribution: string };
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  image = images.heroMain,
  imageAlt = 'A calm wardrobe rail of neutral garments in warm daylight',
  quote = {
    text: 'The most sustainable garment is the one you already own — worn again, mended properly, and passed on when you are done.',
    attribution: 'ReWear design principle',
  },
}: AuthShellProps) {
  const { isDemo } = useDemoMode();

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_0.95fr]">
      <div className="flex flex-col px-5 py-6 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between">
          <Logo />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-white hover:text-ink focus-ring"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to site
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">
            {isDemo && (
              <Badge tone="peach" size="md" className="mb-4">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Demo mode · no real accounts
              </Badge>
            )}
            <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.015em]">{title}</h1>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer && <div className="mt-6">{footer}</div>}
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-2xs text-muted-light">
          <ShieldCheck className="h-3 w-3" aria-hidden />
          ReWear never asks for payment details or sells your wardrobe data.
        </p>
      </div>

      <aside className="relative hidden lg:block">
        <SafeImage src={image} alt={imageAlt} wrapperClassName="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-900/85 via-forest-900/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10">
          <Badge tone="ink" size="md" className="mb-4 border-white/20 bg-white/15 text-white">
            <Leaf className="h-3.5 w-3.5" aria-hidden />
            Circular fashion, honestly measured
          </Badge>
          <blockquote className="max-w-md">
            <p className="font-serif text-2xl leading-snug text-white">“{quote.text}”</p>
            <footer className="mt-3 text-xs uppercase tracking-[0.14em] text-white/60">
              {quote.attribution}
            </footer>
          </blockquote>
        </div>
      </aside>
    </div>
  );
}
