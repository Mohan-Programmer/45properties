import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isOfflineFirestoreError,
} from '../lib/firebase';
import {
  DEFAULT_SITE_SETTINGS,
  buildPropertyDocPayload,
  buildSiteSettingsPayload,
  buildVisitRequestPayload,
  mapRemoteDocToManagedProperty,
  mergeCatalogProperties,
  type AdminRoleRecord,
  type ManagedProperty,
  type PropertyFormInput,
  type SavedPropertyRecord,
  type SiteSettings,
  type UserProfileRecord,
  type VisitInterest,
  type VisitLanguage,
  type VisitRequestRecord,
  type VisitStatus,
} from '../lib/firestorePayload';
import {type PropertyItem} from '../lib/properties';

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  canClaimPrimaryAdmin: boolean;
  profile: UserProfileRecord | null;
  savedIds: Set<string>;
  savedProperties: SavedPropertyRecord[];
  myVisits: VisitRequestRecord[];
  siteSettings: SiteSettings;
  publicProperties: ManagedProperty[];
  allManagedProperties: ManagedProperty[];
  cloudSyncedCount: number;
  loadingCatalog: boolean;
  authBusy: boolean;
  signInWithGoogle: () => Promise<User>;
  signOutUser: () => Promise<void>;
  refreshPublicData: () => Promise<void>;
  refreshUserSessionData: () => Promise<void>;
  toggleSaveProperty: (property: PropertyItem) => Promise<boolean>;
  updateMyPhone: (phone: string) => Promise<void>;
  submitVisitRequest: (input: {
    name: string;
    phone: string;
    interest: VisitInterest;
    preferredDate: string;
    language: VisitLanguage;
    propertyId?: string;
  }) => Promise<VisitRequestRecord>;
  cancelMyVisitRequest: (requestId: string) => Promise<void>;
  savePropertyListing: (input: PropertyFormInput) => Promise<void>;
  togglePropertyFeatured: (property: ManagedProperty) => Promise<void>;
  archiveOrDeleteProperty: (
    property: ManagedProperty,
    permanentDelete: boolean,
  ) => Promise<void>;
  claimPrimaryAdmin: () => Promise<void>;
  saveSiteSettings: (settings: SiteSettings) => Promise<void>;
  fetchAllVisitRequestsAdmin: () => Promise<VisitRequestRecord[]>;
  updateVisitRequestAdmin: (
    requestId: string,
    status: VisitStatus,
    adminNote: string,
  ) => Promise<void>;
  fetchTeamAdmins: () => Promise<AdminRoleRecord[]>;
  addTeamAdmin: (input: {
    uid: string;
    email: string;
    displayName: string;
  }) => Promise<void>;
  removeTeamAdmin: (uid: string) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function tsToMillis(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as Timestamp).toMillis === 'function'
  ) {
    return (value as Timestamp).toMillis();
  }
  return 0;
}

