import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CalendarClock,
  Check,
  Copy,
  LogOut,
  Phone,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {getFriendlyErrorMessage} from '../lib/firebase';
import {LOGO_SRC, formatPrice, getLocalityMeta} from '../lib/properties';
import {useFirebase} from '../components/FirebaseContext';
import {Link, useRouter} from '../components/RouterLink';

export function AuthPage({variant = 'user'}: {variant?: 'user' | 'admin'}) {
  const isAdminRoute = variant === 'admin';
  const {navigate} = useRouter();
  const {
    authReady,
    authBusy,
    user,
    isAdmin,
    canClaimPrimaryAdmin,
    profile,
    savedProperties,
    myVisits,
    publicProperties,
    signInWithGoogle,
    signOutUser,
    claimPrimaryAdmin,
    toggleSaveProperty,
    updateMyPhone,
    cancelMyVisitRequest,
  } = useFirebase();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneSaved, setPhoneSaved] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [claimingAdmin, setClaimingAdmin] = useState(false);

  useEffect(() => {
    setPhoneInput(profile?.phone ?? '');
  }, [profile?.phone]);

  useEffect(() => {
    if (isAdminRoute && isAdmin) {
      navigate('/admin');
    }
  }, [isAdmin, isAdminRoute, navigate]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(
        getFriendlyErrorMessage(err, 'Google sign-in could not be completed.'),
      );
    }
  };

  const handleClaimPrimaryAdmin = async () => {
    setErrorMsg(null);
    setClaimingAdmin(true);
    try {
      await claimPrimaryAdmin();
      navigate('/admin');
    } catch (err) {
      setErrorMsg(
        getFriendlyErrorMessage(err, 'Could not activate admin account.'),
      );
    } finally {
      setClaimingAdmin(false);
    }
  };

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setPhoneSaved(false);
    try {
      await updateMyPhone(phoneInput);
      setPhoneSaved(true);
    } catch (err) {
      setErrorMsg(
        getFriendlyErrorMessage(err, 'Could not update mobile number.'),
      );
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    try {
      await signOutUser();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'Could not sign out.'));
    }
  };

  const handleRemoveSaved = async (propertyId: string) => {
    const live = publicProperties.find((p) => p.id === propertyId);
    if (!live) return;
    setErrorMsg(null);
    try {
      await toggleSaveProperty(live);
    } catch (err) {
      setErrorMsg(
        getFriendlyErrorMessage(err, 'Could not remove saved property.'),
      );
    }
  };

  const handleCancelVisit = async (visitId: string) => {
    setErrorMsg(null);
    try {
      await cancelMyVisitRequest(visitId);
    } catch (err) {
      setErrorMsg(
        getFriendlyErrorMessage(err, 'Could not cancel site visit request.'),
      );
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard not available
    }
  };

  if (!authReady) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-cream px-4">
        <div className="rounded-3xl bg-card px-8 py-6 text-sm font-medium text-forest ring-1 ring-border">
          Checking your 45 Properties session...
        </div>
      </main>
    );
  }

  // Signed-in account portal (or admin status view on /admin/login)
  if (user) {
    return (
      <main className="min-h-svh bg-cream py-10">
        <div className="mx-auto max-w-content px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-forest"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to website
            </Link>

            <div className="flex items-center gap-3">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream hover:bg-leaf"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Open Admin Console
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              )}
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-ink hover:bg-sage disabled:opacity-60"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>

          <section className="mt-8 rounded-[2rem] bg-forest p-8 text-cream sm:p-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Profile'}
                    referrerPolicy="no-referrer"
                    className="size-16 rounded-full border-2 border-sprout object-cover"
                  />
                ) : (
                  <div className="flex size-16 items-center justify-center rounded-full bg-sprout font-display text-2xl font-semibold text-forestdeep">
                    {(user.displayName ?? user.email ?? '45')[0]?.toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-semibold sm:text-3xl">
                      {user.displayName || 'Salem Member'}
                    </h1>
                    {isAdmin && (
                      <span className="rounded-full bg-sprout px-3 py-0.5 text-xs font-semibold text-forestdeep">
                        Verified Admin
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-cream/80">{user.email}</p>
                  <div className="mt-2 flex items-center gap-2 text-xs text-cream/65">
                    <span className="font-mono">UID: {user.uid}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyUid(user.uid)}
                      className="inline-flex items-center gap-1 rounded-full bg-cream/10 px-2.5 py-0.5 text-cream hover:bg-cream/20"
                    >
                      {copiedUid ? (
                        <>
                          <Check className="size-3" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" aria-hidden="true" />
                          Copy UID
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {isAdminRoute && !isAdmin && (
                <div className="max-w-sm rounded-2xl bg-forestdeep/80 p-4 text-sm ring-1 ring-sprout/30">
                  <p className="font-semibold text-sprout">
                    {canClaimPrimaryAdmin
                      ? 'Set up primary admin account'
                      : 'Team admin access required'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-cream/80">
                    {canClaimPrimaryAdmin
                      ? `Signed in as ${user.email}. No primary admin is registered yet — activate this Google account as the primary admin to manage 45 Properties.`
                      : `Signed in as ${user.email}. Share your UID above with an existing admin to grant portal access, or switch to an admin Google account.`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canClaimPrimaryAdmin && (
                      <button
                        type="button"
                        disabled={claimingAdmin}
                        onClick={() => void handleClaimPrimaryAdmin()}
                        className="rounded-full bg-sprout px-4 py-1.5 text-xs font-semibold text-forestdeep hover:bg-sproutlight disabled:opacity-60"
                      >
                        {claimingAdmin
                          ? 'Activating...'
                          : 'Activate Admin Access'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleGoogleSignIn()}
                      className="rounded-full border border-cream/30 px-4 py-1.5 text-xs font-semibold text-cream hover:bg-cream/10"
                    >
                      Switch Google account
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {errorMsg && (
            <p
              role="alert"
              className="mt-6 rounded-2xl bg-destructive/10 px-5 py-3 text-sm font-medium text-destructive"
            >
              {errorMsg}
            </p>
          )}

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.6fr]">
            {/* Profile & Phone Card */}
            <div className="h-fit rounded-3xl bg-card p-6 ring-1 ring-border">
              <h2 className="font-display text-2xl font-semibold text-forest">
                Contact preferences
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Keep a mobile number on file so our Salem property desk can
                confirm your site visits faster.
              </p>

              <form onSubmit={handleSavePhone} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="profile-phone" className="text-sm font-medium">
                    Mobile number
                  </label>
                  <div className="relative mt-1.5">
                    <Phone
                      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      id="profile-phone"
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        setPhoneSaved(false);
                      }}
                      placeholder="+91 98422 12345"
                      className="h-11 w-full rounded-xl border border-input bg-card pl-10 pr-4 text-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    />
                  </div>
                </div>

                {phoneSaved && (
                  <p
                    role="status"
                    className="rounded-xl bg-sage px-3.5 py-2 text-xs font-medium text-forest"
                  >
                    Mobile number saved to your profile.
                  </p>
                )}

                <button
                  type="submit"
                  className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream hover:bg-leaf"
                >
                  Save contact number
                </button>
              </form>
            </div>

            {/* Saved Properties & Site Visit Requests */}
            <div className="space-y-8">
              <div className="rounded-3xl bg-card p-6 ring-1 ring-border">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Bookmark className="size-5 text-leaf" aria-hidden="true" />
                    <h2 className="font-display text-2xl font-semibold text-forest">
                      Saved properties ({savedProperties.length})
                    </h2>
                  </div>
                  <Link
                    to="/properties"
                    className="text-sm font-semibold text-leaf hover:text-forest"
                  >
                    Browse listings →
                  </Link>
                </div>

                {savedProperties.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    You haven&apos;t bookmarked any properties yet. Tap the
                    bookmark icon on any listing card to save it here.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-border">
                    {savedProperties.map((saved) => {
                      const live = publicProperties.find(
                        (p) => p.id === saved.propertyId,
                      );
                      const locName = live
                        ? getLocalityMeta(live.locality).name
                        : 'Salem';
                      return (
                        <li
                          key={saved.propertyId}
                          className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                        >
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/property/${saved.slug}`}
                              className="block truncate font-semibold text-forest hover:text-leaf"
                            >
                              {live?.title ?? saved.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {saved.propertyId} · {locName}
                              {live
                                ? ` · ${formatPrice(live.price, live.purpose, live.priceType)}`
                                : ''}
                            </p>
                          </div>
                          {live && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleRemoveSaved(saved.propertyId)
                              }
                              aria-label={`Remove ${saved.title} from saved`}
                              className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Remove
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="rounded-3xl bg-card p-6 ring-1 ring-border">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <CalendarClock
                      className="size-5 text-leaf"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-2xl font-semibold text-forest">
                      My site visit requests ({myVisits.length})
                    </h2>
                  </div>
                  <Link
                    to="/#visit"
                    className="text-sm font-semibold text-leaf hover:text-forest"
                  >
                    New visit request →
                  </Link>
                </div>

                {myVisits.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    No site visit requests booked yet.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {myVisits.map((visit) => (
                      <li
                        key={visit.id}
                        className="rounded-2xl bg-sage/35 p-4 ring-1 ring-border/70"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-forest">
                              {visit.interest} · {visit.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {visit.phone} ·{' '}
                              {visit.preferredDate || 'Flexible date'} ·{' '}
                              {visit.language}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                                visit.status === 'completed'
                                  ? 'bg-forest text-cream'
                                  : visit.status === 'scheduled'
                                    ? 'bg-sprout text-forestdeep'
                                    : visit.status === 'cancelled'
                                      ? 'bg-muted text-muted-foreground'
                                      : 'bg-card text-forest ring-1 ring-border'
                              }`}
                            >
                              {visit.status}
                            </span>
                            {(visit.status === 'new' ||
                              visit.status === 'scheduled') && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCancelVisit(visit.id)
                                }
                                className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-ink/75 hover:bg-muted"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                        {visit.adminNote && (
                          <p className="mt-2 rounded-xl bg-card px-3 py-2 text-xs text-ink/80 ring-1 ring-border/60">
                            <strong className="text-forest">
                              Salem desk note:{' '}
                            </strong>
                            {visit.adminNote}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-forestdeep lg:block">
        <img
          src={isAdminRoute ? '/img/plot.jpg' : '/img/hero-salem.jpg'}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-forestdeep via-forestdeep/60 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 p-12 text-cream">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sprout">
            {isAdminRoute ? '45 Properties · Team' : '45 Properties · Salem'}
          </p>
          <p className="mt-3 max-w-md font-display text-4xl font-semibold leading-tight">
            {isAdminRoute
              ? 'Manage listings, enquiries and site visits in one place.'
              : 'Sign in to save favourite properties, track site visits and manage enquiries.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-forest"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to website
          </Link>

          <div className="mt-8 flex items-center gap-3">
            <img
              src={LOGO_SRC}
              alt="45 Properties Salem"
              width={56}
              height={56}
              className="h-14 w-14 rounded-full bg-white object-contain ring-1 ring-border"
            />
            <div>
              <p className="font-display text-2xl font-semibold text-forest">
                45 Properties
              </p>
              <p className="text-[10px] font-semibold tracking-[0.42em] text-leaf">
                {isAdminRoute ? 'ADMIN' : 'SALEM'}
              </p>
            </div>
          </div>

          <h1 className="mt-8 font-display text-3xl font-semibold">
            {isAdminRoute ? 'Team login' : 'Sign in'}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isAdminRoute
              ? 'Sign in with your verified Google admin account to manage listings, enquiries, and website content.'
              : 'Sign in securely with Google to bookmark Salem properties and track your site visit requests.'}
          </p>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleSignIn()}
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-forest font-semibold text-cream shadow-[0_12px_28px_-14px_rgba(11,61,28,0.85)] hover:bg-leaf disabled:opacity-60"
          >
            <svg
              className="size-4 shrink-0 rounded-full bg-white p-0.5"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {authBusy ? 'Signing in...' : 'Continue with Google'}
          </button>

          {errorMsg && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-destructive/10 px-4 py-2.5 text-sm font-medium text-destructive"
            >
              {errorMsg}
            </p>
          )}

          <div className="mt-6 rounded-2xl bg-sage/55 p-4 text-xs leading-relaxed text-ink/75 ring-1 ring-border">
            {isAdminRoute ? (
              <>
                Authorized team admins will enter the Admin Management Console
                immediately after Google verification. If no admin has been set
                up yet, sign in with your Google account to claim primary admin
                access.
              </>
            ) : (
              <>
                Looking for team access?{' '}
                <Link
                  to="/admin/login"
                  className="font-semibold text-forest underline decoration-leaf/50 underline-offset-2 hover:text-leaf"
                >
                  Open team login
                </Link>
              </>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            By continuing, you acknowledge our{' '}
            <Link
              to="/privacy-policy"
              className="font-medium text-forest underline decoration-leaf/40 underline-offset-2 hover:text-leaf"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
