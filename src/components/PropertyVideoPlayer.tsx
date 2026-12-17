import React, {useEffect, useMemo, useState} from 'react';
import {Film, Loader2} from 'lucide-react';
import {resolveMediaUrl} from '../lib/properties';
import {parsePropertyVideo} from '../lib/videoEmbed';

export interface PropertyVideoPlayerProps {
  videoUrl: string;
  title?: string;
  mode?: 'inline' | 'lightbox' | 'preview';
  onOpenLightbox?: () => void;
  onMediaError?: (failed: boolean) => void;
}

const resolvedShareUrlCache = new Map<string, string>();

export function PropertyVideoPlayer({
  videoUrl,
  title = 'Property video walkthrough',
  mode = 'inline',
  onOpenLightbox,
  onMediaError,
}: PropertyVideoPlayerProps) {
  const initialParsed = useMemo(() => parsePropertyVideo(videoUrl), [videoUrl]);
  const initialOriginal = initialParsed?.originalUrl ?? '';
  const cachedResolved = initialOriginal
    ? (resolvedShareUrlCache.get(initialOriginal) ?? null)
    : null;

  const [resolvedShareUrl, setResolvedShareUrl] = useState<string | null>(
    cachedResolved,
  );
  const [resolvingShare, setResolvingShare] = useState<boolean>(
    Boolean(initialParsed?.needsResolution && !cachedResolved),
  );
  const [directError, setDirectError] = useState(false);

  useEffect(() => {
    setDirectError(false);

    if (!initialParsed?.needsResolution) {
      setResolvedShareUrl(null);
      setResolvingShare(false);
      return;
    }

    const cached = resolvedShareUrlCache.get(initialParsed.originalUrl);
    if (cached) {
      setResolvedShareUrl(cached);
      setResolvingShare(false);
      return;
    }

    let cancelled = false;
    setResolvedShareUrl(null);
    setResolvingShare(true);

    fetch(
      `/api/video/resolve?url=${encodeURIComponent(initialParsed.originalUrl)}`,
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {resolvedUrl?: string} | null) => {
        if (cancelled) return;
        if (data?.resolvedUrl) {
          resolvedShareUrlCache.set(
            initialParsed.originalUrl,
            data.resolvedUrl,
          );
          setResolvedShareUrl(data.resolvedUrl);
        }
      })
      .catch(() => {
        // Keep fallback embed URL if share resolution fails
      })
      .finally(() => {
        if (!cancelled) {
          setResolvingShare(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialParsed?.needsResolution, initialParsed?.originalUrl]);

  const parsed = useMemo(
    () => parsePropertyVideo(resolvedShareUrl ?? videoUrl),
    [resolvedShareUrl, videoUrl],
  );

  if (!parsed) {
    return null;
  }

  // Native video file (/uploads/..., /api/media/view?..., or https://.../*.mp4)
  if (parsed.platform === 'direct') {
    if (directError) {
      return (
        <div
          className={`flex aspect-video items-center justify-center rounded-xl bg-forestdeep px-6 text-center text-sm text-cream/85 ${
            mode === 'lightbox' ? 'w-[min(90vw,48rem)] shadow-2xl' : 'w-full'
          }`}
        >
          Video walkthrough could not be loaded right now.
        </div>
      );
    }

    const isLightbox = mode === 'lightbox';
    return (
      <video
        key={parsed.originalUrl}
        src={resolveMediaUrl(parsed.originalUrl)}
        controls
        autoPlay={isLightbox}
        playsInline
        preload="metadata"
        onLoadedMetadata={() => {
          setDirectError(false);
          onMediaError?.(false);
        }}
        onError={() => {
          setDirectError(true);
          onMediaError?.(true);
        }}
        onClick={
          !isLightbox && onOpenLightbox
            ? (e) => {
                e.preventDefault();
                e.currentTarget.pause();
                onOpenLightbox();
              }
            : undefined
        }
        className={
          isLightbox
            ? 'h-auto max-h-[84vh] w-auto max-w-[94vw] rounded-xl bg-black object-contain shadow-2xl'
            : `aspect-video w-full rounded-xl bg-forestdeep object-contain ${
                onOpenLightbox ? 'cursor-pointer' : ''
              }`
        }
      />
    );
  }

  const isLightbox = mode === 'lightbox';
  const frameWrapperClass = isLightbox
    ? parsed.isVertical
      ? 'aspect-[9/16] h-[min(82vh,680px)] max-w-[90vw]'
      : 'aspect-video w-[min(92vw,60rem)]'
    : parsed.isVertical
      ? 'mx-auto aspect-[9/16] max-h-[540px] w-full max-w-[304px]'
      : 'aspect-video w-full';

  return (
    <div
      className={
        isLightbox
          ? 'flex flex-col items-center justify-center'
          : 'overflow-hidden rounded-xl bg-forestdeep ring-1 ring-border'
      }
    >
      {resolvingShare ? (
        <div
          className={`flex flex-col items-center justify-center gap-3 bg-forestdeep text-cream/85 ${
            isLightbox ? 'rounded-xl shadow-2xl' : ''
          } ${frameWrapperClass}`}
        >
          <Loader2
            className="size-7 animate-spin text-sprout"
            aria-hidden="true"
          />
          <p className="text-xs font-medium tracking-wide">
            Loading {parsed.platformLabel}...
          </p>
        </div>
      ) : parsed.embedUrl ? (
        <div
          className={`overflow-hidden bg-black ${
            isLightbox ? 'rounded-xl shadow-2xl' : ''
          } ${frameWrapperClass}`}
        >
          <iframe
            key={parsed.embedUrl}
            src={parsed.embedUrl}
            title={`${title} (${parsed.platformLabel})`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
        </div>
      ) : (
        <div
          className={`flex flex-col items-center justify-center gap-2 px-6 py-10 text-center text-cream ${
            isLightbox
              ? 'aspect-video w-[min(90vw,42rem)] rounded-xl bg-forestdeep shadow-2xl'
              : 'aspect-video w-full'
          }`}
        >
          <div className="flex size-12 items-center justify-center rounded-full bg-sprout/20 text-sprout">
            <Film className="size-6" aria-hidden="true" />
          </div>
          <p className="font-display text-lg font-semibold">
            {parsed.platformLabel} video unavailable
          </p>
          <p className="max-w-md text-xs leading-relaxed text-cream/75">
            Use a specific {parsed.platformLabel} video, Reel, or Shorts URL to
            play it directly inside this player.
          </p>
        </div>
      )}
    </div>
  );
}
