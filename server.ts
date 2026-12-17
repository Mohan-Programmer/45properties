import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {get as getVercelBlob} from '@vercel/blob';
import express, {type Request, type Response} from 'express';
import {getApp, getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {
  ALLOWED_MEDIA_MIME,
  MAX_VIDEO_BYTES,
  SAFE_UPLOAD_FILENAME_REGEX,
  normalizeMimeType,
  validateMediaMagicBytes,
} from './src/lib/mediaValidation.ts';
import {resolveSocialShareUrl} from './src/lib/socialShareResolve.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const firebaseConfigPath = path.resolve(
  process.cwd(),
  'firebase-applet-config.json',
);
const firebaseConfig = JSON.parse(
  fs.readFileSync(firebaseConfigPath, 'utf8'),
) as {
  projectId: string;
  firestoreDatabaseId?: string;
};

const adminApp = getApps().length
  ? getApp()
  : initializeApp({projectId: firebaseConfig.projectId});
const adminAuth = getAuth(adminApp);

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, {recursive: true});

async function verifyAdminCaller(
  req: Request,
): Promise<{uid: string; email: string} | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified || decoded.uid === '_primary') {
      return null;
    }
    const email = (decoded.email ?? '').trim().toLowerCase();

    // Verify admin via Firestore REST API using the caller's own Firebase ID token
    // (requires zero server IAM and honors firestore.rules `admins/{uid}` read rules).
    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(decoded.uid)}`;
    const resp = await fetch(adminDocUrl, {
      headers: {Authorization: `Bearer ${token}`},
    });
    if (!resp.ok) {
      return null;
    }
    return {uid: decoded.uid, email};
  } catch {
    return null;
  }
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Serve uploaded images and videos with byte-range support for video scrubbing
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      acceptRanges: true,
      maxAge: '30d',
      fallthrough: false,
    }),
  );
  app.use(
    '/uploads',
    (
      _err: unknown,
      _req: Request,
      res: Response,
      _next: express.NextFunction,
    ) => {
      res.status(404).json({error: 'Media file not found.'});
    },
  );

  // Verify admin caller before buffering large image/video payloads
  async function requireAdminMiddleware(
    req: Request,
    res: Response,
    next: express.NextFunction,
  ) {
    const admin = await verifyAdminCaller(req);
    if (!admin) {
      res.status(403).json({
        error: 'Admin sign-in is required to upload property media.',
      });
      return;
    }
    next();
  }

  // Media upload transport capability check (avoids client 404 probe on serverless deployments)
  app.get('/api/media/blob-upload', (_req: Request, res: Response) => {
    res.json({mode: 'express', configured: true});
  });

  // Resolve Facebook/Instagram short share links to canonical playable URLs
  app.get('/api/video/resolve', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({error: 'Missing url parameter.'});
      return;
    }
    const resolvedUrl = await resolveSocialShareUrl(rawUrl);
    if (!resolvedUrl) {
      res.status(400).json({error: 'Unsupported share URL.'});
      return;
    }
    res.json({resolvedUrl});
  });

  // Serve or cleanly fall back for Vercel Blob media proxy URLs during local Express dev/prod runs
  app.get('/api/media/view', async (req: Request, res: Response) => {
    const pathname =
      typeof req.query.pathname === 'string' ? req.query.pathname : '';
    const blobToken =
      process.env.BLOB_READ_WRITE_TOKEN?.trim() ||
      process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN?.trim() ||
      '';
    if (
      !blobToken ||
      !/^properties\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|avif|mp4|webm|mov)$/i.test(
        pathname,
      )
    ) {
      res.status(404).end('Not found');
      return;
    }
    try {
      const result =
        (await getVercelBlob(pathname, {
          access: 'private',
          token: blobToken,
        }).catch(() => null)) ??
        (await getVercelBlob(pathname, {
          access: 'public',
          token: blobToken,
        }).catch(() => null));
      if (!result || result.statusCode !== 200 || !result.stream) {
        res.status(404).end('Not found');
        return;
      }
      res.status(200);
      res.setHeader(
        'Content-Type',
        result.blob.contentType || 'application/octet-stream',
      );
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      await pipeline(
        Readable.fromWeb(
          result.stream as unknown as import('node:stream/web').ReadableStream,
        ),
        res,
      );
    } catch {
      if (!res.headersSent) {
        res.status(404).end('Not found');
      } else {
        res.end();
      }
    }
  });

  // Raw binary media upload endpoint (admin-only)
  app.post(
    '/api/media/upload',
    requireAdminMiddleware,
    express.raw({
      type: (req) => {
        const mime = normalizeMimeType(req.headers['content-type']);
        return Boolean(ALLOWED_MEDIA_MIME[mime]);
      },
      limit: MAX_VIDEO_BYTES + 1024,
    }),
    async (req: Request, res: Response) => {
      try {
        const mime = normalizeMimeType(req.headers['content-type']);
        const spec = ALLOWED_MEDIA_MIME[mime];
        if (!spec) {
          res.status(415).json({
            error:
              'Unsupported file type. Upload JPG, PNG, WebP, AVIF images or MP4, WebM, MOV videos.',
          });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({error: 'Empty file payload.'});
          return;
        }

        if (req.body.length > spec.maxBytes) {
          const maxMb = Math.round(spec.maxBytes / (1024 * 1024));
          res.status(413).json({
            error: `${spec.kind === 'video' ? 'Video' : 'Image'} exceeds ${maxMb} MB limit.`,
          });
          return;
        }

        if (!validateMediaMagicBytes(mime, req.body)) {
          res.status(400).json({
            error:
              'File signature does not match the declared image or video format.',
          });
          return;
        }

        const filename = `${crypto.randomUUID()}.${spec.ext}`;
        const destPath = path.join(uploadsDir, filename);
        await fs.promises.writeFile(destPath, req.body);

        res.status(201).json({
          url: `/uploads/${filename}`,
          mediaType: spec.kind,
          mimeType: mime,
          size: req.body.length,
        });
      } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({error: 'Media upload failed on server.'});
      }
    },
  );

  // Optional cleanup endpoint for removing an uploaded image/video
  app.delete('/api/media/:filename', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminCaller(req);
      if (!admin) {
        res.status(403).json({error: 'Admin sign-in required.'});
        return;
      }
      const filename = String(req.params.filename || '').trim();
      if (!SAFE_UPLOAD_FILENAME_REGEX.test(filename)) {
        res.status(400).json({error: 'Invalid media filename.'});
        return;
      }
      const targetPath = path.join(uploadsDir, filename);
      if (fs.existsSync(targetPath)) {
        await fs.promises.unlink(targetPath);
      }
      res.json({deleted: true});
    } catch (err) {
      console.error('Delete media error:', err);
      res.status(500).json({error: 'Could not remove media file.'});
    }
  });

  // Ensure /api errors (such as 413 PayloadTooLargeError) always return JSON rather than HTML
  app.use(
    '/api',
    (
      err: {status?: number; statusCode?: number; type?: string; message?: string},
      _req: Request,
      res: Response,
      _next: express.NextFunction,
    ) => {
      const status =
        typeof err?.status === 'number'
          ? err.status
          : typeof err?.statusCode === 'number'
            ? err.statusCode
            : 400;
      const message =
        err?.type === 'entity.too.large' || status === 413
          ? 'Uploaded file exceeds the 50 MB server limit.'
          : err?.message || 'Invalid API request.';
      res.status(status).json({error: message});
    },
  );

  // Prevent unmatched /api/* requests from falling through to Vite (which would try to compile api/*.ts)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({error: 'API route not found.'});
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, {index: false}));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`45 Properties Salem server listening on port ${PORT}`);
  });
}

void createApp();
