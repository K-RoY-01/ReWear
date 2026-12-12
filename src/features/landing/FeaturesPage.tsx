import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  HeartHandshake,
  Info,
  RefreshCw,
  ScanLine,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { SafeImage } from '@/components/common/SafeImage';
import { images } from '@/assets/images';

const features = [
  {
    id: 'analyzer',
    icon: ScanLine,
    eyebrow: 'AI feature 01',
    title: 'AI Clothing Lifecycle Analyzer',
    intro:
      'Give every clothing item a second chance. Upload a photo and ReWear returns a structured lifecycle report you can review, correct and save back to your wardrobe.',
    image: images.denimJacket,
    capabilities: [
      'Drag-and-drop or file-picker upload with size and type validation',
      'Clothing identification: category, colour, pattern, style, likely material',
      'Apparent-condition observations with per-field confidence values',
      'A single recommended action: reuse, repair, donate, exchange, resell, upcycle, recycle or manual review',
      'Editable attributes — nothing is saved until you confirm it',
      'Saved items flow straight into My Wardrobe and the outfit recommender',
    ],
    limits: [
      'Cannot verify fibre composition, age or hidden damage from a photo',
      'Materials and conditions are described as “likely” or “apparent”',
    ],
    to: '/app/analyzer',
    cta: 'Open the analyzer',
  },
  {
    id: 'outfits',
    icon: Sparkles,
    eyebrow: 'AI feature 02',
    title: 'AI Sustainable Outfit Recommender',
    intro:
      'Style more, buy less. ReWear composes outfits from the clothes you already own, using your occasion, style, weather and colour preferences as constraints.',
    image: images.linenBlazer,
    capabilities: [
      'Preference form: occasion, style, weather, colour, comfort and underuse priorities',
      'Select specific wardrobe items, or let ReWear choose from everything you own',
      'Multiple outfit options per generation, each with styling tips',
      'Every returned item id is validated against your real wardrobe before rendering',
      'Save outfits, request another combination, or swap a single item',
      'Saved outfits appear in Saved Outfits and link back to the wardrobe items',
    ],
    limits: [
      'Never recommends a garment you do not own',
      'Weather guidance is advisory only — you decide what to wear',
    ],
    to: '/app/outfits',
    cta: 'Generate an outfit',
  },
  {
    id: 'marketplace',
    icon: RefreshCw,
    eyebrow: 'Platform feature',
    title: 'Circular Fashion Marketplace',
    intro:
      'Fashion finds a new life here. Exchange, donate, resell or book a repair — with every request and handover tracked from pending to completed.',
    image: images.chambrayShirt,
    capabilities: [
      'Search, category, condition, listing-type, location and sort filters',
      'Four listing types with type-specific actions and forms',
      'Requests with ownership-aware permissions: owners respond, requesters cancel',
      'My Listings management: edit, deactivate, mark unavailable',
      'Transactions that open on acceptance and close only when completed',
      'Completed circular transactions feed the sustainability log',
    ],
    limits: [
      'ReWear does not process payments or arrange delivery',
      'Nothing is marked completed automatically — a participant confirms it',
    ],
    to: '/app/marketplace',
    cta: 'Browse the marketplace',
  },
  {
    id: 'dashboard',
    icon: BarChart3,
    eyebrow: 'Platform feature',
    title: 'Fashion Sustainability Dashboard',
    intro:
      'Your small actions create a better future — and you can see exactly which actions they were, because every metric is derived from records you created.',
    image: images.floralDress,
    capabilities: [
      'Summary counts for reuse, repair, donation, exchange and resale',
      'Charts for monthly circular activity and distribution by action type',
      'A rule-based score with its weights published in the interface',
      'Achievements unlocked from real events, with progress toward the next',
      'Full activity history with dates, statuses and related items',
      'Documented research references instead of invented savings figures',
    ],
    limits: [
      'The score is an engagement metric, not a certified environmental measure',
      'No CO₂ or water figure is shown without a cited methodology',
    ],
    to: '/app/sustainability',
    cta: 'View your sustainability page',
  },
];

export default function FeaturesPage() {
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="public-container py-14 sm:py-20">
          <div className="max-w-3xl">
            <p className="eyebrow mb-3">Features</p>
            <h1 className="display-2">Four tools that keep clothing in circulation</h1>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-soft">
              Two AI-assisted tools that analyse and style, and two platform tools that move garments
              between people and track what actually happened.
            </p>
          </div>
          <div className="mt-9 flex flex-wrap gap-2">
            {features.map((feature) => (
              <Link
                key={feature.id}
                to={`#${feature.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-cream px-3.5 py-1.5 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:border-forest-300 hover:bg-forest-50 hover:text-forest-800 focus-ring"
              >
                <feature.icon className="h-3.5 w-3.5" aria-hidden />
                {feature.title.replace('AI ', '')}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="public-container py-14 sm:py-20">
        <div className="space-y-6">
          {features.map((feature) => (
            <Card key={feature.id} id={feature.id} className="scroll-mt-24 overflow-hidden">
              <div className="grid lg:grid-cols-[1fr_0.8fr]">
                <div className="p-6 sm:p-9">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sage text-forest" aria-hidden>
                      <feature.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-forest">
                        {feature.eyebrow}
                      </p>
                      <h2 className="font-serif text-xl leading-tight sm:text-2xl">{feature.title}</h2>
                    </div>
                  </div>

                  <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-soft">{feature.intro}</p>

                  <div className="mt-6 grid gap-6 sm:grid-cols-2">
                    <div>
                      <p className="mb-2.5 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
                        What it does
                      </p>
                      <ul className="space-y-2">
                        {feature.capabilities.map((capability) => (
                          <li key={capability} className="flex gap-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                            {capability}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-2.5 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
                        Honest limits
                      </p>
                      <ul className="space-y-2">
                        {feature.limits.map((limit) => (
                          <li key={limit} className="flex gap-2 text-[0.8125rem] leading-relaxed text-muted">
                            <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4453A]" aria-hidden />
                            {limit}
                          </li>
                        ))}
                      </ul>
                      <ButtonLink to={feature.to} size="sm" className="mt-5">
                        {feature.cta}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </ButtonLink>
                    </div>
                  </div>
                </div>
                <SafeImage
                  src={feature.image}
                  alt={feature.title}
                  wrapperClassName="min-h-[15rem] w-full lg:min-h-full"
                />
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-forest-200 bg-forest-50 p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 font-serif text-xl">
                <Info className="h-4 w-4 text-forest" aria-hidden />
                How the AI features connect to a backend
              </p>
              <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">
                In API mode the frontend calls <code className="rounded bg-white px-1 py-0.5 text-xs">POST /api/ai/analyze-clothing</code>{' '}
                and <code className="rounded bg-white px-1 py-0.5 text-xs">POST /api/ai/recommend-outfits</code> on the
                Express backend. Provider keys never reach the browser. Without a backend, clearly
                labelled sample engines keep the whole flow testable.
              </p>
            </div>
            <Badge tone="sage" size="md" className="shrink-0">
              <HeartHandshake className="h-3.5 w-3.5" aria-hidden />
              Same UI in both modes
            </Badge>
          </div>
        </div>
      </div>
    </>
  );
}
