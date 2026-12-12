import { ArrowRight, Award, BookOpen, ExternalLink, Leaf, Recycle, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { methodologyReferences } from '@/services/sustainability.service';

const sdgs = [
  {
    tag: 'SDG 12',
    title: 'Responsible Consumption and Production',
    role: 'Primary focus',
    colour: 'bg-[#BF8B2E]',
    commitments: [
      'Design the default path away from new purchases: wardrobe first, marketplace second.',
      'Make repair visible as a first-class option, not an afterthought.',
      'Track reuse events so consumption reduction is measurable inside the app.',
    ],
  },
  {
    tag: 'SDG 13',
    title: 'Climate Action',
    role: 'Secondary focus',
    colour: 'bg-[#3F7E44]',
    commitments: [
      'Keep garments in use to avoid the emissions embedded in replacements.',
      'Cite published research when discussing footprint, and label it as context.',
      'Refuse to display invented per-item CO₂ savings.',
    ],
  },
  {
    tag: 'SDG 8',
    title: 'Decent Work and Economic Growth',
    role: 'Secondary focus',
    colour: 'bg-[#A21942]',
    commitments: [
      'Give local menders, tailors and small resellers a listing format that fits their work.',
      'Let repair services advertise turnaround and scope transparently.',
      'Surface condition and history so second-hand trade is fair to both sides.',
    ],
  },
];

const principles = [
  {
    icon: ShieldCheck,
    title: 'Counts, not claims',
    body: 'We show how many repairs, donations and exchanges you logged. We do not multiply those counts by invented impact factors.',
  },
  {
    icon: BookOpen,
    title: 'Cited context',
    body: 'Where research is relevant we name the source and explain the scope of the finding — including where it does not apply.',
  },
  {
    icon: Award,
    title: 'Transparent scoring',
    body: 'The sustainability score uses published weights, shown in-app, and is explicitly described as an activity metric rather than an environmental measurement.',
  },
  {
    icon: Recycle,
    title: 'No assumed completions',
    body: 'A donation, exchange or repair is only counted once you confirm it happened. Pending is pending.',
  },
];

export default function SustainabilityPublicPage() {
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="public-container py-14 sm:py-20">
          <div className="max-w-3xl">
            <p className="eyebrow mb-3">Sustainability</p>
            <h1 className="display-2">What we claim, and what we refuse to claim</h1>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-soft">
              ReWear exists to extend the working life of clothing. Because sustainability claims are
              easy to overstate, this page sets out exactly what the platform measures, what it
              references, and where the limits are.
            </p>
          </div>
          <div className="mt-9 grid gap-3 sm:grid-cols-3">
            {[
              { icon: Leaf, label: 'Activity counts you created', value: 'Measured in-app' },
              { icon: BookOpen, label: 'Third-party research', value: 'Cited, not extrapolated' },
              { icon: ShieldCheck, label: 'Carbon & water savings', value: 'Not calculated' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-cream/60 p-4">
                <item.icon className="h-4 w-4 text-forest" aria-hidden />
                <p className="mt-2 font-serif text-lg leading-tight">{item.value}</p>
                <p className="mt-0.5 text-xs text-muted">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="public-container">
          <h2 className="display-2 max-w-2xl">Aligned with three UN Sustainable Development Goals</h2>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {sdgs.map((sdg) => (
              <Card key={sdg.tag} className="flex flex-col p-6">
                <div className="flex items-center gap-3">
                  <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl text-white ${sdg.colour}`}>
                    <span className="text-center text-[0.625rem] font-bold leading-tight">{sdg.tag}</span>
                  </span>
                  <div>
                    <Badge tone={sdg.role === 'Primary focus' ? 'forest' : 'neutral'}>{sdg.role}</Badge>
                    <h3 className="mt-1.5 font-serif text-lg leading-tight">{sdg.title}</h3>
                  </div>
                </div>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {sdg.commitments.map((commitment) => (
                    <li key={commitment} className="flex gap-2 text-[0.8125rem] leading-relaxed text-muted">
                      <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                      {commitment}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-white section-pad">
        <div className="public-container">
          <h2 className="display-2 max-w-2xl">Four principles behind every number in the app</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {principles.map((principle) => (
              <div key={principle.title} className="rounded-2xl border border-line bg-cream/60 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-forest shadow-soft" aria-hidden>
                  <principle.icon className="h-4 w-4" />
                </span>
                <h3 className="mt-3 font-serif text-lg leading-snug">{principle.title}</h3>
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted">{principle.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="public-container">
          <h2 className="display-2 max-w-2xl">Sources we reference</h2>
          <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-muted">
            These references inform the framing of the product. They are not converted into per-item
            savings, because doing so would require assumptions about garment type, fibre, transport
            and replacement behaviour that we cannot verify.
          </p>
          <div className="mt-8 space-y-4">
            {methodologyReferences.map((reference) => (
              <Card key={reference.id} className="p-5 sm:p-6">
                <p className="font-serif text-lg leading-snug">“{reference.claim}”</p>
                <p className="mt-2 text-[0.8125rem] font-medium text-forest-800">{reference.source}</p>
                <p className="mt-2 text-[0.8125rem] leading-relaxed text-muted">{reference.note}</p>
                <a
                  href={reference.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-3 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-forest hover:text-forest-800 focus-ring"
                >
                  Read the source
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-forest-800 py-16 text-white sm:py-20">
        <div className="public-container flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <h2 className="display-2 text-white">See your own numbers</h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-white/70">
              The sustainability dashboard shows the actions you have logged, the rules behind your
              score, and the achievements you have unlocked from real events.
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-2xs text-white/50">
              <Users className="h-3 w-3" aria-hidden />
              Demo workspaces include labelled sample activity so you can explore the charts.
            </p>
          </div>
          <ButtonLink to="/signup" size="lg" variant="peach" className="shrink-0">
            Start tracking
            <ArrowRight className="h-4 w-4" aria-hidden />
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
