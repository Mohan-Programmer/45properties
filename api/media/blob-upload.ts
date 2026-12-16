import fs from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import path from 'node:path';
import {del} from '@vercel/blob';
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

const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
];

const ALLOWED_VIDEO_MIMES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
];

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

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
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

export default async function handler(
  req: VercelNodeReq,
  res: ServerResponse,
) {
  try {
    const blobToken = resolveBlobToken();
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
      res.setHeader('Allow', 'POST, DELETE');
      sendJson(res, 405, {error: 'Method not allowed.'});
      return;
    }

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

    const jsonResponse = await handleUpload({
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
    });

    sendJson(res, 200, jsonResponse);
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
