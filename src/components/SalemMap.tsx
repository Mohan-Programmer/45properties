import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from 'maplibre-gl';
import {ExternalLink, MapPin, RefreshCw} from 'lucide-react';
import {
  TYPE_LABELS,
  formatArea,
  formatPrice,
  getLocalityMeta,
  parseLatLngFromMapsUrl,
  type PropertyItem,
} from '../lib/properties';
import {useRouter} from './RouterLink';

const SALEM_CENTER: [number, number] = [78.148, 11.6643];
const SALEM_GMAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=11.6643,78.146';

let cachedWorkerBlobUrl: string | null = null;
let workerUrlPromise: Promise<string> | null = null;

async function ensureMapWorkerUrl(): Promise<string> {
  if (cachedWorkerBlobUrl) return cachedWorkerBlobUrl;
  if (!workerUrlPromise) {
    workerUrlPromise = import('maplibre-gl/dist/maplibre-gl-worker.mjs?raw')
      .then((mod) => {
        const blob = new Blob([mod.default], {type: 'text/javascript'});
        cachedWorkerBlobUrl = URL.createObjectURL(blob);
        return cachedWorkerBlobUrl;
      })
      .catch(() => {
        return new URL('/maplibre-gl-worker.mjs', window.location.origin).href;
      });
  }
  return workerUrlPromise;
}

function createHomePinSvg(fillColor: string, strokeColor: string): SVGSVGElement {
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', '32');
  svg.setAttribute('height', '40');
  svg.setAttribute('viewBox', '0 0 32 40');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'display:block;pointer-events:none;';

  const pinPath = document.createElementNS(svgNs, 'path');
  pinPath.setAttribute(
    'd',
    'M16 1C8.82 1 3 6.82 3 14c0 9.1 13 24 13 24s13-14.9 13-24C29 6.82 23.18 1 16 1z',
  );
  pinPath.setAttribute('fill', fillColor);
  pinPath.setAttribute('stroke', strokeColor);
  pinPath.setAttribute('stroke-width', '1.8');

  const innerCircle = document.createElementNS(svgNs, 'circle');
  innerCircle.setAttribute('cx', '16');
  innerCircle.setAttribute('cy', '13.8');
  innerCircle.setAttribute('r', '8.4');
  innerCircle.setAttribute('fill', '#ffffff');

  const housePath = document.createElementNS(svgNs, 'path');
  housePath.setAttribute(
    'd',
    'M16 8.3L10.2 13.1h1.7v4.7h2.7v-3h2.8v3h2.7v-4.7h1.7L16 8.3z',
  );
  housePath.setAttribute('fill', fillColor);

  svg.appendChild(pinPath);
  svg.appendChild(innerCircle);
  svg.appendChild(housePath);
  return svg;
}

interface MarkerHandle {
  property: PropertyItem;
  coords: {lat: number; lng: number};
  markerEl: HTMLButtonElement;
  pinVisual: HTMLSpanElement;
  popup: Popup;
}

