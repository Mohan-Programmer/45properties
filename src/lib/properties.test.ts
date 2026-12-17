import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCALITIES,
  computeEmi,
  computePlotRates,
  filterProperties,
  formatArea,
  formatPrice,
  formatUnitRate,
  getCoveredLocalityCount,
  getLocalityCounts,
  getLocalityListingSummary,
  getPropertyGallery,
  parseLatLngFromMapsUrl,
  resolveMediaUrl,
  type PropertyItem,
} from './properties';
import {validateMediaMagicBytes} from './mediaValidation';

const SAMPLE_LISTINGS: PropertyItem[] = [
  {
    id: 'FP-TEST-1',
    slug: 'fairlands-house-fp-test-1',
    title: '3 BHK house in Fairlands',
    purpose: 'sale',
    type: 'house',
    locality: 'fairlands',
    street: 'Sarada College Road',
    price: 4200000,
    area: 1400,
    areaUnit: 'sq ft',
    bhk: 3,
    facing: 'East',
    dtcp: true,
    image: 'house.jpg',
    featured: true,
    status: 'live',
    listedOn: '2026-06-01',
    description: 'Independent 3 BHK home with covered parking.',
    highlights: ['Covered parking', 'Borewell'],
  },
  {
    id: 'FP-TEST-2',
    slug: 'seelanaickenpatti-plot-fp-test-2',
    title: 'East facing DTCP plot in Seelanaickenpatti',
    purpose: 'sale',
    type: 'plot',
    locality: 'seelanaickenpatti',
    street: 'Bypass Main Road',
    price: 1800000,
    area: 1500,
    areaUnit: 'sq ft',
    facing: 'East',
    dtcp: true,
    rera: true,
    image: 'plot.jpg',
    featured: false,
    status: 'live',
    listedOn: '2026-06-02',
    description: 'Clear-title east-facing residential DTCP plot.',
    highlights: ['DTCP approved', 'Corner road'],
  },
  {
    id: 'FP-TEST-3',
    slug: 'alagapuram-rent-fp-test-3',
    title: '2 BHK flat for rent in Alagapuram',
    purpose: 'rent',
    type: 'apartment',
    locality: 'alagapuram',
    street: 'Kullappa Nagar',
    price: 17500,
    area: 1050,
    areaUnit: 'sq ft',
    bhk: 2,
    image: 'apartment.jpg',
    featured: false,
    status: 'live',
    listedOn: '2026-06-03',
    description: 'Bright 2 BHK family apartment with lift.',
    highlights: ['Lift', 'Covered parking'],
  },
];

test('locality counters handle live and empty catalogs cleanly', () => {
  assert.equal(getCoveredLocalityCount([]), 0);
  assert.equal(getCoveredLocalityCount(SAMPLE_LISTINGS), 3);
  const counts = getLocalityCounts(SAMPLE_LISTINGS);
  assert.equal(counts.fairlands, 1);
  assert.equal(counts.seelanaickenpatti, 1);
  assert.equal(counts.kitchipalayam, 0);
});

test('price and area formatting handle Indian units, per-sq-ft mode, and plot area ranges', () => {
  assert.equal(formatPrice(4180000, 'sale'), '₹41.8 L');
  assert.equal(formatPrice(4180000, 'sale', 'total'), '₹41.8 L');
  assert.equal(formatPrice(1800, 'sale', 'per_sqft'), '₹1,800 / sq ft');
  assert.equal(formatPrice(14400000, 'sale'), '₹1.44 Cr');
  assert.equal(formatPrice(17500, 'rent'), '₹17,500 / month');
  assert.equal(formatPrice(null, 'sale'), 'Price on request');
  assert.equal(formatArea(1200, 'sq ft'), '1,200 sq ft');
  assert.equal(formatArea(600, 'sq ft', 2400), '600 – 2,400 sq ft');
  assert.equal(formatArea(1200, 'sq ft', 1200), '1,200 sq ft');
  assert.equal(formatArea(0.25, 'acres', 1.5), '0.25 – 1.5 acres');
  assert.equal(
    formatUnitRate({
      ...SAMPLE_LISTINGS[0],
      priceType: 'per_sqft',
      price: 2500,
    }),
    null,
  );
  assert.equal(
    formatUnitRate({
      ...SAMPLE_LISTINGS[1],
      areaUnit: 'acres',
      area: 0.5,
      areaMax: 2,
    }),
    null,
  );
});

test('filtering supports purpose, type, locality, budget (including per-sq-ft listings), and natural keyword search', () => {
  const rentals = filterProperties(SAMPLE_LISTINGS, {purpose: 'rent'});
  assert.equal(rentals.length, 1);
  assert.equal(rentals[0].id, 'FP-TEST-3');

  const plots = filterProperties(SAMPLE_LISTINGS, {type: 'plot'});
  assert.equal(plots.length, 1);

  const eastDtcp = filterProperties(SAMPLE_LISTINGS, {q: 'east dtcp'});
  assert.equal(eastDtcp.length, 2);

  const midBudget = filterProperties(SAMPLE_LISTINGS, {budget: '25-50'});
  assert.equal(midBudget.length, 1);
  assert.equal(midBudget[0].id, 'FP-TEST-1');

  const perSqFtPlot: PropertyItem = {
    ...SAMPLE_LISTINGS[1],
    id: 'FP-TEST-SQFT',
    price: 3000,
    priceType: 'per_sqft',
    area: 1200, // 3000 * 1200 = 36,00,000 (36 L -> fits 25-50 bucket)
  };
  assert.equal(
    filterProperties([perSqFtPlot], {budget: '25-50'}).length,
    1,
  );
  assert.equal(
    filterProperties([perSqFtPlot], {budget: 'u25'}).length,
    0,
  );
});

