import React, {useMemo, useState} from 'react';
import {ExternalLink, Film} from 'lucide-react';
import {resolveMediaUrl} from '../lib/properties';
import {parsePropertyVideo} from '../lib/videoEmbed';

export interface PropertyVideoPlayerProps {
  videoUrl: string;
  title?: string;
  mode?: 'inline' | 'lightbox' | 'preview';
  onOpenLightbox?: () => void;
  onMediaError?: (failed: boolean) => void;
}

export function PropertyVideoPlayer({
  videoUrl,
  title = 'Property video walkthrough',
  mode = 'inline',
  onOpenLightbox,
  onMediaError,
}: PropertyVideoPlayerProps) {
  const parsed = useMemo(() => parsePropertyVideo(videoUrl), [videoUrl]);
  const [directError, setDirectError] = useState(false);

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
      ? 'aspect-[9/16] h-[min(78vh,640px)] max-w-[90vw]'
      : 'aspect-video w-[min(92vw,60rem)]'
    : parsed.isVertical
      ? 'mx-auto aspect-[9/16] max-h-[520px] w-full max-w-[330px]'
      : 'aspect-video w-full';

  return (
    <div
      className={
        isLightbox
          ? 'flex flex-col items-center gap-3'
          : 'overflow-hidden rounded-xl bg-forestdeep ring-1 ring-border'
      }
    >
      {parsed.embedUrl ? (
        <div
          className={`overflow-hidden bg-black ${
            isLightbox ? 'rounded-xl shadow-2xl' : ''
          } ${frameWrapperClass}`}
        >
          <iframe
            key={parsed.embedUrl}
            src={parsed.embedUrl}
            title={`${title} (${parsed.platformLabel})`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
        </div>
      ) : (
        <div
          className={`flex flex-col items-center justify-center gap-3 px-6 py-10 text-center text-cream ${
            isLightbox
              ? 'aspect-video w-[min(90vw,42rem)] rounded-xl bg-forestdeep shadow-2xl'
              : 'aspect-video w-full'
          }`}
        >
          <div className="flex size-12 items-center justify-center rounded-full bg-sprout/20 text-sprout">
            <Film className="size-6" aria-hidden="true" />
          </div>
          <p className="font-display text-xl font-semibold">
            {parsed.platformLabel}
          </p>
          <p className="max-w-md text-xs leading-relaxed text-cream/75">
            This share link opens directly on {parsed.platformLabel} so visitors
            can watch the walkthrough seamlessly.
          </p>
          {parsed.externalUrl && (
            <a
              href={parsed.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-2 rounded-full bg-sprout px-5 py-2.5 text-xs font-semibold text-forestdeep hover:bg-sproutlight"
            >
              Watch on {parsed.platformLabel}
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs ${
          isLightbox
            ? 'w-full rounded-full bg-black/60 text-cream'
            : 'border-t border-white/10 bg-forestdeep/95 text-cream/85'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-sprout">
          <Film className="size-3.5" aria-hidden="true" />
          {parsed.platformLabel}
        </span>
        {parsed.externalUrl && (
          <a
            href={parsed.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-cream underline decoration-cream/40 underline-offset-2 hover:text-sprout"
          >
            Open on {parsed.platformLabel}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}
