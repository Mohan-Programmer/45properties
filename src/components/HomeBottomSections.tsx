import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  Calculator,
  Camera,
  Check,
  Clock,
  Hammer,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ScanSearch,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  COMPANY,
  LOGO_SRC,
  buildWhatsappGeneralUrl,
  computeEmi,
  computePlotRates,
  formatCompactRupees,
  formatIndianCurrency,
  formatPrice,
  getLocalityCounts,
  getLocalityMeta,
  handlePropertyImageError,
  resolveMediaUrl,
} from '../lib/properties';
import type {VisitInterest, VisitLanguage} from '../lib/firestorePayload';
import {getFriendlyErrorMessage} from '../lib/firebase';
import {useFirebase} from './FirebaseContext';
import {PropertyCard} from './PropertyCard';
import {Link} from './RouterLink';

const HANDPICKED_TABS = [
  {id: 'all', label: 'All'},
  {id: 'homes', label: 'Homes'},
  {id: 'plots', label: 'Plots'},
  {id: 'farm', label: 'Farm land'},
  {id: 'commercial', label: 'Commercial'},
  {id: 'rent', label: 'Rent & lease'},
] as const;

type HandpickedTabId = (typeof HANDPICKED_TABS)[number]['id'];

export function HandpickedSection() {
  const {publicProperties} = useFirebase();
  const [tab, setTab] = useState<HandpickedTabId>('all');

  const visibleListings = useMemo(() => {
    if (tab === 'all') {
      const featured = publicProperties.filter((p) => p.featured);
      return (featured.length > 0 ? featured : publicProperties).slice(0, 6);
    }
    if (tab === 'homes') {
      return publicProperties
        .filter(
          (p) =>
            p.purpose === 'sale' &&
            (p.type === 'house' || p.type === 'apartment'),
        )
        .slice(0, 6);
    }
    if (tab === 'plots') {
      return publicProperties.filter((p) => p.type === 'plot').slice(0, 6);
    }
    if (tab === 'farm') {
      return publicProperties.filter((p) => p.type === 'farm').slice(0, 6);
    }
    if (tab === 'commercial') {
      return publicProperties
        .filter((p) => p.type === 'commercial')
        .slice(0, 6);
    }
    return publicProperties.filter((p) => p.purpose === 'rent').slice(0, 6);
  }, [publicProperties, tab]);

  return (
    <section className="mx-auto max-w-content px-4 py-24 sm:px-6">
      <div className="flex min-w-0 flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
            Fresh this month
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            Handpicked properties
          </h2>
        </div>

        <div
          className="flex max-w-full min-w-0 gap-1 overflow-x-auto rounded-full bg-sage/70 p-1"
          role="tablist"
          aria-label="Filter handpicked properties"
        >
          {HANDPICKED_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-forest text-cream'
                    : 'text-ink/70 hover:text-forest'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {visibleListings.length > 0 ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleListings.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-3xl bg-card p-10 text-center ring-1 ring-border">
          <p className="font-display text-2xl font-semibold text-forest">
            {publicProperties.length === 0
              ? 'No properties listed yet'
              : 'No listings in this category yet'}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {publicProperties.length === 0
              ? 'Verified properties published from the admin console will appear here.'
              : 'Try another category tab or view all Salem listings.'}
          </p>
          {tab !== 'all' && publicProperties.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('all')}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream hover:bg-leaf"
            >
              Show featured listings
            </button>
          )}
        </div>
      )}

      <div className="mt-12 text-center">
        <Link
          to="/properties"
          className="inline-flex items-center gap-2 rounded-full border border-forest/25 bg-card px-7 py-3.5 text-sm font-semibold text-forest hover:bg-forest hover:text-cream"
        >
          View all {publicProperties.length} properties
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