test('plot rate board computes average price per cent for both total and per-sq-ft plot pricing', () => {
  assert.deepEqual(computePlotRates([]), []);
  const rows = computePlotRates(SAMPLE_LISTINGS);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].locality, 'seelanaickenpatti');
  assert.equal(rows[0].plotCount, 1);
  assert.ok(Math.abs(rows[0].avgPerCent - 522720) < 100);

  const perSqFtPlotRows = computePlotRates([
    {
      ...SAMPLE_LISTINGS[1],
      price: 2000,
      priceType: 'per_sqft',
      area: 600,
      areaMax: 2400,
    },
  ]);
  assert.equal(perSqFtPlotRows.length, 1);
  assert.ok(Math.abs(perSqFtPlotRows[0].avgPerCent - 2000 * 435.6) < 1);
});

test('all Salem localities include valid coordinates and hover area summaries reflect live listings', () => {
  for (const loc of LOCALITIES) {
    assert.ok(loc.lat > 11 && loc.lat < 12.2);
    assert.ok(loc.lng > 77.5 && loc.lng < 79);
    assert.ok(loc.summary.length > 10);
  }
  const fairlands = getLocalityListingSummary(SAMPLE_LISTINGS, 'fairlands');
  assert.equal(fairlands.count, 1);
  assert.equal(fairlands.priceHighlight, 'From ₹42 L');

  const perSqFtArea = getLocalityListingSummary(
    [
      {
        ...SAMPLE_LISTINGS[1],
        locality: 'omalur',
        price: 1650,
        priceType: 'per_sqft',
      },
    ],
    'omalur',
  );
  assert.equal(perSqFtArea.count, 1);
  assert.equal(perSqFtArea.priceHighlight, 'From ₹1,650 / sq ft');
});

test('EMI calculator matches ₹35L @ 8.60% for 20 years', () => {
  const result = computeEmi(3500000, 8.6, 20);
  assert.equal(result.emi, 30596);
  assert.equal(result.totalInterest, 3842967);
});

test('resolveMediaUrl and getPropertyGallery handle uploaded and stock assets', () => {
  assert.equal(resolveMediaUrl('house.jpg'), '/img/house.jpg');
  assert.equal(resolveMediaUrl('/uploads/abc-123.webp'), '/uploads/abc-123.webp');
  assert.equal(
    resolveMediaUrl('/api/media/view?pathname=properties%2Fhall.webp'),
    '/api/media/view?pathname=properties%2Fhall.webp',
  );
  assert.equal(resolveMediaUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(resolveMediaUrl(''), '/img/house.jpg');

  assert.deepEqual(
    getPropertyGallery({
      image: '/uploads/cover.jpg',
      galleryImages: ['/uploads/cover.jpg', '/uploads/hall.jpg', 'house.jpg'],
    }),
    ['/uploads/cover.jpg', '/uploads/hall.jpg', 'house.jpg'],
  );
});

test('parseLatLngFromMapsUrl extracts coordinates from Google Maps URL formats', () => {
  assert.deepEqual(
    parseLatLngFromMapsUrl(
      'https://www.google.com/maps/place/Fairlands/@11.6741,78.1412,17z/data=!3m1!4b1',
    ),
    {lat: 11.6741, lng: 78.1412},
  );
  assert.deepEqual(
    parseLatLngFromMapsUrl('https://maps.google.com/?q=11.6643,78.1460'),
    {lat: 11.6643, lng: 78.146},
  );
  assert.deepEqual(
    parseLatLngFromMapsUrl(
      'https://www.google.com/maps/place/Salem!3d11.664325!4d78.146014',
    ),
    {lat: 11.664325, lng: 78.146014},
  );
  assert.deepEqual(
    parseLatLngFromMapsUrl(
      'https://www.google.com/maps/place/Omalur/@11.7400,78.0400,14z/data=!4m6!3m5!1s0x0:0x0!8m2!3d11.7455!4d78.0512',
    ),
    {lat: 11.7455, lng: 78.0512},
  );
  assert.deepEqual(
    parseLatLngFromMapsUrl(
      'https://www.google.com/maps/search/?api=1&query=11.6643%2C78.1460',
    ),
    {lat: 11.6643, lng: 78.146},
  );
  assert.equal(
    parseLatLngFromMapsUrl('https://maps.google.com/?q=Fairlands+Salem'),
    null,
  );
  assert.equal(parseLatLngFromMapsUrl('javascript:alert(1)'), null);
});

test('validateMediaMagicBytes verifies genuine binary signatures and rejects spoofed headers', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const fakeScript = new TextEncoder().encode('<script>alert(1)</script>');

  assert.equal(validateMediaMagicBytes('image/jpeg', jpeg), true);
  assert.equal(validateMediaMagicBytes('image/png', png), true);
  assert.equal(validateMediaMagicBytes('video/mp4', mp4), true);
  assert.equal(validateMediaMagicBytes('image/jpeg', fakeScript), false);
  assert.equal(validateMediaMagicBytes('video/mp4', fakeScript), false);
});
