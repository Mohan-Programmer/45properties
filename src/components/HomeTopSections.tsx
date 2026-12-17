import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  ExternalLink,
  Home,
  KeyRound,
  Landmark,
  MapPin,
  Phone,
  Search,
  Sparkles,
  Store,
  Trees,
} from 'lucide-react';
import {
  LOCALITIES,
  TYPE_LABELS,
  formatArea,
  formatPrice,
  formatUnitRate,
  getCoveredLocalityCount,
  getLocalityCounts,
  getLocalityMeta,
  handlePropertyImageError,
  parseLatLngFromMapsUrl,
  resolveMediaUrl,
} from '../lib/properties';
import {useFirebase} from './FirebaseContext';
import {Link, useRouter} from './RouterLink';
import {SalemMap} from './SalemMap';

export function HeroSection() {
  const {publicProperties, siteSettings} = useFirebase();
  const spotlightHouse =
    publicProperties.find((p) => p.featured) ?? publicProperties[0];

  return (
    <section className="relative isolate overflow-hidden bg-forestdeep text-cream">
      <img
        src="/img/hero-salem.jpg"
        alt=""
        className="absolute inset-0 -z-20 h-full w-full object-cover opacity-55"
        fetchPriority="high"
        referrerPolicy="no-referrer"
      />
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(7,40,18,0.97)_10%,rgba(7,40,18,0.82)_45%,rgba(7,40,18,0.25)_100%)]"
        aria-hidden="true"
      />
      <div
        className="grain pointer-events-none absolute inset-0 -z-10 opacity-[0.07] mix-blend-overlay"
        aria-hidden="true"
      />

      <div className="mx-auto grid max-w-content items-end gap-12 px-4 pb-40 pt-20 sm:px-6 lg:grid-cols-[1.35fr_1fr] lg:pb-48 lg:pt-28">
        <div>
          <p className="fx-rise inline-flex items-center gap-2 rounded-full bg-cream/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-sprout ring-1 ring-cream/15">
            <MapPin className="size-3.5" aria-hidden="true" />
            {siteSettings.heroEyebrow}
          </p>
          <h1
            className="fx-rise mt-6 font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
            style={{animationDelay: '80ms'}}
          >
            {siteSettings.heroHeadlinePrefix}{' '}
            <em className="font-normal italic text-sprout">
              {siteSettings.heroHeadlineEmphasis}
            </em>
          </h1>
          <p
            className="fx-rise mt-5 font-tamil text-lg text-cream/80"
            style={{animationDelay: '160ms'}}
          >
            {siteSettings.heroTamilTagline}
          </p>
          <p
            className="fx-rise mt-5 max-w-xl text-lg leading-relaxed text-cream/80"
            style={{animationDelay: '220ms'}}
          >
            {siteSettings.heroDescription}
          </p>
          <div
            className="fx-rise mt-9 flex flex-wrap gap-3"
            style={{animationDelay: '300ms'}}
          >
            <Link
              to="/properties"
              className="inline-flex items-center gap-2 rounded-full bg-sprout px-7 py-4 font-semibold text-forestdeep hover:bg-sproutlight"
            >
              Explore properties
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              to="/#owners"
              className="inline-flex items-center rounded-full px-6 py-4 font-semibold ring-1 ring-cream/30 hover:bg-cream/10"
            >
              Post free
            </Link>
            <Link
              to="/#map"
              className="inline-flex items-center rounded-full px-6 py-4 font-semibold text-cream/85 hover:text-sprout"
            >
              Browse by locality
            </Link>
          </div>
        </div>

        {spotlightHouse && (
          <Link
            to={`/property/${spotlightHouse.slug}`}
            className="fx-float group relative ml-auto hidden w-full max-w-sm rounded-[1.75rem] bg-cream p-3 text-ink shadow-2xl ring-1 ring-cream/40 lg:block"
          >
            <div className="overflow-hidden rounded-[1.3rem]">
              <img
                src={resolveMediaUrl(spotlightHouse.image)}
                alt=""
                referrerPolicy="no-referrer"
                onError={(e) =>
                  handlePropertyImageError(e.currentTarget, spotlightHouse.type)
                }
                className="aspect-[4/3] w-full object-cover transition duration-700 group-hover:scale-105"
              />
            </div>
            <div className="px-3 pb-3 pt-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-leaf">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Newly listed
              </p>
              <p className="mt-1.5 line-clamp-2 font-display text-xl font-semibold leading-tight text-forest">
                {spotlightHouse.title}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  {getLocalityMeta(spotlightHouse.locality).name}
                </span>
                <span className="font-display text-xl font-semibold text-forest">
                  {formatPrice(
                    spotlightHouse.price,
                    spotlightHouse.purpose,
                    spotlightHouse.priceType,
                  )}
                </span>
              </div>
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}

const SEARCH_TABS = [
  {id: 'buy', label: 'Buy', purpose: 'sale', type: ''},
  {id: 'rent', label: 'Rent', purpose: 'rent', type: ''},
  {id: 'plot', label: 'Plots & Lands', purpose: '', type: 'plot'},
  {id: 'farm', label: 'Farm land', purpose: '', type: 'farm'},
  {id: 'commercial', label: 'Commercial', purpose: '', type: 'commercial'},
] as const;

export function SearchBarCard() {
  const {navigate} = useRouter();
  const {publicProperties} = useFirebase();
  const [activeTab, setActiveTab] = useState<string>('buy');
  const [locality, setLocality] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [budget, setBudget] = useState('');
  const [query, setQuery] = useState('');
  const counts = getLocalityCounts(publicProperties);

  const handleTabSelect = (tabId: string) => {
    setActiveTab(tabId);
    const tab = SEARCH_TABS.find((t) => t.id === tabId);
    if (tab?.type) {
      setPropertyType(tab.type);
    } else {
      setPropertyType('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tab = SEARCH_TABS.find((t) => t.id === activeTab);
    const params = new URLSearchParams();
    if (tab?.purpose) params.set('purpose', tab.purpose);
    const effectiveType = propertyType || tab?.type || '';
    if (effectiveType) params.set('type', effectiveType);
    if (locality) params.set('loc', locality);
    if (budget) params.set('budget', budget);
    if (query.trim()) params.set('q', query.trim());
    const qs = params.toString();
    navigate(qs ? `/properties?${qs}` : '/properties');
  };

  return (
    <section className="relative z-10 mx-auto -mt-28 max-w-content px-4 sm:px-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-[2rem] bg-card p-5 shadow-[0_40px_80px_-40px_rgba(7,40,18,0.65)] ring-1 ring-border sm:p-7"
      >
        <div
          role="tablist"
          aria-label="What are you searching for"
          className="flex gap-1 overflow-x-auto"
        >
          {SEARCH_TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleTabSelect(tab.id)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
                  selected
                    ? 'bg-forest text-cream'
                    : 'text-ink/70 hover:bg-sage'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="sr-only" htmlFor="s-loc">
            Locality
          </label>
          <select
            id="s-loc"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-cream/60 px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <option value="">All localities</option>
            {LOCALITIES.map((loc) => (
              <option key={loc.slug} value={loc.slug}>
                {loc.name} ({counts[loc.slug] ?? 0})
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="s-type">
            Property type
          </label>
          <select
            id="s-type"
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-cream/60 px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <option value="">Any property type</option>
            <option value="house">Independent house</option>
            <option value="apartment">Apartment</option>
            <option value="plot">Plot</option>
            <option value="farm">Farm land</option>
            <option value="commercial">Commercial</option>
          </select>

          <label className="sr-only" htmlFor="s-budget">
            Budget
          </label>
          <select
            id="s-budget"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-cream/60 px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <option value="">Any budget</option>
            <option value="u25">Under ₹25 L</option>
            <option value="25-50">₹25 L – ₹50 L</option>
            <option value="50-75">₹50 L – ₹75 L</option>
            <option value="75-1c">₹75 L – ₹1 Cr</option>
            <option value="1c-2c">₹1 Cr – ₹2 Cr</option>
            <option value="a2c">Above ₹2 Cr</option>
          </select>

          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-forest px-7 font-semibold text-cream hover:bg-leaf"
          >
            <Search className="size-4" aria-hidden="true" />
            Search
          </button>
        </div>

        <div className="relative mt-3">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label className="sr-only" htmlFor="s-q">
            Describe what you want
          </label>
          <input
            id="s-q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Describe it in your words, e.g. “east facing plot near Omalur” or “2 bhk rent Five Roads”"
            className="h-12 w-full rounded-xl border border-input bg-cream/60 px-3 pl-11 text-sm text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Popular:</span>
          <Link
            to="/properties?q=east+dtcp"
            className="rounded-full bg-sage px-3 py-1 text-ink/80 hover:bg-sprout/40"
          >
            East-facing DTCP plots
          </Link>
          <Link
            to="/properties?q=house+fairlands"
            className="rounded-full bg-sage px-3 py-1 text-ink/80 hover:bg-sprout/40"
          >
            Houses in Fairlands
          </Link>
          <Link
            to="/properties?q=coconut+well"
            className="rounded-full bg-sage px-3 py-1 text-ink/80 hover:bg-sprout/40"
          >
            Coconut farm with well
          </Link>
          <Link
            to="/properties?q=2+bhk+rent"
            className="rounded-full bg-sage px-3 py-1 text-ink/80 hover:bg-sprout/40"
          >
            2 BHK for rent
          </Link>
          <Link
            to="/#farm-compare"
            className="rounded-full bg-leaf px-3 py-1 text-cream hover:bg-forest"
          >
            Compare farm lands →
          </Link>
        </div>
      </form>
    </section>
  );
}

export function SpotlightSection() {
  const {publicProperties, siteSettings} = useFirebase();
  const spotlightListing =
    publicProperties.find((p) => p.featured) ?? publicProperties[0];

  if (!spotlightListing) return null;

  return (
    <section className="mx-auto max-w-content px-4 pt-20 sm:px-6">
      <div className="grid overflow-hidden rounded-[2rem] bg-card ring-1 ring-border lg:grid-cols-[1.1fr_1fr]">
        <div className="relative min-h-72">
          <img
            src={resolveMediaUrl(spotlightListing.image)}
            alt={spotlightListing.title}
            referrerPolicy="no-referrer"
            onError={(e) =>
              handlePropertyImageError(e.currentTarget, spotlightListing.type)
            }
            className="absolute inset-0 h-full w-full object-cover"
          />
          <span className="absolute left-5 top-5 rounded-full bg-forestdeep/85 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-sprout backdrop-blur">
            Project spotlight
          </span>
        </div>

        <div className="flex flex-col justify-between p-8 sm:p-12">
          <div>
            {(spotlightListing.dtcp || spotlightListing.rera) && (
              <div className="flex flex-wrap gap-2">
                {spotlightListing.dtcp && (
                  <span className="rounded-full bg-sage px-3 py-1 text-xs font-semibold text-forest">
                    DTCP approved
                  </span>
                )}
                {spotlightListing.rera && (
                  <span className="rounded-full bg-sage px-3 py-1 text-xs font-semibold text-forest">
                    RERA registered
                  </span>
                )}
              </div>
            )}
            <h2 className="mt-4 font-display text-3xl font-semibold leading-tight sm:text-4xl">
              {siteSettings.spotlightTitle || spotlightListing.title}
            </h2>
            {spotlightListing.highlights.length > 0 && (
              <ul className="mt-6 grid grid-cols-2 gap-2.5 text-sm">
                {spotlightListing.highlights.slice(0, 6).map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <BadgeCheck
                      className="size-4 shrink-0 text-leaf"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                to={`/property/${spotlightListing.slug}`}
                className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-cream hover:bg-leaf"
              >
                {spotlightListing.type === 'plot'
                  ? 'See the plots'
                  : 'View property'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <span className="font-display text-lg font-semibold text-forest">
                {siteSettings.spotlightPriceLabel ||
                  formatPrice(
                    spotlightListing.price,
                    spotlightListing.purpose,
                    spotlightListing.priceType,
                  )}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 rounded-2xl bg-sage/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-forest">Book a site visit</p>
              <p className="text-sm text-muted-foreground">
                We pick you up from Salem town.
              </p>
            </div>
            <a
              href={`tel:${siteSettings.phoneTel}`}
              className="inline-flex items-center gap-2 rounded-full bg-sprout px-4 py-2.5 text-sm font-semibold text-forestdeep hover:bg-sproutlight"
            >
              <Phone className="size-4" aria-hidden="true" />
              {siteSettings.phoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function RentalsDeskSection() {
  const {publicProperties} = useFirebase();
  const rentalProperties = publicProperties.filter(
    (p) => p.purpose === 'rent',
  );
  const rentalCount = rentalProperties.length;
  const featuredRental =
    rentalProperties.find((p) => p.featured) ?? rentalProperties[0];

  return (
    <section className="relative overflow-hidden bg-forest text-cream">
      <div
        className="leaf-pattern absolute inset-0 opacity-50"
        aria-hidden="true"
      />
      <div className="relative mx-auto grid max-w-content items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sprout">
            Rentals desk
          </p>
          <h2 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Rentals, without{' '}
            <em className="italic text-sprout">the running around.</em>
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-2 font-semibold text-sprout">
                <Home className="size-4" aria-hidden="true" />
                For house owners
              </p>
              <ul className="mt-3 space-y-2 text-sm text-cream/80">
                <li>Your number stays private until you approve a tenant.</li>
                <li>We screen enquiries and share only serious families.</li>
                <li>Listing is free; we photograph the house for you.</li>
              </ul>
            </div>
            <div>
              <p className="flex items-center gap-2 font-semibold text-sprout">
                <KeyRound className="size-4" aria-hidden="true" />
                For tenants
              </p>
              <ul className="mt-3 space-y-2 text-sm text-cream/80">
                <li>Real photos and the actual rent, upfront.</li>
                <li>Every house is visited by our team first.</li>
                <li>Book viewings for several homes on one day.</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              to="/properties?purpose=rent"
              className="inline-flex items-center gap-2 rounded-full bg-sprout px-6 py-3.5 font-semibold text-forestdeep hover:bg-sproutlight"
            >
              Find a rental home ({rentalCount})
            </Link>
            <Link
              to="/#owners"
              className="inline-flex items-center rounded-full px-6 py-3.5 font-semibold ring-1 ring-cream/30 hover:bg-cream/10"
            >
              List my house free
            </Link>
          </div>
        </div>

        {featuredRental && (
          <div className="relative">
            <img
              src={resolveMediaUrl(featuredRental.image)}
              alt="Furnished rental living room"
              referrerPolicy="no-referrer"
              onError={(e) =>
                handlePropertyImageError(e.currentTarget, featuredRental.type)
              }
              className="aspect-[4/5] w-full rounded-[2rem] object-cover sm:aspect-[4/3] lg:aspect-[4/5]"
            />
            <Link
              to={`/property/${featuredRental.slug}`}
              className="fx-float absolute -left-3 bottom-8 max-w-[17rem] rounded-2xl bg-cream p-4 text-ink shadow-xl sm:-left-10"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-leaf">
                Available now
              </p>
              <p className="mt-1 font-display text-2xl font-semibold text-forest">
                {formatPrice(
                  featuredRental.price,
                  featuredRental.purpose,
                  featuredRental.priceType,
                )}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {featuredRental.bhk ? `${featuredRental.bhk} BHK · ` : ''}
                {getLocalityMeta(featuredRental.locality).name}
              </p>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

export function StatsStrip() {
  const {publicProperties} = useFirebase();
  const totalCount = publicProperties.length;
  const coveredLocalities = getCoveredLocalityCount(publicProperties);
  const dtcpPlotCount = publicProperties.filter(
    (p) => p.type === 'plot' && p.dtcp,
  ).length;

  const stats = [
    {value: String(totalCount), label: 'Live listings'},
    {value: String(coveredLocalities), label: 'Localities covered'},
    {value: String(dtcpPlotCount), label: 'DTCP approved plots'},
    {value: '7 days', label: 'Open every week'},
  ];

  return (
    <section className="border-b border-border bg-sage/60">
      <div className="mx-auto grid max-w-content grid-cols-2 gap-6 px-4 py-10 sm:px-6 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border-l-2 border-leaf pl-4">
            <p className="font-display text-4xl font-semibold text-forest">
              {s.value}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CategoriesSection() {
  const {publicProperties} = useFirebase();
  const houseSaleCount = publicProperties.filter(
    (p) => p.type === 'house' && p.purpose === 'sale',
  ).length;
  const apartmentCount = publicProperties.filter(
    (p) => p.type === 'apartment',
  ).length;
  const plotCount = publicProperties.filter((p) => p.type === 'plot').length;
  const farmCount = publicProperties.filter((p) => p.type === 'farm').length;
  const commercialCount = publicProperties.filter(
    (p) => p.type === 'commercial',
  ).length;
  const rentCount = publicProperties.filter((p) => p.purpose === 'rent').length;

  const tiles = [
    {
      label: 'Houses for sale',
      count: houseSaleCount,
      to: '/properties?type=house&purpose=sale',
      icon: Home,
      featured: true,
    },
    {
      label: 'Apartments',
      count: apartmentCount,
      to: '/properties?type=apartment',
      icon: Building2,
      featured: false,
    },
    {
      label: 'DTCP plots',
      count: plotCount,
      to: '/properties?type=plot',
      icon: Landmark,
      featured: false,
    },
    {
      label: 'Farm land',
      count: farmCount,
      to: '/properties?type=farm',
      icon: Trees,
      featured: false,
    },
    {
      label: 'Commercial',
      count: commercialCount,
      to: '/properties?type=commercial',
      icon: Store,
      featured: false,
    },
    {
      label: 'Rent / lease',
      count: rentCount,
      to: '/properties?purpose=rent',
      icon: KeyRound,
      featured: false,
    },
  ];

  return (
    <section className="mx-auto max-w-content px-4 py-24 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-leaf">
            Categories
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            What are you looking for?
          </h2>
        </div>
        <p className="max-w-sm text-muted-foreground">
          Start with the kind of property. You can narrow down by locality and
          budget next.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.label}
              to={tile.to}
              className={`group rounded-3xl p-6 ring-1 ring-border transition hover:-translate-y-1 hover:ring-leaf motion-reduce:transition-none ${
                tile.featured
                  ? 'bg-forest text-cream'
                  : 'bg-card text-ink hover:bg-sage/40'
              }`}
            >
              <Icon
                className={`size-8 ${
                  tile.featured ? 'text-sprout' : 'text-leaf'
                }`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p
                className={`mt-8 font-display text-3xl font-semibold ${
                  tile.featured ? 'text-cream' : 'text-forest'
                }`}
              >
                {tile.count}
              </p>
              <p
                className={`mt-1 text-sm font-medium ${
                  tile.featured ? 'text-cream/80' : 'text-muted-foreground'
                }`}
              >
                {tile.label}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function MapSection() {
  const {publicProperties} = useFirebase();
  const mappedProperties = useMemo(
    () => publicProperties.filter((p) => Boolean(p.locationUrl)),
    [publicProperties],
  );
  const pinnedProperties = useMemo(
    () =>
      mappedProperties.filter(
        (p) => parseLatLngFromMapsUrl(p.locationUrl) !== null,
      ),
    [mappedProperties],
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    null,
  );

  const selectedProperty = useMemo(
    () =>
      mappedProperties.find((p) => p.id === selectedPropertyId) ?? null,
    [mappedProperties, selectedPropertyId],
  );

  const selectedUnitRate = selectedProperty
    ? formatUnitRate(selectedProperty)
    : null;

  return (
    <section
      id="map"
      className="mx-auto max-w-content scroll-mt-24 px-4 pb-24 sm:px-6"
    >
      <div className="grid overflow-hidden rounded-[2rem] bg-card ring-1 ring-border lg:grid-cols-[1.6fr_1fr]">
        <div className="relative bg-forestdeep p-6 text-cream sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sprout">
            Salem at a glance
          </p>
          <h3 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
            Pick a place on the map
          </h3>
          <div className="mt-6">
            <SalemMap
              properties={publicProperties}
              selectedPropertyId={selectedPropertyId}
              onSelectProperty={(prop) =>
                setSelectedPropertyId(prop ? prop.id : null)
              }
            />
          </div>
          <p className="mt-3 text-xs text-cream/65">
            {pinnedProperties.length > 0
              ? `Hover any home icon to preview or click it to view full property details (${pinnedProperties.length} pinned ${
                  pinnedProperties.length === 1 ? 'listing' : 'listings'
                }).`
              : 'Exact property locations appear here once our team adds a verified Google Maps pin.'}
          </p>
        </div>

        <aside
          className="flex max-h-[640px] flex-col p-6"
          aria-live="polite"
        >
          {selectedProperty ? (
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-leaf">
                  Selected property
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedPropertyId(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-sage px-3 py-1 text-xs font-semibold text-forest hover:bg-forest hover:text-cream"
                >
                  <ArrowLeft className="size-3" aria-hidden="true" />
                  All map listings
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl bg-sage/40 ring-1 ring-border">
                <div className="relative h-44 w-full">
                  <img
                    src={resolveMediaUrl(selectedProperty.image)}
                    alt={selectedProperty.title}
                    referrerPolicy="no-referrer"
                    onError={(e) =>
                      handlePropertyImageError(
                        e.currentTarget,
                        selectedProperty.type,
                      )
                    }
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-forestdeep/85 px-2.5 py-0.5 text-[11px] font-semibold text-cream">
                      {TYPE_LABELS[selectedProperty.type]}
                    </span>
                    {selectedProperty.dtcp && (
                      <span className="rounded-full bg-sprout px-2.5 py-0.5 text-[11px] font-semibold text-forestdeep">
                        DTCP
                      </span>
                    )}
                    {selectedProperty.rera && (
                      <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                        RERA
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4">
                  <p className="text-xs font-semibold text-leaf">
                    {getLocalityMeta(selectedProperty.locality).name}
                    {selectedProperty.street
                      ? ` · ${selectedProperty.street}`
                      : ''}
                  </p>
                  <h4 className="mt-1 font-display text-xl font-semibold leading-snug text-forest">
                    {selectedProperty.title}
                  </h4>

                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-3">
                    <div>
                      <p className="font-display text-2xl font-semibold text-forest">
                        {formatPrice(
                          selectedProperty.price,
                          selectedProperty.purpose,
                          selectedProperty.priceType,
                        )}
                      </p>
                      {selectedUnitRate && (
                        <p className="text-xs text-muted-foreground">
                          {selectedUnitRate}
                        </p>
                      )}
                    </div>
                    <div className="text-right text-xs font-medium text-muted-foreground">
                      <p>
                        {formatArea(
                          selectedProperty.area,
                          selectedProperty.areaUnit,
                          selectedProperty.areaMax,
                        )}
                      </p>
                      {selectedProperty.facing && (
                        <p>{selectedProperty.facing} facing</p>
                      )}
                    </div>
                  </div>

                  {selectedProperty.description && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                      {selectedProperty.description}
                    </p>
                  )}

                  {selectedProperty.highlights.length > 0 && (
                    <ul className="mt-3 grid grid-cols-2 gap-1.5 text-xs text-forest">
                      {selectedProperty.highlights.slice(0, 4).map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-1.5 truncate"
                        >
                          <BadgeCheck
                            className="size-3.5 shrink-0 text-leaf"
                            aria-hidden="true"
                          />
                          <span className="truncate">{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      to={`/property/${selectedProperty.slug}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-forest px-4 py-2.5 text-xs font-semibold text-cream hover:bg-leaf"
                    >
                      View full property
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                    {selectedProperty.locationUrl && (
                      <a
                        href={selectedProperty.locationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-full bg-card px-3.5 py-2.5 text-xs font-semibold text-forest ring-1 ring-border hover:bg-sage"
                      >
                        Maps
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold text-forest">
                Properties with map locations
              </p>
              <div className="mt-4 flex flex-1 flex-col gap-4 overflow-y-auto">
                {mappedProperties.length > 0 ? (
                  <ul className="space-y-2.5">
                    {mappedProperties.slice(0, 6).map((prop) => {
                      const hasCoords =
                        parseLatLngFromMapsUrl(prop.locationUrl) !== null;
                      return (
                        <li
                          key={prop.id}
                          className="rounded-2xl bg-sage/50 p-3.5 ring-1 ring-border"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedPropertyId(prop.id)}
                              className="text-left font-semibold text-forest hover:text-leaf"
                            >
                              {prop.title}
                            </button>
                            {hasCoords && (
                              <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold text-leaf ring-1 ring-border">
                                Pinned
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {getLocalityMeta(prop.locality).name} ·{' '}
                            {formatPrice(
                              prop.price,
                              prop.purpose,
                              prop.priceType,
                            )}{' '}
                            ·{' '}
                            {formatArea(
                              prop.area,
                              prop.areaUnit,
                              prop.areaMax,
                            )}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedPropertyId(prop.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-forest underline hover:text-leaf"
                            >
                              View details
                            </button>
                            {prop.locationUrl && (
                              <a
                                href={prop.locationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-forest"
                              >
                                Open in Google Maps
                                <ExternalLink
                                  className="size-3"
                                  aria-hidden="true"
                                />
                              </a>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="rounded-2xl bg-sage/45 p-5 ring-1 ring-border">
                    <div className="flex items-center gap-2 text-sm font-semibold text-forest">
                      <MapPin
                        className="size-4 shrink-0 text-leaf"
                        aria-hidden="true"
                      />
                      No property map locations yet
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      Only verified property locations added by our team are
                      pinned on this map. Check back soon or browse all live
                      Salem listings below.
                    </p>
                  </div>
                )}
                <Link
                  to="/properties"
                  className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-3 text-sm font-semibold text-cream hover:bg-leaf"
                >
                  Browse all {publicProperties.length} listings
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

