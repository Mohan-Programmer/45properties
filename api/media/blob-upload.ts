import fs from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import path from 'node:path';
import {del, list, put} from '@vercel/blob';
import {handleUpload, type HandleUploadBody} from '@vercel/blob/client';

interface VercelNodeReq extends IncomingMessage {
  body?: unknown;
}

interface FirebasePublicConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

const DEFAULT_FIREBASE_CONFIG: FirebasePublicConfig = {
  projectId: 'crucial-plate-9d2jw',
  apiKey: 'AIzaSyB7hFraPw--NGPW_lfzM6GmUHd7Nl5Ef_s',
  firestoreDatabaseId:
    'ai-studio-45propertiessale-0c34ff4f-e445-4f4c-9c7d-9565429156b2',
};

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_SERVER_UPLOAD_BYTES = Math.floor(4.4 * 1024 * 1024);

const ALLOWED_MEDIA_EXT: Record<string, {ext: string; kind: 'image' | 'video'}> = {
  'image/jpeg': {ext: 'jpg', kind: 'image'},
  'image/jpg': {ext: 'jpg', kind: 'image'},
  'image/png': {ext: 'png', kind: 'image'},
  'image/webp': {ext: 'webp', kind: 'image'},
  'image/avif': {ext: 'avif', kind: 'image'},
  'video/mp4': {ext: 'mp4', kind: 'video'},
  'video/webm': {ext: 'webm', kind: 'video'},
  'video/quicktime': {ext: 'mov', kind: 'video'},
};

const ALLOWED_IMAGE_MIMES = Object.entries(ALLOWED_MEDIA_EXT)
  .filter(([, v]) => v.kind === 'image')
  .map(([k]) => k);

const ALLOWED_VIDEO_MIMES = Object.entries(ALLOWED_MEDIA_EXT)
  .filter(([, v]) => v.kind === 'video')
  .map(([k]) => k);

function getFirebaseConfig(): FirebasePublicConfig {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(
        fs.readFileSync(cfgPath, 'utf8'),
      ) as Partial<FirebasePublicConfig>;
      if (parsed.projectId && parsed.apiKey) {
        return {
          projectId: parsed.projectId,
          apiKey: parsed.apiKey,
          firestoreDatabaseId:
            parsed.firestoreDatabaseId ||
            DEFAULT_FIREBASE_CONFIG.firestoreDatabaseId,
        };
      }
    }
  } catch {
    // Fall back to embedded public Firebase config when Lambda cwd omits root JSON
  }
  return DEFAULT_FIREBASE_CONFIG;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readRawBody(req: VercelNodeReq): Promise<Buffer> {
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (req.body instanceof Uint8Array) {
    return Buffer.from(req.body);
  }
  if (typeof req.body === 'string') {
    return Buffer.from(req.body, 'utf8');
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function readJsonBody(req: VercelNodeReq): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      const text = req.body.toString('utf8').trim();
      return text ? JSON.parse(text) : {};
    }
    if (typeof req.body === 'string') {
      const text = req.body.trim();
      return text ? JSON.parse(text) : {};
    }
    return req.body;
  }

  const raw = (await readRawBody(req)).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

