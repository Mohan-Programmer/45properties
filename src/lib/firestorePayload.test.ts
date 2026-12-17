import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SITE_SETTINGS,
  buildPropertyDocPayload,
  buildSiteSettingsPayload,
  buildVisitRequestPayload,
  mapRemoteDocToManagedProperty,
  mergeCatalogProperties,
  slugifyTitle,
} from './firestorePayload';

test('buildPropertyDocPayload produces exact allowlisted schema matching firestore.rules', () => {
  const payload = buildPropertyDocPayload(
    {
      id: 'FP-24100',
      slug: slugifyTitle('3 BHK Villa in Fairlands', 'FP-24100'),
      title: '3 BHK Villa in Fairlands',
      locality: 'fairlands',
      street: '14 Sarada College Road',
      type: 'house',
      purpose: 'sale',
      price: 8900000,
      area: 1850,
      areaUnit: 'sq ft',
      bhk: 3,
      facing: 'East',
      dtcp: true,
      rera: false,
      featured: true,
      lifecycleStatus: 'active',
      image: 'house.jpg',
      description: 'Well-ventilated corner villa in Fairlands with covered car parking.',
      highlights: ['Corner plot', 'Covered parking', 'Borewell water'],
      listedOn: '2026-06-05',
    },
    'uid_admin_12345',
  );

  assert.equal(payload.id, 'FP-24100');
  assert.deepEqual(payload.approvals, ['DTCP']);
  assert.equal(payload.updatedBy, 'uid_admin_12345');
  assert.equal(payload.status, 'active');
  assert.equal(Object.keys(payload).includes('isAdmin'), false);
});

test('buildPropertyDocPayload rejects Dirty Dozen invalid IDs and oversized descriptions', () => {
  assert.throws(() =>
    buildPropertyDocPayload(
      {
        id: '../bad id with spaces',
        slug: 'valid-slug',
        title: 'Valid title here',
        locality: 'fairlands',
        street: 'Main Road',
        type: 'plot',
        purpose: 'sale',
        price: null,
        area: 1200,
        areaUnit: 'sq ft',
        lifecycleStatus: 'active',
        image: 'plot.jpg',
        description: 'Clear title residential plot in Fairlands Salem.',
        highlights: [],
        listedOn: '2026-06-05',
      },
      'uid_admin_12345',
    ),
  );

  assert.throws(() =>
    buildPropertyDocPayload(
      {
        id: 'FP-24101',
        slug: 'valid-slug',
        title: 'Valid title here',
        locality: 'fairlands',
        street: 'Main Road',
        type: 'plot',
        purpose: 'sale',
        price: null,
        area: 1200,
        areaUnit: 'sq ft',
        lifecycleStatus: 'active',
        image: 'plot.jpg',
        description: 'x'.repeat(1300),
        highlights: [],
        listedOn: '2026-06-05',
      },
      'uid_admin_12345',
    ),
  );
});

test('buildVisitRequestPayload enforces phone format and locked initial status', () => {
  const req = buildVisitRequestPayload(
    {
      name: 'Arun Kumar',
      phone: '+91 98422 12345',
      interest: 'Plots',
      preferredDate: '2026-06-15',
      language: 'தமிழ்',
    },
    'uid_user_78901',
    'VR-1001',
  );
  assert.equal(req.status, 'new');
  assert.equal(req.adminNote, '');
  assert.equal(req.userId, 'uid_user_78901');

  assert.throws(() =>
    buildVisitRequestPayload(
      {
        name: 'A',
        phone: 'invalid',
        interest: 'Plots',
        preferredDate: '',
        language: 'English',
      },
      'uid_user_78901',
      'VR-1002',
    ),
  );
});

test('buildSiteSettingsPayload validates phoneTel, whatsappNumber, and allows empty spotlight fields', () => {
  const valid = buildSiteSettingsPayload(DEFAULT_SITE_SETTINGS, 'uid_admin_12345');
  assert.equal(valid.whatsappNumber, '919688835999');
  assert.equal(valid.spotlightTitle, '');
  assert.equal(valid.spotlightDescription, '');
  assert.equal(valid.spotlightPriceLabel, '');

  assert.throws(() =>
    buildSiteSettingsPayload(
      {
        ...DEFAULT_SITE_SETTINGS,
        spotlightDescription: 'short',
      },
      'uid_admin_12345',
    ),
  );

  assert.throws(() =>
    buildSiteSettingsPayload(
      {
        ...DEFAULT_SITE_SETTINGS,
        phoneTel: 'call-me-now',
      },
      'uid_admin_12345',
    ),
  );
});

