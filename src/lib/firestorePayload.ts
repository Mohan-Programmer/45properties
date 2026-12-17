import {
  COMPANY,
  type AreaUnit,
  type PriceType,
  type PropertyItem,
  type PropertyPurpose,
  type PropertyType,
} from './properties';

export type ListingStatus = 'active' | 'sold' | 'rented' | 'archived';

export interface ManagedProperty extends PropertyItem {
  lifecycleStatus: ListingStatus;
  source: 'cloud';
}

export interface SiteSettings {
  heroEyebrow: string;
  heroHeadlinePrefix: string;
  heroHeadlineEmphasis: string;
  heroTamilTagline: string;
  heroDescription: string;
  spotlightTitle: string;
  spotlightDescription: string;
  spotlightPriceLabel: string;
  phoneDisplay: string;
  phoneTel: string;
  whatsappNumber: string;
  officeAddress: string;
  officeHours: string;
  announcementBanner: string;
}

export type VisitStatus = 'new' | 'scheduled' | 'completed' | 'cancelled';
export type VisitInterest =
  | 'Houses'
  | 'Apartments'
  | 'Plots'
  | 'Farm land'
  | 'Commercial'
  | 'Rent / lease';
export type VisitLanguage = 'தமிழ்' | 'English';

export interface VisitRequestRecord {
  id: string;
  userId: string;
  name: string;
  phone: string;
  interest: VisitInterest;
  preferredDate: string;
  language: VisitLanguage;
  propertyId: string;
  status: VisitStatus;
  adminNote: string;
  createdAtMs?: number;
}

export interface AdminRoleRecord {
  uid: string;
  email: string;
  displayName: string;
  addedBy: string;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  phone: string;
}

export interface SavedPropertyRecord {
  propertyId: string;
  userId: string;
  title: string;
  slug: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroEyebrow: 'Salem · Tamil Nadu',
  heroHeadlinePrefix: 'A home that grows with',
  heroHeadlineEmphasis: 'Salem.',
  heroTamilTagline: 'சேலத்தில் உங்கள் சொந்த வீடு, நம்பிக்கையுடன்.',
  heroDescription:
    'Independent houses, apartments, DTCP plots and farm land from Fairlands to the Yercaud foothills. Each listing is checked by our team before it goes live.',
  spotlightTitle: '',
  spotlightDescription: '',
  spotlightPriceLabel: '',
  phoneDisplay: COMPANY.phoneDisplay,
  phoneTel: COMPANY.phoneTel,
  whatsappNumber: COMPANY.whatsapp,
  officeAddress: COMPANY.address,
  officeHours: COMPANY.hours,
  announcementBanner: '',
};

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_SLUG_REGEX = /^[a-z0-9-]+$/;
const VALID_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_PHONE_REGEX = /^[0-9+\-\s]{8,16}$/;
const VALID_TEL_REGEX = /^\+?[0-9]+$/;
const VALID_WA_REGEX = /^[0-9]+$/;
const VALID_IMAGE_PATH_REGEX =
  /^(\/uploads\/[a-zA-Z0-9._-]+|\/api\/media\/view\?pathname=properties(?:%2F|\/)[a-zA-Z0-9._-]+|[a-zA-Z0-9._-]+|https?:\/\/.+)$/;
const VALID_VIDEO_PATH_REGEX =
  /^(\/uploads\/|\/api\/media\/view\?pathname=properties(?:%2F|\/)|https?:\/\/).+/;
const VALID_HTTP_URL_REGEX = /^https?:\/\/.+/;

export const ALLOWED_PROPERTY_IMAGES = [
  'house.jpg',
  'apartment.jpg',
  'plot.jpg',
  'farm.jpg',
  'commercial.jpg',
  'rental.jpg',
  'yercaud.jpg',
  'hero-salem.jpg',
] as const;

export function slugifyTitle(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  const safeId = id.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  return `${base || 'salem-property'}-${safeId}`.slice(0, 140);
}

export interface PropertyFormInput {
  id: string;
  slug: string;
  title: string;
  locality: string;
  street: string;
  type: PropertyType;
  purpose: PropertyPurpose;
  price: number | null;
  priceType?: PriceType;
  area: number;
  areaMax?: number | null;
  areaUnit: AreaUnit;
  bhk?: number;
  facing?: string;
  dtcp?: boolean;
  rera?: boolean;
  featured?: boolean;
  lifecycleStatus: ListingStatus;
  image: string;
  galleryImages?: string[];
  videoUrl?: string;
  locationUrl?: string;
  description: string;
  highlights: string[];
  listedOn: string;
}

