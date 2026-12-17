import {isAllowedShareResolveUrl, normalizeVideoHost} from './videoEmbed.ts';

function extractNextTarget(candidate: string): string | null {
  try {
    const parsed = new URL(candidate);
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    if (
      path === '/login' ||
      path === '/login.php' ||
      path === '/l.php' ||
      path === '/accounts/login'
    ) {
      const next =
        parsed.searchParams.get('next') ?? parsed.searchParams.get('u');
      if (next && isAllowedShareResolveUrl(next)) {
        return next;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isCanonicalPlayableFacebookUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    const host = normalizeVideoHost(parsed.hostname);
    if (!host.endsWith('facebook.com')) return false;
    const cleanPath = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return (
      cleanPath.startsWith('/reel/') ||
      (cleanPath === '/watch' && Boolean(parsed.searchParams.get('v'))) ||
      /\/videos\/\d+/.test(cleanPath)
    );
  } catch {
    return false;
  }
}

export function extractCanonicalFacebookVideoFromHtml(
  html: string,
): string | null {
  const unescaped = html
    .replace(/\\\//g, '/')
    .replace(/\\u0025/gi, '%')
    .replace(/&amp;/g, '&');

  const reelMatch = unescaped.match(
    /https?:\/\/(?:www\.|m\.)?facebook\.com\/reel\/(\d+)/i,
  );
  if (reelMatch) {
    return `https://www.facebook.com/reel/${reelMatch[1]}/`;
  }

  const videoMatch = unescaped.match(
    /https?:\/\/(?:www\.|m\.)?facebook\.com\/[a-zA-Z0-9_.-]+\/videos\/(\d+)/i,
  );
  if (videoMatch) {
    return videoMatch[0].replace(/^http:/i, 'https:');
  }

  const watchMatch = unescaped.match(
    /https?:\/\/(?:www\.|m\.)?facebook\.com\/watch\/\?(?:[^"'\s]*&)?v=(\d+)/i,
  );
  if (watchMatch) {
    return `https://www.facebook.com/watch/?v=${watchMatch[1]}`;
  }

  return null;
}

export function extractCanonicalInstagramVideoFromHtml(
  html: string,
): string | null {
  const unescaped = html
    .replace(/\\\//g, '/')
    .replace(/\\u0025/gi, '%')
    .replace(/&amp;/g, '&');

  const igMatch = unescaped.match(
    /https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:[a-zA-Z0-9._]+\/)?(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i,
  );
  if (igMatch) {
    const rawKind = igMatch[1].toLowerCase();
    const kind = rawKind === 'reels' ? 'reel' : rawKind;
    return `https://www.instagram.com/${kind}/${igMatch[2]}/`;
  }
  return null;
}

async function resolveFacebookPostPlugin(
  storyOrShareUrl: string,
): Promise<string | null> {
  try {
    const resp = await fetch(
      `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(
        storyOrShareUrl,
      )}`,
      {
        method: 'GET',
        signal: AbortSignal.timeout(4500),
        headers: {
          'User-Agent': 'Mozilla/5.0',
        },
      },
    );
    if (!resp.ok) return null;
    const html = await resp.text();
    return extractCanonicalFacebookVideoFromHtml(html);
  } catch {
    return null;
  }
}

export async function resolveSocialShareUrl(
  rawUrl: string,
): Promise<string | null> {
  const initial = rawUrl.trim();
  if (!isAllowedShareResolveUrl(initial)) {
    return null;
  }

  let current = initial;
  let lastHtml = '';
  for (let hop = 0; hop < 5; hop++) {
    const extracted = extractNextTarget(current);
    if (extracted) {
      current = extracted;
    }

    let resp: Response;
    try {
      resp = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(4000),
        headers: {
          'User-Agent': 'Mozilla/5.0',
        },
      });
    } catch {
      break;
    }

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) break;
      let nextUrl: string;
      try {
        nextUrl = new URL(loc, current).toString();
      } catch {
        break;
      }
      if (!isAllowedShareResolveUrl(nextUrl)) {
        break;
      }
      const nextExtracted = extractNextTarget(nextUrl);
      if (nextExtracted) {
        current = nextExtracted;
        break;
      }
      current = nextUrl;
      continue;
    }

    if (resp.ok) {
      lastHtml = await resp.text().catch(() => '');
    }
    break;
  }

  const finalExtracted = extractNextTarget(current);
  if (finalExtracted) {
    current = finalExtracted;
  }

  // Facebook /share/r/... links often redirect to story.php?story_fbid=... which
  // plugins/video.php rejects; plugins/post.php exposes the canonical /reel/{id}/.
  try {
    const host = normalizeVideoHost(new URL(current).hostname);
    if (
      (host.endsWith('facebook.com') || host === 'fb.watch') &&
      !isCanonicalPlayableFacebookUrl(current)
    ) {
      const canonicalFromPlugin = await resolveFacebookPostPlugin(current);
      if (canonicalFromPlugin) {
        return canonicalFromPlugin;
      }
      if (initial !== current) {
        const canonicalFromInitial = await resolveFacebookPostPlugin(initial);
        if (canonicalFromInitial) {
          return canonicalFromInitial;
        }
      }
    }

    if (
      (host.endsWith('instagram.com') || host === 'instagr.am') &&
      lastHtml
    ) {
      const canonicalIg = extractCanonicalInstagramVideoFromHtml(lastHtml);
      if (canonicalIg) {
        return canonicalIg;
      }
    }
  } catch {
    // Keep current if URL inspection fails
  }

  return current;
}
