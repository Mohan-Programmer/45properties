import {put as vercelBlobPut} from '@vercel/blob/client';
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

const SERVERLESS_DIRECT_LIMIT_BYTES = 4 * 1024 * 1024;

function uploadViaVercelBlobServer(
  file: File,
  mime: string,
  expectedKind: MediaKind,
  blobPath: string,
  token: string,
  onProgress?: (percent: number) => void,
): Promise<UploadedMediaResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      'POST',
      `/api/media/blob-upload?filename=${encodeURIComponent(blobPath)}`,
      true,
    );
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', mime);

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
              parsed.error ||
                `Vercel Blob upload failed (HTTP ${xhr.status}).`,
            ),
          );
        }
      } catch {
        reject(new Error(`Vercel Blob upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading to Vercel Blob.'));
    };

    xhr.send(file);
  });
}

async function requestVercelBlobClientToken(
  blobPath: string,
  multipart: boolean,
  firebaseIdToken: string,
): Promise<{clientToken: string; preferredAccess?: 'public' | 'private'}> {
  const res = await fetch('/api/media/blob-upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({
      type: 'blob.generate-client-token',
      payload: {
        pathname: blobPath,
        clientPayload: null,
        multipart,
      },
    }),
  });

  const rawText = await res.text();
  let parsed: {
    clientToken?: string;
    preferredAccess?: 'public' | 'private';
    error?: string;
  } | null = null;
  try {
    parsed = rawText
      ? (JSON.parse(rawText) as {
          clientToken?: string;
          preferredAccess?: 'public' | 'private';
          error?: string;
        })
      : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(
        'Upload API route (/api/media/blob-upload) was not found on this deployment. Redeploy with the api/ folder included.',
      );
    }
    throw new Error(
      parsed?.error ||
        `Could not prepare Vercel Blob upload (HTTP ${res.status}). Check BLOB_READ_WRITE_TOKEN in Vercel Storage settings.`,
    );
  }

  if (!parsed?.clientToken) {
    throw new Error(
      'Upload API did not return a client token. Redeploy after linking Vercel Blob Storage.',
    );
  }

  return {
    clientToken: parsed.clientToken,
    preferredAccess: parsed.preferredAccess,
  };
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

  if (file.size <= SERVERLESS_DIRECT_LIMIT_BYTES) {
    return await uploadViaVercelBlobServer(
      file,
      mime,
      expectedKind,
      blobPath,
      token,
      onProgress,
    );
  }

  const multipart = true;
  const {clientToken, preferredAccess} = await requestVercelBlobClientToken(
    blobPath,
    multipart,
    token,
  );

  const runPut = (access: 'public' | 'private') =>
    vercelBlobPut(blobPath, file, {
      access,
      token: clientToken,
      contentType: mime,
      multipart,
    });

  const firstAccess: 'public' | 'private' = preferredAccess ?? 'private';
  const secondAccess: 'public' | 'private' =
    firstAccess === 'private' ? 'public' : 'private';

  let usedPrivate = firstAccess === 'private';
  let blob;
  try {
    blob = await runPut(firstAccess);
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    const canRetryOtherAccess =
      msg.includes('private') ||
      msg.includes('public') ||
      msg.includes('access') ||
      msg.includes('failed to fetch') ||
      (err instanceof Error &&
        (err.name === 'BlobAccessError' || err.name === 'TypeError'));
    if (canRetryOtherAccess) {
      usedPrivate = secondAccess === 'private';
      blob = await runPut(secondAccess);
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
let detectedModePromise: Promise<'express' | 'vercel-blob'> | null = null;

async function detectUploadTransport(): Promise<'express' | 'vercel-blob'> {
  if (expressUploadUnavailable) {
    return 'vercel-blob';
  }
  if (!detectedModePromise) {
    detectedModePromise = fetch('/api/media/blob-upload', {
      method: 'GET',
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) return 'express' as const;
        const data = (await res.json()) as {
          mode?: string;
          configured?: boolean;
        };
        if (data.mode === 'vercel-blob') {
          expressUploadUnavailable = true;
          return 'vercel-blob' as const;
        }
        return 'express' as const;
      })
      .catch(() => 'express' as const);
  }
  return detectedModePromise;
}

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
  const mode = await detectUploadTransport();
  if (mode === 'vercel-blob' || expressUploadUnavailable) {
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