export function buildPropertyDocPayload(
  input: PropertyFormInput,
  uid: string,
): {
  id: string;
  slug: string;
  title: string;
  locality: string;
  address: string;
  type: PropertyType;
  purpose: PropertyPurpose;
  price: number | null;
  priceType: PriceType;
  area: number;
  areaMax: number | null;
  areaUnit: AreaUnit;
  bhk: number | null;
  facing: string;
  approvals: string[];
  featured: boolean;
  status: ListingStatus;
  image: string;
  galleryImages: string[];
  videoUrl: string;
  locationUrl: string;
  description: string;
  highlights: string[];
  postedOn: string;
  updatedBy: string;
} {
  const id = input.id.trim();
  const slug = input.slug.trim().toLowerCase();
  const title = input.title.trim();
  const locality = input.locality.trim();
  const address = input.street.trim();
  const image = input.image.trim();
  const videoUrl = (input.videoUrl ?? '').trim();
  const locationUrl = (input.locationUrl ?? '').trim();
  const galleryImages = Array.from(
    new Set(
      (input.galleryImages ?? [])
        .map((img) => img.trim())
        .filter(Boolean),
    ),
  ).slice(0, 10);
  const description = input.description.trim();
  const postedOn = input.listedOn.trim();
  const cleanUid = uid.trim();

  if (!VALID_ID_REGEX.test(id) || id.length < 2 || id.length > 64) {
    throw new Error(
      'Property ID must be 2–64 characters using letters, numbers, hyphens, or underscores.',
    );
  }
  if (!VALID_SLUG_REGEX.test(slug) || slug.length < 3 || slug.length > 140) {
    throw new Error(
      'Slug must be 3–140 lowercase letters, numbers, or hyphens.',
    );
  }
  if (title.length < 5 || title.length > 140) {
    throw new Error('Title must be between 5 and 140 characters.');
  }
  if (locality.length < 2 || locality.length > 60) {
    throw new Error('Locality must be between 2 and 60 characters.');
  }
  if (address.length < 2 || address.length > 140) {
    throw new Error('Street / address must be between 2 and 140 characters.');
  }
  if (!(input.area > 0 && input.area <= 1_000_000)) {
    throw new Error('Area must be greater than 0 and up to 1,000,000.');
  }
  const rawAreaMax = input.type === 'plot' ? input.areaMax : null;
  const hasAreaMax =
    rawAreaMax !== undefined &&
    rawAreaMax !== null &&
    !Number.isNaN(rawAreaMax);
  if (
    hasAreaMax &&
    (!Number.isFinite(rawAreaMax) ||
      rawAreaMax <= Number(input.area) ||
      rawAreaMax > 1_000_000)
  ) {
    throw new Error(
      'Maximum plot area must be greater than the starting area and up to 1,000,000.',
    );
  }
  if (
    input.price !== null &&
    (Number.isNaN(input.price) || input.price < 0 || input.price > 2_000_000_000)
  ) {
    throw new Error('Price must be between 0 and ₹200 Cr.');
  }
  if (
    input.bhk !== undefined &&
    input.bhk !== null &&
    (input.bhk < 1 || input.bhk > 20)
  ) {
    throw new Error('BHK must be between 1 and 20.');
  }
  if (
    image.length < 3 ||
    image.length > 320 ||
    !VALID_IMAGE_PATH_REGEX.test(image)
  ) {
    throw new Error(
      'Cover photo must be a valid uploaded photo or asset filename (3–320 characters).',
    );
  }
  for (const img of galleryImages) {
    if (img.length < 3 || img.length > 320 || !VALID_IMAGE_PATH_REGEX.test(img)) {
      throw new Error(
        'Each gallery photo must be a valid uploaded image or asset path.',
      );
    }
  }
  if (
    videoUrl &&
    (videoUrl.length > 320 || !VALID_VIDEO_PATH_REGEX.test(videoUrl))
  ) {
    throw new Error(
      'Property video must be an uploaded video or an https:// URL.',
    );
  }
  if (
    locationUrl &&
    (locationUrl.length > 500 || !VALID_HTTP_URL_REGEX.test(locationUrl))
  ) {
    throw new Error(
      'Optional property location link must start with https:// or http:// (max 500 characters).',
    );
  }
  if (description.length < 10 || description.length > 1200) {
    throw new Error('Description must be between 10 and 1200 characters.');
  }
  if (!VALID_DATE_REGEX.test(postedOn)) {
    throw new Error('Listed date must use YYYY-MM-DD format.');
  }
  if (!VALID_ID_REGEX.test(cleanUid) || cleanUid.length < 6) {
    throw new Error('Invalid authenticated user ID.');
  }

  const approvals: string[] = [];
  if (input.dtcp) approvals.push('DTCP');
  if (input.rera) approvals.push('RERA');

  const highlights = input.highlights
    .map((h) => h.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((h) => h.slice(0, 100));

  const facingAllowed = ['East', 'West', 'North', 'South', 'North-East', ''];
  const facing = facingAllowed.includes(input.facing ?? '')
    ? (input.facing ?? '')
    : '';

  return {
    id,
    slug,
    title,
    locality,
    address,
    type: input.type,
    purpose: input.purpose,
    price: input.price,
    priceType:
      input.purpose !== 'rent' && input.priceType === 'per_sqft'
        ? 'per_sqft'
        : 'total',
    area: Number(input.area),
    areaMax: hasAreaMax ? Number(rawAreaMax) : null,
    areaUnit: input.areaUnit,
    bhk: input.bhk ? Number(input.bhk) : null,
    facing,
    approvals: approvals.slice(0, 5),
    featured: Boolean(input.featured),
    status: input.lifecycleStatus,
    image,
    galleryImages,
    videoUrl,
    locationUrl,
    description,
    highlights,
    postedOn,
    updatedBy: cleanUid,
  };
}

export function buildSiteSettingsPayload(
  input: SiteSettings,
  uid: string,
): SiteSettings & {updatedBy: string} {
  const cleanUid = uid.trim();
  if (!VALID_ID_REGEX.test(cleanUid) || cleanUid.length < 6) {
    throw new Error('Invalid authenticated admin UID.');
  }

  const cleaned: SiteSettings = {
    heroEyebrow: input.heroEyebrow.trim().slice(0, 60),
    heroHeadlinePrefix: input.heroHeadlinePrefix.trim().slice(0, 80),
    heroHeadlineEmphasis: input.heroHeadlineEmphasis.trim().slice(0, 40),
    heroTamilTagline: input.heroTamilTagline.trim().slice(0, 100),
    heroDescription: input.heroDescription.trim().slice(0, 320),
    spotlightTitle: input.spotlightTitle.trim().slice(0, 100),
    spotlightDescription: input.spotlightDescription.trim().slice(0, 360),
    spotlightPriceLabel: input.spotlightPriceLabel.trim().slice(0, 60),
    phoneDisplay: input.phoneDisplay.trim().slice(0, 24),
    phoneTel: input.phoneTel.replace(/\s+/g, '').slice(0, 24),
    whatsappNumber: input.whatsappNumber.replace(/\D+/g, '').slice(0, 20),
    officeAddress: input.officeAddress.trim().slice(0, 120),
    officeHours: input.officeHours.trim().slice(0, 60),
    announcementBanner: input.announcementBanner.trim().slice(0, 160),
  };

  if (cleaned.heroEyebrow.length < 2 || cleaned.heroHeadlinePrefix.length < 2) {
    throw new Error('Hero eyebrow and headline prefix are required.');
  }
  if (cleaned.heroDescription.length < 10) {
    throw new Error('Hero description must be at least 10 characters.');
  }
  if (
    cleaned.spotlightDescription &&
    cleaned.spotlightDescription.length < 10
  ) {
    throw new Error(
      'Spotlight description must be empty or at least 10 characters.',
    );
  }
  if (!VALID_TEL_REGEX.test(cleaned.phoneTel) || cleaned.phoneTel.length < 6) {
    throw new Error('Phone tel must contain digits (optional leading +).');
  }
  if (
    !VALID_WA_REGEX.test(cleaned.whatsappNumber) ||
    cleaned.whatsappNumber.length < 6
  ) {
    throw new Error('WhatsApp number must contain 6–20 digits.');
  }
  if (cleaned.officeAddress.length < 3 || cleaned.officeHours.length < 3) {
    throw new Error('Office address and hours are required.');
  }

  return {
    ...cleaned,
    updatedBy: cleanUid,
  };
}

export function buildVisitRequestPayload(
  input: {
    name: string;
    phone: string;
    interest: VisitInterest;
    preferredDate: string;
    language: VisitLanguage;
    propertyId?: string;
  },
  uid: string,
  requestId: string,
): VisitRequestRecord {
  const id = requestId.trim();
  const userId = uid.trim();
  const name = input.name.trim();
  const phone = input.phone.trim();
  const preferredDate = input.preferredDate.trim().slice(0, 24);
  const propertyId = (input.propertyId ?? '').trim().slice(0, 64);

  if (!VALID_ID_REGEX.test(id) || id.length < 4 || id.length > 64) {
    throw new Error('Invalid request ID.');
  }
  if (!VALID_ID_REGEX.test(userId) || userId.length < 6) {
    throw new Error('Authenticated user required.');
  }
  if (name.length < 2 || name.length > 80) {
    throw new Error('Name must be between 2 and 80 characters.');
  }
  if (!VALID_PHONE_REGEX.test(phone)) {
    throw new Error('Enter a valid 8–16 digit mobile number.');
  }

  return {
    id,
    userId,
    name,
    phone,
    interest: input.interest,
    preferredDate,
    language: input.language,
    propertyId,
    status: 'new',
    adminNote: '',
  };
}

export function mapRemoteDocToManagedProperty(
  docData: Record<string, unknown>,
): ManagedProperty {
  const approvals = Array.isArray(docData.approvals)
    ? (docData.approvals as string[])
    : [];
  const highlights = Array.isArray(docData.highlights)
    ? (docData.highlights as string[])
    : [];
  const rawPrice = docData.price;
  const price =
    typeof rawPrice === 'number' && !Number.isNaN(rawPrice) ? rawPrice : null;
  const priceType: PriceType =
    docData.priceType === 'per_sqft' ? 'per_sqft' : 'total';

  const galleryImages = Array.isArray(docData.galleryImages)
    ? (docData.galleryImages as unknown[])
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
    : [];
  const videoUrl =
    typeof docData.videoUrl === 'string' ? docData.videoUrl.trim() : '';
  const locationUrl =
    typeof docData.locationUrl === 'string' ? docData.locationUrl.trim() : '';

  const area = Number(docData.area ?? 1000);
  const areaMax =
    docData.type === 'plot' &&
    typeof docData.areaMax === 'number' &&
    Number.isFinite(docData.areaMax) &&
    docData.areaMax > area
      ? docData.areaMax
      : undefined;

  return {
    id: String(docData.id ?? ''),
    slug: String(docData.slug ?? ''),
    title: String(docData.title ?? ''),
    locality: String(docData.locality ?? 'fairlands'),
    street: String(docData.address ?? ''),
    type: (docData.type as PropertyType) || 'house',
    purpose: (docData.purpose as PropertyPurpose) || 'sale',
    price,
    priceType,
    area,
    areaMax,
    areaUnit: (docData.areaUnit as AreaUnit) || 'sq ft',
    bhk: typeof docData.bhk === 'number' ? docData.bhk : undefined,
    facing: docData.facing ? String(docData.facing) : undefined,
    dtcp: approvals.includes('DTCP'),
    rera: approvals.includes('RERA'),
    featured: Boolean(docData.featured),
    status: 'live',
    lifecycleStatus: (docData.status as ListingStatus) || 'active',
    image: String(docData.image ?? 'house.jpg'),
    galleryImages: galleryImages.length > 0 ? galleryImages : undefined,
    videoUrl: videoUrl || undefined,
    locationUrl: locationUrl || undefined,
    description: String(docData.description ?? ''),
    highlights,
    listedOn: String(docData.postedOn ?? '2026-04-01'),
    source: 'cloud',
  };
}

export function mergeCatalogProperties(
  remoteDocs: ManagedProperty[],
): {
  allManaged: ManagedProperty[];
  publicVisible: ManagedProperty[];
} {
  const byId = new Map<string, ManagedProperty>();

  for (const remote of remoteDocs) {
    if (remote.id) {
      byId.set(remote.id, remote);
    }
  }

  const allManaged = Array.from(byId.values()).sort((a, b) =>
    b.listedOn.localeCompare(a.listedOn),
  );
  const publicVisible = allManaged.filter(
    (item) => item.lifecycleStatus !== 'archived',
  );

  return {allManaged, publicVisible};
}
