import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  HeartHandshake,
  Leaf,
  Package,
  RefreshCw,
  Recycle,
  Repeat2,
  ScanLine,
  ShieldCheck,
  Shirt,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { images } from '@/assets/images';
import { Badge } from '@/components/common/Badge';
import { ButtonLink } from '@/components/common/Button';
import { SafeImage } from '@/components/common/SafeImage';
import { Card, SectionHeader } from '@/components/common/Card';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/*                                    Hero                                    */
/* -------------------------------------------------------------------------- */

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-40 -top-32 h-[32rem] w-[32rem] rounded-full bg-sage/70 blur-3xl" aria-hidden />
      <div className="public-container relative grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-24">
        <div className="animate-fade-up">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-forest-200 bg-white/70 px-3 py-1.5 text-2xs font-medium text-forest-800">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            AI-powered circular fashion platform
          </div>

          <h1 className="display-1 text-balance">
            Give Your Clothes a{' '}
            <span className="relative inline-block">
              <span className="relative z-10 italic text-forest">Longer Life.</span>
              <svg
                className="absolute -bottom-1 left-0 w-full text-peach/60"
                viewBox="0 0 200 12"
                fill="none"
                aria-hidden
                preserveAspectRatio="none"
              >
                <path d="M2 8c40-5 100-7 196-3" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-soft">
            ReWear turns the wardrobe you already own into a working system: AI analysis of every
            garment, outfit ideas built only from your own clothes, and a circular marketplace for
            exchanging, donating, repairing and reselling.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <ButtonLink to="/signup" size="lg" className="justify-center">
              Start Your Sustainable Journey
              <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
            <ButtonLink to="/marketplace-preview" size="lg" variant="outline" className="justify-center">
              Explore Marketplace
            </ButtonLink>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
            <Metric value="4" label="Core tools, one workflow" />
            <span className="hidden h-8 w-px bg-line-strong sm:block" aria-hidden />
            <Metric value="SDG 12" label="Responsible consumption" />
            <span className="hidden h-8 w-px bg-line-strong sm:block" aria-hidden />
            <Metric value="0" label="New purchases required" />
          </div>
        </div>

        <div className="relative animate-fade-in">
          <div className="relative overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-lift">
            <SafeImage
              src={images.heroMain}
              alt="A sunlit clothing rail with neutral-toned garments including an oatmeal knit, a white shirt and an olive trench coat"
              wrapperClassName="aspect-[4/5] w-full"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-900/75 via-forest-900/20 to-transparent p-5 pt-16">
              <div className="flex items-center gap-2 text-white">
                <Leaf className="h-4 w-4 text-peach" aria-hidden />
                <p className="text-[0.8125rem] font-medium">Wear more of what you already own</p>
              </div>
            </div>
          </div>

          {/* Floating stat card */}
          <div className="absolute -bottom-6 -left-3 w-[13.5rem] rounded-2xl border border-line bg-white p-3.5 shadow-lift sm:-left-6">
            <div className="flex items-center justify-between">
              <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-muted-light">
                This month
              </p>
              <TrendingUp className="h-3.5 w-3.5 text-forest" aria-hidden />
            </div>
            <p className="mt-1 font-serif text-2xl text-ink">7 circular actions</p>
            <div className="mt-2 flex items-end gap-1" aria-hidden>
              {[35, 55, 40, 75, 60, 90, 70].map((height, index) => (
                <span
                  key={index}
                  className={cn('w-full rounded-t-sm', index === 5 ? 'bg-forest' : 'bg-forest-200')}
                  style={{ height: `${height * 0.32}px` }}
                />
              ))}
            </div>
          </div>

          <div className="absolute -right-2 top-6 hidden rounded-xl border border-line bg-white/95 px-3 py-2 shadow-card sm:block">
            <p className="flex items-center gap-1.5 text-2xs font-medium text-forest-800">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              Lifecycle check complete
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-serif text-xl leading-none text-forest">{value}</p>
      <p className="mt-1 text-2xs leading-snug text-muted">{label}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Problem and solution                            */
/* -------------------------------------------------------------------------- */

const problems = [
  {
    title: 'We own more and wear less',
    body: 'Wardrobes have grown while the number of wears per garment keeps falling. Most items are discarded long before they are worn out.',
  },
  {
    title: 'Discarded clothes become waste',
    body: 'Textiles that could be re-worn, mended or passed on instead end up in landfill or incineration, taking their embodied materials with them.',
  },
  {
    title: 'Buying feels easier than using',
    body: 'Without a clear view of what we already own, the easiest answer to “I have nothing to wear” is another purchase.',
  },
];

