import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCanonicalFacebookVideoFromHtml,
  extractCanonicalInstagramVideoFromHtml,
} from './socialShareResolve';
import {isAllowedShareResolveUrl, parsePropertyVideo} from './videoEmbed';

test('parsePropertyVideo embeds YouTube watch, trailing slash, youtu.be, and Shorts URLs', () => {
  const watch = parsePropertyVideo(
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
  );
  assert.equal(watch?.platform, 'youtube');
  assert.equal(watch?.isVertical, false);
  assert.equal(
    watch?.embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1',
  );

  const watchSlash = parsePropertyVideo(
    'https://www.youtube.com/watch/?v=dQw4w9WgXcQ',
  );
  assert.equal(
    watchSlash?.embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1',
  );

  const shortLink = parsePropertyVideo('https://youtu.be/dQw4w9WgXcQ?si=test');
  assert.equal(shortLink?.platform, 'youtube');
  assert.equal(
    shortLink?.embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1',
  );

  const shorts = parsePropertyVideo(
    'https://www.youtube.com/shorts/AbCdEfGhIjK',
  );
  assert.equal(shorts?.platform, 'youtube');
  assert.equal(shorts?.platformLabel, 'YouTube Shorts');
  assert.equal(shorts?.isVertical, true);
  assert.equal(
    shorts?.embedUrl,
    'https://www.youtube.com/embed/AbCdEfGhIjK?rel=0&playsinline=1',
  );
});

test('parsePropertyVideo embeds Instagram reels, username-prefixed reels, posts, and marks share links for resolution', () => {
  const reel = parsePropertyVideo(
    'https://www.instagram.com/reel/Cx123AbCdE/?igsh=xyz',
  );
  assert.equal(reel?.platform, 'instagram');
  assert.equal(reel?.platformLabel, 'Instagram Reel');
  assert.equal(reel?.isVertical, true);
  assert.equal(
    reel?.embedUrl,
    'https://www.instagram.com/reel/Cx123AbCdE/embed/',
  );

  const userReel = parsePropertyVideo(
    'https://www.instagram.com/45properties/reel/Cx123AbCdE/',
  );
  assert.equal(userReel?.platform, 'instagram');
  assert.equal(userReel?.isVertical, true);
  assert.equal(
    userReel?.embedUrl,
    'https://www.instagram.com/reel/Cx123AbCdE/embed/',
  );

  const post = parsePropertyVideo('https://instagram.com/p/Cy999Zz/');
  assert.equal(post?.platform, 'instagram');
  assert.equal(post?.isVertical, false);
  assert.equal(post?.embedUrl, 'https://www.instagram.com/p/Cy999Zz/embed/');

  const shareReel = parsePropertyVideo(
    'https://www.instagram.com/share/reel/BAc123xyz/',
  );
  assert.equal(shareReel?.platform, 'instagram');
  assert.equal(shareReel?.needsResolution, true);

  const extractedIg = extractCanonicalInstagramVideoFromHtml(
    '<meta property="og:url" content="https://www.instagram.com/45properties/reels/DEf456GhI/" />',
  );
  assert.equal(extractedIg, 'https://www.instagram.com/reel/DEf456GhI/');
});

test('parsePropertyVideo embeds Facebook watch, reel (stripping tracking params), fb.watch, and extracts canonical Reel from plugin HTML', () => {
  const watch = parsePropertyVideo(
    'https://www.facebook.com/watch/?v=123456789012345',
  );
  assert.equal(watch?.platform, 'facebook');
  assert.equal(watch?.isVertical, false);
  assert.equal(watch?.needsResolution, false);
  assert.ok(
    watch?.embedUrl?.startsWith(
      'https://www.facebook.com/plugins/video.php?href=',
    ),
  );
  assert.equal(watch?.embedUrl?.includes('width=560'), false);

  const reel = parsePropertyVideo(
    'https://m.facebook.com/reel/987654321098765/?mibextid=rS40aB7S9Ucbxw6v&rdid=abc123',
  );
  assert.equal(reel?.platform, 'facebook');
  assert.equal(reel?.isVertical, true);
  assert.equal(
    reel?.embedUrl,
    `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
      'https://www.facebook.com/reel/987654321098765/',
    )}&show_text=false`,
  );

  const fbWatch = parsePropertyVideo('https://fb.watch/abc123XYZ/');
  assert.equal(fbWatch?.platform, 'facebook');
  assert.equal(fbWatch?.needsResolution, true);
  assert.ok(
    fbWatch?.embedUrl?.startsWith(
      'https://www.facebook.com/plugins/video.php?href=',
    ),
  );

  const extracted = extractCanonicalFacebookVideoFromHtml(
    '{"url":"https:\\/\\/www.facebook.com\\/reel\\/1636080324990068\\/?t=0"}',
  );
  assert.equal(extracted, 'https://www.facebook.com/reel/1636080324990068/');
});

test('parsePropertyVideo handles uploaded videos and SSRF allowlist rejects unsafe targets', () => {
  const uploaded = parsePropertyVideo(
    '/uploads/33333333-3333-3333-3333-333333333333.mp4',
  );
  assert.equal(uploaded?.platform, 'direct');
  assert.equal(uploaded?.embedUrl, null);

  assert.equal(parsePropertyVideo('javascript:alert(1)'), null);
  assert.equal(parsePropertyVideo('   '), null);

  assert.equal(isAllowedShareResolveUrl('https://fb.watch/abc123/'), true);
  assert.equal(
    isAllowedShareResolveUrl('https://www.instagram.com/share/reel/xyz/'),
    true,
  );
  assert.equal(isAllowedShareResolveUrl('http://127.0.0.1:3000/admin'), false);
  assert.equal(isAllowedShareResolveUrl('https://evil.example.com/'), false);
});
