export type MediaKind = 'image' | 'video';

export interface AllowedMediaSpec {
  ext: string;
  kind: MediaKind;
  maxBytes: number;
}

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_MEDIA_MIME: Record<string, AllowedMediaSpec> = {
  'image/jpeg': {ext: 'jpg', kind: 'image', maxBytes: MAX_IMAGE_BYTES},
  'image/jpg': {ext: 'jpg', kind: 'image', maxBytes: MAX_IMAGE_BYTES},
  'image/png': {ext: 'png', kind: 'image', maxBytes: MAX_IMAGE_BYTES},
  'image/webp': {ext: 'webp', kind: 'image', maxBytes: MAX_IMAGE_BYTES},
  'image/avif': {ext: 'avif', kind: 'image', maxBytes: MAX_IMAGE_BYTES},
  'video/mp4': {ext: 'mp4', kind: 'video', maxBytes: MAX_VIDEO_BYTES},
  'video/webm': {ext: 'webm', kind: 'video', maxBytes: MAX_VIDEO_BYTES},
  'video/quicktime': {ext: 'mov', kind: 'video', maxBytes: MAX_VIDEO_BYTES},
};

export function normalizeMimeType(rawContentType: string | undefined): string {
  if (!rawContentType) return '';
  return rawContentType.split(';')[0].trim().toLowerCase();
}

export function validateMediaMagicBytes(
  mimeType: string,
  buf: Uint8Array,
): boolean {
  if (buf.length < 12) return false;

  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    );
  }
  if (mimeType === 'image/avif') {
    // ISO BMFF ftyp box with avif/avis brand
    return (
      buf[4] === 0x66 &&
      buf[5] === 0x74 &&
      buf[6] === 0x79 &&
      buf[7] === 0x70
    );
  }
  if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
    // ISO Base Media File Format: ftyp at offset 4
    return (
      buf[4] === 0x66 &&
      buf[5] === 0x74 &&
      buf[6] === 0x79 &&
      buf[7] === 0x70
    );
  }
  if (mimeType === 'video/webm') {
    // EBML header 1A 45 DF A3
    return (
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3
    );
  }
  return false;
}

export const SAFE_UPLOAD_FILENAME_REGEX =
  /^[a-f0-9-]{36}\.(jpg|png|webp|avif|mp4|webm|mov)$/;
