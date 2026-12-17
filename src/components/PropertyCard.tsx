import React from 'react';
import {
  ArrowUpRight,
  BedDouble,
  Bookmark,
  Compass,
  Film,
  Images,
  MapPin,
  MessageCircle,
  Ruler,
  Trees,
} from 'lucide-react';
import {
  PropertyItem,
  TYPE_LABELS,
  buildWhatsappListingUrl,
  formatArea,
  formatPrice,
  formatUnitRate,
  getLocalityMeta,
  getPropertyGallery,
  handlePropertyImageError,
  resolveMediaUrl,
} from '../lib/properties';
import {useFirebase} from './FirebaseContext';
import {Link, useRouter} from './RouterLink';

export function PropertyCard({property}: {property: PropertyItem}) {
  const {navigate} = useRouter();
  const {user, savedIds, toggleSaveProperty, siteSettings} = useFirebase();

  const locality = getLocalityMeta(property.locality);
  const priceLabel = formatPrice(
    property.price,
    property.purpose,
    property.priceType,
  );
  const unitRate = formatUnitRate(property);
  const detailUrl = `/property/${property.slug}`;
  const isSaved = savedIds.has(property.id);
  const galleryCount = getPropertyGallery(property).length;

  const handleBookmarkClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await toggleSaveProperty(property);
    } catch {
      // Error logged in FirebaseContext; keep card responsive
    }
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl bg-card ring-1 ring-border transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_50px_-24px_rgba(11,61,28,0.45)] motion-reduce:transition-none">
      <div className="relative aspect-[4/3] overflow-hidden bg-sage">
        <img
          src={resolveMediaUrl(property.image)}
          alt={property.title}
          referrerPolicy="no-referrer"
          onError={(e) => handlePropertyImageError(e.currentTarget, property.type)}
          className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04] motion-reduce:transition-none"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              property.purpose === 'rent'
                ? 'bg-sprout text-forestdeep'
                : 'bg-forest text-cream'
            }`}
          >
            {property.purpose === 'rent' ? 'For rent' : 'For sale'}
          </span>
          {property.dtcp && (
            <span className="rounded-full bg-cream/95 px-3 py-1 text-xs font-semibold text-forest">
              DTCP
            </span>
          )}
          {property.rera && (
            <span className="rounded-full bg-cream/95 px-3 py-1 text-xs font-semibold text-forest">
              RERA
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleBookmarkClick}
          aria-pressed={isSaved}
          aria-label={
            isSaved
              ? `Remove ${property.title} from saved`
              : `Save ${property.title}`
          }
          className={`absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-full backdrop-blur transition ${
            isSaved
              ? 'bg-sprout text-forestdeep ring-1 ring-forest/20'
              : 'bg-forestdeep/65 text-cream hover:bg-forestdeep'
          }`}
        >
          <Bookmark
            className="size-4"
            fill={isSaved ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
          {galleryCount > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-forestdeep/80 px-2.5 py-1 text-[11px] font-medium text-cream backdrop-blur">
              <Images className="size-3" aria-hidden="true" />
              {galleryCount}
            </span>
          )}
          {property.videoUrl && (
            <span className="inline-flex items-center gap-1 rounded-full bg-forestdeep/80 px-2.5 py-1 text-[11px] font-medium text-sprout backdrop-blur">
              <Film className="size-3" aria-hidden="true" />
              Video
            </span>
          )}
        </div>
        <span className="absolute bottom-3 right-3 rounded-full bg-forestdeep/80 px-2.5 py-1 font-mono text-[11px] tracking-wide text-cream backdrop-blur">
          {property.id}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-leaf">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          {locality.name} · {property.street}
        </p>

        <h3 className="mt-2 line-clamp-2 font-display text-lg font-semibold leading-tight text-ink">
          <Link
            to={detailUrl}
            className="after:absolute after:inset-0 after:z-0 focus:outline-none"
          >
            {property.title}
          </Link>
        </h3>

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {property.bhk && (
            <li className="flex items-center gap-1.5">
              <BedDouble className="size-4" aria-hidden="true" />
              {property.bhk} BHK
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <Ruler className="size-4" aria-hidden="true" />
            {formatArea(property.area, property.areaUnit, property.areaMax)}
          </li>
          {property.facing && (
            <li className="flex items-center gap-1.5">
              <Compass className="size-4" aria-hidden="true" />
              {property.facing}
            </li>
          )}
          {(property.type === 'farm' || property.type === 'plot') && (
            <li className="flex items-center gap-1.5">
              <Trees className="size-4" aria-hidden="true" />
              {TYPE_LABELS[property.type]}
            </li>
          )}
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
          <div className="pt-1">
            {unitRate && (
              <p className="text-xs text-muted-foreground">{unitRate}</p>
            )}
            <p className="font-display text-2xl font-semibold text-forest">
              {priceLabel}
            </p>
          </div>
          <div className="relative z-10 flex items-center gap-2">
            <a
              href={buildWhatsappListingUrl(
                property,
                siteSettings.whatsappNumber,
              )}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Chat on WhatsApp about ${property.title}`}
              className="flex size-9 items-center justify-center rounded-full bg-leaf text-cream hover:bg-forest"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
            </a>
            <Link
              to={detailUrl}
              tabIndex={-1}
              className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:text-leaf"
            >
              View
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
