import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  Check,
  ExternalLink,
  Film,
  Globe,
  ImagePlus,
  LogOut,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {getFriendlyErrorMessage} from '../lib/firebase';
import {
  ALLOWED_PROPERTY_IMAGES,
  DEFAULT_SITE_SETTINGS,
  slugifyTitle,
  type AdminRoleRecord,
  type ListingStatus,
  type ManagedProperty,
  type PropertyFormInput,
  type SiteSettings,
  type VisitRequestRecord,
  type VisitStatus,
} from '../lib/firestorePayload';
import {
  deleteUploadedMediaFile,
  uploadPropertyMediaFile,
} from '../lib/mediaUpload';
import {
  LOCALITIES,
  TYPE_LABELS,
  buildWhatsappGeneralUrl,
  formatArea,
  formatCompactRupees,
  formatIndianCurrency,
  formatPrice,
  getLocalityMeta,
  getPropertyGallery,
  handlePropertyImageError,
  resolveMediaUrl,
  type AreaUnit,
  type PriceType,
  type PropertyPurpose,
  type PropertyType,
} from '../lib/properties';
import {parsePropertyVideo} from '../lib/videoEmbed';
import {useFirebase} from '../components/FirebaseContext';
import {PropertyVideoPlayer} from '../components/PropertyVideoPlayer';
import {Link, useRouter} from '../components/RouterLink';

type AdminTab = 'listings' | 'visits' | 'website' | 'team';

const EMPTY_PROPERTY_FORM: PropertyFormInput = {
  id: '',
  slug: '',
  title: '',
  locality: 'fairlands',
  street: '',
  type: 'house',
  purpose: 'sale',
  price: 4500000,
  priceType: 'total',
  area: 1200,
  areaMax: undefined,
  areaUnit: 'sq ft',
  bhk: 2,
  facing: 'East',
  dtcp: false,
  rera: false,
  featured: true,
  lifecycleStatus: 'active',
  image: 'house.jpg',
  galleryImages: [],
  videoUrl: '',
  locationUrl: '',
  description: '',
  highlights: ['Clear title deeds', 'Good road access'],
  listedOn: new Date().toISOString().slice(0, 10),
};

