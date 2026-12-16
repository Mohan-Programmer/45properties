import {auth} from './firebase';
import {
  ALLOWED_MEDIA_MIME,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  type MediaKind,
} from './mediaValidation';

export interface UploadedMediaResult {
  url: string;
  mediaType: MediaKind;
  mimeType: string;
  size: number;
}

export function uploadPropertyMediaFile(
  file: File,
  expectedKind: MediaKind,
  onProgress?: (percent: number) => void,
): Promise<UploadedMediaResult> {
  return new Promise((resolve, reject) => {
    const current = auth.currentUser;
    if (!current || !current.emailVerified) {
      reject(new Error('Admin Google sign-in is required to upload files.'));
      return;
    }

    const mime = file.type.toLowerCase();
    const spec = ALLOWED_MEDIA_MIME[mime];
    if (!spec || spec.kind !== expectedKind) {
      reject(
        new Error(
          expectedKind === 'image'
            ? 'Please choose a JPG, PNG, WebP, or AVIF image.'
            : 'Please choose an MP4, WebM, or MOV video file.',
        ),
      );
      return;
    }

    const maxBytes =
      expectedKind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      reject(
        new Error(
          `${expectedKind === 'video' ? 'Video' : 'Image'} must be under ${maxMb} MB.`,
        ),
      );
      return;
    }

    current
      .getIdToken()
      .then((token) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/media/upload', true);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('Content-Type', mime);
        xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable && onProgress) {
            onProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };

        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || '{}') as {
              url?: string;
              mediaType?: MediaKind;
              mimeType?: string;
              size?: number;
              error?: string;
            };
            if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
              resolve({
                url: parsed.url,
                mediaType: parsed.mediaType ?? expectedKind,
                mimeType: parsed.mimeType ?? mime,
                size: parsed.size ?? file.size,
              });
            } else {
              reject(
                new Error(
                  parsed.error || `Upload failed (HTTP ${xhr.status}).`,
                ),
              );
            }
          } catch {
            reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error while uploading media file.'));
        };

        xhr.send(file);
      })
      .catch((err) => {
        reject(
          err instanceof Error ? err : new Error('Authentication check failed.'),
        );
      });
  });
}

export async function deleteUploadedMediaFile(url: string): Promise<void> {
  if (!url.startsWith('/uploads/')) return;
  try {
    const filename = url.slice('/uploads/'.length);
    const current = auth.currentUser;
    if (!current || !current.emailVerified) return;
    const token = await current.getIdToken();
    await fetch(`/api/media/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${token}`},
    });
  } catch {
    // Best-effort cleanup; ignore transient network or auth token errors
  }
}