test('mergeCatalogProperties filters archived items from public view and handles empty cloud catalogs', () => {
  assert.deepEqual(mergeCatalogProperties([]), {
    allManaged: [],
    publicVisible: [],
  });

  const cloudActive = mapRemoteDocToManagedProperty({
    id: 'FP-TEST-ACTIVE',
    slug: 'fairlands-active',
    title: 'Active Fairlands Villa',
    locality: 'fairlands',
    address: 'Sarada College Road',
    type: 'house',
    purpose: 'sale',
    price: 8900000,
    area: 1850,
    areaUnit: 'sq ft',
    approvals: ['DTCP'],
    featured: true,
    status: 'active',
    image: 'house.jpg',
    description: 'Independent villa with covered car parking in Fairlands.',
    highlights: ['Covered parking'],
    postedOn: '2026-06-05',
  });

  const cloudArchived = mapRemoteDocToManagedProperty({
    id: 'FP-TEST-ARCHIVED',
    slug: 'omalur-archived',
    title: 'Archived Omalur Plot',
    locality: 'omalur',
    address: 'Airport Road',
    type: 'plot',
    purpose: 'sale',
    price: 2200000,
    area: 1200,
    areaUnit: 'sq ft',
    approvals: [],
    featured: false,
    status: 'archived',
    image: 'plot.jpg',
    description: 'Archived residential plot listing near Salem airport.',
    highlights: ['Corner road'],
    postedOn: '2026-06-01',
  });

  const merged = mergeCatalogProperties([cloudArchived, cloudActive]);
  assert.equal(merged.allManaged.length, 2);
  assert.equal(merged.publicVisible.length, 1);
  assert.equal(merged.publicVisible[0].id, 'FP-TEST-ACTIVE');
  assert.equal(
    merged.publicVisible.some((p) => p.id === 'FP-TEST-ARCHIVED'),
    false,
  );
});

test('buildPropertyDocPayload supports uploaded photos, video, and optional locationUrl while blocking bad schemes', () => {
  const withMedia = buildPropertyDocPayload(
    {
      id: 'FP-24200',
      slug: 'uploaded-villa-fairlands-fp-24200',
      title: 'Uploaded Villa in Fairlands',
      locality: 'fairlands',
      street: 'Sarada College Road',
      type: 'house',
      purpose: 'sale',
      price: 9200000,
      area: 2100,
      areaUnit: 'sq ft',
      lifecycleStatus: 'active',
      image: '/uploads/11111111-1111-1111-1111-111111111111.jpg',
      galleryImages: [
        '/uploads/11111111-1111-1111-1111-111111111111.jpg',
        '/uploads/22222222-2222-2222-2222-222222222222.webp',
      ],
      videoUrl: '/uploads/33333333-3333-3333-3333-333333333333.mp4',
      locationUrl: 'https://maps.google.com/?q=11.6741,78.1412',
      description: 'Spacious family villa with uploaded walkthrough video.',
      highlights: ['Covered parking'],
      listedOn: '2026-06-05',
    },
    'uid_admin_12345',
  );

  assert.equal(
    withMedia.image,
    '/uploads/11111111-1111-1111-1111-111111111111.jpg',
  );
  assert.equal(withMedia.galleryImages.length, 2);
  assert.equal(
    withMedia.videoUrl,
    '/uploads/33333333-3333-3333-3333-333333333333.mp4',
  );
  assert.equal(
    withMedia.locationUrl,
    'https://maps.google.com/?q=11.6741,78.1412',
  );

  // Location link is optional — omitting or leaving blank succeeds cleanly
  const withoutLocation = buildPropertyDocPayload(
    {
      id: 'FP-24201',
      slug: 'no-location-fp-24201',
      title: 'Plot without location link',
      locality: 'omalur',
      street: 'Airport road',
      type: 'plot',
      purpose: 'sale',
      price: null,
      area: 1200,
      areaUnit: 'sq ft',
      lifecycleStatus: 'active',
      image: 'plot.jpg',
      locationUrl: '   ',
      description: 'DTCP residential plot near Salem airport.',
      highlights: ['DTCP approved'],
      listedOn: '2026-06-05',
    },
    'uid_admin_12345',
  );
  assert.equal(withoutLocation.locationUrl, '');
  assert.equal(withoutLocation.videoUrl, '');
  assert.deepEqual(withoutLocation.galleryImages, []);

  // Unsafe URL schemes rejected
  assert.throws(() =>
    buildPropertyDocPayload(
      {
        id: 'FP-24202',
        slug: 'bad-url-fp-24202',
        title: 'Bad Location URL',
        locality: 'omalur',
        street: 'Airport road',
        type: 'plot',
        purpose: 'sale',
        price: null,
        area: 1200,
        areaUnit: 'sq ft',
        lifecycleStatus: 'active',
        image: 'plot.jpg',
        locationUrl: 'javascript:alert(1)',
        description: 'DTCP residential plot near Salem airport.',
        highlights: [],
        listedOn: '2026-06-05',
      },
      'uid_admin_12345',
    ),
  );

  const mapped = mapRemoteDocToManagedProperty({
    ...withMedia,
    postedOn: withMedia.postedOn,
  });
  assert.equal(mapped.videoUrl, withMedia.videoUrl);
  assert.equal(mapped.locationUrl, withMedia.locationUrl);
  assert.deepEqual(mapped.galleryImages, withMedia.galleryImages);
});

