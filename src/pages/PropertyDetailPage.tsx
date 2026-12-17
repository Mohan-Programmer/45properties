import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BedDouble,
  Bookmark,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Film,
  MapPin,
  Maximize2,
  MessageCircle,
  Navigation,
  Phone,
  Ruler,
  X,
} from 'lucide-react';
import {
  TYPE_LABELS,
  buildWhatsappListingUrl,
  formatArea,
  formatCompactRupees,
  formatListedDate,
  formatPrice,
  formatUnitRate,
  getLocalityMeta,
  getPropertyGallery,
  handlePropertyImageError,
  resolveMediaUrl,
} from '../lib/properties';
import {getFriendlyErrorMessage} from '../lib/firebase';
import {useFirebase} from '../components/FirebaseContext';
import {PropertyCard} from '../components/PropertyCard';
import {Link, useRouter} from '../components/RouterLink';

export function PropertyDetailPage({slug}: {slug: string}) {
  const {navigate} = useRouter();
  const {publicProperties, siteSettings, user, savedIds, toggleSaveProperty} =
    useFirebase();

  const property = useMemo(
    () => publicProperties.find((p) => p.slug === slug),
    [publicProperties, slug],
  );

  const related = useMemo(() => {
    if (!property) return publicProperties.slice(0, 3);
    const sameCategory = publicProperties.filter(
      (p) =>
        p.id !== property.id &&
        (p.type === property.type || p.locality === property.locality),
    );
    const fallback = publicProperties.filter(
      (p) => p.id !== property.id && !sameCategory.includes(p),
    );
    return [...sameCategory, ...fallback].slice(0, 3);
  }, [property, publicProperties]);

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [saveError, setSaveError] = useState('');
  const [videoError, setVideoError] = useState(false);
  const [lightbox, setLightbox] = useState<
    {type: 'image'; index: number} | {type: 'video'} | null
  >(null);

  useEffect(() => {
    setActivePhotoIdx(0);
    setSaveError('');
    setVideoError(false);
    setLightbox(null);
  }, [property?.id, property?.videoUrl]);

  const gallery = useMemo(
    () => (property ? getPropertyGallery(property) : []),
    [property],
  );

  useEffect(() => {
    if (!lightbox) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightbox(null);
      } else if (
        lightbox.type === 'image' &&
        gallery.length > 1 &&
        e.key === 'ArrowLeft'
      ) {
        setLightbox((curr) =>
          curr && curr.type === 'image'
            ? {
                type: 'image',
                index: curr.index === 0 ? gallery.length - 1 : curr.index - 1,
              }
            : curr,
        );
      } else if (
        lightbox.type === 'image' &&
        gallery.length > 1 &&
        e.key === 'ArrowRight'
      ) {
        setLightbox((curr) =>
          curr && curr.type === 'image'
            ? {type: 'image', index: (curr.index + 1) % gallery.length}
            : curr,
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [gallery.length, lightbox]);

  if (!property) {
    return (
      <div className="mx-auto max-w-content px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-semibold text-forest">
          Property not found
        </h1>
        <p className="mt-3 text-muted-foreground">
          This listing may have been sold or removed.
        </p>
        <Link
          to="/properties"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-cream hover:bg-leaf"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Browse all properties
        </Link>
      </div>
    );
  }

  const locality = getLocalityMeta(property.locality);
  const priceLabel = formatPrice(
    property.price,
    property.purpose,
    property.priceType,
  );
  const unitRate = formatUnitRate(property);
  const isSaved = savedIds.has(property.id);
  const safePhotoIdx =
    gallery.length > 0 ? Math.min(activePhotoIdx, gallery.length - 1) : 0;
  const activePhotoSrc = resolveMediaUrl(gallery[safePhotoIdx] ?? property.image);
  const hasLocationLink = Boolean(
    property.locationUrl && /^https?:\/\//i.test(property.locationUrl),
  );

  const handleBookmarkToggle = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSaveError('');
    try {
      await toggleSaveProperty(property);
    } catch (err) {
      setSaveError(
        getFriendlyErrorMessage(err, 'Could not update saved properties.'),
      );
    }
  };

  return (
    <>
      <div className="mx-auto max-w-content px-4 pt-8 sm:px-6">
        <Link
          to="/properties"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-forest"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All properties
        </Link>
      </div>

      <section className="mx-auto grid max-w-content gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="group relative overflow-hidden rounded-[2rem] bg-sage ring-1 ring-border">
            <button
              type="button"
              onClick={() => setLightbox({type: 'image', index: safePhotoIdx})}
              aria-label={`View full photo ${safePhotoIdx + 1} of ${property.title}`}
              className="block w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-forest"
            >
              <img
                key={activePhotoSrc}
                src={activePhotoSrc}
                alt={`${property.title} — photo ${safePhotoIdx + 1}`}
                referrerPolicy="no-referrer"
                onError={(e) => handlePropertyImageError(e.currentTarget, property.type)}
                className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.01]"
              />
              <span className="pointer-events-none absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-forestdeep/75 px-3 py-1.5 text-xs font-semibold text-cream backdrop-blur transition group-hover:bg-forestdeep">
                <Maximize2 className="size-3.5" aria-hidden="true" />
                Full image
              </span>
            </button>
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    setActivePhotoIdx((idx) =>
                      idx === 0 ? gallery.length - 1 : idx - 1,
                    )
                  }
                  className="absolute left-4 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-forestdeep/75 text-cream backdrop-blur transition hover:bg-forestdeep"
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() =>
                    setActivePhotoIdx((idx) => (idx + 1) % gallery.length)
                  }
                  className="absolute right-4 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-forestdeep/75 text-cream backdrop-blur transition hover:bg-forestdeep"
                >
                  <ChevronRight className="size-5" aria-hidden="true" />
                </button>
                <span className="absolute bottom-4 right-4 rounded-full bg-forestdeep/80 px-3 py-1 text-xs font-semibold text-cream backdrop-blur">
                  {safePhotoIdx + 1} / {gallery.length}
                </span>
              </>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((img, idx) => {
                const selected = idx === safePhotoIdx;
                return (
                  <button
                    key={img}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    aria-pressed={selected}
                    className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl ring-2 transition ${
                      selected
                        ? 'ring-forest'
                        : 'opacity-70 ring-border hover:opacity-100'
                    }`}
                  >
                    <img
                      src={resolveMediaUrl(img)}
                      alt=""
                      onError={(e) => handlePropertyImageError(e.currentTarget, property.type)}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                property.purpose === 'rent'
                  ? 'bg-sprout text-forestdeep'
                  : 'bg-forest text-cream'
              }`}
            >
              {property.purpose === 'rent' ? 'For rent' : 'For sale'}
            </span>
            <span className="rounded-full bg-sage px-3 py-1 text-xs font-semibold text-forest">
              {TYPE_LABELS[property.type]}
            </span>
            {property.dtcp && (
              <span className="rounded-full bg-sage px-3 py-1 text-xs font-semibold text-forest">
                DTCP approved
              </span>
            )}
            {property.rera && (
              <span className="rounded-full bg-sage px-3 py-1 text-xs font-semibold text-forest">
                RERA registered
              </span>
            )}
            <span className="font-mono text-xs text-muted-foreground">
              {property.id}
            </span>
          </div>

          <h1 className="mt-4 font-display text-3xl font-semibold leading-tight text-ink sm:text-5xl">
            {property.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
            <p className="flex items-center gap-1.5">
              <MapPin className="size-4 text-leaf" aria-hidden="true" />
              {property.street}, {locality.name}, Salem
            </p>
            {hasLocationLink && (
              <a
                href={property.locationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3.5 py-1 text-xs font-semibold text-forest transition hover:bg-sprout/40"
              >
                <Navigation className="size-3.5 text-leaf" aria-hidden="true" />
                View on Google Maps
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            )}
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-card p-4 ring-1 ring-border">
              <Ruler className="size-5 text-leaf" aria-hidden="true" />
              <dt className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
                {property.type === 'plot' && property.areaMax
                  ? 'Plot area'
                  : 'Area'}
              </dt>
              <dd className="mt-0.5 font-semibold">
                {formatArea(property.area, property.areaUnit, property.areaMax)}
              </dd>
            </div>

            {property.bhk && (
              <div className="rounded-2xl bg-card p-4 ring-1 ring-border">
                <BedDouble className="size-5 text-leaf" aria-hidden="true" />
                <dt className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
                  Bedrooms
                </dt>
                <dd className="mt-0.5 font-semibold">{property.bhk} BHK</dd>
              </div>
            )}

            {property.facing && (
              <div className="rounded-2xl bg-card p-4 ring-1 ring-border">
                <Compass className="size-5 text-leaf" aria-hidden="true" />
                <dt className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
                  Facing
                </dt>
                <dd className="mt-0.5 font-semibold">{property.facing}</dd>
              </div>
            )}

            <div className="rounded-2xl bg-card p-4 ring-1 ring-border">
              <CalendarDays className="size-5 text-leaf" aria-hidden="true" />
              <dt className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
                Listed
              </dt>
              <dd className="mt-0.5 font-semibold">
                {formatListedDate(property.listedOn)}
              </dd>
            </div>
          </dl>

          <h2 className="mt-10 font-display text-2xl font-semibold">
            About this property
          </h2>
          <p className="mt-3 max-w-reading leading-relaxed text-ink/80">
            {property.description}
          </p>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {property.highlights.map((highlight) => (
              <li
                key={highlight}
                className="flex items-center gap-2.5 rounded-xl bg-sage/60 px-4 py-3 text-sm font-medium"
              >
                <BadgeCheck
                  className="size-4 shrink-0 text-leaf"
                  aria-hidden="true"
                />
                {highlight}
              </li>
            ))}
          </ul>

          {property.videoUrl && (
            <div className="mt-10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-forest">
                  <Film className="size-5 text-leaf" aria-hidden="true" />
                  Property video tour
                </h2>
                {!videoError && (
                  <button
                    type="button"
                    onClick={() => setLightbox({type: 'video'})}
                    className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3.5 py-1.5 text-xs font-semibold text-forest transition hover:bg-sprout/40"
                  >
                    <Maximize2 className="size-3.5" aria-hidden="true" />
                    Full screen
                  </button>
                )}
              </div>
              <div className="relative mt-3 overflow-hidden rounded-[1.5rem] bg-forestdeep ring-1 ring-border">
                {videoError ? (
                  <div className="flex aspect-video w-full items-center justify-center px-6 text-center text-sm text-cream/80">
                    Video walkthrough could not be loaded right now.
                  </div>
                ) : (
                  <video
                    src={resolveMediaUrl(property.videoUrl)}
                    controls
                    playsInline
                    preload="metadata"
                    onError={() => setVideoError(true)}
                    onClick={(e) => {
                      e.preventDefault();
                      e.currentTarget.pause();
                      setLightbox({type: 'video'});
                    }}
                    className="aspect-video w-full cursor-pointer object-contain"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-[2rem] bg-forest p-7 text-cream shadow-[0_30px_60px_-30px_rgba(7,40,18,0.9)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-cream/70">
                  {property.purpose === 'rent'
                    ? 'Monthly rent'
                    : property.priceType === 'per_sqft'
                      ? 'Price per sq ft'
                      : 'Asking price'}
                </p>
                <p className="mt-1 font-display text-4xl font-semibold">
                  {priceLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={handleBookmarkToggle}
                aria-pressed={isSaved}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  isSaved
                    ? 'bg-sprout text-forestdeep'
                    : 'bg-cream/10 text-cream ring-1 ring-cream/25 hover:bg-cream/20'
                }`}
              >
                <Bookmark
                  className="size-3.5"
                  fill={isSaved ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                {isSaved ? 'Saved' : 'Save'}
              </button>
            </div>
            {unitRate ? (
              <p className="mt-1 text-sm text-sprout">{unitRate}</p>
            ) : (
              property.price != null &&
              property.purpose !== 'rent' &&
              property.priceType === 'per_sqft' &&
              property.area > 0 &&
              property.areaUnit === 'sq ft' && (
                <p className="mt-1 text-sm text-sprout">
                  {property.areaMax && property.areaMax > property.area
                    ? `Est. total: ${formatCompactRupees(property.price * property.area)} – ${formatCompactRupees(property.price * property.areaMax)}`
                    : `Est. total: ${formatCompactRupees(property.price * property.area)}`}
                </p>
              )
            )}
            {saveError && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-cream/10 px-3 py-2 text-xs font-medium text-sprout"
              >
                {saveError}
              </p>
            )}

            <div className="mt-7 flex flex-col gap-3">
              <a
                href={buildWhatsappListingUrl(
                  property,
                  siteSettings.whatsappNumber,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-sprout px-5 py-3.5 font-semibold text-forestdeep hover:bg-sproutlight"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                Enquire on WhatsApp
              </a>
              <a
                href={`tel:${siteSettings.phoneTel}`}
                className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3.5 font-semibold ring-1 ring-cream/30 hover:bg-cream/10"
              >
                <Phone className="size-4" aria-hidden="true" />
                Call {siteSettings.phoneDisplay}
              </a>
              {hasLocationLink && (
                <a
                  href={property.locationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-sprout ring-1 ring-sprout/40 hover:bg-cream/10"
                >
                  <Navigation className="size-4" aria-hidden="true" />
                  Open location on Google Maps
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
              <Link
                to="/#visit"
                className="mt-1 text-center text-sm text-cream/80 hover:text-sprout"
              >
                Book a free site visit
              </Link>
            </div>
          </div>

          <div className="mt-5 rounded-3xl bg-card p-6 text-sm leading-relaxed text-muted-foreground ring-1 ring-border">
            Before you pay an advance, ask us for the patta, chitta, EC and
            approved plan copies. We check them with you at our office, free of
            charge.
          </div>
        </aside>
      </section>

      {related.length > 0 && (
        <section className="mx-auto max-w-content border-t border-border px-4 py-16 sm:px-6">
          <h2 className="font-display text-3xl font-semibold text-forest">
            More properties in Salem
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PropertyCard key={item.id} property={item} />
            ))}
          </div>
        </section>
      )}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            lightbox.type === 'image'
              ? `Full size photo of ${property.title}`
              : `Full size video tour of ${property.title}`
          }
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 backdrop-blur-xs sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-full max-w-full flex-col items-center justify-center"
          >
            <div className="mb-3 flex w-full items-center justify-between gap-4 text-cream">
              <span className="text-sm font-medium text-cream/85">
                {lightbox.type === 'image'
                  ? gallery.length > 1
                    ? `Photo ${lightbox.index + 1} of ${gallery.length}`
                    : property.title
                  : `${property.title} — Video tour`}
              </span>
              <button
                type="button"
                aria-label="Close full view"
                onClick={() => setLightbox(null)}
                className="flex size-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            {lightbox.type === 'image' ? (
              <div className="relative flex items-center justify-center">
                <img
                  key={gallery[lightbox.index] ?? property.image}
                  src={resolveMediaUrl(
                    gallery[lightbox.index] ?? property.image,
                  )}
                  alt={`${property.title} — full photo ${lightbox.index + 1}`}
                  referrerPolicy="no-referrer"
                  onError={(e) => handlePropertyImageError(e.currentTarget, property.type)}
                  className="h-auto max-h-[84vh] w-auto max-w-[94vw] rounded-xl object-contain shadow-2xl"
                />
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous full photo"
                      onClick={() => {
                        const prev =
                          lightbox.index === 0
                            ? gallery.length - 1
                            : lightbox.index - 1;
                        setLightbox({type: 'image', index: prev});
                        setActivePhotoIdx(prev);
                      }}
                      className="absolute left-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/85 sm:-left-14"
                    >
                      <ChevronLeft className="size-6" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next full photo"
                      onClick={() => {
                        const next = (lightbox.index + 1) % gallery.length;
                        setLightbox({type: 'image', index: next});
                        setActivePhotoIdx(next);
                      }}
                      className="absolute right-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/85 sm:-right-14"
                    >
                      <ChevronRight className="size-6" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            ) : (
              property.videoUrl &&
              (videoError ? (
                <div className="flex aspect-video w-[min(90vw,48rem)] items-center justify-center rounded-xl bg-forestdeep px-6 text-center text-sm text-cream/85 shadow-2xl">
                  Video walkthrough could not be loaded right now.
                </div>
              ) : (
                <video
                  src={resolveMediaUrl(property.videoUrl)}
                  controls
                  autoPlay
                  playsInline
                  onError={() => setVideoError(true)}
                  className="h-auto max-h-[84vh] w-auto max-w-[94vw] rounded-xl bg-black object-contain shadow-2xl"
                />
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}
