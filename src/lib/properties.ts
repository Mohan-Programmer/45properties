export type PropertyPurpose = 'sale' | 'rent';
export type PropertyType = 'house' | 'apartment' | 'plot' | 'farm' | 'commercial';
export type AreaUnit = 'sq ft' | 'acres';
export type PriceType = 'total' | 'per_sqft';

export interface LocalityMeta {
  slug: string;
  name: string;
  tamil: string;
  lat: number;
  lng: number;
  summary: string;
}

export interface PropertyItem {
  id: string;
  slug: string;
  title: string;
  purpose: PropertyPurpose;
  type: PropertyType;
  locality: string;
  street: string;
  price: number | null;
  priceType?: PriceType;
  area: number;
  areaMax?: number;
  areaUnit: AreaUnit;
  bhk?: number;
  facing?: string;
  rera?: boolean;
  dtcp?: boolean;
  image: string;
  galleryImages?: string[];
  videoUrl?: string;
  locationUrl?: string;
  featured?: boolean;
  status: 'live';
  listedOn: string;
  description: string;
  highlights: string[];
}

export interface PropertyFilters {
  purpose?: string;
  type?: string;
  loc?: string;
  budget?: string;
  q?: string;
}

export const LOGO_SRC =
  '/assets/aistudio/ChatGPT_Image_Jun_2__2026__04_04_07_PM_3265eb5c.png';

export const COMPANY = {
  name: '45 Properties',
  city: 'Salem',
  fullName: '45 Properties Salem',
  phoneDisplay: '+91 96888 35999',
  phoneTel: '+919688835999',
  whatsapp: '919688835999',
  address: 'Salem, Tamil Nadu',
  hours: 'Every day, 9 AM – 7 PM',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=45+Properties+Salem',
  tagline:
    'Homes, plots and farm land across Salem, checked before they are listed.',
};

export const LOCALITIES: LocalityMeta[] = [
  {
    slug: 'fairlands',
    name: 'Fairlands',
    tamil: 'ஃபேர்லேண்ட்ஸ்',
    lat: 11.6741,
    lng: 78.1412,
    summary: 'Quiet residential avenues near Sarada College and Five Roads.',
  },
  {
    slug: 'hasthampatti',
    name: 'Hasthampatti',
    tamil: 'ஹஸ்தம்பட்டி',
    lat: 11.6786,
    lng: 78.1652,
    summary: 'Central residential neighbourhood near schools and parks.',
  },
  {
    slug: 'alagapuram',
    name: 'Alagapuram',
    tamil: 'அழகபுரம்',
    lat: 11.6824,
    lng: 78.1482,
    summary: 'Established family area with apartments and daily markets.',
  },
  {
    slug: 'suramangalam',
    name: 'Suramangalam',
    tamil: 'சூரமங்கலம்',
    lat: 11.6682,
    lng: 78.1172,
    summary: 'Well-connected junction near Salem Railway Station.',
  },
  {
    slug: 'five-roads',
    name: 'Five Roads',
    tamil: 'ஐந்து ரோடு',
    lat: 11.6748,
    lng: 78.1335,
    summary: 'Prime commercial and residential crossroads in central Salem.',
  },
  {
    slug: 'ammapet',
    name: 'Ammapet',
    tamil: 'அம்மாபேட்டை',
    lat: 11.6602,
    lng: 78.1872,
    summary: 'East Salem residential hub along the Attur highway corridor.',
  },
  {
    slug: 'kondalampatti',
    name: 'Kondalampatti',
    tamil: 'கொண்டலாம்பட்டி',
    lat: 11.6222,
    lng: 78.1392,
    summary: 'South Salem bypass junction with fast-growing plot layouts.',
  },
  {
    slug: 'gugai',
    name: 'Gugai',
    tamil: 'குகை',
    lat: 11.6482,
    lng: 78.1512,
    summary: 'Established town neighbourhood close to main city bazaars.',
  },
  {
    slug: 'kitchipalayam',
    name: 'Kitchipalayam',
    tamil: 'கிச்சிப்பாளையம்',
    lat: 11.6512,
    lng: 78.1632,
    summary: 'Central-south residential pocket near Gugai and Salem town.',
  },
  {
    slug: 'seelanaickenpatti',
    name: 'Seelanaickenpatti',
    tamil: 'சீலநாயக்கன்பட்டி',
    lat: 11.6212,
    lng: 78.1612,
    summary: 'NH-44 bypass hub popular for DTCP-approved residential plots.',
  },
  {
    slug: 'ayothiyapattinam',
    name: 'Ayothiyapattinam',
    tamil: 'அயோத்தியாப்பட்டினம்',
    lat: 11.6712,
    lng: 78.2292,
    summary: 'Calm eastern stretch along NH-79 with plots and farm land.',
  },
  {
    slug: 'omalur',
    name: 'Omalur',
    tamil: 'ஓமலூர்',
    lat: 11.7412,
    lng: 78.0462,
    summary: 'Growth corridor close to Salem Airport and NH highways.',
  },
  {
    slug: 'attur',
    name: 'Attur',
    tamil: 'ஆத்தூர்',
    lat: 11.5962,
    lng: 78.6002,
    summary: 'Eastern agricultural belt with farm land and town layouts.',
  },
  {
    slug: 'veerapandi',
    name: 'Veerapandi',
    tamil: 'வீரபாண்டி',
    lat: 11.5762,
    lng: 78.0742,
    summary: 'Peaceful southern corridor known for plots and farm estates.',
  },
  {
    slug: 'yercaud-foothills',
    name: 'Yercaud foothills',
    tamil: 'ஏற்காடு அடிவாரம்',
    lat: 11.7162,
    lng: 78.1982,
    summary: 'Breezy hill-view zone near Gorimedu and Yercaud ghat road.',
  },
  {
    slug: 'mettur',
    name: 'Mettur',
    tamil: 'மேட்டூர்',
    lat: 11.7872,
    lng: 77.8012,
    summary: 'Cauvery riverside town with spacious residential plots.',
  },
];

