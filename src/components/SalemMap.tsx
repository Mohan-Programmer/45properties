import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AttributionControl,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from 'maplibre-gl';
import {ExternalLink, MapPin, RefreshCw} from 'lucide-react';
import {
  formatPrice,
  parseLatLngFromMapsUrl,
  type PropertyItem,
} from '../lib/properties';

const SALEM_CENTER: [number, number] = [78.146, 11.6643];
const SALEM_GMAPS_URL = 'https://www.google.com/maps/search/?api=1&query=11.6643,78.146';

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
        // Fallback to static worker asset if dynamic raw import fails
        return new URL('/maplibre-gl-worker.mjs', window.location.origin).href;
      });
  }
  return workerUrlPromise;
}

export function SalemMap({properties = []}: {properties?: PropertyItem[]}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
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

    const initMap = async () => {
      try {
        const workerUrl = await ensureMapWorkerUrl();
        if (cancelled || !containerRef.current) return;

        setWorkerUrl(workerUrl);

        const initialCenter: [number, number] =
          pinnedProperties.length > 0
            ? [pinnedProperties[0].coords.lng, pinnedProperties[0].coords.lat]
            : SALEM_CENTER;

        map = new MapLibreMap({
          container: containerRef.current,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: initialCenter,
          zoom: 12,
          attributionControl: false,
        });

        // Registering an 'error' handler prevents MapLibre from logging uncaught console errors
        // on transient network/tile/sprite outages and lets us switch cleanly to the fallback UI.
        map.on('error', (event) => {
          const msg = String(event?.error?.message ?? '').toLowerCase();
          const isInitialStyleOrWorkerError =
            !hasLoaded ||
            msg.includes('worker failed to load') ||
            msg.includes('styles/liberty');

          if (isInitialStyleOrWorkerError && !cancelled) {
            setMapUnavailable(true);
          }
        });

        map.on('load', () => {
          hasLoaded = true;
          if (!cancelled) {
            setMapUnavailable(false);
          }
        });

        map.addControl(
          new NavigationControl({showCompass: true}),
          'top-right',
        );
        map.addControl(
          new AttributionControl({compact: true}),
          'bottom-right',
        );

        if (pinnedProperties.length === 0) {
          const markerEl = document.createElement('div');
          markerEl.className = 'flex flex-col items-center';
          const dot = document.createElement('div');
          dot.style.cssText =
            'width:28px;height:28px;border-radius:9999px;background:#2f7d32;border:3px solid #ffffff;box-shadow:0 8px 18px rgba(7,40,18,0.45);display:flex;align-items:center;justify-content:center;';
          const inner = document.createElement('div');
          inner.style.cssText =
            'width:8px;height:8px;border-radius:9999px;background:#a8d26b;';
          dot.appendChild(inner);
          markerEl.appendChild(dot);

          new Marker({element: markerEl, anchor: 'bottom'})
            .setLngLat(SALEM_CENTER)
            .addTo(map);
        } else {
          for (const {property, coords} of pinnedProperties) {
            const markerEl = document.createElement('button');
            markerEl.type = 'button';
            markerEl.setAttribute('aria-label', property.title);
            markerEl.style.cssText =
              'width:30px;height:30px;border-radius:9999px;background:#0b3d1c;border:3px solid #a8d26b;box-shadow:0 8px 18px rgba(7,40,18,0.45);cursor:pointer;display:flex;align-items:center;justify-content:center;';
            const inner = document.createElement('div');
            inner.style.cssText =
              'width:8px;height:8px;border-radius:9999px;background:#ffffff;';
            markerEl.appendChild(inner);

            const popupBox = document.createElement('div');
            popupBox.style.cssText =
              'font-family:inherit;color:#111a14;max-width:210px;padding:4px 2px;';
            const titleEl = document.createElement('p');
            titleEl.style.cssText =
              'font-weight:600;font-size:13px;line-height:1.3;margin:0;';
            titleEl.textContent = property.title;
            const priceEl = document.createElement('p');
            priceEl.style.cssText =
              'font-size:12px;font-weight:600;color:#0b3d1c;margin:4px 0 6px;';
            priceEl.textContent = formatPrice(property.price, property.purpose);
            const linkEl = document.createElement('a');
            linkEl.href = `/property/${property.slug}`;
            linkEl.style.cssText =
              'font-size:12px;font-weight:600;color:#2f7d32;text-decoration:underline;';
            linkEl.textContent = 'View property →';

            popupBox.appendChild(titleEl);
            popupBox.appendChild(priceEl);
            popupBox.appendChild(linkEl);

            const popup = new Popup({offset: 20}).setDOMContent(popupBox);

            new Marker({element: markerEl, anchor: 'bottom'})
              .setLngLat([coords.lng, coords.lat])
              .setPopup(popup)
              .addTo(map);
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
      map?.remove();
    };
  }, [pinnedProperties, retryToken]);

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-2xl bg-sage/30 ring-1 ring-white/15 sm:h-[460px]">
      <div
        ref={containerRef}
        style={{minHeight: 380}}
        className="h-full w-full"
        aria-label="Interactive map of Salem properties"
      />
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