async function verifyAdminCaller(
  req: VercelNodeReq,
): Promise<{uid: string; email: string} | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  try {
    const firebaseConfig = getFirebaseConfig();
    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({idToken: token}),
      },
    );
    if (!lookupResp.ok) {
      return null;
    }

    const lookupJson = (await lookupResp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = lookupJson.users?.[0];
    if (!user?.localId || !user.emailVerified || user.localId === '_primary') {
      return null;
    }

    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(user.localId)}`;
    const adminResp = await fetch(adminDocUrl, {
      headers: {Authorization: `Bearer ${token}`},
    });
    if (!adminResp.ok) {
      return null;
    }

    return {
      uid: user.localId,
      email: (user.email ?? '').trim().toLowerCase(),
    };
  } catch {
    return null;
  }
}

function resolveBlobToken(): string {
  const direct =
    process.env.BLOB_READ_WRITE_TOKEN?.trim() ||
    process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN?.trim();
  if (direct) return direct;

  for (const [key, value] of Object.entries(process.env)) {
    if (key.endsWith('_READ_WRITE_TOKEN') && typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.startsWith('vercel_blob_rw_')) {
        return trimmed;
      }
    }
  }
  return '';
}

async function detectStoreAccess(
  blobToken: string,
): Promise<'private' | 'public' | undefined> {
  try {
    const {blobs} = await list({limit: 1, token: blobToken});
    const firstUrl = blobs[0]?.url;
    if (!firstUrl) return undefined;
    if (firstUrl.includes('.private.blob.vercel-storage.com')) return 'private';
    if (firstUrl.includes('.public.blob.vercel-storage.com')) return 'public';
  } catch {
    // Ignore store listing hint errors
  }
  return undefined;
}

export default async function handler(
  req: VercelNodeReq,
  res: ServerResponse,
) {
  try {
    const blobToken = resolveBlobToken();

    if (req.method === 'GET') {
      sendJson(res, 200, {
        mode: 'vercel-blob',
        configured: Boolean(blobToken),
      });
      return;
    }

    if (!blobToken) {
      sendJson(res, 503, {
        error:
          'Connect a Vercel Blob store in Vercel Dashboard → Storage to upload files from your device, or paste a hosted https:// image or video URL below.',
      });
      return;
    }

    if (req.method === 'DELETE') {
      const admin = await verifyAdminCaller(req);
      if (!admin) {
        sendJson(res, 403, {error: 'Admin sign-in is required.'});
        return;
      }
      try {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const targetUrl = reqUrl.searchParams.get('url')?.trim() ?? '';
        const targetPath = reqUrl.searchParams.get('pathname')?.trim() ?? '';

        if (targetPath) {
          if (
            /%|^https?:/.test(targetPath) ||
            !/^properties\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|avif|mp4|webm|mov)$/i.test(
              targetPath,
            )
          ) {
            sendJson(res, 400, {error: 'Invalid media pathname.'});
            return;
          }
          await del(targetPath, {token: blobToken});
          sendJson(res, 200, {deleted: true});
          return;
        }

        const parsed = new URL(targetUrl);
        if (
          parsed.protocol !== 'https:' ||
          !parsed.hostname.endsWith('.blob.vercel-storage.com')
        ) {
          sendJson(res, 400, {error: 'Invalid Vercel Blob URL.'});
          return;
        }
        await del(targetUrl, {token: blobToken});
        sendJson(res, 200, {deleted: true});
      } catch {
        sendJson(res, 400, {error: 'Could not delete uploaded media blob.'});
      }
      return;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST, DELETE');
      sendJson(res, 405, {error: 'Method not allowed.'});
      return;
    }

    // Same-origin direct binary upload via server-side put() for files <= 4 MB
    // (avoids browser CORS issues with vercel.com/api/blob and works seamlessly
    // for both Private and Public Vercel Blob stores).
    const rawContentType = (req.headers['content-type'] ?? '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const mediaSpec = ALLOWED_MEDIA_EXT[rawContentType];
    if (mediaSpec) {
      const admin = await verifyAdminCaller(req);
      if (!admin) {
        sendJson(res, 403, {
          error: 'Admin sign-in is required to upload property media.',
        });
        return;
      }

      const reqUrl = new URL(req.url || '/', 'http://localhost');
      const requestedName = (
        reqUrl.searchParams.get('filename') ||
        `${mediaSpec.kind}.${mediaSpec.ext}`
      ).trim();
      const baseName = path
        .basename(requestedName)
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
      const blobPath = `properties/${baseName || mediaSpec.kind}.${mediaSpec.ext}`;

      const bodyBuffer = await readRawBody(req);
      if (bodyBuffer.length === 0) {
        sendJson(res, 400, {error: 'Empty file payload.'});
        return;
      }
      if (bodyBuffer.length > MAX_SERVER_UPLOAD_BYTES) {
        sendJson(res, 413, {
          error: 'File exceeds direct serverless upload limit.',
        });
        return;
      }

      let usedPrivate = false;
      let blob;
      try {
        usedPrivate = true;
        blob = await put(blobPath, bodyBuffer, {
          access: 'private',
          contentType: rawContentType,
          addRandomSuffix: true,
          token: blobToken,
        });
      } catch {
        usedPrivate = false;
        blob = await put(blobPath, bodyBuffer, {
          access: 'public',
          contentType: rawContentType,
          addRandomSuffix: true,
          token: blobToken,
        });
      }

      const isPrivate =
        usedPrivate || blob.url.includes('.private.blob.vercel-storage.com');
      sendJson(res, 200, {
        url: isPrivate
          ? `/api/media/view?pathname=${encodeURIComponent(blob.pathname)}`
          : blob.url,
        pathname: blob.pathname,
        mediaType: mediaSpec.kind,
        mimeType: rawContentType,
        size: bodyBuffer.length,
      });
      return;
    }

    // Client-token flow for larger files (> 4 MB videos)
    const body = (await readJsonBody(req)) as HandleUploadBody;

    let verifiedAdmin: {uid: string; email: string} | null = null;
    if (body?.type === 'blob.generate-client-token') {
      verifiedAdmin = await verifyAdminCaller(req);
      if (!verifiedAdmin) {
        sendJson(res, 403, {
          error: 'Admin sign-in is required to upload property media.',
        });
        return;
      }
    }

    const [jsonResponse, preferredAccess] = await Promise.all([
      handleUpload({
        token: blobToken,
        body,
        request: req,
        onBeforeGenerateToken: async (pathname) => {
          const lower = pathname.toLowerCase();
          const isVideo = /\.(mp4|webm|mov)$/.test(lower);
          return {
            allowedContentTypes: isVideo
              ? ALLOWED_VIDEO_MIMES
              : ALLOWED_IMAGE_MIMES,
            maximumSizeInBytes: isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES,
            addRandomSuffix: true,
            tokenPayload: JSON.stringify({
              uid: verifiedAdmin?.uid ?? '',
            }),
          };
        },
      }),
      body?.type === 'blob.generate-client-token'
        ? detectStoreAccess(blobToken)
        : Promise.resolve(undefined),
    ]);

    sendJson(
      res,
      200,
      preferredAccess ? {...jsonResponse, preferredAccess} : jsonResponse,
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Unable to process upload request.';
    if (!res.headersSent) {
      sendJson(res, 400, {error: msg});
    } else {
      res.end();
    }
  }
}
