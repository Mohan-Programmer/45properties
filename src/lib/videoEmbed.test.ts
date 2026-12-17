import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePropertyVideo} from './videoEmbed';

test('parsePropertyVideo parses YouTube watch, shortlink, Shorts, and live URLs', () => {
  const watch = parsePropertyVideo(
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
  );
  assert.equal(watch?.platform, 'youtube');
  assert.equal(watch?.isVertical, false);
  assert.equal(
    watch?.embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0',
  );

  const shortLink = parsePropertyVideo('https://youtu.be/dQw4w9WgXcQ?si=abc');
  assert.equal(shortLink?.platform, 'youtube');
  assert.equal(
    shortLink?.embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0',
  );

  const shorts = parsePropertyVideo(
    'https://www.youtube.com/shorts/AbCdEfGhIjK',
  );
  assert.equal(shorts?.platform, 'youtube');
  assert.equal(shorts?.platformLabel, 'YouTube Shorts');
  assert.equal(shorts?.isVertical, true);
  assert.equal(
    shorts?.embedUrl,
    'https://www.youtube.com/embed/AbCdEfGhIjK?rel=0',
  );
});

test('parsePropertyVideo parses Instagram Reels and Posts URLs', () => {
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

  const post = parsePropertyVideo('https://instagram.com/p/Cy999Zz/');
  assert.equal(post?.platform, 'instagram');
  assert.equal(post?.isVertical, false);
  assert.equal(post?.embedUrl, 'https://www.instagram.com/p/Cy999Zz/embed/');
});

test('parsePropertyVideo parses Facebook Video, Reel, and fb.watch URLs', () => {
  const watch = parsePropertyVideo(
    'https://www.facebook.com/watch/?v=123456789012345',
  );
  assert.equal(watch?.platform, 'facebook');
  assert.equal(watch?.isVertical, false);
  assert.ok(
    watch?.embedUrl?.startsWith(
      'https://www.facebook.com/plugins/video.php?href=',
    ),
  );

  const reel = parsePropertyVideo(
    'https://m.facebook.com/reel/987654321098765/',
  );
  assert.equal(reel?.platform, 'facebook');
  assert.equal(reel?.platformLabel, 'Facebook Reel');
  assert.equal(reel?.isVertical, true);
  assert.ok(reel?.embedUrl?.includes(encodeURIComponent('https://www.facebook.com/reel/')));

  const fbWatch = parsePropertyVideo('https://fb.watch/abc123XYZ/');
  assert.equal(fbWatch?.platform, 'facebook');
  assert.equal(fbWatch?.embedUrl, null);
  assert.equal(fbWatch?.externalUrl, 'https://fb.watch/abc123XYZ/');
});

test('parsePropertyVideo handles uploaded videos and blocks unsafe schemes', () => {
  const uploaded = parsePropertyVideo(
    '/api/media/view?pathname=properties%2Ftour.mp4',
  );
  assert.equal(uploaded?.platform, 'direct');
  assert.equal(uploaded?.embedUrl, null);

  assert.equal(parsePropertyVideo('javascript:alert(1)'), null);
  assert.equal(parsePropertyVideo('   '), null);
});