export function FarmCompareSection() {
  const {publicProperties} = useFirebase();
  const farmListings = useMemo(
    () => publicProperties.filter((p) => p.type === 'farm'),
    [publicProperties],
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    farmListings.slice(0, 3).map((f) => f.id),
  );

  useEffect(() => {
    setSelectedIds((prev) => {
      const valid = prev.filter((id) => farmListings.some((f) => f.id === id));
      if (valid.length > 0) return valid;
      return farmListings.slice(0, 3).map((f) => f.id);
    });
  }, [farmListings]);

  const selectedFarms = useMemo(() => {
    const matched = farmListings.filter((f) => selectedIds.includes(f.id));
    return matched.length > 0 ? matched : farmListings.slice(0, 3);
  }, [farmListings, selectedIds]);

  const lowestPerAcre = useMemo(() => {
    const rates = selectedFarms
      .filter((f) => f.price != null && f.area > 0)
      .map((f) => (f.price as number) / f.area);
    return rates.length ? Math.min(...rates) : null;
  }, [selectedFarms]);

  const toggleFarm = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  return (
    <section
      id="farm-compare"
      className="scroll-mt-24 bg-sage/50 py-24"
    >
      <div className="mx-auto max-w-content px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
          Farm land tool
        </p>
        <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
          Compare farm lands side by side
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Pick up to three farms. Compare price per acre, size, locality and
          highlights at a glance.
        </p>

        {farmListings.length === 0 ? (
          <div className="mt-10 rounded-3xl bg-card p-10 text-center ring-1 ring-border">
            <p className="font-display text-2xl font-semibold text-forest">
              No farm land listings available yet
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Farm land listings will appear here for side-by-side per-acre
              comparison once published.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
            <aside className="h-fit min-w-0 rounded-3xl bg-card p-5 ring-1 ring-border">
              <h3 className="font-semibold">Farm land listings</h3>
              <ul className="mt-4 space-y-2">
                {farmListings.map((farm) => {
                  const pressed = selectedIds.includes(farm.id);
                  return (
                    <li key={farm.id}>
                      <button
                        type="button"
                        aria-pressed={pressed}
                        onClick={() => toggleFarm(farm.id)}
                        className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition ${
                          pressed
                            ? 'bg-sage ring-1 ring-leaf'
                            : 'hover:bg-sage/40'
                        }`}
                      >
                        <img
                          src={resolveMediaUrl(farm.image)}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={(e) =>
                            handlePropertyImageError(e.currentTarget, farm.type)
                          }
                          className="size-14 shrink-0 rounded-xl object-cover"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {farm.title}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {farm.area} {farm.areaUnit} ·{' '}
                            {formatPrice(farm.price, farm.purpose, farm.priceType)}
                          </span>
                        </span>
                        <span
                          className={`flex size-6 shrink-0 items-center justify-center rounded-full ${
                            pressed
                              ? 'bg-leaf text-cream'
                              : 'border border-border bg-card text-transparent'
                          }`}
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            <div className="min-w-0 overflow-x-auto rounded-3xl bg-card ring-1 ring-border">
              <table className="w-full min-w-[540px] text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="p-4 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Compare
                    </th>
                    {selectedFarms.map((farm) => (
                      <th key={farm.id} className="p-4 text-left align-top">
                        <span className="block font-mono text-[11px] font-medium text-leaf">
                          {farm.id}
                        </span>
                        <Link
                          to={`/property/${farm.slug}`}
                          className="mt-1 block font-display text-base font-semibold text-forest hover:text-leaf"
                        >
                          {farm.title}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border">
                    <td className="p-4 font-medium text-muted-foreground">
                      Price per acre
                    </td>
                    {selectedFarms.map((farm) => {
                      const perAcre =
                        farm.price != null ? farm.price / farm.area : null;
                      const isLowest =
                        perAcre != null &&
                        lowestPerAcre != null &&
                        Math.abs(perAcre - lowestPerAcre) < 1;
                      return (
                        <td
                          key={farm.id}
                          className={`p-4 font-semibold ${
                            isLowest ? 'text-leaf' : 'text-ink'
                          }`}
                        >
                          {perAcre != null ? formatCompactRupees(perAcre) : '—'}
                          {isLowest && selectedFarms.length > 1
                            ? ' · lowest'
                            : ''}
                        </td>
                      );
                    })}
                  </tr>
                  <tr className="border-b border-border">
                    <td className="p-4 font-medium text-muted-foreground">
                      Total size
                    </td>
                    {selectedFarms.map((farm) => (
                      <td key={farm.id} className="p-4">
                        {farm.area} {farm.areaUnit}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b border-border">
                    <td className="p-4 font-medium text-muted-foreground">
                      Total price
                    </td>
                    {selectedFarms.map((farm) => (
                      <td
                        key={farm.id}
                        className="p-4 font-semibold text-forest"
                      >
                        {formatPrice(farm.price, farm.purpose, farm.priceType)}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b border-border">
                    <td className="p-4 font-medium text-muted-foreground">
                      Locality
                    </td>
                    {selectedFarms.map((farm) => (
                      <td key={farm.id} className="p-4">
                        {getLocalityMeta(farm.locality).name}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b border-border">
                    <td className="p-4 font-medium text-muted-foreground">
                      Highlights
                    </td>
                    {selectedFarms.map((farm) => (
                      <td
                        key={farm.id}
                        className="p-4 text-xs leading-relaxed text-muted-foreground"
                      >
                        {farm.highlights.slice(0, 3).join(', ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-muted-foreground">
                      Details
                    </td>
                    {selectedFarms.map((farm) => (
                      <td key={farm.id} className="p-4">
                        <Link
                          to={`/property/${farm.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-leaf hover:text-forest"
                        >
                          View details
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="mt-6 text-xs text-muted-foreground">
          Always ask for the patta, chitta and EC copies before you pay an
          advance. Details are shared by the seller and checked by our team
          during the site visit.
        </p>
      </div>
    </section>
  );
}

export function NeighbourhoodsSection() {
  const {publicProperties} = useFirebase();
  const counts = getLocalityCounts(publicProperties);

  const cards = [
    {
      slug: 'yercaud-foothills',
      name: 'Yercaud foothills',
      distance: '18 km from Five Roads',
      subtitle: 'Cool weather, orchards and weekend homes',
      image: '/img/yercaud.jpg',
      className: 'h-96 md:col-span-2 md:row-span-2 md:h-auto',
      titleClass: 'text-4xl',
    },
    {
      slug: 'omalur',
      name: 'Omalur',
      distance: '16 km',
      subtitle: 'Airport side, fast-growing plot layouts',
      image: '/img/plot.jpg',
      className: 'h-60',
      titleClass: 'text-2xl',
    },
    {
      slug: 'attur',
      name: 'Attur',
      distance: '52 km',
      subtitle: 'Fertile farm land on the Vasishta river belt',
      image: '/img/farm.jpg',
      className: 'h-60',
      titleClass: 'text-2xl',
    },
    {
      slug: 'fairlands',
      name: 'Fairlands',
      distance: 'City centre',
      subtitle: 'Salem’s most sought-after residential area',
      image: '/img/hero-salem.jpg',
      className: 'h-60 md:col-span-3 md:h-56',
      titleClass: 'text-2xl',
    },
  ];

  return (
    <section className="bg-forestdeep py-24 text-cream">
      <div className="mx-auto max-w-content px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sprout">
          Neighbourhoods
        </p>
        <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
          Explore Salem&apos;s neighbourhoods
        </h2>

        <div className="mt-10 grid gap-4 md:grid-cols-3 md:grid-rows-2">
          {cards.map((card) => {
            const c = counts[card.slug] ?? 0;
            return (
              <Link
                key={card.slug}
                to={`/properties?loc=${card.slug}`}
                className={`group relative overflow-hidden rounded-3xl ${card.className}`}
              >
                <img
                  src={card.image}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105 motion-reduce:transition-none"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-forestdeep via-forestdeep/40 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sprout">
                    {c} {c === 1 ? 'listing' : 'listings'} · {card.distance}
                  </p>
                  <h3
                    className={`mt-1 font-display font-semibold ${card.titleClass}`}
                  >
                    {card.name}
                  </h3>
                  <p className="mt-1 text-sm text-cream/75">{card.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PlotRateBoardSection() {
  const {publicProperties} = useFirebase();
  const rows = useMemo(() => computePlotRates(publicProperties), [publicProperties]);

  return (
    <section className="mx-auto max-w-content px-4 py-24 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
            Market check
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            Plot rate board
          </h2>
          <p className="mt-4 text-muted-foreground">
            Average asking price per cent across our current plot listings. Use
            it as a starting point before you negotiate.
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            Government guideline values are published on tnreginet.gov.in.
            Asking prices are not guideline values.
          </p>
          <Link
            to="/properties?type=plot"
            className="mt-6 inline-flex items-center gap-1.5 font-semibold text-leaf hover:text-forest"
          >
            All plots
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="overflow-hidden rounded-3xl bg-card ring-1 ring-border">
          <table className="w-full text-sm">
            <thead className="bg-forest text-left text-cream">
              <tr>
                <th className="p-4 font-medium">Locality</th>
                <th className="p-4 font-medium">Avg. per cent</th>
                <th className="hidden p-4 font-medium sm:table-cell">Plots</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="p-8 text-center text-sm text-muted-foreground"
                  >
                    No priced plot listings published yet. Average rates per
                    cent appear here automatically once plot listings are added.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.locality}
                    className="border-b border-border last:border-0"
                  >
                    <td className="p-4">
                      <span className="font-semibold text-ink">{row.name}</span>
                      {row.tamil && (
                        <span className="ml-2 font-tamil text-xs text-muted-foreground">
                          {row.tamil}
                        </span>
                      )}
                    </td>
                    <td className="p-4 font-display text-lg font-semibold text-forest">
                      {formatCompactRupees(row.avgPerCent)}
                    </td>
                    <td className="hidden p-4 text-muted-foreground sm:table-cell">
                      {row.plotCount}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function StorySection() {
  return (
    <section
      id="story"
      className="relative scroll-mt-24 overflow-hidden bg-forest py-24 text-cream"
    >
      <div
        className="leaf-pattern absolute inset-0 opacity-50"
        aria-hidden="true"
      />
      <div className="relative mx-auto grid max-w-content items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sprout">
            Our story
          </p>
          <h2 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Rooted in the hills, orchards and streets of{' '}
            <em className="italic text-sprout">Salem.</em>
          </h2>
          <p className="mt-6 max-w-xl leading-relaxed text-cream/80">
            Salem is the city of mangoes, steel and the Shevaroy hills. Families
            here buy land to keep it for generations. 45 Properties was set up
            to make that decision easier, with honest prices, real photos and
            documents checked before anything is listed.
          </p>
          <p className="mt-4 max-w-xl leading-relaxed text-cream/80">
            We are a local team. We walk every plot, test every borewell claim
            we can, and sit with you through registration.
          </p>
        </div>

        <div className="flex items-center justify-center">
          <div className="overflow-hidden rounded-full bg-white p-5 shadow-2xl ring-8 ring-cream/15">
            <img
              src={LOGO_SRC}
              alt="45 Properties Salem logo"
              className="size-56 rounded-full object-contain sm:size-64"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function WhyUsSection() {
  const pillars = [
    {
      title: 'Checked before it goes live',
      body: 'Our team visits each property and reviews the title documents before publishing.',
      icon: ScanSearch,
      offset: false,
    },
    {
      title: 'Real photos and walk-throughs',
      body: 'What you see online is what you see on the site visit. No stock photos of other homes.',
      icon: Camera,
      offset: true,
    },
    {
      title: 'Construction know-how',
      body: 'We look at the structure, drainage and approvals, not only the price tag.',
      icon: Hammer,
      offset: false,
    },
    {
      title: 'The sums, done for you',
      body: 'EMI, registration cost and cents-to-sq-ft conversions, ready when you need them.',
      icon: Calculator,
      offset: true,
    },
  ];

  return (
    <section className="mx-auto max-w-content px-4 py-24 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
        Why 45 Properties
      </p>
      <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
        Trust, built the Salem way
      </h2>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className={`rounded-3xl p-7 ring-1 ring-border ${
                pillar.offset ? 'bg-sage/60 lg:translate-y-6' : 'bg-card'
              }`}
            >
              <span className="flex size-12 items-center justify-center rounded-2xl bg-forest text-sprout">
                <Icon className="size-6" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{pillar.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {pillar.body}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ProcessSection() {
  const steps = [
    {
      num: '01',
      title: 'Tell us your need',
      body: 'Budget, locality and type. Call or WhatsApp us, in Tamil or English.',
    },
    {
      num: '02',
      title: 'Site visit',
      body: 'We shortlist and take you to see the properties, often on the same day.',
    },
    {
      num: '03',
      title: 'Document review',
      body: 'Patta, chitta, EC, approvals and the parent deed checked with you.',
    },
    {
      num: '04',
      title: 'Registration',
      body: 'We coordinate the sale agreement, stamp duty and registration office visit.',
    },
  ];

  return (
    <section className="mx-auto max-w-content px-4 pb-24 pt-10 sm:px-6">
      <div className="rounded-[2rem] bg-card p-8 ring-1 ring-border sm:p-12">
        <h3 className="font-display text-3xl font-semibold">
          From first visit to <em className="italic text-leaf">Griha Pravesam</em>
        </h3>
        <ol className="mt-10 grid gap-8 md:grid-cols-4">
          {steps.map((s) => (
            <li key={s.num} className="relative">
              <span className="font-display text-5xl font-semibold text-sprout">
                {s.num}
              </span>
              <p className="mt-3 font-semibold">{s.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function EmiCalculatorSection() {
  const [loanAmount, setLoanAmount] = useState(3500000);
  const [interestRate, setInterestRate] = useState(8.6);
  const [tenureYears, setTenureYears] = useState(20);

  const {emi, totalInterest} = useMemo(
    () => computeEmi(loanAmount, interestRate, tenureYears),
    [loanAmount, interestRate, tenureYears],
  );

  return (
    <section
      id="emi"
      className="mx-auto max-w-content scroll-mt-24 px-4 pb-24 sm:px-6"
    >
      <div className="grid overflow-hidden rounded-[2rem] ring-1 ring-border lg:grid-cols-2">
        <div className="bg-card p-8 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
            Property tools
          </p>
          <h3 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
            Home loan EMI calculator
          </h3>

          <div className="mt-8 space-y-7">
            <div>
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="sl-Loanamount"
                  className="text-sm font-medium text-muted-foreground"
                >
                  Loan amount
                </label>
                <span className="font-display text-xl font-semibold text-forest tabular-nums">
                  {formatCompactRupees(loanAmount)}
                </span>
              </div>
              <input
                id="sl-Loanamount"
                type="range"
                min={500000}
                max={20000000}
                step={100000}
                value={loanAmount}
                onChange={(e) => setLoanAmount(Number(e.target.value))}
                className="mt-3 w-full accent-[#2f7d32]"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="sl-Interestrate"
                  className="text-sm font-medium text-muted-foreground"
                >
                  Interest rate
                </label>
                <span className="font-display text-xl font-semibold text-forest tabular-nums">
                  {interestRate.toFixed(2)} %
                </span>
              </div>
              <input
                id="sl-Interestrate"
                type="range"
                min={6}
                max={15}
                step={0.05}
                value={interestRate}
                onChange={(e) => setInterestRate(Number(e.target.value))}
                className="mt-3 w-full accent-[#2f7d32]"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="sl-Tenure"
                  className="text-sm font-medium text-muted-foreground"
                >
                  Tenure
                </label>
                <span className="font-display text-xl font-semibold text-forest tabular-nums">
                  {tenureYears} {tenureYears === 1 ? 'year' : 'years'}
                </span>
              </div>
              <input
                id="sl-Tenure"
                type="range"
                min={1}
                max={30}
                step={1}
                value={tenureYears}
                onChange={(e) => setTenureYears(Number(e.target.value))}
                className="mt-3 w-full accent-[#2f7d32]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between bg-forest p-8 text-cream sm:p-10">
          <div>
            <p className="text-sm text-cream/70">Monthly EMI</p>
            <p className="mt-2 font-display text-5xl font-semibold text-sprout tabular-nums sm:text-6xl">
              {formatIndianCurrency(emi)}
            </p>
            <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-cream/15 pt-6">
              <div>
                <dt className="text-xs uppercase tracking-wider text-cream/65">
                  Principal
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">
                  {formatIndianCurrency(loanAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-cream/65">
                  Total interest
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">
                  {formatIndianCurrency(totalInterest)}
                </dd>
              </div>
            </dl>
          </div>
          <p className="mt-8 text-xs text-cream/65">
            Indicative only. Your bank&apos;s rate and processing fees decide
            the final EMI.
          </p>
        </div>
      </div>
    </section>
  );
}

const INTEREST_OPTIONS = [
  'Houses',
  'Apartments',
  'Plots',
  'Farm land',
  'Commercial',
  'Rent / lease',
] as const;

export function BookVisitSection() {
  const {
    user,
    profile,
    siteSettings,
    signInWithGoogle,
    submitVisitRequest,
    authBusy,
  } = useFirebase();

  const [interest, setInterest] = useState<VisitInterest>('Plots');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [language, setLanguage] = useState<VisitLanguage>('தமிழ்');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{
    name: string;
    mobile: string;
    interest: VisitInterest;
    date: string;
    language: VisitLanguage;
    savedToCloud: boolean;
  } | null>(null);

  const effectiveName = name || profile?.displayName || user?.displayName || '';
  const effectiveMobile = mobile || profile?.phone || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = effectiveName.trim();
    const digits = effectiveMobile.replace(/\D/g, '');
    if (!cleanedName) {
      setError('Please enter your name.');
      return;
    }
    if (digits.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setError('');
    setSubmitting(true);

    try {
      if (user?.emailVerified) {
        await submitVisitRequest({
          name: cleanedName,
          phone: digits,
          interest,
          preferredDate: preferredDate || 'Flexible',
          language,
        });
        setSubmitted({
          name: cleanedName,
          mobile: digits,
          interest,
          date: preferredDate || 'Flexible',
          language,
          savedToCloud: true,
        });
      } else {
        setSubmitted({
          name: cleanedName,
          mobile: digits,
          interest,
          date: preferredDate || 'Flexible',
          language,
          savedToCloud: false,
        });
      }
    } catch (err) {
      setError(
        getFriendlyErrorMessage(
          err,
          'Could not submit request. Please try again.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignInAndSyncVisit = async () => {
    if (!submitted) return;
    setError('');
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn.emailVerified) {
        await submitVisitRequest({
          name: submitted.name,
          phone: submitted.mobile,
          interest: submitted.interest,
          preferredDate: submitted.date,
          language: submitted.language,
        });
        setSubmitted({...submitted, savedToCloud: true});
      }
    } catch (err) {
      setError(
        getFriendlyErrorMessage(err, 'Google sign-in was cancelled or failed.'),
      );
    }
  };

  return (
    <section
      id="visit"
      className="relative scroll-mt-24 overflow-hidden bg-forestdeep py-24 text-cream"
    >
      <div
        className="leaf-pattern absolute inset-0 opacity-40"
        aria-hidden="true"
      />
      <div className="relative mx-auto grid max-w-content gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sprout">
            Free site visit
          </p>
          <h3 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            Book a free site visit
          </h3>
          <p className="mt-4 max-w-md text-cream/75">
            Tell us what you&apos;re looking for. We&apos;ll shortlist
            properties and plan a visit around your time, with pick-up in Salem
            town.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={buildWhatsappGeneralUrl(
                'Hi 45 Properties, I would like to book a site visit.',
                siteSettings.whatsappNumber,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-leaf px-5 py-3 font-semibold hover:bg-leaf/80"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp us
            </a>
            <a
              href={`tel:${siteSettings.phoneTel}`}
              className="inline-flex items-center gap-2 rounded-full px-5 py-3 font-semibold ring-1 ring-cream/30 hover:bg-cream/10"
            >
              <Phone className="size-4" aria-hidden="true" />
              {siteSettings.phoneDisplay}
            </a>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
          className="rounded-[2rem] bg-cream p-6 text-ink shadow-2xl sm:p-8"
        >
          <fieldset>
            <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              I&apos;m interested in
            </legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((option) => {
                const pressed = interest === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => setInterest(option)}
                    className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                      pressed
                        ? 'bg-forest text-cream'
                        : 'bg-sage text-ink hover:bg-sprout/40'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="visit-name" className="text-sm font-medium">
                Your name
              </label>
              <input
                id="visit-name"
                type="text"
                value={effectiveName}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name"
                className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              />
            </div>
            <div>
              <label htmlFor="visit-mobile" className="text-sm font-medium">
                Mobile number
              </label>
              <input
                id="visit-mobile"
                type="tel"
                value={effectiveMobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit mobile"
                className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              />
            </div>
            <div>
              <label htmlFor="visit-date" className="text-sm font-medium">
                Preferred date
              </label>
              <input
                id="visit-date"
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              />
            </div>
            <fieldset>
              <legend className="text-sm font-medium">Language</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(['தமிழ்', 'English'] as const).map((lang) => {
                  const pressed = language === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => setLanguage(lang)}
                      className={`h-11 rounded-xl border text-sm font-semibold transition ${
                        pressed
                          ? 'border-forest bg-forest text-cream'
                          : 'border-input bg-card text-ink hover:bg-sage/50'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-destructive/10 px-4 py-2.5 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}

          {submitted && (
            <div
              role="status"
              className="mt-4 rounded-2xl bg-sage p-4 text-sm text-forest"
            >
              <p className="font-semibold">
                Site visit request received for {submitted.name}.
              </p>
              <p className="mt-1 text-xs text-ink/75">
                {submitted.interest} · {submitted.mobile} · {submitted.date} ·{' '}
                {submitted.language}.{' '}
                {submitted.savedToCloud
                  ? 'Saved to your account and sent to our Salem desk.'
                  : 'Our Salem desk will reach out shortly.'}
              </p>
              {!submitted.savedToCloud && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    void handleSignInAndSyncVisit();
                  }}
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-cream hover:bg-leaf disabled:opacity-60"
                >
                  {authBusy
                    ? 'Connecting...'
                    : 'Sign in with Google to save & track this request'}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-forest px-6 font-semibold text-cream hover:bg-leaf disabled:opacity-60"
          >
            {submitting ? 'Scheduling...' : 'Schedule my visit'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}

export function ForOwnersSection() {
  const {siteSettings} = useFirebase();
  const steps = [
    {
      num: '1.',
      text: 'Share the details and photos on WhatsApp',
      icon: MessageCircle,
    },
    {
      num: '2.',
      text: 'Our team visits and checks the documents',
      icon: ShieldCheck,
    },
    {
      num: '3.',
      text: 'Genuine buyers and tenants contact us',
      icon: Users,
    },
  ];

  return (
    <section
      id="owners"
      className="mx-auto max-w-content scroll-mt-24 px-4 py-24 sm:px-6"
    >
      <div className="grid items-center gap-10 rounded-[2rem] bg-sprout/35 p-8 ring-1 ring-sprout sm:p-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
            For owners
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            Selling or renting out?
          </h2>
          <p className="mt-4 max-w-lg text-ink/75">
            List your house, plot, farm or shop with 45 Properties for free. We
            handle enquiries and site visits so you don&apos;t take random
            calls.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={buildWhatsappGeneralUrl(
                'Hi 45 Properties, I want to list my property for free.\nType:\nLocality:\nExpected price:',
                siteSettings.whatsappNumber,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3.5 font-semibold text-cream hover:bg-leaf"
            >
              Post your property free
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            <a
              href={`tel:${siteSettings.phoneTel}`}
              className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-semibold text-forest ring-1 ring-forest/30 hover:bg-forest/5"
            >
              <Phone className="size-4" aria-hidden="true" />
              Call us
            </a>
          </div>
        </div>

        <ol className="space-y-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li
                key={step.num}
                className="flex items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-border"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-forest text-sprout">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-ink">
                  <span className="mr-1.5 font-display font-semibold text-forest">
                    {step.num}
                  </span>
                  {step.text}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function VisitOfficeSection() {
  const {siteSettings} = useFirebase();
  return (
    <section className="mx-auto max-w-content px-4 pb-24 sm:px-6">
      <div className="grid gap-8 rounded-[2rem] bg-card p-8 ring-1 ring-border sm:p-12 md:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
            Visit us
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold">
            A local office, in Salem
          </h2>
          <ul className="mt-8 space-y-4 text-ink/85">
            <li className="flex items-start gap-3">
              <MapPin
                className="mt-0.5 size-5 text-leaf"
                aria-hidden="true"
              />
              {siteSettings.officeAddress}
            </li>
            <li className="flex items-start gap-3">
              <Phone className="mt-0.5 size-5 text-leaf" aria-hidden="true" />
              <a
                href={`tel:${siteSettings.phoneTel}`}
                className="font-semibold hover:text-leaf"
              >
                {siteSettings.phoneDisplay}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <Clock className="mt-0.5 size-5 text-leaf" aria-hidden="true" />
              {siteSettings.officeHours}
            </li>
          </ul>
        </div>

        <div className="flex flex-col justify-end gap-3">
          <a
            href={buildWhatsappGeneralUrl(
              'Hi 45 Properties!',
              siteSettings.whatsappNumber,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-leaf px-6 py-4 font-semibold text-cream hover:bg-forest"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            Chat on WhatsApp
          </a>
          <a
            href={COMPANY.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-forest/25 px-6 py-4 font-semibold text-forest hover:bg-sage/50"
          >
            <Navigation className="size-4" aria-hidden="true" />
            Directions
          </a>
        </div>
      </div>
    </section>
  );
}