export function AdminPage() {
  const {navigate} = useRouter();
  const {
    authReady,
    authBusy,
    user,
    isAdmin,
    canClaimPrimaryAdmin,
    publicProperties,
    allManagedProperties,
    cloudSyncedCount,
    siteSettings,
    signInWithGoogle,
    signOutUser,
    claimPrimaryAdmin,
    savePropertyListing,
    togglePropertyFeatured,
    archiveOrDeleteProperty,
    saveSiteSettings,
    fetchAllVisitRequestsAdmin,
    updateVisitRequestAdmin,
    fetchTeamAdmins,
    addTeamAdmin,
    removeTeamAdmin,
  } = useFirebase();

  const [tab, setTab] = useState<AdminTab>('listings');
  const [authError, setAuthError] = useState('');
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Listings tab state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ListingStatus>(
    'all',
  );
  const [editingProperty, setEditingProperty] =
    useState<PropertyFormInput | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [priceOnRequest, setPriceOnRequest] = useState(false);
  const [highlightsDraft, setHighlightsDraft] = useState('');
  const [savingProperty, setSavingProperty] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [mediaError, setMediaError] = useState('');
  const [photoUrlDraft, setPhotoUrlDraft] = useState('');
  const [sessionUploads, setSessionUploads] = useState<string[]>([]);
  const [claimingAdmin, setClaimingAdmin] = useState(false);

  // Visits tab state
  const [visits, setVisits] = useState<VisitRequestRecord[]>([]);
  const [visitsLoaded, setVisitsLoaded] = useState(false);
  const [visitStatusFilter, setVisitStatusFilter] = useState<
    'all' | VisitStatus
  >('all');
  const [visitDrafts, setVisitDrafts] = useState<
    Record<string, {status: VisitStatus; note: string}>
  >({});

  // Website Settings tab state
  const [settingsForm, setSettingsForm] =
    useState<SiteSettings>(siteSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Team Admins tab state
  const [teamAdmins, setTeamAdmins] = useState<AdminRoleRecord[]>([]);
  const [teamLoaded, setTeamLoaded] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  useEffect(() => {
    setSettingsForm(siteSettings);
  }, [siteSettings]);

  const loadVisits = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const list = await fetchAllVisitRequestsAdmin();
      setVisits(list);
      const drafts: Record<string, {status: VisitStatus; note: string}> = {};
      for (const v of list) {
        drafts[v.id] = {status: v.status, note: v.adminNote};
      }
      setVisitDrafts(drafts);
      setVisitsLoaded(true);
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(
          err,
          'Unable to load site visit requests.',
        ),
      });
    }
  }, [fetchAllVisitRequestsAdmin, isAdmin]);

  const loadTeam = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const list = await fetchTeamAdmins();
      setTeamAdmins(list);
      setTeamLoaded(true);
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Unable to load team admins.'),
      });
    }
  }, [fetchTeamAdmins, isAdmin]);

  useEffect(() => {
    if (isAdmin && tab === 'visits' && !visitsLoaded) {
      void loadVisits();
    }
    if (isAdmin && tab === 'team' && !teamLoaded) {
      void loadTeam();
    }
  }, [isAdmin, loadTeam, loadVisits, tab, teamLoaded, visitsLoaded]);

  const filteredListings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allManagedProperties.filter((p) => {
      if (statusFilter !== 'all' && p.lifecycleStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return `${p.id} ${p.title} ${p.locality} ${p.street}`
        .toLowerCase()
        .includes(q);
    });
  }, [allManagedProperties, searchTerm, statusFilter]);

  const filteredVisits = useMemo(() => {
    if (visitStatusFilter === 'all') return visits;
    return visits.filter((v) => v.status === visitStatusFilter);
  }, [visitStatusFilter, visits]);

  const resetMediaModalState = () => {
    setUploadingPhotos(false);
    setPhotoProgress(0);
    setUploadingVideo(false);
    setVideoProgress(0);
    setMediaError('');
    setPhotoUrlDraft('');
    setSessionUploads([]);
  };

  const closePropertyModal = () => {
    setEditingProperty(null);
    resetMediaModalState();
  };

  const openCreateModal = () => {
    const nextCode = `FP-${24100 + Math.floor(Math.random() * 899)}`;
    setEditingProperty({
      ...EMPTY_PROPERTY_FORM,
      id: nextCode,
      slug: `salem-property-${nextCode.toLowerCase()}`,
      listedOn: new Date().toISOString().slice(0, 10),
    });
    setPriceOnRequest(false);
    setHighlightsDraft('Clear title deeds\nGood road access');
    setIsCreatingNew(true);
    setBanner(null);
    resetMediaModalState();
  };

  const openEditModal = (prop: ManagedProperty) => {
    setEditingProperty({
      id: prop.id,
      slug: prop.slug,
      title: prop.title,
      locality: prop.locality,
      street: prop.street,
      type: prop.type,
      purpose: prop.purpose,
      price: prop.price,
      priceType: prop.priceType ?? 'total',
      area: prop.area,
      areaMax: prop.areaMax,
      areaUnit: prop.areaUnit,
      bhk: prop.bhk,
      facing: prop.facing ?? '',
      dtcp: Boolean(prop.dtcp),
      rera: Boolean(prop.rera),
      featured: Boolean(prop.featured),
      lifecycleStatus: prop.lifecycleStatus,
      image: prop.image,
      galleryImages: prop.galleryImages ?? [],
      videoUrl: prop.videoUrl ?? '',
      locationUrl: prop.locationUrl ?? '',
      description: prop.description,
      highlights: prop.highlights,
      listedOn: prop.listedOn,
    });
    setPriceOnRequest(prop.price === null);
    setHighlightsDraft(prop.highlights.join('\n'));
    setIsCreatingNew(false);
    setBanner(null);
    resetMediaModalState();
  };

  const handlePhotoFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length || !editingProperty) return;

    const existingGallery = getPropertyGallery(editingProperty);
    const remainingSlots = Math.max(0, 10 - existingGallery.length);
    if (remainingSlots === 0) {
      setMediaError('Maximum of 10 photos per property reached.');
      return;
    }

    const queue = files.slice(0, remainingSlots);
    setMediaError('');
    setUploadingPhotos(true);
    setPhotoProgress(0);

    try {
      const uploadedUrls: string[] = [];
      for (let idx = 0; idx < queue.length; idx++) {
        const res = await uploadPropertyMediaFile(queue[idx], 'image', (pct) => {
          const combined = Math.round(((idx + pct / 100) / queue.length) * 100);
          setPhotoProgress(combined);
        });
        uploadedUrls.push(res.url);
      }

      setSessionUploads((prev) => [...prev, ...uploadedUrls]);
      setEditingProperty((prev) => {
        if (!prev) return prev;
        const isDefaultAsset = ALLOWED_PROPERTY_IMAGES.includes(
          prev.image as (typeof ALLOWED_PROPERTY_IMAGES)[number],
        );
        const currentGallery = (prev.galleryImages ?? []).filter(Boolean);
        const baseGallery =
          currentGallery.length > 0
            ? currentGallery
            : !isDefaultAsset && prev.image
              ? [prev.image]
              : [];
        const mergedGallery = Array.from(
          new Set([...baseGallery, ...uploadedUrls]),
        ).slice(0, 10);
        const nextCover = isDefaultAsset ? uploadedUrls[0] : prev.image;

        return {
          ...prev,
          image: nextCover || uploadedUrls[0],
          galleryImages: mergedGallery,
        };
      });
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Unable to upload image.',
      );
    } finally {
      setUploadingPhotos(false);
      setPhotoProgress(0);
    }
  };

  const handleSetCoverPhoto = (photo: string) => {
    setEditingProperty((prev) => {
      if (!prev) return prev;
      const gallery = Array.from(
        new Set([photo, ...(prev.galleryImages ?? []), prev.image].filter(Boolean)),
      ).slice(0, 10);
      return {
        ...prev,
        image: photo,
        galleryImages: gallery,
      };
    });
  };

  const handleRemovePhoto = (photo: string) => {
    if (sessionUploads.includes(photo)) {
      void deleteUploadedMediaFile(photo);
      setSessionUploads((prev) => prev.filter((u) => u !== photo));
    }
    setEditingProperty((prev) => {
      if (!prev) return prev;
      const remaining = (prev.galleryImages ?? []).filter(
        (img) => img !== photo,
      );
      const nextCover =
        prev.image === photo
          ? remaining[0] || EMPTY_PROPERTY_FORM.image
          : prev.image;
      return {
        ...prev,
        image: nextCover,
        galleryImages: remaining,
      };
    });
  };

  const handleAddPhotoUrl = () => {
    if (!editingProperty) return;
    const url = photoUrlDraft.trim();
    if (!/^https?:\/\/.+/.test(url) || url.length > 320) {
      setMediaError('Enter a valid https:// or http:// image URL (max 320 characters).');
      return;
    }
    const existingGallery = getPropertyGallery(editingProperty);
    if (existingGallery.length >= 10) {
      setMediaError('Maximum of 10 photos per property reached.');
      return;
    }
    setMediaError('');
    setEditingProperty((prev) => {
      if (!prev) return prev;
      const isDefaultAsset = ALLOWED_PROPERTY_IMAGES.includes(
        prev.image as (typeof ALLOWED_PROPERTY_IMAGES)[number],
      );
      const currentGallery = (prev.galleryImages ?? []).filter(Boolean);
      const baseGallery =
        currentGallery.length > 0
          ? currentGallery
          : !isDefaultAsset && prev.image
            ? [prev.image]
            : [];
      const mergedGallery = Array.from(new Set([...baseGallery, url])).slice(
        0,
        10,
      );
      return {
        ...prev,
        image: isDefaultAsset ? url : prev.image,
        galleryImages: mergedGallery,
      };
    });
    setPhotoUrlDraft('');
  };

  const handleVideoFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingProperty) return;

    setMediaError('');
    setUploadingVideo(true);
    setVideoProgress(0);
    try {
      const res = await uploadPropertyMediaFile(file, 'video', setVideoProgress);
      if (
        editingProperty.videoUrl &&
        sessionUploads.includes(editingProperty.videoUrl)
      ) {
        void deleteUploadedMediaFile(editingProperty.videoUrl);
      }
      setSessionUploads((prev) => [...prev, res.url]);
      setEditingProperty((prev) =>
        prev ? {...prev, videoUrl: res.url} : prev,
      );
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Unable to upload video.',
      );
    } finally {
      setUploadingVideo(false);
      setVideoProgress(0);
    }
  };

  const handleRemoveVideo = () => {
    if (!editingProperty?.videoUrl) return;
    const target = editingProperty.videoUrl;
    if (sessionUploads.includes(target)) {
      void deleteUploadedMediaFile(target);
      setSessionUploads((prev) => prev.filter((u) => u !== target));
    }
    setEditingProperty((prev) => (prev ? {...prev, videoUrl: ''} : prev));
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProperty) return;
    if (uploadingPhotos || uploadingVideo) {
      setMediaError('Please wait for the media upload to finish.');
      return;
    }
    setSavingProperty(true);
    setBanner(null);
    setMediaError('');
    try {
      const highlights = highlightsDraft
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const cleanAreaMax =
        editingProperty.type === 'plot' &&
        editingProperty.areaMax !== undefined &&
        editingProperty.areaMax !== null &&
        !Number.isNaN(editingProperty.areaMax)
          ? Number(editingProperty.areaMax)
          : null;
      let finalVideoUrl = (editingProperty.videoUrl ?? '').trim();
      const parsedVideo = parsePropertyVideo(finalVideoUrl);
      if (parsedVideo?.needsResolution) {
        try {
          const resolveResp = await fetch(
            `/api/video/resolve?url=${encodeURIComponent(finalVideoUrl)}`,
            {signal: AbortSignal.timeout(4500)},
          );
          if (resolveResp.ok) {
            const resolvedData = (await resolveResp.json()) as {
              resolvedUrl?: string;
            };
            const candidate = (resolvedData.resolvedUrl ?? '').trim();
            if (
              candidate &&
              candidate.length <= 320 &&
              /^https?:\/\//i.test(candidate) &&
              parsePropertyVideo(candidate)?.embedUrl
            ) {
              finalVideoUrl = candidate;
            }
          }
        } catch {
          // Keep original share URL; PropertyVideoPlayer also resolves client-side
        }
      }

      const nextPayload: PropertyFormInput = {
        ...editingProperty,
        areaMax: cleanAreaMax,
        price: priceOnRequest ? null : Number(editingProperty.price ?? 0),
        priceType:
          editingProperty.purpose !== 'rent' &&
          editingProperty.priceType === 'per_sqft'
            ? 'per_sqft'
            : 'total',
        slug:
          editingProperty.slug.trim() ||
          slugifyTitle(editingProperty.title, editingProperty.id),
        highlights,
        galleryImages: Array.from(
          new Set(
            [
              editingProperty.image,
              ...(editingProperty.galleryImages ?? []),
            ].filter(Boolean),
          ),
        ).slice(0, 10),
        videoUrl: finalVideoUrl,
        locationUrl: (editingProperty.locationUrl ?? '').trim(),
      };
      await savePropertyListing(nextPayload);
      closePropertyModal();
      setBanner({
        type: 'success',
        text: `Listing ${nextPayload.id} saved and published.`,
      });
    } catch (err) {
      setMediaError(getFriendlyErrorMessage(err, 'Failed to save listing.'));
    } finally {
      setSavingProperty(false);
    }
  };

  const handleClaimPrimaryAdmin = async () => {
    setAuthError('');
    setClaimingAdmin(true);
    try {
      await claimPrimaryAdmin();
      setBanner({
        type: 'success',
        text: 'Primary admin access activated for this Google account.',
      });
    } catch (err) {
      setAuthError(
        getFriendlyErrorMessage(err, 'Could not activate primary admin access.'),
      );
    } finally {
      setClaimingAdmin(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setBanner(null);
    try {
      await saveSiteSettings(settingsForm);
      setBanner({
        type: 'success',
        text: 'Website content & contact settings updated across the live site.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(
          err,
          'Failed to update website settings.',
        ),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveVisitUpdate = async (requestId: string) => {
    const draft = visitDrafts[requestId];
    if (!draft) return;
    setBanner(null);
    try {
      await updateVisitRequestAdmin(requestId, draft.status, draft.note);
      setVisits((prev) =>
        prev.map((v) =>
          v.id === requestId
            ? {...v, status: draft.status, adminNote: draft.note}
            : v,
        ),
      );
      setBanner({
        type: 'success',
        text: `Site visit ${requestId} updated (${draft.status}).`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Failed to update visit status.'),
      });
    }
  };

  const handleAddTeamAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      await addTeamAdmin({
        uid: newAdminUid,
        email: newAdminEmail,
        displayName: newAdminName,
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      await loadTeam();
      setBanner({
        type: 'success',
        text: 'Team admin access granted.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not grant admin access.'),
      });
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        getFriendlyErrorMessage(err, 'Google sign-in could not be completed.'),
      );
    }
  };

  const handleAdminSignOut = async () => {
    setBanner(null);
    try {
      await signOutUser();
      navigate('/');
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not sign out.'),
      });
    }
  };

  const handleToggleFeatured = async (prop: ManagedProperty) => {
    setBanner(null);
    try {
      await togglePropertyFeatured(prop);
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(
          err,
          'Could not update featured status.',
        ),
      });
    }
  };

  const handleArchiveOrDelete = async (prop: ManagedProperty) => {
    setBanner(null);
    try {
      await archiveOrDeleteProperty(prop, prop.lifecycleStatus === 'archived');
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not update listing status.'),
      });
    }
  };

  const handleRemoveTeamAdmin = async (uid: string, email: string) => {
    setBanner(null);
    try {
      await removeTeamAdmin(uid);
      await loadTeam();
      setBanner({
        type: 'success',
        text: `Removed admin access for ${email}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not revoke admin access.'),
      });
    }
  };

  if (!authReady) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-cream px-4">
        <div className="rounded-3xl bg-card px-8 py-6 text-sm font-medium text-forest ring-1 ring-border">
          Verifying admin credentials...
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-cream px-4 py-16">
        <div className="max-w-md rounded-[2rem] bg-card p-8 text-center ring-1 ring-border">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-sage text-forest">
            <ShieldCheck className="size-7" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-semibold text-forest">
            Admin sign-in required
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with your verified Google admin account to manage 45
            Properties Salem listings, enquiries, and site settings.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleAdminGoogleSignIn()}
              className="rounded-full bg-forest px-6 py-3 text-sm font-semibold text-cream hover:bg-leaf disabled:opacity-60"
            >
              {authBusy ? 'Signing in...' : 'Continue with Google'}
            </button>
            {authError && (
              <p
                role="alert"
                className="rounded-xl bg-destructive/10 px-4 py-2 text-xs font-medium text-destructive"
              >
                {authError}
              </p>
            )}
            <Link
              to="/"
              className="text-sm font-semibold text-leaf hover:text-forest"
            >
              Back to public website
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-cream px-4 py-16">
        <div className="max-w-lg rounded-[2rem] bg-card p-8 ring-1 ring-border">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-leaf">
            {canClaimPrimaryAdmin ? 'Admin setup' : 'Access restricted'}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-forest">
            {canClaimPrimaryAdmin
              ? 'Activate new admin account'
              : 'Admin permissions required'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {canClaimPrimaryAdmin ? (
              <>
                You are signed in as <strong>{user.email}</strong>. No primary
                admin account is registered yet — activate this Google account to
                manage listings, site visits, website settings, and team admins.
              </>
            ) : (
              <>
                You are signed in as <strong>{user.email}</strong>, which is a
                standard member account. Only authorized team admins can open the
                Admin Management Console. Share your UID below with an existing
                admin or switch to an admin Google account.
              </>
            )}
          </p>
          <p className="mt-3 rounded-xl bg-sage/60 px-4 py-2.5 font-mono text-xs text-forest">
            Your UID: {user.uid}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {canClaimPrimaryAdmin && (
              <button
                type="button"
                disabled={claimingAdmin}
                onClick={() => void handleClaimPrimaryAdmin()}
                className="rounded-full bg-sprout px-5 py-2.5 text-sm font-semibold text-forestdeep hover:bg-sproutlight disabled:opacity-60"
              >
                {claimingAdmin ? 'Activating...' : 'Activate Admin Access'}
              </button>
            )}
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleAdminGoogleSignIn()}
              className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream hover:bg-leaf disabled:opacity-60"
            >
              Switch Google account
            </button>
            <Link
              to="/login"
              className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-ink hover:bg-sage"
            >
              My Account
            </Link>
            <Link
              to="/"
              className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-ink hover:bg-sage"
            >
              Back to site
            </Link>
          </div>
          {authError && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-destructive/10 px-4 py-2 text-xs font-medium text-destructive"
            >
              {authError}
            </p>
          )}
        </div>
      </main>
    );
  }

  const featuredCount = publicProperties.filter((p) => p.featured).length;
  const newVisitsCount = visits.filter((v) => v.status === 'new').length;

  return (
    <div className="min-h-svh bg-cream text-ink">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-forest text-cream">
        <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-xs font-semibold text-cream hover:bg-cream/20"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              View live site
            </Link>
            <div>
              <p className="font-display text-lg font-semibold leading-none sm:text-xl">
                45 Properties · Admin Console
              </p>
              <p className="mt-1 text-xs text-cream/70">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleAdminSignOut()}
              className="inline-flex items-center gap-1.5 rounded-full border border-cream/25 px-4 py-2 text-xs font-semibold text-cream hover:bg-cream/10"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-content px-4 py-8 sm:px-6">
        {/* KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live public listings
            </p>
            <p className="mt-2 font-display text-3xl font-semibold text-forest tabular-nums">
              {publicProperties.length}
            </p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Handpicked featured
            </p>
            <p className="mt-2 font-display text-3xl font-semibold text-forest tabular-nums">
              {featuredCount}
            </p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Cloud-saved listings
            </p>
            <p className="mt-2 font-display text-3xl font-semibold text-forest tabular-nums">
              {cloudSyncedCount}
            </p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              New site visits
            </p>
            <p className="mt-2 font-display text-3xl font-semibold text-forest tabular-nums">
              {visitsLoaded ? newVisitsCount : '—'}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className="mt-8 flex flex-wrap gap-2 border-b border-border pb-4"
          role="tablist"
          aria-label="Admin sections"
        >
          {(
            [
              {id: 'listings', label: 'Properties & Listings', icon: Plus},
              {id: 'visits', label: 'Site Visits', icon: CalendarClock},
              {id: 'website', label: 'Website Content & Contact', icon: Globe},
              {id: 'team', label: 'Team Admins', icon: Users},
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setBanner(null);
                }}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-forest text-cream'
                    : 'bg-card text-ink ring-1 ring-border hover:bg-sage'
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        {banner && (
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`mt-6 flex items-center justify-between gap-4 rounded-2xl px-5 py-3.5 text-sm font-medium ${
              banner.type === 'error'
                ? 'bg-destructive/10 text-destructive'
                : 'bg-sage text-forest'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setBanner(null)}
              className="rounded-full p-1 hover:bg-black/5"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* TAB 1: LISTINGS MANAGER */}
        {tab === 'listings' && (
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search FP ID, title, locality..."
                  className="h-11 w-64 rounded-xl border border-input bg-card px-3.5 text-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                />
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | ListingStatus)
                  }
                  className="h-11 rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="sold">Sold</option>
                  <option value="rented">Rented</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream hover:bg-leaf"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add new property
              </button>
            </div>

            <div className="mt-6 overflow-x-auto rounded-3xl bg-card ring-1 ring-border">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-border bg-sage/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5">Property</th>
                    <th className="px-4 py-3.5">Locality</th>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5">Price</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Featured</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredListings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-12 text-center text-sm text-muted-foreground"
                      >
                        {allManagedProperties.length === 0
                          ? 'No properties listed yet. Click “Add new property” to publish your first Salem listing.'
                          : 'No listings match your search or status filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredListings.map((prop) => {
                      const photoCount = getPropertyGallery(prop).length;
                      return (
                        <tr key={prop.id} className="hover:bg-sage/20">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <img
                                key={prop.image}
                                src={resolveMediaUrl(prop.image)}
                                alt=""
                                onError={(e) =>
                                  handlePropertyImageError(
                                    e.currentTarget,
                                    prop.type,
                                  )
                                }
                                className="size-12 shrink-0 rounded-xl object-cover ring-1 ring-border"
                              />
                              <div className="min-w-0">
                                <span className="font-mono text-[11px] font-medium text-leaf">
                                  {prop.id}
                                  {photoCount > 1 ? ` · ${photoCount} photos` : ''}
                                  {prop.videoUrl
                                    ? ` · ${parsePropertyVideo(prop.videoUrl)?.platformLabel ?? 'Video'}`
                                    : ''}
                                  {prop.locationUrl ? ' · Map pin' : ''}
                                </span>
                            <p className="max-w-xs truncate font-semibold text-forest">
                              {prop.title}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-ink/80">
                        {getLocalityMeta(prop.locality).name}
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-medium text-forest">
                          {TYPE_LABELS[prop.type]} ·{' '}
                          {prop.purpose === 'rent' ? 'Rent' : 'Sale'}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-semibold text-forest tabular-nums">
                        <div>
                          {formatPrice(
                            prop.price,
                            prop.purpose,
                            prop.priceType,
                          )}
                        </div>
                        <div className="mt-0.5 text-xs font-normal text-muted-foreground">
                          {formatArea(prop.area, prop.areaUnit, prop.areaMax)}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            prop.lifecycleStatus === 'active'
                              ? 'bg-sprout/40 text-forestdeep'
                              : prop.lifecycleStatus === 'archived'
                                ? 'bg-muted text-muted-foreground'
                                : 'bg-forest text-cream'
                          }`}
                        >
                          {prop.lifecycleStatus}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => void handleToggleFeatured(prop)}
                          aria-label={`Toggle featured for ${prop.title}`}
                          className={`inline-flex size-8 items-center justify-center rounded-full ring-1 transition ${
                            prop.featured
                              ? 'bg-sprout text-forestdeep ring-leaf'
                              : 'bg-card text-muted-foreground ring-border hover:bg-sage'
                          }`}
                        >
                          <Star
                            className="size-4"
                            fill={prop.featured ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(prop)}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-forest hover:bg-sage"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleArchiveOrDelete(prop)}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-ink/75 hover:bg-muted hover:text-destructive"
                          >
                            {prop.lifecycleStatus === 'archived' ? (
                              <>
                                <Trash2
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                Delete
                              </>
                            ) : (
                              <>
                                <Archive
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                Archive
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 2: SITE VISITS */}
        {tab === 'visits' && (
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {(
                  ['all', 'new', 'scheduled', 'completed', 'cancelled'] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setVisitStatusFilter(st)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
                      visitStatusFilter === st
                        ? 'bg-forest text-cream'
                        : 'bg-card text-ink ring-1 ring-border hover:bg-sage'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadVisits()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-forest hover:bg-sage"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Refresh
              </button>
            </div>

            {filteredVisits.length === 0 ? (
              <div className="mt-6 rounded-3xl bg-card p-10 text-center text-sm text-muted-foreground ring-1 ring-border">
                No site visit requests match this status yet.
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {filteredVisits.map((visit) => {
                  const draft = visitDrafts[visit.id] ?? {
                    status: visit.status,
                    note: visit.adminNote,
                  };
                  return (
                    <div
                      key={visit.id}
                      className="rounded-3xl bg-card p-6 ring-1 ring-border"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <span className="font-mono text-xs text-leaf">
                            {visit.id}
                          </span>
                          <h3 className="mt-1 font-display text-2xl font-semibold text-forest">
                            {visit.name} · {visit.interest}
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            Mobile: <strong>{visit.phone}</strong> · Preferred:{' '}
                            {visit.preferredDate || 'Flexible'} · Language:{' '}
                            {visit.language}
                          </p>
                        </div>

                        <a
                          href={buildWhatsappGeneralUrl(
                            `Vanakkam ${visit.name}, regarding your 45 Properties Salem site visit enquiry (${visit.interest}).`,
                            siteSettings.whatsappNumber,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-sprout px-4 py-2 text-xs font-semibold text-forestdeep hover:bg-sproutlight"
                        >
                          <MessageCircle
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          Reply on WhatsApp
                        </a>
                      </div>

                      <div className="mt-5 grid gap-3 sm:grid-cols-[180px_1fr_auto]">
                        <select
                          aria-label={`Status for ${visit.name}`}
                          value={draft.status}
                          onChange={(e) =>
                            setVisitDrafts((prev) => ({
                              ...prev,
                              [visit.id]: {
                                ...draft,
                                status: e.target.value as VisitStatus,
                              },
                            }))
                          }
                          className="h-11 rounded-xl border border-input bg-card px-3 text-sm font-medium capitalize"
                        >
                          <option value="new">New</option>
                          <option value="scheduled">Scheduled</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>

                        <input
                          type="text"
                          maxLength={300}
                          value={draft.note}
                          onChange={(e) =>
                            setVisitDrafts((prev) => ({
                              ...prev,
                              [visit.id]: {...draft, note: e.target.value},
                            }))
                          }
                          placeholder="Internal note or scheduled pickup details (visible to member)..."
                          className="h-11 rounded-xl border border-input bg-card px-3.5 text-sm"
                        />

                        <button
                          type="button"
                          onClick={() => void handleSaveVisitUpdate(visit.id)}
                          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-forest px-5 text-sm font-semibold text-cream hover:bg-leaf"
                        >
                          <Check className="size-4" aria-hidden="true" />
                          Update
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: WEBSITE CONTENT & CONTACT */}
        {tab === 'website' && (
          <section className="mt-8">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-forest">
                    Website Content & Contact
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Changes save immediately and update the live homepage,
                    spotlight banner, header, and footer.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsForm(DEFAULT_SITE_SETTINGS)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold text-ink hover:bg-sage"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Load defaults
                </button>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-medium sm:col-span-2">
                  Top Announcement Banner (optional)
                  <input
                    type="text"
                    maxLength={160}
                    value={settingsForm.announcementBanner}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        announcementBanner: e.target.value,
                      }))
                    }
                    placeholder="e.g. Weekend DTCP Plot Camp at Omalur — Free pickup from Five Roads"
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Hero Eyebrow
                  <input
                    type="text"
                    maxLength={60}
                    required
                    value={settingsForm.heroEyebrow}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        heroEyebrow: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Tamil Tagline
                  <input
                    type="text"
                    maxLength={100}
                    required
                    value={settingsForm.heroTamilTagline}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        heroTamilTagline: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 font-tamil text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Hero Headline Prefix
                  <input
                    type="text"
                    maxLength={80}
                    required
                    value={settingsForm.heroHeadlinePrefix}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        heroHeadlinePrefix: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Hero Headline Emphasis (italic)
                  <input
                    type="text"
                    maxLength={40}
                    required
                    value={settingsForm.heroHeadlineEmphasis}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        heroHeadlineEmphasis: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium sm:col-span-2">
                  Hero Subtitle Description
                  <textarea
                    rows={3}
                    maxLength={320}
                    required
                    value={settingsForm.heroDescription}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        heroDescription: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-input bg-card p-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Project Spotlight Title (optional)
                  <input
                    type="text"
                    maxLength={100}
                    value={settingsForm.spotlightTitle}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        spotlightTitle: e.target.value,
                      }))
                    }
                    placeholder="Defaults to featured listing title"
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Spotlight Price Label (optional)
                  <input
                    type="text"
                    maxLength={60}
                    value={settingsForm.spotlightPriceLabel}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        spotlightPriceLabel: e.target.value,
                      }))
                    }
                    placeholder="Defaults to featured listing price"
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium sm:col-span-2">
                  Project Spotlight Description (optional)
                  <textarea
                    rows={3}
                    maxLength={360}
                    value={settingsForm.spotlightDescription}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        spotlightDescription: e.target.value,
                      }))
                    }
                    placeholder="Leave blank to show the featured property description, or enter 10+ characters."
                    className="mt-1.5 w-full rounded-xl border border-input bg-card p-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Office Phone (Display)
                  <input
                    type="text"
                    maxLength={24}
                    required
                    value={settingsForm.phoneDisplay}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        phoneDisplay: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Phone Link (tel: digits)
                  <input
                    type="text"
                    maxLength={24}
                    required
                    value={settingsForm.phoneTel}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        phoneTel: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 font-mono text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  WhatsApp Number (Country code + digits, no +)
                  <input
                    type="text"
                    maxLength={20}
                    required
                    value={settingsForm.whatsappNumber}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        whatsappNumber: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 font-mono text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Office Hours
                  <input
                    type="text"
                    maxLength={60}
                    required
                    value={settingsForm.officeHours}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        officeHours: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium sm:col-span-2">
                  Office Location Address
                  <input
                    type="text"
                    maxLength={120}
                    required
                    value={settingsForm.officeAddress}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        officeAddress: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>
              </div>

              <div className="mt-7 flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-full bg-forest px-7 py-3 text-sm font-semibold text-cream hover:bg-leaf disabled:opacity-60"
                >
                  <Check className="size-4" aria-hidden="true" />
                  {savingSettings ? 'Saving changes...' : 'Publish website updates'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 4: TEAM ADMINS */}
        {tab === 'team' && (
          <section className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div className="rounded-3xl bg-card p-6 ring-1 ring-border">
              <h2 className="font-display text-2xl font-semibold text-forest">
                Authorized admins
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Verified admins can add/edit properties, manage site visit
                enquiries, and update website content.
              </p>

              <ul className="mt-5 divide-y divide-border">
                {teamAdmins.length === 0 ? (
                  <li className="py-6 text-center text-sm text-muted-foreground">
                    No admin records found yet.
                  </li>
                ) : (
                  teamAdmins.map((admin) => {
                    const isSelf = admin.uid === user.uid;
                    const canRevoke = teamAdmins.length > 1;
                    return (
                      <li
                        key={admin.uid}
                        className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-forest">
                              {admin.displayName} ({admin.email})
                            </p>
                            {isSelf && (
                              <span className="rounded-full bg-sprout px-2.5 py-0.5 text-[11px] font-semibold text-forestdeep">
                                Current session
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-muted-foreground">
                            UID: {admin.uid}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!canRevoke}
                          title={
                            canRevoke
                              ? `Revoke admin access for ${admin.email}`
                              : 'Add another admin before revoking the last remaining admin account'
                          }
                          onClick={() =>
                            void handleRemoveTeamAdmin(admin.uid, admin.email)
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          Revoke
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>

            <form
              onSubmit={handleAddTeamAdmin}
              className="h-fit rounded-3xl bg-card p-6 ring-1 ring-border"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="size-5 text-leaf" aria-hidden="true" />
                <h3 className="font-display text-xl font-semibold text-forest">
                  Grant teammate access
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Have your teammate sign in at /login first, copy their UID,
                and add them here.
              </p>

              <div className="mt-5 space-y-4">
                <label className="block text-sm font-medium">
                  Firebase UID
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Paste teammate's UID"
                    className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 font-mono text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Google Email
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="colleague@gmail.com"
                    className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Display Name
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Karthik S"
                    className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full rounded-full bg-forest px-5 py-3 text-sm font-semibold text-cream hover:bg-leaf"
                >
                  Grant admin access
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      {/* ADD / EDIT PROPERTY MODAL */}
      {editingProperty && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-forestdeep/60 p-4 backdrop-blur-xs sm:py-10"
          role="dialog"
          aria-modal="true"
          aria-label={
            isCreatingNew ? 'Add new property listing' : 'Edit property listing'
          }
        >
          <form
            onSubmit={handleSaveProperty}
            className="w-full max-w-2xl rounded-[2rem] bg-cream p-6 shadow-2xl ring-1 ring-border sm:p-8"
          >
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <h2 className="font-display text-2xl font-semibold text-forest">
                {isCreatingNew
                  ? 'Add new property'
                  : `Edit ${editingProperty.id}`}
              </h2>
              <button
                type="button"
                aria-label="Close editor"
                onClick={closePropertyModal}
                className="flex size-9 items-center justify-center rounded-full ring-1 ring-border hover:bg-sage"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium sm:col-span-2">
                Listing title
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={140}
                  value={editingProperty.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setEditingProperty((p) =>
                      p
                        ? {
                            ...p,
                            title: nextTitle,
                            slug: isCreatingNew
                              ? slugifyTitle(nextTitle, p.id)
                              : p.slug,
                          }
                        : p,
                    );
                  }}
                  placeholder="e.g. 3 BHK independent villa in Fairlands"
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                />
              </label>

              <label className="block text-sm font-medium">
                Listing Code (ID)
                <input
                  type="text"
                  required
                  disabled={!isCreatingNew}
                  value={editingProperty.id}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, id: e.target.value} : p,
                    )
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 font-mono text-sm disabled:opacity-60"
                />
              </label>

              <label className="block text-sm font-medium">
                URL Slug
                <input
                  type="text"
                  required
                  value={editingProperty.slug}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, slug: e.target.value.toLowerCase()} : p,
                    )
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 font-mono text-sm"
                />
              </label>

              <label className="block text-sm font-medium">
                Purpose
                <select
                  value={editingProperty.purpose}
                  onChange={(e) => {
                    const nextPurpose = e.target.value as PropertyPurpose;
                    setEditingProperty((p) =>
                      p
                        ? {
                            ...p,
                            purpose: nextPurpose,
                            priceType:
                              nextPurpose === 'rent' ? 'total' : p.priceType,
                          }
                        : p,
                    );
                  }}
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="sale">For sale</option>
                  <option value="rent">For rent</option>
                </select>
              </label>

              <label className="block text-sm font-medium">
                Property type
                <select
                  value={editingProperty.type}
                  onChange={(e) => {
                    const nextType = e.target.value as PropertyType;
                    setEditingProperty((p) =>
                      p
                        ? {
                            ...p,
                            type: nextType,
                            areaMax: nextType === 'plot' ? p.areaMax : undefined,
                            priceType:
                              isCreatingNew && nextType === 'plot'
                                ? 'per_sqft'
                                : p.priceType,
                          }
                        : p,
                    );
                  }}
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="house">Independent house</option>
                  <option value="apartment">Apartment</option>
                  <option value="plot">Plot</option>
                  <option value="farm">Farm land</option>
                  <option value="commercial">Commercial</option>
                </select>
              </label>

              <label className="block text-sm font-medium">
                Locality
                <select
                  value={editingProperty.locality}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, locality: e.target.value} : p,
                    )
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {LOCALITIES.map((loc) => (
                    <option key={loc.slug} value={loc.slug}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Street / Landmark
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={editingProperty.street}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, street: e.target.value} : p,
                    )
                  }
                  placeholder="e.g. Sarada College Road"
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                />
              </label>

              <div className="sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="prop-price" className="text-sm font-medium">
                    {editingProperty.purpose === 'rent'
                      ? 'Monthly rent (INR)'
                      : (editingProperty.priceType ?? 'total') === 'per_sqft'
                        ? 'Price per sq ft (INR)'
                        : 'Total price (INR)'}
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {editingProperty.purpose !== 'rent' && (
                      <div
                        role="group"
                        aria-label="Price mode"
                        className="inline-flex rounded-full bg-sage p-0.5 ring-1 ring-border"
                      >
                        {(
                          [
                            {id: 'per_sqft', label: 'Per sq ft'},
                            {id: 'total', label: 'Total price'},
                          ] as const
                        ).map((mode) => {
                          const active =
                            (editingProperty.priceType ?? 'total') === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                setEditingProperty((p) =>
                                  p ? {...p, priceType: mode.id as PriceType} : p,
                                )
                              }
                              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                                active
                                  ? 'bg-forest text-cream'
                                  : 'text-forest/75 hover:text-forest'
                              }`}
                            >
                              {mode.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={priceOnRequest}
                        onChange={(e) => setPriceOnRequest(e.target.checked)}
                      />
                      Price on request
                    </label>
                  </div>
                </div>
                <input
                  id="prop-price"
                  type="number"
                  min={0}
                  disabled={priceOnRequest}
                  placeholder={
                    (editingProperty.priceType ?? 'total') === 'per_sqft'
                      ? 'e.g. 1800'
                      : 'e.g. 4500000'
                  }
                  value={priceOnRequest ? '' : (editingProperty.price ?? 0)}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, price: Number(e.target.value)} : p,
                    )
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm disabled:opacity-50"
                />
                {!priceOnRequest && (editingProperty.price ?? 0) > 0 && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {editingProperty.purpose === 'rent'
                      ? `Shows on site as ${formatIndianCurrency(editingProperty.price ?? 0)} / month`
                      : (editingProperty.priceType ?? 'total') === 'per_sqft'
                        ? `Shows on site as ${formatIndianCurrency(editingProperty.price ?? 0)} / sq ft${
                            editingProperty.area > 0 &&
                            editingProperty.areaUnit === 'sq ft'
                              ? editingProperty.areaMax &&
                                editingProperty.areaMax > editingProperty.area
                                ? ` · Est. total ${formatCompactRupees((editingProperty.price ?? 0) * editingProperty.area)} – ${formatCompactRupees((editingProperty.price ?? 0) * editingProperty.areaMax)}`
                                : ` · Est. total ${formatCompactRupees((editingProperty.price ?? 0) * editingProperty.area)}`
                              : ''
                          }`
                        : `Shows on site as ${formatCompactRupees(editingProperty.price ?? 0)}`}
                  </p>
                )}
              </div>

              {editingProperty.type === 'plot' ? (
                <div className="sm:col-span-2">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-sm font-medium">
                      Starting area
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        required
                        value={editingProperty.area}
                        onChange={(e) =>
                          setEditingProperty((p) =>
                            p ? {...p, area: Number(e.target.value)} : p,
                          )
                        }
                        className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                      />
                    </label>

                    <label className="block text-sm font-medium">
                      Max area (optional)
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        placeholder="e.g. 2400"
                        value={editingProperty.areaMax ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setEditingProperty((p) =>
                            p
                              ? {
                                  ...p,
                                  areaMax: raw === '' ? undefined : Number(raw),
                                }
                              : p,
                          );
                        }}
                        className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                      />
                    </label>

                    <label className="block text-sm font-medium">
                      Unit
                      <select
                        value={editingProperty.areaUnit}
                        onChange={(e) =>
                          setEditingProperty((p) =>
                            p
                              ? {...p, areaUnit: e.target.value as AreaUnit}
                              : p,
                          )
                        }
                        className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                      >
                        <option value="sq ft">sq ft</option>
                        <option value="acres">acres</option>
                      </select>
                    </label>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Enter both Starting area and Max area for plot layouts with varying sizes, or leave Max area empty for a single plot size.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-sm font-medium">
                    Area
                    <input
                      type="number"
                      step="any"
                      min={0.1}
                      required
                      value={editingProperty.area}
                      onChange={(e) =>
                        setEditingProperty((p) =>
                          p ? {...p, area: Number(e.target.value)} : p,
                        )
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Unit
                    <select
                      value={editingProperty.areaUnit}
                      onChange={(e) =>
                        setEditingProperty((p) =>
                          p
                            ? {...p, areaUnit: e.target.value as AreaUnit}
                            : p,
                        )
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                    >
                      <option value="sq ft">sq ft</option>
                      <option value="acres">acres</option>
                    </select>
                  </label>
                </div>
              )}

              <label className="block text-sm font-medium">
                BHK (optional)
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={editingProperty.bhk ?? ''}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p
                        ? {
                            ...p,
                            bhk: e.target.value
                              ? Number(e.target.value)
                              : undefined,
                          }
                        : p,
                    )
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                />
              </label>

              <label className="block text-sm font-medium">
                Facing
                <select
                  value={editingProperty.facing ?? ''}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, facing: e.target.value} : p,
                    )
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">Not specified</option>
                  <option value="East">East</option>
                  <option value="North">North</option>
                  <option value="West">West</option>
                  <option value="South">South</option>
                  <option value="North-East">North-East</option>
                </select>
              </label>

              <label className="block text-sm font-medium">
                Listing Status
                <select
                  value={editingProperty.lifecycleStatus}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p
                        ? {
                            ...p,
                            lifecycleStatus: e.target.value as ListingStatus,
                          }
                        : p,
                    )
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="active">Active (live on site)</option>
                  <option value="sold">Sold</option>
                  <option value="rented">Rented</option>
                  <option value="archived">Archived (hidden)</option>
                </select>
              </label>

              <div className="rounded-2xl border border-border bg-card p-4 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-forest">
                      <ImagePlus className="size-4 text-leaf" aria-hidden="true" />
                      Property Photos (upload from device)
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      JPG, PNG, WebP, or AVIF · up to 10 photos (10 MB each). Pick any photo as the cover.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-cream hover:bg-leaf">
                      <Upload className="size-3.5" aria-hidden="true" />
                      {uploadingPhotos
                        ? `Uploading (${photoProgress}%)`
                        : 'Upload photos'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        multiple
                        disabled={uploadingPhotos}
                        onChange={(e) => void handlePhotoFilesSelected(e)}
                        className="sr-only"
                      />
                    </label>
                    <select
                      aria-label="Fallback stock photo asset"
                      value={
                        ALLOWED_PROPERTY_IMAGES.includes(
                          editingProperty.image as (typeof ALLOWED_PROPERTY_IMAGES)[number],
                        )
                          ? editingProperty.image
                          : ''
                      }
                      onChange={(e) => {
                        if (!e.target.value) return;
                        setEditingProperty((p) =>
                          p ? {...p, image: e.target.value} : p,
                        );
                      }}
                      className="h-9 rounded-full border border-input bg-cream px-3 text-xs font-medium text-ink"
                    >
                      <option value="">Stock preset...</option>
                      {ALLOWED_PROPERTY_IMAGES.map((img) => (
                        <option key={img} value={img}>
                          {img}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {uploadingPhotos && (
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sage">
                    <div
                      className="h-full bg-leaf transition-all"
                      style={{width: `${photoProgress}%`}}
                    />
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {getPropertyGallery(editingProperty).map((img) => {
                    const isCover = img === editingProperty.image;
                    return (
                      <div
                        key={img}
                        className={`overflow-hidden rounded-xl border bg-cream ${
                          isCover ? 'border-forest ring-2 ring-forest/20' : 'border-border'
                        }`}
                      >
                        <div className="relative aspect-[4/3] bg-sage">
                          <img
                            src={resolveMediaUrl(img)}
                            alt=""
                            onError={(e) => handlePropertyImageError(e.currentTarget, editingProperty.type)}
                            className="h-full w-full object-cover"
                          />
                          {isCover && (
                            <span className="absolute left-1.5 top-1.5 rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold text-cream">
                              Cover
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                          {isCover ? (
                            <span className="text-[11px] font-semibold text-forest">
                              Main photo
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetCoverPhoto(img)}
                              className="text-[11px] font-semibold text-leaf hover:text-forest"
                            >
                              Make cover
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(img)}
                            aria-label={`Remove photo ${img}`}
                            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                  <input
                    type="url"
                    aria-label="Hosted image URL"
                    value={photoUrlDraft}
                    onChange={(e) => setPhotoUrlDraft(e.target.value)}
                    placeholder="Or paste hosted photo URL (https://...)"
                    className="h-10 min-w-[220px] flex-1 rounded-xl border border-input bg-cream px-3 text-xs focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  />
                  <button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    className="inline-flex h-10 items-center rounded-xl border border-border bg-cream px-3.5 text-xs font-semibold text-forest hover:bg-sage"
                  >
                    Add photo URL
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-forest">
                      <Film className="size-4 text-leaf" aria-hidden="true" />
                      Property Walkthrough Video (optional)
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Upload MP4, WebM, or MOV (up to 50 MB), or paste a
                      YouTube, Instagram, or Facebook video URL to play on the
                      website.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-sage px-4 py-2 text-xs font-semibold text-forest hover:bg-sprout/50">
                      <Upload className="size-3.5" aria-hidden="true" />
                      {uploadingVideo
                        ? `Uploading (${videoProgress}%)`
                        : editingProperty.videoUrl
                          ? 'Replace video'
                          : 'Upload video'}
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        disabled={uploadingVideo}
                        onChange={(e) => void handleVideoFileSelected(e)}
                        className="sr-only"
                      />
                    </label>
                    {editingProperty.videoUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveVideo}
                        className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {uploadingVideo && (
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sage">
                    <div
                      className="h-full bg-leaf transition-all"
                      style={{width: `${videoProgress}%`}}
                    />
                  </div>
                )}

                {editingProperty.videoUrl && (
                  <div className="mt-3">
                    <PropertyVideoPlayer
                      key={editingProperty.videoUrl}
                      videoUrl={editingProperty.videoUrl}
                      title={editingProperty.title || 'Property walkthrough'}
                      mode="preview"
                    />
                  </div>
                )}

                <div className="mt-3">
                  <input
                    type="url"
                    aria-label="YouTube, Instagram, Facebook, or hosted video URL"
                    maxLength={320}
                    value={
                      editingProperty.videoUrl?.startsWith('/uploads/') ||
                      editingProperty.videoUrl?.startsWith('/api/media/view?')
                        ? ''
                        : (editingProperty.videoUrl ?? '')
                    }
                    onChange={(e) => {
                      setEditingProperty((p) =>
                        p ? {...p, videoUrl: e.target.value} : p,
                      );
                    }}
                    placeholder="Paste YouTube, Instagram, Facebook, or MP4 video URL (https://...)"
                    className="h-10 w-full rounded-xl border border-input bg-cream px-3 text-xs focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  />
                  {(() => {
                    const raw = (editingProperty.videoUrl ?? '').trim();
                    if (
                      !raw ||
                      raw.startsWith('/uploads/') ||
                      raw.startsWith('/api/media/view?')
                    ) {
                      return null;
                    }
                    const parsed = parsePropertyVideo(raw);
                    if (!parsed) {
                      return (
                        <p className="mt-1.5 text-[11px] font-medium text-destructive">
                          Enter a valid https:// URL from YouTube, Instagram,
                          Facebook, or a hosted video file.
                        </p>
                      );
                    }
                    return (
                      <p className="mt-1.5 text-[11px] font-medium text-leaf">
                        Detected: {parsed.platformLabel}
                        {parsed.embedUrl || parsed.needsResolution
                          ? ' · Plays directly on website'
                          : ' · Paste a specific video, Reel, or Shorts URL'}
                      </p>
                    );
                  })()}
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="prop-location-url"
                    className="flex items-center gap-1.5 text-sm font-medium"
                  >
                    <MapPin className="size-4 text-leaf" aria-hidden="true" />
                    Property location link (optional)
                  </label>
                  {editingProperty.locationUrl &&
                    /^https?:\/\//i.test(editingProperty.locationUrl.trim()) && (
                      <a
                        href={editingProperty.locationUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-forest"
                      >
                        Test link
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    )}
                </div>
                <input
                  id="prop-location-url"
                  type="url"
                  maxLength={500}
                  value={editingProperty.locationUrl ?? ''}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, locationUrl: e.target.value} : p,
                    )
                  }
                  placeholder="Optional — paste Google Maps URL (e.g. https://maps.google.com/?q=11.6643,78.1460)"
                  className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Leave blank if you prefer to share the exact pin only after an enquiry.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 sm:col-span-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProperty.dtcp)}
                    onChange={(e) =>
                      setEditingProperty((p) =>
                        p ? {...p, dtcp: e.target.checked} : p,
                      )
                    }
                  />
                  DTCP Approved
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProperty.rera)}
                    onChange={(e) =>
                      setEditingProperty((p) =>
                        p ? {...p, rera: e.target.checked} : p,
                      )
                    }
                  />
                  RERA Registered
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProperty.featured)}
                    onChange={(e) =>
                      setEditingProperty((p) =>
                        p ? {...p, featured: e.target.checked} : p,
                      )
                    }
                  />
                  Show in Handpicked section
                </label>
              </div>

              <label className="block text-sm font-medium sm:col-span-2">
                Description
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={1200}
                  value={editingProperty.description}
                  onChange={(e) =>
                    setEditingProperty((p) =>
                      p ? {...p, description: e.target.value} : p,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-input bg-card p-3.5 text-sm"
                />
              </label>

              <label className="block text-sm font-medium sm:col-span-2">
                Highlights (one per line, up to 8)
                <textarea
                  rows={3}
                  value={highlightsDraft}
                  onChange={(e) => setHighlightsDraft(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-input bg-card p-3.5 text-sm"
                />
              </label>
            </div>

            {mediaError && (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-destructive/10 px-4 py-2.5 text-sm font-medium text-destructive"
              >
                {mediaError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3 border-t border-border pt-5">
              <button
                type="button"
                onClick={closePropertyModal}
                className="rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-ink hover:bg-sage"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProperty || uploadingPhotos || uploadingVideo}
                className="rounded-full bg-forest px-6 py-2.5 text-sm font-semibold text-cream hover:bg-leaf disabled:opacity-60"
              >
                {savingProperty ? 'Saving...' : 'Save listing'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
