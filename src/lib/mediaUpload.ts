import {upload as vercelBlobUpload} from '@vercel/blob/client';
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

class FallbackToVercelBlobError extends Error {}

function uploadViaExpressServer(
  file: File,
  mime: string,
  expectedKind: MediaKind,
  token: string,
  onProgress?: (percent: number) => void,
): Promise<UploadedMediaResult> {
  return new Promise((resolve, reject) => {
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
      if (xhr.status === 404 || xhr.status === 405) {
        reject(new FallbackToVercelBlobError('EXPRESS_UPLOAD_UNAVAILABLE'));
        return;
      }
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
            new Error(parsed.error || `Upload failed (HTTP ${xhr.status}).`),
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
  });
}

async function uploadViaVercelBlob(
  file: File,
  mime: string,
  expectedKind: MediaKind,
  ext: string,
  token: string,
  onProgress?: (percent: number) => void,
): Promise<UploadedMediaResult> {
  const safeBase = file.name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const blobPath = `properties/${safeBase || expectedKind}.${ext}`;

  const runUpload = (access: 'public' | 'private') =>
    vercelBlobUpload(blobPath, file, {
      access,
      handleUploadUrl: '/api/media/blob-upload',
      contentType: mime,
      multipart: file.size > 4 * 1024 * 1024,
      headers: {
        Authorization: `Bearer ${token}`,
      },
      onUploadProgress: ({percentage}) => {
        if (onProgress) {
          onProgress(Math.round(percentage));
        }
      },
    });

  let usedPrivate = false;
  let blob;
  try {
    blob = await runUpload('public');
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    const isAccessMismatch =
      msg.includes('private') ||
      msg.includes('public') ||
      msg.includes('access') ||
      (err instanceof Error && err.name === 'BlobAccessError');
    if (isAccessMismatch) {
      usedPrivate = true;
      blob = await runUpload('private');
    } else {
      throw err;
    }
  }

  const isPrivateUrl =
    usedPrivate || blob.url.includes('.private.blob.vercel-storage.com');

  return {
    url: isPrivateUrl
      ? `/api/media/view?pathname=${encodeURIComponent(blob.pathname)}`
      : blob.url,
    mediaType: expectedKind,
    mimeType: mime,
    size: file.size,
  };
}

let expressUploadUnavailable = false;

export async function uploadPropertyMediaFile(
  file: File,
  expectedKind: MediaKind,
  onProgress?: (percent: number) => void,
): Promise<UploadedMediaResult> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) {
    throw new Error('Admin Google sign-in is required to upload files.');
  }

  const mime = file.type.toLowerCase();
  const spec = ALLOWED_MEDIA_MIME[mime];
  if (!spec || spec.kind !== expectedKind) {
    throw new Error(
      expectedKind === 'image'
        ? 'Please choose a JPG, PNG, WebP, or AVIF image.'
        : 'Please choose an MP4, WebM, or MOV video file.',
    );
  }

  const maxBytes =
    expectedKind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(
      `${expectedKind === 'video' ? 'Video' : 'Image'} must be under ${maxMb} MB.`,
    );
  }

  const token = await current.getIdToken();
  if (expressUploadUnavailable) {
    return await uploadViaVercelBlob(
      file,
      mime,
      expectedKind,
      spec.ext,
      token,
      onProgress,
    );
  }

  try {
    return await uploadViaExpressServer(
      file,
      mime,
      expectedKind,
      token,
      onProgress,
    );
  } catch (err) {
    if (err instanceof FallbackToVercelBlobError) {
      expressUploadUnavailable = true;
      return await uploadViaVercelBlob(
        file,
        mime,
        expectedKind,
        spec.ext,
        token,
        onProgress,
      );
    }
    throw err;
  }
}

export async function deleteUploadedMediaFile(url: string): Promise<void> {
  try {
    const current = auth.currentUser;
    if (!current || !current.emailVerified) return;

    if (url.startsWith('/uploads/')) {
      const filename = url.slice('/uploads/'.length);
      const token = await current.getIdToken();
      await fetch(`/api/media/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
        headers: {Authorization: `Bearer ${token}`},
      });
      return;
    }

    if (url.startsWith('/api/media/view?')) {
      const parsed = new URL(url, window.location.origin);
      const pathname = parsed.searchParams.get('pathname');
      if (pathname) {
        const token = await current.getIdToken();
        await fetch(
          `/api/media/blob-upload?pathname=${encodeURIComponent(pathname)}`,
          {
            method: 'DELETE',
            headers: {Authorization: `Bearer ${token}`},
          },
        );
      }
      return;
    }

    if (
      url.startsWith('https://') &&
      new URL(url).hostname.endsWith('.blob.vercel-storage.com')
    ) {
      const token = await current.getIdToken();
      await fetch(
        `/api/media/blob-upload?url=${encodeURIComponent(url)}`,
        {
          method: 'DELETE',
          headers: {Authorization: `Bearer ${token}`},
        },
      );
    }
  } catch {
    // Best-effort cleanup; ignore transient network or auth token errors
  }
}