test('buildPropertyDocPayload supports private Vercel Blob /api/media/view paths and blocks path traversal', () => {
  const privateBlobDoc = buildPropertyDocPayload(
    {
      id: 'FP-24300',
      slug: 'private-blob-villa-fp-24300',
      title: 'Private Blob Villa in Fairlands',
      locality: 'fairlands',
      street: 'Sarada College Road',
      type: 'house',
      purpose: 'sale',
      price: 7500000,
      area: 1650,
      areaUnit: 'sq ft',
      lifecycleStatus: 'active',
      image: '/api/media/view?pathname=properties%2Fvilla-abc123.webp',
      galleryImages: [
        '/api/media/view?pathname=properties%2Fvilla-abc123.webp',
        '/api/media/view?pathname=properties/hall-xyz789.jpg',
      ],
      videoUrl: '/api/media/view?pathname=properties%2Fwalkthrough-123.mp4',
      description: 'Villa stored using a private Vercel Blob media proxy route.',
      highlights: ['Covered parking'],
      listedOn: '2026-06-05',
    },
    'uid_admin_12345',
  );

  assert.equal(
    privateBlobDoc.image,
    '/api/media/view?pathname=properties%2Fvilla-abc123.webp',
  );
  assert.equal(
    privateBlobDoc.videoUrl,
    '/api/media/view?pathname=properties%2Fwalkthrough-123.mp4',
  );

  assert.throws(() =>
    buildPropertyDocPayload(
      {
        id: 'FP-24301',
        slug: 'bad-blob-path-fp-24301',
        title: 'Invalid Blob Traversal Attempt',
        locality: 'fairlands',
        street: 'Sarada College Road',
        type: 'house',
        purpose: 'sale',
        price: 7500000,
        area: 1650,
        areaUnit: 'sq ft',
        lifecycleStatus: 'active',
        image: '/api/media/view?pathname=..%2Fsecret.png',
        description: 'Should reject path traversal on /api/media/view pathname.',
        highlights: [],
        listedOn: '2026-06-05',
      },
      'uid_admin_12345',
    ),
  );
});

test('buildPropertyDocPayload and mapRemoteDocToManagedProperty handle plot starting and max area ranges', () => {
  const plotRangePayload = buildPropertyDocPayload(
    {
      id: 'FP-24400',
      slug: 'salem-plot-layout-fp-24400',
      title: 'DTCP Residential Plots near Omalur',
      locality: 'omalur',
      street: 'Airport Main Road',
      type: 'plot',
      purpose: 'sale',
      price: 1800,
      priceType: 'per_sqft',
      area: 600,
      areaMax: 2400,
      areaUnit: 'sq ft',
      dtcp: true,
      lifecycleStatus: 'active',
      image: 'plot.jpg',
      description: 'Gated DTCP plot layout offering 600 to 2400 sq ft plots.',
      highlights: ['DTCP approved', 'Tar roads'],
      listedOn: '2026-06-10',
    },
    'uid_admin_12345',
  );

  assert.equal(plotRangePayload.area, 600);
  assert.equal(plotRangePayload.areaMax, 2400);
  assert.equal(plotRangePayload.priceType, 'per_sqft');

  const mappedPlot = mapRemoteDocToManagedProperty(plotRangePayload);
  assert.equal(mappedPlot.area, 600);
  assert.equal(mappedPlot.areaMax, 2400);
  assert.equal(mappedPlot.priceType, 'per_sqft');

  // Non-plot types clear areaMax automatically
  const housePayload = buildPropertyDocPayload(
    {
      id: 'FP-24401',
      slug: 'fairlands-house-fp-24401',
      title: 'Independent House in Fairlands',
      locality: 'fairlands',
      street: 'Sarada College Road',
      type: 'house',
      purpose: 'sale',
      price: 6500000,
      area: 1500,
      areaMax: 2400,
      areaUnit: 'sq ft',
      lifecycleStatus: 'active',
      image: 'house.jpg',
      description: 'Independent family home in Fairlands Salem.',
      highlights: ['Covered parking'],
      listedOn: '2026-06-10',
    },
    'uid_admin_12345',
  );
  assert.equal(housePayload.areaMax, null);

  // Max area <= starting area is rejected for plots
  assert.throws(() =>
    buildPropertyDocPayload(
      {
        id: 'FP-24402',
        slug: 'bad-plot-range-fp-24402',
        title: 'Invalid Plot Range Listing',
        locality: 'omalur',
        street: 'Airport Main Road',
        type: 'plot',
        purpose: 'sale',
        price: 900000,
        area: 1200,
        areaMax: 1000,
        areaUnit: 'sq ft',
        lifecycleStatus: 'active',
        image: 'plot.jpg',
        description: 'Max area smaller than starting area should fail.',
        highlights: [],
        listedOn: '2026-06-10',
      },
      'uid_admin_12345',
    ),
  );
});


