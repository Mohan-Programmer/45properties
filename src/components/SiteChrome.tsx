import React, {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  COMPANY,
  LOCALITIES,
  LOGO_SRC,
  buildWhatsappGeneralUrl,
} from '../lib/properties';
import {useFirebase} from './FirebaseContext';
import {Link, useRouter} from './RouterLink';

export function TopUtilityBar() {
  const {siteSettings} = useFirebase();

  return (
    <>
      {siteSettings.announcementBanner && (
        <div className="bg-sprout px-4 py-1.5 text-center text-xs font-semibold text-forestdeep sm:px-6">
          {siteSettings.announcementBanner}
        </div>
      )}
      <div className="bg-forestdeep text-cream/85">
        <div className="mx-auto flex max-w-content items-center justify-between gap-4 px-4 py-2 text-xs sm:px-6 sm:text-[13px]">
          <p className="truncate">
            <span className="font-tamil text-sprout">வணக்கம்</span>
            <span className="mx-2 text-cream/30">·</span>
            Salem&apos;s neighbourhood property desk
          </p>
          <div className="flex shrink-0 items-center gap-4">
            <a
              href={`tel:${siteSettings.phoneTel}`}
              className="flex items-center gap-1.5 hover:text-sprout"
            >
              <Phone className="size-3.5" aria-hidden="true" />
              {siteSettings.phoneDisplay}
            </a>
            <a
              href={buildWhatsappGeneralUrl(
                'Hi 45 Properties, I would like to know about properties in Salem.',
                siteSettings.whatsappNumber,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 hover:text-sprout sm:flex"
            >
              <MessageCircle className="size-3.5" aria-hidden="true" />
              WhatsApp
            </a>
          </div>
        </div>
      </div>
    </>
  );
}

const NAV_LINKS = [
  {label: 'Home', to: '/'},
  {label: 'Buy', to: '/properties?purpose=sale'},
  {label: 'Rent', to: '/properties?purpose=rent'},
  {label: 'Plots & Lands', to: '/properties?type=plot'},
  {label: 'Farm land', to: '/properties?type=farm'},
  {label: 'Commercial', to: '/properties?type=commercial'},
  {label: 'Localities', to: '/#map'},
  {label: 'Property Tools', to: '/#emi'},
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const {pathname, search} = useRouter();
  const {user, isAdmin} = useFirebase();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-cream/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-content items-center gap-3 px-4 py-2.5 sm:gap-6 sm:px-6">
          <Link
            to="/"
            activeMatch={pathname === '/' && !search}
            className="flex shrink-0 items-center gap-2 sm:gap-3"
            aria-label="45 Properties Salem, home"
          >
            <img
              src={LOGO_SRC}
              alt="45 Properties Salem"
              width={56}
              height={56}
              className="h-10 w-10 rounded-full bg-white object-contain ring-1 ring-border sm:h-14 sm:w-14"
            />
            <span className="leading-none">
              <span className="block font-display text-lg font-semibold text-forest sm:text-2xl">
                45 Properties
              </span>
              <span className="mt-1 block text-[10px] font-semibold tracking-[0.42em] text-leaf">
                SALEM
              </span>
            </span>
          </Link>

          <nav
            aria-label="Main"
            className="ml-auto hidden items-center gap-6 text-sm font-medium text-ink/80 xl:flex"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="whitespace-nowrap hover:text-leaf data-[status=active]:text-leaf"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-0">
            {isAdmin ? (
              <Link
                to="/admin"
                className="hidden whitespace-nowrap rounded-full bg-sprout px-4 py-2.5 text-sm font-semibold text-forestdeep hover:bg-sproutlight md:inline-flex md:items-center md:gap-1.5"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                Admin
              </Link>
            ) : (
              <Link
                to="/#owners"
                className="hidden whitespace-nowrap rounded-full border border-forest/25 px-4 py-2.5 text-sm font-semibold text-forest hover:bg-forest/5 md:inline-flex"
              >
                List Property
              </Link>
            )}
            <Link
              to="/#visit"
              className="whitespace-nowrap rounded-full bg-forest px-3.5 py-2 text-xs font-semibold text-cream shadow-[0_8px_20px_-10px_rgba(11,61,28,0.9)] hover:bg-leaf sm:px-5 sm:py-2.5 sm:text-sm"
            >
              Book Site Visit
            </Link>
            <Link
              to="/login"
              className="hidden whitespace-nowrap rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-forest hover:bg-sage md:inline-flex md:items-center md:gap-1.5"
            >
              {user ? (
                <>
                  <UserCheck className="size-4 text-leaf" aria-hidden="true" />
                  Account
                </>
              ) : (
                'Sign in'
              )}
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border hover:bg-sage sm:size-10 xl:hidden"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileOpen(false);
            }}
            className="fixed inset-0 z-50 flex justify-end bg-forestdeep/60 backdrop-blur-sm xl:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <div className="flex h-dvh w-full max-w-xs flex-col overflow-y-auto bg-cream p-6 text-ink shadow-2xl">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src={LOGO_SRC}
                    alt="45 Properties Salem"
                    className="size-10 rounded-full bg-white object-contain ring-1 ring-border"
                  />
                  <div>
                    <p className="font-display text-lg font-semibold text-forest">
                      45 Properties
                    </p>
                    <p className="text-[9px] font-semibold tracking-[0.38em] text-leaf">
                      SALEM
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="flex size-10 items-center justify-center rounded-full ring-1 ring-border hover:bg-sage"
                  aria-label="Close menu"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Mobile" className="mt-5 flex flex-col gap-1">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-base font-medium text-ink hover:bg-sage hover:text-forest"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <div className="mt-auto flex flex-col gap-2.5 border-t border-border pt-5">
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-sprout px-4 py-2.5 text-sm font-semibold text-forestdeep hover:bg-sproutlight"
                  >
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    Admin Console
                  </Link>
                )}
                <Link
                  to="/#owners"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center rounded-full border border-forest/25 px-4 py-2.5 text-sm font-semibold text-forest hover:bg-forest/5"
                >
                  List Property
                </Link>
                <Link
                  to="/#visit"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-cream hover:bg-leaf"
                >
                  Book Site Visit
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-forest hover:bg-sage"
                >
                  {user ? 'My Account' : 'Sign in'}
                </Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function SiteFooter() {
  const {siteSettings, isAdmin} = useFirebase();

  return (
    <footer className="relative overflow-hidden bg-forestdeep text-cream/80">
      <div
        className="leaf-pattern pointer-events-none absolute inset-0 opacity-40"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-content px-4 py-16 sm:px-6">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <div className="flex items-center gap-3">
              <img
                src={LOGO_SRC}
                alt="45 Properties Salem"
                width={56}
                height={56}
                className="h-16 w-16 rounded-full bg-white object-contain"
              />
              <div>
                <p className="font-display text-2xl font-semibold text-cream">
                  45 Properties
                </p>
                <p className="text-[10px] font-semibold tracking-[0.42em] text-sprout">
                  SALEM
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-xs text-sm leading-relaxed">
              {COMPANY.tagline}
            </p>
            <p className="mt-3 font-tamil text-sm text-sprout">
              சேலத்தின் நம்பகமான சொத்து மேசை
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sprout">
              Properties
            </p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              <Link
                to="/properties?type=house&purpose=sale"
                className="hover:text-sprout"
              >
                Houses for sale in Salem
              </Link>
              <Link to="/properties?type=apartment" className="hover:text-sprout">
                Flats &amp; apartments
              </Link>
              <Link to="/properties?type=plot" className="hover:text-sprout">
                DTCP plots
              </Link>
              <Link to="/properties?type=farm" className="hover:text-sprout">
                Agricultural land
              </Link>
              <Link
                to="/properties?type=commercial"
                className="hover:text-sprout"
              >
                Commercial property
              </Link>
              <Link to="/properties?purpose=rent" className="hover:text-sprout">
                Houses for rent
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sprout">
              Company
            </p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              <Link to="/#story" className="hover:text-sprout">
                About us
              </Link>
              <Link to="/#emi" className="hover:text-sprout">
                EMI calculator
              </Link>
              <Link to="/#farm-compare" className="hover:text-sprout">
                Compare farm lands
              </Link>
              <Link to="/#owners" className="hover:text-sprout">
                Post property free
              </Link>
              <Link
                to={isAdmin ? '/admin' : '/admin/login'}
                className="hover:text-sprout"
              >
                {isAdmin ? 'Admin console' : 'Team login'}
              </Link>
              <Link to="/privacy-policy" className="hover:text-sprout">
                Privacy policy
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sprout">
              Office
            </p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              <p>{siteSettings.officeAddress}</p>
              <a
                href={`tel:${siteSettings.phoneTel}`}
                className="font-semibold text-cream hover:text-sprout"
              >
                {siteSettings.phoneDisplay}
              </a>
              <p>{siteSettings.officeHours}</p>
              <a
                href={COMPANY.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sprout hover:underline"
              >
                Get directions →
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-cream/10 pt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sprout">
            Property by locality
          </p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-cream/70">
            {LOCALITIES.map((loc) => (
              <Link
                key={loc.slug}
                to={`/properties?loc=${loc.slug}`}
                className="hover:text-sprout"
              >
                Property in {loc.name}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-4 border-t border-cream/10 pt-6 text-xs text-cream/55 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p>© 2026 45 Properties, Salem. All rights reserved.</p>
            <Link to="/privacy-policy" className="text-cream/75 hover:text-sprout">
              Privacy Policy
            </Link>
          </div>
          <p>
            Listing details come from owners. Please verify patta, chitta and
            EC before you buy.
          </p>
        </div>
      </div>
    </footer>
  );
}

export function WhatsAppFloatButton() {
  const {siteSettings} = useFirebase();

  return (
    <a
      href={buildWhatsappGeneralUrl(
        'Hi 45 Properties, I am looking for a property in Salem.',
        siteSettings.whatsappNumber,
      )}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-leaf px-4 py-3 text-sm font-semibold text-cream shadow-[0_18px_36px_-12px_rgba(7,40,18,0.8)] ring-2 ring-cream/90 transition hover:-translate-y-0.5 hover:bg-forest"
    >
      <span className="flex size-7 items-center justify-center rounded-full bg-cream/15">
        <MessageCircle className="size-4" aria-hidden="true" />
      </span>
      <span className="hidden sm:inline">Chat with us</span>
    </a>
  );
}