export interface SalemMapProps {
  properties?: PropertyItem[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (property: PropertyItem | null) => void;
}

export function SalemMap({
  properties = [],
  selectedPropertyId = null,
  onSelectProperty,
}: SalemMapProps) {
  const {navigate} = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const onSelectRef = useRef(onSelectProperty);
  onSelectRef.current = onSelectProperty;

  const selectedIdRef = useRef<string | null>(selectedPropertyId);
  selectedIdRef.current = selectedPropertyId;

  const mapRef = useRef<MapLibreMap | null>(null);
  const markerHandlesRef = useRef<Map<string, MarkerHandle>>(new Map());
  const activePopupRef = useRef<Popup | null>(null);

  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const pinnedProperties = useMemo(() => {
    return properties
      .map((property) => {
        const coords = parseLatLngFromMapsUrl(property.locationUrl);
        return coords ? {property, coords} : null;
      })
      .filter(
        (
          entry,
        ): entry is {property: PropertyItem; coords: {lat: number; lng: number}} =>
          entry !== null,
      );
  }, [properties]);

  useEffect(() => {
    const handleOnline = () => {
      setMapUnavailable(false);
      setRetryToken((n) => n + 1);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setMapUnavailable(true);
      return;
    }

    let cancelled = false;
    let map: MapLibreMap | null = null;
    let hasLoaded = false;
    let closeTimer: number | null = null;

    const clearCloseTimer = () => {
      if (closeTimer !== null) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }
    };

    const closeActivePopup = () => {
      clearCloseTimer();
      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }
    };

    const initMap = async () => {
      try {
        const workerUrl = await ensureMapWorkerUrl();
        if (cancelled || !containerRef.current) return;

        setWorkerUrl(workerUrl);

        const initialCenter: [number, number] =
          pinnedProperties.length > 0
            ? [pinnedProperties[0].coords.lng, pinnedProperties[0].coords.lat]
            : SALEM_CENTER;

        const initialZoom = pinnedProperties.length === 1 ? 13.2 : 11.4;

        map = new MapLibreMap({
          container: containerRef.current,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: initialCenter,
          zoom: initialZoom,
          attributionControl: false,
        });

        mapRef.current = map;
        const liveMap = map;
        const handles = new Map<string, MarkerHandle>();
        markerHandlesRef.current = handles;

        liveMap.on('error', (event) => {
          const msg = String(event?.error?.message ?? '').toLowerCase();
          const isInitialStyleOrWorkerError =
            !hasLoaded ||
            msg.includes('worker failed to load') ||
            msg.includes('styles/liberty');

          if (isInitialStyleOrWorkerError && !cancelled) {
            setMapUnavailable(true);
          }
        });

        liveMap.on('load', () => {
          hasLoaded = true;
          if (!cancelled) {
            setMapUnavailable(false);
            if (pinnedProperties.length > 1) {
              const bounds = new LngLatBounds();
              for (const entry of pinnedProperties) {
                bounds.extend([entry.coords.lng, entry.coords.lat]);
              }
              liveMap.fitBounds(bounds, {
                padding: 64,
                maxZoom: 13.5,
                duration: 0,
              });
            }
          }
        });

        liveMap.on('click', () => {
          closeActivePopup();
          onSelectRef.current?.(null);
        });

        liveMap.addControl(
          new NavigationControl({showCompass: true}),
          'top-right',
        );
        liveMap.addControl(
          new AttributionControl({compact: true}),
          'bottom-right',
        );

        // Render ONLY admin-pinned properties with verified coordinates
        for (const {property, coords} of pinnedProperties) {
          const isSelected = selectedIdRef.current === property.id;

          // MapLibre owns markerEl.style.transform to anchor coordinates; never overwrite it!
          const markerEl = document.createElement('button');
          markerEl.type = 'button';
          markerEl.setAttribute(
            'aria-label',
            `${property.title} in ${getLocalityMeta(property.locality).name}`,
          );
          markerEl.style.cssText =
            'width:32px;height:40px;padding:0;border:0;background:transparent;cursor:pointer;line-height:0;';

          const pinVisual = document.createElement('span');
          pinVisual.style.cssText =
            'display:block;width:32px;height:40px;pointer-events:none;filter:drop-shadow(0 4px 8px rgba(7,40,18,0.48));transition:filter 150ms ease;';
          pinVisual.appendChild(
            createHomePinSvg(
              isSelected ? '#0b3d1c' : '#1867d2',
              isSelected ? '#a8d26b' : '#ffffff',
            ),
          );
          markerEl.appendChild(pinVisual);

          const popupBox = document.createElement('div');
          popupBox.style.cssText =
            'font-family:inherit;color:#111a14;width:220px;padding:2px;';

          const topRow = document.createElement('div');
          topRow.style.cssText =
            'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;';

          const locBadge = document.createElement('span');
          locBadge.style.cssText =
            'font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#2f7d32;';
          locBadge.textContent = getLocalityMeta(property.locality).name;
          topRow.appendChild(locBadge);

          const typeChip = document.createElement('span');
          typeChip.textContent = TYPE_LABELS[property.type];
          typeChip.style.cssText =
            'background:#eef4ef;color:#0b3d1c;font-size:10px;font-weight:700;padding:1px 7px;border-radius:9999px;';
          topRow.appendChild(typeChip);
          popupBox.appendChild(topRow);

          const titleEl = document.createElement('p');
          titleEl.style.cssText =
            'font-weight:600;font-size:12.5px;line-height:1.3;margin:0;color:#111a14;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;';
          titleEl.textContent = property.title;
          popupBox.appendChild(titleEl);

          const metaEl = document.createElement('p');
          metaEl.style.cssText =
            'font-size:11.5px;font-weight:700;color:#0b3d1c;margin:4px 0 6px;';
          metaEl.textContent = `${formatPrice(
            property.price,
            property.purpose,
            property.priceType,
          )} · ${formatArea(property.area, property.areaUnit, property.areaMax)}`;
          popupBox.appendChild(metaEl);

          const actionsRow = document.createElement('div');
          actionsRow.style.cssText =
            'display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:4px;border-top:1px solid #e2e8e4;';

          const linkEl = document.createElement('a');
          const detailUrl = `/property/${property.slug}`;
          linkEl.href = detailUrl;
          linkEl.style.cssText =
            'display:inline-block;font-size:11.5px;font-weight:700;color:#0b3d1c;text-decoration:underline;';
          linkEl.textContent = 'Open property →';
          linkEl.addEventListener('click', (e) => {
            e.preventDefault();
            navigateRef.current(detailUrl);
          });
          actionsRow.appendChild(linkEl);

          const hintEl = document.createElement('span');
          hintEl.style.cssText = 'font-size:10px;color:#5a6b5e;';
          hintEl.textContent = 'Click pin for details';
          actionsRow.appendChild(hintEl);

          popupBox.appendChild(actionsRow);

          const popup = new Popup({
            anchor: 'bottom',
            offset: 42,
            closeButton: false,
            closeOnClick: false,
            focusAfterOpen: false,
          }).setDOMContent(popupBox);

          const openPopup = () => {
            clearCloseTimer();
            if (activePopupRef.current && activePopupRef.current !== popup) {
              activePopupRef.current.remove();
            }
            if (!popup.isOpen()) {
              popup.setLngLat([coords.lng, coords.lat]).addTo(liveMap);
            }
            activePopupRef.current = popup;
          };

          const scheduleClose = () => {
            if (selectedIdRef.current === property.id) {
              return;
            }
            clearCloseTimer();
            closeTimer = window.setTimeout(() => {
              if (
                activePopupRef.current === popup &&
                selectedIdRef.current !== property.id
              ) {
                popup.remove();
                activePopupRef.current = null;
              }
            }, 180);
          };

          // Keep pin coordinates static on hover; only enhance drop-shadow on inner wrapper
          markerEl.addEventListener('mouseenter', () => {
            pinVisual.style.filter =
              'drop-shadow(0 6px 12px rgba(7,40,18,0.72))';
            openPopup();
          });
          markerEl.addEventListener('mouseleave', () => {
            pinVisual.style.filter =
              'drop-shadow(0 4px 8px rgba(7,40,18,0.48))';
            scheduleClose();
          });
          markerEl.addEventListener('focus', openPopup);
          markerEl.addEventListener('blur', scheduleClose);
          markerEl.addEventListener('click', (e) => {
            e.stopPropagation();
            clearCloseTimer();
            openPopup();
            onSelectRef.current?.(property);
          });

          popupBox.addEventListener('mouseenter', clearCloseTimer);
          popupBox.addEventListener('mouseleave', scheduleClose);

          new Marker({element: markerEl, anchor: 'bottom'})
            .setLngLat([coords.lng, coords.lat])
            .addTo(liveMap);

          handles.set(property.id, {
            property,
            coords,
            markerEl,
            pinVisual,
            popup,
          });

          if (isSelected) {
            openPopup();
          }
        }
      } catch {
        if (!cancelled) {
          setMapUnavailable(true);
        }
      }
    };

    void initMap();

    return () => {
      cancelled = true;
      clearCloseTimer();
      closeActivePopup();
      markerHandlesRef.current.clear();
      mapRef.current = null;
      map?.remove();
    };
  }, [pinnedProperties, retryToken]);

  // Sync selected state visually without tearing down or moving the map
  useEffect(() => {
    const liveMap = mapRef.current;
    const handles = markerHandlesRef.current;
    if (!liveMap || handles.size === 0) return;

    handles.forEach(({property, coords, pinVisual, popup}) => {
      const isSelected = selectedPropertyId === property.id;
      pinVisual.replaceChildren(
        createHomePinSvg(
          isSelected ? '#0b3d1c' : '#1867d2',
          isSelected ? '#a8d26b' : '#ffffff',
        ),
      );
      if (isSelected) {
        if (activePopupRef.current && activePopupRef.current !== popup) {
          activePopupRef.current.remove();
        }
        if (!popup.isOpen()) {
          popup.setLngLat([coords.lng, coords.lat]).addTo(liveMap);
        }
        activePopupRef.current = popup;
      }
    });

    if (!selectedPropertyId && activePopupRef.current) {
      activePopupRef.current.remove();
      activePopupRef.current = null;
    }
  }, [selectedPropertyId]);

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-2xl bg-sage/30 ring-1 ring-white/15 sm:h-[460px]">
      <div
        ref={containerRef}
        style={{minHeight: 380}}
        className="h-full w-full"
        aria-label="Interactive map of admin-pinned Salem properties"
      />
      {!mapUnavailable && pinnedProperties.length === 0 && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex justify-start">
          <div className="rounded-full bg-forestdeep/90 px-3.5 py-1.5 text-xs font-medium text-cream shadow-lg backdrop-blur">
            No property map pins added yet
          </div>
        </div>
      )}
      {mapUnavailable && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-forestdeep/95 px-6 text-center text-cream">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sprout/20 text-sprout">
            <MapPin className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 font-display text-2xl font-semibold">
            Salem, Tamil Nadu
          </p>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-cream/75">
            Interactive map tiles could not be reached right now (11.6643° N,
            78.1460° E). You can retry or open Salem directly in Google Maps.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMapUnavailable(false);
                setRetryToken((n) => n + 1);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-xs font-semibold text-forest transition hover:bg-sprout"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry map
            </button>
            <a
              href={SALEM_GMAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-cream/30 px-4 py-2 text-xs font-semibold text-cream transition hover:bg-white/10"
            >
              Open in Google Maps
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