export function FirebaseProvider({children}: {children: React.ReactNode}) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [canClaimPrimaryAdmin, setCanClaimPrimaryAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [savedProperties, setSavedProperties] = useState<SavedPropertyRecord[]>(
    [],
  );
  const [myVisits, setMyVisits] = useState<VisitRequestRecord[]>([]);

  const [remoteProperties, setRemoteProperties] = useState<ManagedProperty[]>(
    [],
  );
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS,
  );
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const refreshPublicData = useCallback(async () => {
    try {
      try {
        const propsSnap = await getDocs(
          query(collection(db, 'properties'), limit(100)),
        );
        const parsed: ManagedProperty[] = [];
        propsSnap.forEach((docSnap) => {
          parsed.push(
            mapRemoteDocToManagedProperty(
              docSnap.data() as Record<string, unknown>,
            ),
          );
        });
        setRemoteProperties(parsed);
      } catch (error) {
        if (!isOfflineFirestoreError(error)) {
          handleFirestoreError(error, OperationType.LIST, 'properties');
        }
      }

      try {
        const settingsSnap = await getDoc(doc(db, 'siteSettings', 'public'));
        if (settingsSnap.exists()) {
          const data = settingsSnap.data() as Partial<SiteSettings>;
          setSiteSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...data,
          });
        }
      } catch (error) {
        if (!isOfflineFirestoreError(error)) {
          handleFirestoreError(error, OperationType.GET, 'siteSettings/public');
        }
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const syncUserSessionData = useCallback(async (activeUser: User) => {
    const uid = activeUser.uid;
    const verified = activeUser.emailVerified;
    const email = (activeUser.email ?? '').trim();

    // Determine Admin status strictly from /admins/{uid}
    let adminFlag = false;
    let claimAvailable = false;
    if (verified && uid !== '_primary') {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        adminFlag = adminSnap.exists();
      } catch (error) {
        if (!isOfflineFirestoreError(error)) {
          handleFirestoreError(error, OperationType.GET, `admins/${uid}`);
        }
      }
      if (!adminFlag) {
        try {
          const primaryLockSnap = await getDoc(doc(db, 'admins', '_primary'));
          claimAvailable = !primaryLockSnap.exists();
        } catch (error) {
          if (!isOfflineFirestoreError(error)) {
            handleFirestoreError(error, OperationType.GET, 'admins/_primary');
          }
        }
      }
    }
    setIsAdmin(adminFlag);
    setCanClaimPrimaryAdmin(claimAvailable);

    if (!verified) {
      setProfile(null);
      setSavedProperties([]);
      setMyVisits([]);
      return;
    }

    // Load or initialize User Profile
    const userPath = `users/${uid}`;
    try {
      const profileRef = doc(db, 'users', uid);
      const profileSnap = await getDoc(profileRef);
      if (profileSnap.exists()) {
        const pData = profileSnap.data() as UserProfileRecord;
        setProfile(pData);
      } else {
        const newProfile = {
          uid,
          email: email || `${uid}@45properties.local`,
          displayName: (activeUser.displayName ?? 'Salem Member').slice(0, 100),
          photoURL: (activeUser.photoURL ?? '').slice(0, 500),
          phone: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(profileRef, newProfile);
        setProfile({
          uid: newProfile.uid,
          email: newProfile.email,
          displayName: newProfile.displayName,
          photoURL: newProfile.photoURL,
          phone: '',
        });
      }
    } catch (error) {
      if (!isOfflineFirestoreError(error)) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
      }
    }

    // Load saved properties
    const savedPath = `users/${uid}/saved`;
    try {
      const savedSnap = await getDocs(
        query(collection(db, 'users', uid, 'saved'), limit(50)),
      );
      const items: SavedPropertyRecord[] = [];
      savedSnap.forEach((d) => {
        const data = d.data() as SavedPropertyRecord;
        items.push(data);
      });
      setSavedProperties(items);
    } catch (error) {
      if (!isOfflineFirestoreError(error)) {
        handleFirestoreError(error, OperationType.LIST, savedPath);
      }
    }

    // Load user's own visit requests
    try {
      const visitsSnap = await getDocs(
        query(
          collection(db, 'visitRequests'),
          where('userId', '==', uid),
          limit(50),
        ),
      );
      const visits: VisitRequestRecord[] = [];
      visitsSnap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        visits.push({
          id: String(data.id ?? d.id),
          userId: String(data.userId ?? uid),
          name: String(data.name ?? ''),
          phone: String(data.phone ?? ''),
          interest: (data.interest as VisitInterest) ?? 'Plots',
          preferredDate: String(data.preferredDate ?? ''),
          language: (data.language as VisitLanguage) ?? 'தமிழ்',
          propertyId: String(data.propertyId ?? ''),
          status: (data.status as VisitStatus) ?? 'new',
          adminNote: String(data.adminNote ?? ''),
          createdAtMs: tsToMillis(data.createdAt),
        });
      });
      visits.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      setMyVisits(visits);
    } catch (error) {
      if (!isOfflineFirestoreError(error)) {
        handleFirestoreError(error, OperationType.LIST, 'visitRequests');
      }
    }
  }, []);

  useEffect(() => {
    void refreshPublicData().catch(() => {
      // Public catalog falls back gracefully if offline
    });

    const handleOnline = () => {
      void refreshPublicData().catch(() => {});
      if (auth.currentUser) {
        void syncUserSessionData(auth.currentUser).catch(() => {});
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [refreshPublicData, syncUserSessionData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        void syncUserSessionData(firebaseUser)
          .catch(() => {
            // Structured error logged in handleFirestoreError
          })
          .finally(() => setAuthReady(true));
      } else {
        setIsAdmin(false);
        setCanClaimPrimaryAdmin(false);
        setProfile(null);
        setSavedProperties([]);
        setMyVisits([]);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [syncUserSessionData]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      return credential.user;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const refreshUserSessionData = useCallback(async () => {
    if (auth.currentUser) {
      await syncUserSessionData(auth.currentUser);
    }
  }, [syncUserSessionData]);

  const savedIds = useMemo(
    () => new Set(savedProperties.map((s) => s.propertyId)),
    [savedProperties],
  );

  const toggleSaveProperty = useCallback(
    async (property: PropertyItem) => {
      const current = auth.currentUser;
      if (!current || !current.emailVerified) {
        throw new Error('Please sign in with Google to save properties.');
      }
      const docPath = `users/${current.uid}/saved/${property.id}`;
      const docRef = doc(db, 'users', current.uid, 'saved', property.id);
      if (savedIds.has(property.id)) {
        try {
          await deleteDoc(docRef);
          setSavedProperties((prev) =>
            prev.filter((item) => item.propertyId !== property.id),
          );
          return false;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      } else {
        try {
          const payload = {
            propertyId: property.id,
            userId: current.uid,
            title: property.title.slice(0, 140),
            slug: property.slug.slice(0, 140),
            createdAt: serverTimestamp(),
          };
          await setDoc(docRef, payload);
          setSavedProperties((prev) => [
            ...prev,
            {
              propertyId: property.id,
              userId: current.uid,
              title: property.title.slice(0, 140),
              slug: property.slug.slice(0, 140),
            },
          ]);
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, docPath);
        }
      }
    },
    [savedIds],
  );

  const updateMyPhone = useCallback(async (phone: string) => {
    const current = auth.currentUser;
    if (!current || !current.emailVerified) {
      throw new Error('Please sign in first.');
    }
    const cleanPhone = phone.trim().slice(0, 20);
    const path = `users/${current.uid}`;
    try {
      await updateDoc(doc(db, 'users', current.uid), {
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) => (prev ? {...prev, phone: cleanPhone} : prev));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const submitVisitRequest = useCallback(
    async (input: {
      name: string;
      phone: string;
      interest: VisitInterest;
      preferredDate: string;
      language: VisitLanguage;
      propertyId?: string;
    }) => {
      const current = auth.currentUser;
      if (!current || !current.emailVerified) {
        throw new Error('AUTH_REQUIRED');
      }
      const requestId = `VR-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const record = buildVisitRequestPayload(input, current.uid, requestId);
      const path = `visitRequests/${requestId}`;
      try {
        await setDoc(doc(db, 'visitRequests', requestId), {
          ...record,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setMyVisits((prev) => [
          {...record, createdAtMs: Date.now()},
          ...prev,
        ]);
        return record;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [],
  );

  const cancelMyVisitRequest = useCallback(async (requestId: string) => {
    const path = `visitRequests/${requestId}`;
    try {
      await updateDoc(doc(db, 'visitRequests', requestId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setMyVisits((prev) =>
        prev.map((v) =>
          v.id === requestId ? {...v, status: 'cancelled'} : v,
        ),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const savePropertyListing = useCallback(
    async (input: PropertyFormInput) => {
      const current = auth.currentUser;
      if (!current || !current.emailVerified) {
        throw new Error('Admin sign-in required.');
      }
      const payload = buildPropertyDocPayload(input, current.uid);
      const docRef = doc(db, 'properties', payload.id);
      const path = `properties/${payload.id}`;

      try {
        const existingSnap = await getDoc(docRef);
        if (existingSnap.exists()) {
          const existingCreatedAt = existingSnap.data().createdAt;
          await updateDoc(docRef, {
            ...payload,
            createdAt: existingCreatedAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await refreshPublicData();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [refreshPublicData],
  );

  const togglePropertyFeatured = useCallback(
    async (property: ManagedProperty) => {
      await savePropertyListing({
        ...property,
        featured: !property.featured,
      });
    },
    [savePropertyListing],
  );

  const archiveOrDeleteProperty = useCallback(
    async (property: ManagedProperty, permanentDelete: boolean) => {
      const path = `properties/${property.id}`;
      if (permanentDelete) {
        try {
          await deleteDoc(doc(db, 'properties', property.id));
          await refreshPublicData();
          return;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
      await savePropertyListing({
        ...property,
        lifecycleStatus:
          property.lifecycleStatus === 'archived' ? 'active' : 'archived',
      });
    },
    [refreshPublicData, savePropertyListing],
  );

  const claimPrimaryAdmin = useCallback(async () => {
    const current = auth.currentUser;
    if (!current || !current.emailVerified || current.uid === '_primary') {
      throw new Error('Verified Google sign-in required.');
    }
    const email = (current.email ?? '').trim();
    if (email.length < 3) {
      throw new Error('Verified email address required.');
    }
    const displayName = (current.displayName ?? email.split('@')[0] ?? 'Admin')
      .trim()
      .slice(0, 100);
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', current.uid), {
      uid: current.uid,
      email: email.slice(0, 160),
      displayName: displayName || 'Admin',
      addedBy: current.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admins', '_primary'), {
      claimed: true,
      claimedBy: current.uid,
      createdAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      setIsAdmin(true);
      setCanClaimPrimaryAdmin(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'admins/_primary');
    }
  }, []);

  const saveSiteSettings = useCallback(
    async (settings: SiteSettings) => {
      const current = auth.currentUser;
      if (!current || !current.emailVerified) {
        throw new Error('Admin sign-in required.');
      }
      const payload = buildSiteSettingsPayload(settings, current.uid);
      const path = 'siteSettings/public';
      try {
        await setDoc(doc(db, 'siteSettings', 'public'), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        await refreshPublicData();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [refreshPublicData],
  );

  const fetchAllVisitRequestsAdmin = useCallback(async () => {
    try {
      const snap = await getDocs(
        query(
          collection(db, 'visitRequests'),
          orderBy('createdAt', 'desc'),
          limit(50),
        ),
      );
      const list: VisitRequestRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        list.push({
          id: String(data.id ?? d.id),
          userId: String(data.userId ?? ''),
          name: String(data.name ?? ''),
          phone: String(data.phone ?? ''),
          interest: (data.interest as VisitInterest) ?? 'Plots',
          preferredDate: String(data.preferredDate ?? ''),
          language: (data.language as VisitLanguage) ?? 'தமிழ்',
          propertyId: String(data.propertyId ?? ''),
          status: (data.status as VisitStatus) ?? 'new',
          adminNote: String(data.adminNote ?? ''),
          createdAtMs: tsToMillis(data.createdAt),
        });
      });
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'visitRequests');
    }
  }, []);

  const updateVisitRequestAdmin = useCallback(
    async (requestId: string, status: VisitStatus, adminNote: string) => {
      const path = `visitRequests/${requestId}`;
      try {
        await updateDoc(doc(db, 'visitRequests', requestId), {
          status,
          adminNote: adminNote.trim().slice(0, 300),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [],
  );

  const fetchTeamAdmins = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
      const admins: AdminRoleRecord[] = [];
      snap.forEach((d) => {
        if (d.id === '_primary') return;
        const data = d.data() as AdminRoleRecord;
        admins.push(data);
      });
      return admins;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  }, []);

  const addTeamAdmin = useCallback(
    async (input: {uid: string; email: string; displayName: string}) => {
      const current = auth.currentUser;
      if (!current || !current.emailVerified) {
        throw new Error('Admin sign-in required.');
      }
      const cleanUid = input.uid.trim();
      const cleanEmail = input.email.trim();
      const cleanName = input.displayName.trim();
      if (!/^[a-zA-Z0-9_-]{6,128}$/.test(cleanUid)) {
        throw new Error(
          'Enter a valid Firebase UID (6–128 alphanumeric, dash, or underscore chars).',
        );
      }
      if (!cleanEmail.includes('@') || cleanName.length < 1) {
        throw new Error('Valid email and name are required.');
      }
      const path = `admins/${cleanUid}`;
      try {
        await setDoc(doc(db, 'admins', cleanUid), {
          uid: cleanUid,
          email: cleanEmail.slice(0, 160),
          displayName: cleanName.slice(0, 100),
          addedBy: current.uid,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [],
  );

  const removeTeamAdmin = useCallback(async (uid: string) => {
    const path = `admins/${uid}`;
    try {
      await deleteDoc(doc(db, 'admins', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, []);

  const merged = useMemo(
    () => mergeCatalogProperties(remoteProperties),
    [remoteProperties],
  );

  const value: FirebaseContextValue = {
    authReady,
    user,
    isAdmin,
    canClaimPrimaryAdmin,
    profile,
    savedIds,
    savedProperties,
    myVisits,
    siteSettings,
    publicProperties: merged.publicVisible,
    allManagedProperties: merged.allManaged,
    cloudSyncedCount: remoteProperties.length,
    loadingCatalog,
    authBusy,
    signInWithGoogle,
    signOutUser,
    refreshPublicData,
    refreshUserSessionData,
    toggleSaveProperty,
    updateMyPhone,
    submitVisitRequest,
    cancelMyVisitRequest,
    savePropertyListing,
    togglePropertyFeatured,
    archiveOrDeleteProperty,
    claimPrimaryAdmin,
    saveSiteSettings,
    fetchAllVisitRequestsAdmin,
    updateVisitRequestAdmin,
    fetchTeamAdmins,
    addTeamAdmin,
    removeTeamAdmin,
  };

  return (
    <FirebaseContext.Provider value={value}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
