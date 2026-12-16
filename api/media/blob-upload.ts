import fs from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import path from 'node:path';
import {del} from '@vercel/blob';
import {handleUpload, type HandleUploadBody} from '@vercel/blob/client';
import {getApp, getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {
  ALLOWED_MEDIA_MIME,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from '../../src/lib/mediaValidation.ts';

interface VercelNodeReq extends IncomingMessage {
  body?: unknown;
}

function getFirebaseConfig(): {
  projectId: string;
  firestoreDatabaseId?: string;
} {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
    projectId: string;
    firestoreDatabaseId?: string;
  };
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelNodeReq): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body);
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
    const adminApp = getApps().length
      ? getApp()
      : initializeApp({projectId: firebaseConfig.projectId});
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    if (!decoded.email_verified || decoded.uid === '_primary') {
      return null;
    }

    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(decoded.uid)}`;
    const resp = await fetch(adminDocUrl, {
      headers: {Authorization: `Bearer ${token}`},
    });
    if (!resp.ok) {
      return null;
    }
    return {
      uid: decoded.uid,
      email: (decoded.email ?? '').trim().toLowerCase(),
    };
  } catch {
    return null;
  }
}

export default async function handler(
  req: VercelNodeReq,
  res: ServerResponse,
) {
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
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

  try {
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
        const allowedContentTypes = Object.entries(ALLOWED_MEDIA_MIME)
          .filter(([, spec]) =>
            isVideo ? spec.kind === 'video' : spec.kind === 'image',
          )
          .map(([mime]) => mime);

        return {
          allowedContentTypes,
          maximumSizeInBytes: isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            uid: verifiedAdmin?.uid ?? '',
          }),
        };
      },
      onUploadCompleted: async () => {
        // Property document saves the resulting Blob CDN URL directly via AdminPage.
      },
    });

    sendJson(res, 200, jsonResponse);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Unable to process upload request.';
    sendJson(res, 400, {error: msg});
  }
}