export const TYPE_LABELS: Record<PropertyType, string> = {
  house: 'Independent house',
  apartment: 'Apartment',
  plot: 'Plot',
  farm: 'Farm land',
  commercial: 'Commercial',
};

export function getLocalityMeta(slug: string): LocalityMeta {
  return (
    LOCALITIES.find((l) => l.slug === slug) ?? {
      slug,
      name: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      tamil: '',
      lat: 11.6643,
      lng: 78.146,
      summary: 'Verified neighbourhood in Salem district.',
    }
  );
}

export function formatIndianCurrency(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatCompactRupees(amount: number): string {
  if (amount >= 10000000) {
    const cr = amount / 10000000;
    return `₹${Number(cr.toFixed(2))} Cr`;
  }
  if (amount >= 100000) {
    const lakh = amount / 100000;
    return `₹${Number(lakh.toFixed(2))} L`;
  }
  return formatIndianCurrency(amount);
}

export function formatPrice(
  price: number | null,
  purpose: PropertyPurpose,
  priceType: PriceType = 'total',
): string {
  if (price == null) return 'Price on request';
  if (purpose === 'rent') {
    return `${formatIndianCurrency(price)} / month`;
  }
  if (priceType === 'per_sqft') {
    return `${formatIndianCurrency(price)} / sq ft`;
  }
  return formatCompactRupees(price);
}

export function formatUnitRate(property: PropertyItem): string | null {
  if (
    property.price == null ||
    property.purpose === 'rent' ||
    property.priceType === 'per_sqft' ||
    property.area <= 0 ||
    (property.areaMax != null && property.areaMax > property.area)
  ) {
    return null;
  }
  if (property.areaUnit === 'acres') {
    const perAcre = property.price / property.area;
    return `${formatCompactRupees(perAcre)} / acre`;
  }
  if (property.type === 'plot') {
    return null;
  }
  const perSqFt = Math.round(property.price / property.area);
  return `${formatIndianCurrency(perSqFt)} / sq ft`;
}

export function formatArea(
  area: number,
  unit: AreaUnit,
  areaMax?: number | null,
): string {
  if (
    typeof areaMax === 'number' &&
    Number.isFinite(areaMax) &&
    areaMax > area
  ) {
    return `${area.toLocaleString('en-IN')} – ${areaMax.toLocaleString('en-IN')} ${unit}`;
  }
  return `${area.toLocaleString('en-IN')} ${unit}`;
}

export function formatListedDate(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function buildWhatsappListingUrl(
  property: PropertyItem,
  whatsappNumber = COMPANY.whatsapp,
): string {
  const loc = getLocalityMeta(property.locality).name;
  const priceLabel = formatPrice(
    property.price,
    property.purpose,
    property.priceType,
  );
  const message = `Hi 45 Properties, I'm interested in ${property.id}: ${property.title} (${loc}, ${priceLabel}). Please share more details.`;
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsappGeneralUrl(
  text: string,
  whatsappNumber = COMPANY.whatsapp,
): string {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
}

export function getLocalityCounts(items: PropertyItem[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const loc of LOCALITIES) counts[loc.slug] = 0;
  for (const item of items) {
    counts[item.locality] = (counts[item.locality] ?? 0) + 1;
  }
  return counts;
}

export function getCoveredLocalityCount(items: PropertyItem[]): number {
  return new Set(items.map((item) => item.locality)).size;
}

export function filterProperties(
  items: PropertyItem[],
  filters: PropertyFilters,
): PropertyItem[] {
  const purpose = filters.purpose?.trim() || '';
  const type = filters.type?.trim() || '';
  const loc = filters.loc?.trim() || '';
  const budget = filters.budget?.trim() || '';
  const q = filters.q?.trim().toLowerCase() || '';

  return items.filter((item) => {
    if (purpose && item.purpose !== purpose) return false;
    if (type && item.type !== type) return false;
    if (loc && item.locality !== loc) return false;

    if (budget) {
      if (item.purpose !== 'sale' || item.price == null) return false;
      const areaInSqFt =
        item.areaUnit === 'acres' ? item.area * 43560 : item.area;
      const p =
        item.priceType === 'per_sqft'
          ? item.price * (areaInSqFt > 0 ? areaInSqFt : 1)
          : item.price;
      if (budget === 'u25' && !(p < 2500000)) return false;
      if (budget === '25-50' && !(p >= 2500000 && p <= 5000000)) return false;
      if (budget === '50-75' && !(p > 5000000 && p <= 7500000)) return false;
      if (budget === '75-1c' && !(p > 7500000 && p <= 10000000)) return false;
      if (budget === '1c-2c' && !(p > 10000000 && p <= 20000000)) return false;
      if (budget === 'a2c' && !(p > 20000000)) return false;
    }

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      const locMeta = getLocalityMeta(item.locality);
      const haystack = [
        item.id,
        item.title,
        item.street,
        item.locality,
        locMeta.name,
        item.type,
        TYPE_LABELS[item.type],
        item.purpose,
        item.facing ?? '',
        item.bhk ? `${item.bhk} bhk` : '',
        item.dtcp ? 'dtcp' : '',
        item.rera ? 'rera' : '',
        item.description,
        ...item.highlights,
      ]
        .join(' ')
        .toLowerCase();
      if (!tokens.every((tok) => haystack.includes(tok))) return false;
    }

    return true;
  });
}

export interface LocalitySummary {
  meta: LocalityMeta;
  count: number;
  typeSummary: string;
  priceHighlight: string | null;
}

export function getLocalityListingSummary(
  items: PropertyItem[],
  localitySlug: string,
): LocalitySummary {
  const meta = getLocalityMeta(localitySlug);
  const matching = items.filter((item) => item.locality === localitySlug);
  const types = Array.from(
    new Set(matching.map((item) => TYPE_LABELS[item.type])),
  );
  const typeSummary = types.slice(0, 3).join(', ');

  let priceHighlight: string | null = null;
  const perSqFtListings = matching.filter(
    (item) =>
      item.purpose === 'sale' &&
      item.price != null &&
      item.priceType === 'per_sqft',
  );
  if (perSqFtListings.length > 0) {
    const minSqFtRate = Math.min(
      ...perSqFtListings.map((item) => item.price as number),
    );
    priceHighlight = `From ${formatIndianCurrency(minSqFtRate)} / sq ft`;
  } else {
    const pricedSales = matching.filter(
      (item) => item.purpose === 'sale' && item.price != null,
    );
    if (pricedSales.length > 0) {
      const minSale = Math.min(
        ...pricedSales.map((item) => item.price as number),
      );
      priceHighlight = `From ${formatCompactRupees(minSale)}`;
    } else {
      const pricedRentals = matching.filter(
        (item) => item.purpose === 'rent' && item.price != null,
      );
      if (pricedRentals.length > 0) {
        const minRent = Math.min(
          ...pricedRentals.map((item) => item.price as number),
        );
        priceHighlight = `Rent from ${formatIndianCurrency(minRent)} / mo`;
      }
    }
  }

  return {
    meta,
    count: matching.length,
    typeSummary,
    priceHighlight,
  };
}

export interface PlotRateRow {
  locality: string;
  name: string;
  tamil: string;
  avgPerCent: number;
  plotCount: number;
}

export function computePlotRates(items: PropertyItem[]): PlotRateRow[] {
  const groups = new Map<string, {totalPerCent: number; count: number}>();
  for (const item of items) {
    if (item.type !== 'plot' || item.price == null || item.price <= 0) continue;
    let perCent = 0;
    if (item.priceType === 'per_sqft') {
      perCent = item.price * 435.6;
    } else {
      const areaInSqFt =
        item.areaUnit === 'acres' ? item.area * 43560 : item.area;
      if (areaInSqFt <= 0) continue;
      perCent = item.price / (areaInSqFt / 435.6);
    }
    const existing = groups.get(item.locality) ?? {totalPerCent: 0, count: 0};
    existing.totalPerCent += perCent;
    existing.count += 1;
    groups.set(item.locality, existing);
  }
  return Array.from(groups.entries()).map(([slug, data]) => {
    const meta = getLocalityMeta(slug);
    return {
      locality: slug,
      name: meta.name,
      tamil: meta.tamil,
      avgPerCent: data.totalPerCent / data.count,
      plotCount: data.count,
    };
  });
}

export interface EmiResult {
  emi: number;
  totalInterest: number;
  totalPayment: number;
}

export function computeEmi(
  principal: number,
  annualRatePct: number,
  years: number,
): EmiResult {
  const n = Math.max(1, Math.round(years * 12));
  const r = annualRatePct / 12 / 100;
  if (r <= 0) {
    const emi = Math.round(principal / n);
    return {emi, totalInterest: 0, totalPayment: Math.round(principal)};
  }
  const factor = Math.pow(1 + r, n);
  const emiRaw = (principal * r * factor) / (factor - 1);
  const emi = Math.round(emiRaw);
  const totalPayment = Math.round(emiRaw * n);
  const totalInterest = Math.round(totalPayment - principal);
  return {emi, totalInterest, totalPayment};
}

export function resolveMediaUrl(src?: string): string {
  const trimmed = (src ?? '').trim();
  if (!trimmed) return '/img/house.jpg';
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/api/media/view?') ||
    trimmed.startsWith('/img/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  return `/img/${trimmed}`;
}

export function getFallbackPropertyImage(type?: PropertyType): string {
  switch (type) {
    case 'apartment':
      return '/img/apartment.jpg';
    case 'plot':
      return '/img/plot.jpg';
    case 'farm':
      return '/img/farm.jpg';
    case 'commercial':
      return '/img/commercial.jpg';
    case 'house':
    default:
      return '/img/house.jpg';
  }
}

export function handlePropertyImageError(
  imgEl: HTMLImageElement,
  type?: PropertyType,
): void {
  if (imgEl.dataset.fallbackApplied === '1') return;
  imgEl.dataset.fallbackApplied = '1';
  imgEl.src = getFallbackPropertyImage(type);
}

export function getPropertyGallery(
  property: Pick<PropertyItem, 'image' | 'galleryImages'>,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [property.image, ...(property.galleryImages ?? [])]) {
    const trimmed = (raw ?? '').trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

export function parseLatLngFromMapsUrl(
  url?: string,
): {lat: number; lng: number} | null {
  const trimmed = (url ?? '').trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query|center|destination|viewpoint)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
    /\/maps\/(?:search|place)\/(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return {lat, lng};
      }
    }
  }

  return null;
}

