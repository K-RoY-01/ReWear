import { ArrowRight, BarChart3, Check, MessageSquareOff, ScanLine, Shirt, Sparkles } from 'lucide-react';
import { ButtonLink } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Card, SectionHeader } from '@/components/common/Card';
import { SafeImage } from '@/components/common/SafeImage';
import { images } from '@/assets/images';

const steps = [
  {
    icon: Shirt,
    title: 'Upload and organize your clothes',
    summary: 'One photo per garment is enough to start.',
    detail:
      'Add a photo, then confirm the category, colour, condition, material and any notes. Every item becomes a record you can search, filter and update — including a wear history you can keep accurate with one tap.',
    outputs: ['A searchable wardrobe', 'Category and colour filters', 'Wear counts per item'],
    image: images.oxfordShirt,
  },
  {
    icon: ScanLine,
    title: 'Analyze clothing with AI',
    summary: 'A structured report, not a black box.',
    detail:
      'The analyzer returns category, colour, pattern, style, apparent material and visible condition observations, plus a recommended lifecycle action. Each field has a confidence value you can see, and every attribute is editable before you save. If the analysis cannot tell — for example the fibre composition from a photo — it says so instead of guessing.',
    outputs: ['Lifecycle recommendation', 'Visible-issue observations', 'Fully editable attributes'],
    image: images.denimJacket,
  },
  {
    icon: Sparkles,
    title: 'Discover outfits and circular opportunities',
    summary: 'Style what you own, then move on what you do not.',
    detail:
      'Choose an occasion, style, weather and colour preference and ReWear builds outfits strictly from items in your wardrobe — with a preference for pieces you rarely wear. If something no longer fits your life, the marketplace handles exchange, donation, resale intent or a repair booking.',
    outputs: ['Saved outfit combinations', 'Underused-item nudges', 'Exchange, donate, repair, resell'],
    image: images.linenBlazer,
  },
  {
    icon: BarChart3,
    title: 'Track your sustainability activities',
    summary: 'Counts of what you did, with the rules published.',
    detail:
      'Every repair, donation, completed exchange, resale and re-wear event is recorded with a date and status. Your sustainability score is a transparent, rule-based tally of those records — not an environmental measurement — and the scoring table is visible in the app.',
    outputs: ['Activity timeline', 'Rule-based score', 'Achievement progress from real events'],
    image: images.floralDress,
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="public-container py-14 sm:py-20">
          <div className="max-w-3xl">
            <p className="eyebrow mb-3">How ReWear works</p>
            <h1 className="display-2">Four steps, one connected wardrobe</h1>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-soft">
              ReWear is not a chatbot and it is not a shop. It is a working system for the clothes
              you already own — each step feeds the next, and nothing is invented along the way.
            </p>
          </div>

          <div className="mt-10 grid gap-3 sm:grid-cols-4">
            {steps.map((step, index) => (
              <div key={step.title} className="rounded-xl border border-line bg-cream/60 p-3.5">
                <p className="font-serif text-lg text-forest">0{index + 1}</p>
                <p className="mt-1 text-[0.8125rem] font-medium leading-snug text-ink">{step.title}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="public-container space-y-6">
          {steps.map((step, index) => (
            <Card key={step.title} className="overflow-hidden">
              <div className={`grid gap-0 lg:grid-cols-2 ${index % 2 === 1 ? 'lg:[&>*:first-child]:order-2' : ''}`}>
                <div className="p-6 sm:p-9">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sage text-forest" aria-hidden>
                      <step.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-muted-light">
                        Step {index + 1}
                      </p>
                      <h2 className="font-serif text-xl leading-tight">{step.title}</h2>
                    </div>
                  </div>
                  <p className="mt-4 text-[0.9375rem] font-medium text-forest-800">{step.summary}</p>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{step.detail}</p>
                  <ul className="mt-5 space-y-2">
                    {step.outputs.map((output) => (
                      <li key={output} className="flex items-center gap-2 text-[0.8125rem] text-ink-soft">
                        <Check className="h-4 w-4 shrink-0 text-forest" aria-hidden />
                        {output}
                      </li>
                    ))}
                  </ul>
                </div>
                <SafeImage
                  src={step.image}
                  alt={step.title}
                  wrapperClassName="min-h-[16rem] w-full lg:min-h-[22rem]"
                />
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-white py-14">
        <div className="public-container">
          <SectionHeader
            eyebrow="Design decisions"
            title="What ReWear deliberately does not do"
            description="Some product choices matter more than features. These limits keep the platform honest."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: MessageSquareOff,
                title: 'No AI chatbot',
                body: 'Both AI features are structured tools with clear inputs and reviewable outputs — not open-ended conversation.',
              },
              {
                icon: BarChart3,
                title: 'No invented impact figures',
                body: 'We show activity counts you can verify. CO₂ and water savings are not calculated without a defensible, cited method.',
              },
              {
                icon: Check,
                title: 'No fake completions',
                body: 'A request is pending until someone answers it, and a transaction is only complete when a participant says so.',
              },
            ].map((item) => (
              <Card key={item.title} className="p-5">
                <span className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-forest-50 text-forest" aria-hidden>
                  <item.icon className="h-4 w-4" />
                </span>
                <h3 className="font-serif text-lg leading-snug">{item.title}</h3>
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="public-container text-center">
          <Badge tone="forest" size="md">
            Ready when you are
          </Badge>
          <h2 className="display-2 mx-auto mt-4 max-w-xl">Try the whole workflow in demo mode</h2>
          <p className="mx-auto mt-3 max-w-lg text-[0.9375rem] leading-relaxed text-muted">
            The demo workspace is pre-loaded with a sample wardrobe, listings and activity history so
            you can walk through every screen immediately.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink to="/login" size="lg">
              Open the demo workspace
              <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
            <ButtonLink to="/features" size="lg" variant="outline">
              Browse the features
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
