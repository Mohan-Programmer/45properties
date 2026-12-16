import {initializeApp} from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db: Firestore = createFirestoreDb();
export const auth: Auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      typeof navigator !== 'undefined' &&
      navigator.onLine !== false &&
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.warn('Firestore backend did not respond; operating with offline fallback.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export function isOfflineFirestoreError(error: unknown): boolean {
  const raw = (
    error instanceof Error ? error.message : String(error ?? '')
  ).toLowerCase();
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code).toLowerCase()
      : '';
  return (
    code === 'unavailable' ||
    raw.includes('client is offline') ||
    raw.includes('failed to get document because the client is offline') ||
    raw.includes('could not reach cloud firestore backend')
  );
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (!raw) return fallback;

  if (raw.includes('unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'this domain';
    return `Sign-in is not yet authorized for ${host}. Re-run Firebase setup or add ${host} under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (raw.includes('popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing.';
  }
  if (raw.includes('popup-blocked')) {
    return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
  }
  if (raw.includes('network-request-failed')) {
    return 'Network error. Check your internet connection and try again.';
  }
  if (isOfflineFirestoreError(error)) {
    return 'Unable to reach the database while offline. Please retry once connected.';
  }

  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'You do not have permission to perform this action.';
        }
        if (parsed.error.toLowerCase().includes('offline')) {
          return 'Unable to reach the database while offline. Please retry once connected.';
        }
        return parsed.error;
      }
    } catch {
      // Fall through to raw message
    }
  }

  return raw;
}
