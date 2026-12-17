export type VideoPlatform = 'direct' | 'youtube' | 'instagram' | 'facebook';

export interface ParsedPropertyVideo {
  platform: VideoPlatform;
  platformLabel: string;
  originalUrl: string;
  embedUrl: string | null;
  externalUrl: string | null;
  isVertical: boolean;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{6,20}$/;
const INSTAGRAM_PATH_REGEX = /^\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i;

function isLocalUploadVideoPath(url: string): boolean {
  return (
    url.startsWith('/uploads/') ||
    url.startsWith('/api/media/view?pathname=properties')
  );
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
      externalUrl: null,
      isVertical: false,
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

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  // YouTube & YouTube Shorts
  if (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    let videoId: string | null = null;
    let isVertical = false;

    if (host === 'youtu.be') {
      videoId = parts[0] ?? null;
    } else if (url.pathname === '/watch') {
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
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0`,
        externalUrl: trimmed,
        isVertical,
      };
    }

    return {
      platform: 'youtube',
      platformLabel: 'YouTube',
      originalUrl: trimmed,
      embedUrl: null,
      externalUrl: trimmed,
      isVertical: false,
    };
  }

  // Instagram Reels / Posts / TV
  if (
    host === 'instagram.com' ||
    host === 'm.instagram.com' ||
    host === 'instagr.am'
  ) {
    const match = url.pathname.match(INSTAGRAM_PATH_REGEX);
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
        externalUrl: trimmed,
        isVertical,
      };
    }

    return {
      platform: 'instagram',
      platformLabel: 'Instagram',
      originalUrl: trimmed,
      embedUrl: null,
      externalUrl: trimmed,
      isVertical: false,
    };
  }

  // Facebook Videos & Reels
  if (
    host === 'facebook.com' ||
    host === 'm.facebook.com' ||
    host === 'web.facebook.com' ||
    host === 'fb.watch'
  ) {
    const lowerPath = url.pathname.toLowerCase();
    const isShortRedirect =
      host === 'fb.watch' || lowerPath.startsWith('/share/');

    if (isShortRedirect) {
      return {
        platform: 'facebook',
        platformLabel: 'Facebook Video',
        originalUrl: trimmed,
        embedUrl: null,
        externalUrl: trimmed,
        isVertical: lowerPath.includes('/share/r/'),
      };
    }

    if (lowerPath === '/plugins/video.php') {
      const href = url.searchParams.get('href');
      if (href && /^https?:\/\//i.test(href)) {
        return {
          platform: 'facebook',
          platformLabel: 'Facebook Video',
          originalUrl: trimmed,
          embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
            href,
          )}&show_text=false&width=560`,
          externalUrl: href,
          isVertical: href.toLowerCase().includes('/reel/'),
        };
      }
    }

    const isVertical = lowerPath.startsWith('/reel/');
    const canonicalUrl = `https://www.facebook.com${url.pathname}${url.search}`;
    return {
      platform: 'facebook',
      platformLabel: isVertical ? 'Facebook Reel' : 'Facebook Video',
      originalUrl: trimmed,
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        canonicalUrl,
      )}&show_text=false&width=560`,
      externalUrl: trimmed,
      isVertical,
    };
  }

  return {
    platform: 'direct',
    platformLabel: 'Hosted video',
    originalUrl: trimmed,
    embedUrl: null,
    externalUrl: trimmed,
    isVertical: false,
  };
}
