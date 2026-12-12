import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { ButtonLink } from '@/components/common/Button';
import { ReWearMark } from '@/components/layout/Logo';

export default function NotFoundPage() {
  return (
    <div className="public-container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <ReWearMark className="h-12 w-12 text-forest" />
      <p className="mt-6 font-serif text-[4rem] leading-none text-forest-200">404</p>
      <h1 className="mt-2 display-2">This page has been re-homed</h1>
      <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
        The page you were looking for does not exist. It may have been moved, or the link may be out
        of date.
      </p>
      <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
        <ButtonLink to="/" size="lg">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to home
        </ButtonLink>
        <ButtonLink to="/marketplace-preview" size="lg" variant="outline">
          <Compass className="h-4 w-4" aria-hidden />
          Explore the marketplace
        </ButtonLink>
      </div>
      <p className="mt-8 text-xs text-muted-light">
        Looking for your workspace?{' '}
        <Link to="/login" className="font-medium text-forest underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
