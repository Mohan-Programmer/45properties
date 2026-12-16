import React, {useMemo} from 'react';
import {RotateCcw, SlidersHorizontal} from 'lucide-react';
import {
  LOCALITIES,
  filterProperties,
} from '../lib/properties';
import {useFirebase} from '../components/FirebaseContext';
import {PropertyCard} from '../components/PropertyCard';
import {useRouter} from '../components/RouterLink';

export function PropertiesPage() {
  const {search, navigate} = useRouter();
  const {publicProperties} = useFirebase();
  const params = useMemo(() => new URLSearchParams(search), [search]);

  const purpose = params.get('purpose') ?? '';
  const type = params.get('type') ?? '';
  const loc = params.get('loc') ?? '';
  const budget = params.get('budget') ?? '';
  const q = params.get('q') ?? '';

  const filtered = useMemo(
    () => filterProperties(publicProperties, {purpose, type, loc, budget, q}),
    [publicProperties, purpose, type, loc, budget, q],
  );

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    const qs = next.toString();
    navigate(qs ? `/properties?${qs}` : '/properties');
  };

  const hasFilters = Boolean(purpose || type || loc || budget || q);

  return (
    <>
      <section className="relative overflow-hidden bg-forest text-cream">
        <div
          className="leaf-pattern absolute inset-0 opacity-50"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-content px-4 py-14 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sprout">
            Browse listings
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            Properties in Salem
          </h1>
          <p className="mt-3 max-w-xl text-cream/75">
            {filtered.length}{' '}
            {filtered.length === 1 ? 'listing' : 'listings'} checked by our
            team. Tap any card for photos, details and a WhatsApp enquiry.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-content px-4 py-10 sm:px-6">
        <div className="relative z-10 -mt-20 rounded-3xl bg-card p-5 shadow-[0_30px_60px_-30px_rgba(11,61,28,0.5)] ring-1 ring-border">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-forest">
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Filter listings
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={() => navigate('/properties')}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-leaf hover:bg-sage"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Reset filters
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.4fr]">
            <label className="text-xs font-medium text-muted-foreground">
              Purpose
              <select
                value={purpose}
                onChange={(e) => updateFilter('purpose', e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <option value="">Buy or rent</option>
                <option value="sale">Buy</option>
                <option value="rent">Rent</option>
              </select>
            </label>

            <label className="text-xs font-medium text-muted-foreground">
              Property type
              <select
                value={type}
                onChange={(e) => updateFilter('type', e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <option value="">All types</option>
                <option value="house">Independent house</option>
                <option value="apartment">Apartment</option>
                <option value="plot">Plot</option>
                <option value="farm">Farm land</option>
                <option value="commercial">Commercial</option>
              </select>
            </label>

            <label className="text-xs font-medium text-muted-foreground">
              Locality
              <select
                value={loc}
                onChange={(e) => updateFilter('loc', e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <option value="">All of Salem</option>
                {LOCALITIES.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-muted-foreground">
              Budget (to buy)
              <select
                value={budget}
                onChange={(e) => updateFilter('budget', e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <option value="">Any budget</option>
                <option value="u25">Under ₹25 L</option>
                <option value="25-50">₹25 L – ₹50 L</option>
                <option value="50-75">₹50 L – ₹75 L</option>
                <option value="75-1c">₹75 L – ₹1 Cr</option>
                <option value="1c-2c">₹1 Cr – ₹2 Cr</option>
                <option value="a2c">Above ₹2 Cr</option>
              </select>
            </label>

            <label className="text-xs font-medium text-muted-foreground">
              Keywords
              <input
                type="search"
                value={q}
                onChange={(e) => updateFilter('q', e.target.value)}
                placeholder="e.g. east facing, borewell, 2 bhk"
                className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              />
            </label>
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="mt-12 rounded-3xl bg-card p-10 text-center ring-1 ring-border">
            <h2 className="font-display text-2xl font-semibold text-forest">
              {publicProperties.length === 0
                ? 'No properties listed yet'
                : 'No listings match these filters'}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {publicProperties.length === 0
                ? 'Verified properties published from the admin console will appear here.'
                : 'Try clearing one or more filters, or reset to view all Salem properties.'}
            </p>
            {hasFilters && publicProperties.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/properties')}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-cream hover:bg-leaf"
              >
                Show all {publicProperties.length} properties
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
