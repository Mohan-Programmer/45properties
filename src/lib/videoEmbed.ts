export type VideoPlatform = 'direct' | 'youtube' | 'instagram' | 'facebook';

export interface ParsedPropertyVideo {
  platform: VideoPlatform;
  platformLabel: string;
  originalUrl: string;
  embedUrl: string | null;
  isVertical: boolean;
  needsResolution: boolean;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{6,20}$/;
const INSTAGRAM_PATH_REGEX = /(?:^|\/)(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i;

const RESOLVABLE_SOCIAL_HOSTS = new Set([
  'fb.watch',
  'facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'l.facebook.com',
  'instagram.com',
  'm.instagram.com',
  'instagr.am',
]);

function isLocalUploadVideoPath(url: string): boolean {
  return (
    url.startsWith('/uploads/') ||
    url.startsWith('/api/media/view?pathname=properties')
  );
}

export function normalizeVideoHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

export function isAllowedShareResolveUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = normalizeVideoHost(parsed.hostname);
    return RESOLVABLE_SOCIAL_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function parsePropertyVideo(
  rawUrl?: string,
): ParsedPropertyVideo | null {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return null;

  if (isLocalUploadVideoPath(trimmed)) {
    return {
      platform: 'direct',
      platformLabel: 'Uploaded video',
      originalUrl: trimmed,
      embedUrl: null,
      isVertical: false,
      needsResolution: false,
    };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  const host = normalizeVideoHost(url.hostname);
  const cleanPath = url.pathname.replace(/\/+$/, '') || '/';
  const parts = cleanPath.split('/').filter(Boolean);

  // YouTube & YouTube Shorts
  if (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'studio.youtube.com'
  ) {
    let videoId: string | null = null;
    let isVertical = false;

    if (host === 'youtu.be') {
      videoId = parts[0] ?? null;
    } else if (host === 'studio.youtube.com' && parts[0] === 'video') {
      videoId = parts[1] ?? null;
    } else if (cleanPath === '/watch') {
      videoId = url.searchParams.get('v');
    } else if (parts[0] === 'shorts') {
      videoId = parts[1] ?? null;
      isVertical = true;
    } else if (
      parts[0] === 'embed' ||
      parts[0] === 'live' ||
      parts[0] === 'v'
    ) {
      videoId = parts[1] ?? null;
    }

    if (videoId && YOUTUBE_ID_REGEX.test(videoId)) {
      return {
        platform: 'youtube',
        platformLabel: isVertical ? 'YouTube Shorts' : 'YouTube',
        originalUrl: trimmed,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&playsinline=1`,
        isVertical,
        needsResolution: false,
      };
    }

    return {
      platform: 'youtube',
      platformLabel: 'YouTube',
      originalUrl: trimmed,
      embedUrl: null,
      isVertical: false,
      needsResolution: false,
    };
  }

  // Instagram Reels / Posts / TV (with or without /{username}/ prefix, plus /share/ links)
  if (
    host === 'instagram.com' ||
    host === 'm.instagram.com' ||
    host === 'instagr.am'
  ) {
    const lowerPath = cleanPath.toLowerCase();
    const isShareLink =
      lowerPath.startsWith('/share') ||
      (host === 'instagr.am' && parts[0]?.toLowerCase() !== 'p');
    if (isShareLink) {
      return {
        platform: 'instagram',
        platformLabel: lowerPath.includes('reel')
          ? 'Instagram Reel'
          : 'Instagram',
        originalUrl: trimmed,
        embedUrl: null,
        isVertical: lowerPath.includes('reel'),
        needsResolution: true,
      };
    }

    const match = cleanPath.match(INSTAGRAM_PATH_REGEX);
    if (match) {
      const rawKind = match[1].toLowerCase();
      const kind = rawKind === 'reels' ? 'reel' : rawKind;
      const code = match[2];
      const isVertical = kind === 'reel';
      return {
        platform: 'instagram',
        platformLabel: isVertical ? 'Instagram Reel' : 'Instagram',
        originalUrl: trimmed,
        embedUrl: `https://www.instagram.com/${kind}/${code}/embed/`,
        isVertical,
        needsResolution: false,
      };
    }

    return {
      platform: 'instagram',
      platformLabel: 'Instagram',
      originalUrl: trimmed,
      embedUrl: null,
      isVertical: false,
      needsResolution: false,
    };
  }

  // Facebook Videos & Reels
  if (
    host === 'facebook.com' ||
    host === 'm.facebook.com' ||
    host === 'web.facebook.com' ||
    host === 'l.facebook.com' ||
    host === 'fb.watch'
  ) {
    const lowerPath = cleanPath.toLowerCase();
    const isShortRedirect =
      host === 'fb.watch' ||
      host === 'l.facebook.com' ||
      lowerPath.startsWith('/share') ||
      lowerPath === '/story.php' ||
      lowerPath === '/permalink.php';

    if (isShortRedirect) {
      const isVertical = lowerPath.includes('/share/r');
      const isStory =
        lowerPath === '/story.php' || lowerPath === '/permalink.php';
      return {
        platform: 'facebook',
        platformLabel: isVertical ? 'Facebook Reel' : 'Facebook Video',
        originalUrl: trimmed,
        embedUrl: isStory
          ? `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(
              trimmed,
            )}&show_text=false`
          : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
              trimmed,
            )}&show_text=false`,
        isVertical,
        needsResolution: true,
      };
    }

    if (lowerPath === '/plugins/video.php') {
      const href = url.searchParams.get('href');
      if (href && /^https?:\/\//i.test(href)) {
        return {
          platform: 'facebook',
          platformLabel: href.toLowerCase().includes('/reel/')
            ? 'Facebook Reel'
            : 'Facebook Video',
          originalUrl: trimmed,
          embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
            href,
          )}&show_text=false`,
          isVertical: href.toLowerCase().includes('/reel/'),
          needsResolution: false,
        };
      }
    }

    const reelIdMatch = cleanPath.match(/^\/reel\/([a-zA-Z0-9_-]+)/i);
    const isVertical = Boolean(reelIdMatch);
    const canonicalUrl = reelIdMatch
      ? `https://www.facebook.com/reel/${reelIdMatch[1]}/`
      : `https://www.facebook.com${url.pathname}${url.search}`;
    return {
      platform: 'facebook',
      platformLabel: isVertical ? 'Facebook Reel' : 'Facebook Video',
      originalUrl: trimmed,
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        canonicalUrl,
      )}&show_text=false`,
      isVertical,
      needsResolution: false,
    };
  }

  return {
    platform: 'direct',
    platformLabel: 'Hosted video',
    originalUrl: trimmed,
    embedUrl: null,
    isVertical: false,
    needsResolution: false,
  };
}