const solutions = [
  { icon: ScanLine, text: 'See exactly what is in your wardrobe, categorised and photo-logged.' },
  { icon: Sparkles, text: 'Get a lifecycle recommendation for every garment: reuse, repair, donate, exchange, resell or recycle.' },
  { icon: Repeat2, text: 'Build outfits from your own clothes instead of shopping for new ones.' },
  { icon: HeartHandshake, text: 'Pass pieces on through exchange, donation and repair in one circular marketplace.' },
];

function ProblemSolution() {
  return (
    <section className="border-y border-line bg-white section-pad">
      <div className="public-container">
        <SectionHeader
          eyebrow="The problem, and the response"
          title="The most sustainable garment is the one already in your wardrobe"
          description="ReWear is built around a simple idea: before buying something new, make better use of what you already own — and when you are done with a piece, keep it in circulation."
        />

        <div className="mt-12 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h3 className="mb-5 flex items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-muted">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[#FBEDEB] text-[#B4453A]" aria-hidden>
                !
              </span>
              Why clothing reuse matters
            </h3>
            <ul className="space-y-3">
              {problems.map((problem, index) => (
                <li key={problem.title} className="rounded-2xl border border-line bg-cream/70 p-5">
                  <p className="flex items-baseline gap-2.5 font-serif text-lg text-ink">
                    <span className="text-sm text-muted-light tabular-nums">0{index + 1}</span>
                    {problem.title}
                  </p>
                  <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">{problem.body}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:pt-1">
            <h3 className="mb-5 flex items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-muted">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-sage text-forest" aria-hidden>
                <Check className="h-3.5 w-3.5" />
              </span>
              How ReWear helps
            </h3>
            <div className="rounded-2xl border border-forest-200 bg-forest-50/70 p-6">
              <ul className="space-y-4">
                {solutions.map((solution) => (
                  <li key={solution.text} className="flex gap-3">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-forest shadow-soft" aria-hidden>
                      <solution.icon className="h-4 w-4" />
                    </span>
                    <p className="text-[0.9375rem] leading-relaxed text-ink-soft">{solution.text}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-xl border border-forest-200/70 bg-white p-4">
                <p className="text-[0.8125rem] leading-relaxed text-muted">
                  <strong className="font-semibold text-ink">Context, not a promise:</strong> WRAP’s
                  research found that extending the active life of clothing by nine months reduces
                  carbon, water and waste footprints by around 20–30% at the level of national
                  consumption. We cite it as motivation and never convert it into a per-garment
                  saving claim.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Core features                                */
/* -------------------------------------------------------------------------- */

const features = [
  {
    id: 'analyzer',
    icon: ScanLine,
    title: 'AI Clothing Lifecycle Analyzer',
    description:
      'Upload a photo and get a structured read on category, colour, pattern, apparent condition and a recommended next action for that garment.',
    bullets: ['Photo-based analysis', 'Editable results', 'Repair-first recommendations'],
    to: '/features#analyzer',
  },
  {
    id: 'outfits',
    icon: Sparkles,
    title: 'AI Sustainable Outfit Recommender',
    description:
      'Pick an occasion, style and weather; ReWear composes outfits strictly from the clothes you already own — including the pieces you never wear.',
    bullets: ['Occasion-aware', 'Uses underused items', 'No invented garments'],
    to: '/features#outfits',
  },
  {
    id: 'marketplace',
    icon: RefreshCw,
    title: 'Circular Fashion Marketplace',
    description:
      'Exchange, donate, resell or book a repair. Every request and handover is tracked so nothing is claimed complete until it is.',
    bullets: ['Exchange & donation', 'Resale intent', 'Repair services'],
    to: '/features#marketplace',
  },
  {
    id: 'dashboard',
    icon: BarChart3,
    title: 'Fashion Sustainability Dashboard',
    description:
      'A transparent record of what you actually did: repairs, donations, exchanges and re-wear events, with a rule-based activity score.',
    bullets: ['Activity-based metrics', 'Published scoring rules', 'Achievement progress'],
    to: '/features#dashboard',
  },
];

function CoreFeatures() {
  return (
    <section className="section-pad">
      <div className="public-container">
        <SectionHeader
          eyebrow="Four tools, one wardrobe"
          title="Everything you need to keep clothes in use"
          description="Two AI-assisted tools and two data-backed tools, connected by a single wardrobe so information never contradicts itself."
        />

        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {features.map((feature, index) => (
            <Card
              key={feature.id}
              as="article"
              className="group flex flex-col p-6 transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:border-forest-200 hover:shadow-lift sm:p-7"
            >
              <div className="mb-5 flex items-start justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sage text-forest transition-colors group-hover:bg-forest group-hover:text-white" aria-hidden>
                  <feature.icon className="h-5 w-5" />
                </span>
                <span className="font-serif text-lg text-line-strong">0{index + 1}</span>
              </div>
              <h3 className="title-md">{feature.title}</h3>
              <p className="mt-2 flex-1 text-[0.875rem] leading-relaxed text-muted">{feature.description}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {feature.bullets.map((bullet) => (
                  <li key={bullet}>
                    <Badge tone="sage">{bullet}</Badge>
                  </li>
                ))}
              </ul>
              <Link
                to={feature.to}
                className="mt-5 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-forest transition-colors hover:text-forest-800 focus-ring"
              >
                Learn More
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                               How it works                                 */
/* -------------------------------------------------------------------------- */

const steps = [
  {
    icon: Shirt,
    title: 'Upload and organize your clothes',
    body: 'Photograph each garment once. ReWear keeps the category, colour, condition and wear history in one place.',
  },
  {
    icon: ScanLine,
    title: 'Analyze clothing with AI',
    body: 'Get a structured lifecycle report with a recommended action — and correct anything the analysis gets wrong.',
  },
  {
    icon: Sparkles,
    title: 'Discover outfits and circular opportunities',
    body: 'Compose outfits from your own wardrobe, then exchange, donate or repair the pieces you have stopped wearing.',
  },
  {
    icon: BarChart3,
    title: 'Track your sustainability activities',
    body: 'Every repair, donation, exchange and re-wear becomes a record you can see and verify — with no invented savings figures.',
  },
];

function HowItWorks() {
  return (
    <section className="border-y border-line bg-forest-800 section-pad text-white">
      <div className="public-container">
        <div className="max-w-2xl">
          <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-peach">How it works</p>
          <h2 className="mt-3 display-2 text-white">Four steps from cupboard to circular</h2>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-white/70">
            ReWear is built to be used, not admired. Each step produces something you keep: a
            catalogued wardrobe, a reviewable analysis, a saved outfit and a verifiable activity log.
          </p>
        </div>

        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="relative rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-peach" aria-hidden>
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="font-serif text-2xl text-white/25">0{index + 1}</span>
              </div>
              <h3 className="font-serif text-lg leading-snug text-white">{step.title}</h3>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-white/65">{step.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink to="/how-it-works" variant="peach" size="lg" className="justify-center">
            See the full walkthrough
            <ArrowRight className="h-4 w-4" aria-hidden />
          </ButtonLink>
          <ButtonLink
            to="/signup"
            size="lg"
            className="justify-center border border-white/25 bg-transparent text-white hover:bg-white/10"
          >
            Create your wardrobe
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Sustainability                                */
/* -------------------------------------------------------------------------- */

const sdgs = [
  {
    tag: 'SDG 12',
    title: 'Responsible Consumption and Production',
    role: 'Primary focus',
    body: 'ReWear is designed around reducing new garment purchases: catalogue what you own, re-wear it, and keep finished items circulating instead of disposing of them.',
    accent: 'bg-[#BF8B2E]',
  },
  {
    tag: 'SDG 13',
    title: 'Climate Action',
    role: 'Secondary focus',
    body: 'Extending garment life avoids the emissions of producing replacements. We reference published research for context and deliberately avoid inventing per-item CO₂ figures.',
    accent: 'bg-[#3F7E44]',
  },
  {
    tag: 'SDG 8',
    title: 'Decent Work and Economic Growth',
    role: 'Secondary focus',
    body: 'The marketplace gives local menders, tailors and small resellers a place to list repair and upcycling services alongside clothing.',
    accent: 'bg-[#A21942]',
  },
];

function SustainabilitySection() {
  return (
    <section className="section-pad">
      <div className="public-container">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <SectionHeader
              eyebrow="Sustainability"
              title="Built around the UN Sustainable Development Goals"
              description="ReWear is a student-built platform, and we are careful about what we claim. These are the goals the product is designed to support — not a certification."
            />
            <div className="mt-7 rounded-2xl border border-line bg-white p-5">
              <p className="flex items-center gap-2 text-[0.8125rem] font-semibold text-ink">
                <ShieldCheck className="h-4 w-4 text-forest" aria-hidden />
                Our claim policy
              </p>
              <ul className="mt-3 space-y-2 text-[0.8125rem] leading-relaxed text-muted">
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                  We count activities you actually logged.
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                  We never convert activities into CO₂ or water savings without a cited method.
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                  We label demo and sample data everywhere it appears.
                </li>
              </ul>
              <Link
                to="/sustainability"
                className="mt-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-forest hover:text-forest-800 focus-ring"
              >
                Read our sustainability approach
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          <ul className="space-y-4">
            {sdgs.map((sdg) => (
              <li key={sdg.tag} className="surface overflow-hidden">
                <div className="flex gap-4 p-5 sm:p-6">
                  <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl text-white ${sdg.accent}`}>
                    <span className="text-center text-[0.625rem] font-bold leading-tight">
                      {sdg.tag.replace('SDG ', 'SDG')}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-lg leading-tight">{sdg.title}</h3>
                      <Badge tone={sdg.role === 'Primary focus' ? 'forest' : 'neutral'}>{sdg.role}</Badge>
                    </div>
                    <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">{sdg.body}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Marketplace preview                             */
/* -------------------------------------------------------------------------- */

const previewListings = [
  {
    title: 'Blue chambray shirt',
    type: 'Exchange',
    image: images.chambrayShirt,
    location: 'Dhanmondi, Dhaka',
    meta: 'Size M · Good condition',
  },
  {
    title: 'Sage floral midi dress',
    type: 'Donation',
    image: images.floralDress,
    location: 'Dhanmondi, Dhaka',
    meta: 'Size S · Excellent',
  },
  {
    title: 'White leather sneakers',
    type: 'Sale',
    image: images.whiteSneakers,
    location: 'Mohammadpur, Dhaka',
    meta: 'EU 40 · Good · $42',
  },
  {
    title: 'Knitwear repair service',
    type: 'Repair',
    image: images.terracottaCardigan,
    location: 'Old Dhaka',
    meta: '3–5 day turnaround',
  },
];

function MarketplacePreview() {
  const { isDemo } = useDemoMode();
  return (
    <section className="border-y border-line bg-white section-pad">
      <div className="public-container">
        <SectionHeader
          eyebrow="Circular marketplace"
          title="Fashion finds a new life here"
          description="Exchange what you have stopped wearing, donate what someone else needs, resell with clear condition notes, or book a repair with a local mender."
          action={
            <ButtonLink to="/marketplace-preview" variant="outline">
              Explore marketplace
              <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          }
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {previewListings.map((listing) => (
            <Link
              key={listing.title}
              to="/marketplace-preview"
              className="group overflow-hidden rounded-2xl border border-line bg-white transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:shadow-lift focus-ring"
            >
              <div className="relative">
                <SafeImage
                  src={listing.image}
                  alt={listing.title}
                  wrapperClassName="aspect-[4/5] w-full"
                  className="transition-transform duration-500 ease-editorial group-hover:scale-[1.03]"
                />
                <span className="absolute left-2.5 top-2.5">
                  <Badge tone={listing.type === 'Donation' ? 'sky' : listing.type === 'Sale' ? 'clay' : listing.type === 'Repair' ? 'peach' : 'forest'}>
                    {listing.type}
                  </Badge>
                </span>
              </div>
              <div className="p-4">
                <h3 className="truncate text-[0.9375rem] font-medium text-ink">{listing.title}</h3>
                <p className="mt-1 text-xs text-muted">{listing.meta}</p>
                <p className="mt-2 flex items-center gap-1 text-2xs text-muted-light">
                  <Package className="h-3 w-3" aria-hidden />
                  {listing.location}
                </p>
              </div>
            </Link>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          {isDemo
            ? 'Sample listings from the demo marketplace — no real transactions take place.'
            : 'Listings shown are examples from the ReWear marketplace.'}
        </p>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Final CTA                                  */
/* -------------------------------------------------------------------------- */

function FinalCTA() {
  return (
    <section className="section-pad">
      <div className="public-container">
        <div className="relative overflow-hidden rounded-[2rem] bg-forest-800 px-6 py-14 text-center sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-forest-600/40 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-peach/20 blur-3xl" aria-hidden />

          <div className="relative mx-auto max-w-2xl">
            <span className="mb-5 inline-grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-peach" aria-hidden>
              <Recycle className="h-6 w-6" />
            </span>
            <h2 className="display-2 text-white">Start with the clothes you already own</h2>
            <p className="mx-auto mt-4 max-w-xl text-[0.9375rem] leading-relaxed text-white/70">
              Create a free ReWear workspace, photograph a few pieces, and see what your wardrobe can
              already do. No purchases, no pressure — just a clearer view of what you have.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <ButtonLink to="/signup" size="lg" variant="peach" className="justify-center">
                Create your free account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </ButtonLink>
              <ButtonLink
                to="/login"
                size="lg"
                className="justify-center border border-white/25 bg-transparent text-white hover:bg-white/10"
              >
                Explore the demo workspace
              </ButtonLink>
            </div>
            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-2xs text-white/50">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3 w-3" aria-hidden />
                No credit card
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Leaf className="h-3 w-3" aria-hidden />
                Demo data stays in your browser
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Shirt className="h-3 w-3" aria-hidden />
                Works with any wardrobe
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <>
      <Hero />
      <ProblemSolution />
      <CoreFeatures />
      <HowItWorks />
      <SustainabilitySection />
      <MarketplacePreview />
      <FinalCTA />
    </>
  );
}
