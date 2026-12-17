import React from 'react';
import {
  ArrowLeft,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import {COMPANY, buildWhatsappGeneralUrl} from '../lib/properties';
import {useFirebase} from '../components/FirebaseContext';
import {Link} from '../components/RouterLink';

const POLICY_SECTIONS = [
  {
    id: 'overview',
    num: '01',
    title: 'Who we are',
    paragraphs: [
      '45 Properties Salem ("45 Properties", "we", "our", or "us") operates this property listing website for buyers, tenants, and property owners in Salem and nearby localities across Tamil Nadu.',
      'This Privacy Policy explains what information is collected when you browse properties, sign in with Google, save listings, or book a site visit, and how we handle and protect that information.',
    ],
  },
  {
    id: 'information-collected',
    num: '02',
    title: 'Information we collect',
    paragraphs: [
      'You can browse properties, view photos and walkthrough videos, and use our EMI and farm comparison tools without creating an account.',
    ],
    bullets: [
      'Google account profile: When you choose to sign in with Google, Firebase Authentication shares your display name, verified email address, Google profile photo URL, and unique user identifier (UID).',
      'Contact preferences: If you enter or save a mobile number inside My Account, that number is stored with your profile to speed up future site visit confirmations.',
      'Site visit requests: When you submit a site visit enquiry, we collect your name, mobile number, property category or listing of interest, preferred date, and preferred language (Tamil or English).',
      'Saved properties: When signed in, your bookmarked listings (property ID, title, and slug) are saved under your personal account.',
      'Owner listing enquiries: If you contact us via WhatsApp or telephone to list a property, we receive the property details, photos, documents, and contact information you voluntarily share.',
    ],
  },
  {
    id: 'how-we-use',
    num: '03',
    title: 'How we use your information',
    bullets: [
      'To arrange and confirm property site visits, pick-up details, and follow-up calls or WhatsApp messages in your chosen language.',
      'To maintain your saved property shortlists and let you view or cancel your upcoming site visit requests from your account portal.',
      'To verify property listings and protect house owners’ phone numbers until a genuine enquiry is screened and approved.',
      'To prevent spam, unauthorized access, and misuse of our enquiry forms and admin console.',
    ],
  },
  {
    id: 'sharing-and-storage',
    num: '04',
    title: 'Third-party services and storage',
    paragraphs: [
      'We do not sell, rent, or trade your phone number, email address, or enquiry history to third-party marketing lists or brokers.',
      'To operate the website reliably, certain technical data is processed by trusted service providers strictly on our behalf:',
    ],
    bullets: [
      'Google Firebase (Authentication & Cloud Firestore): Handles Google sign-in verification and securely stores user profiles, saved properties, site visit requests, and live property listings.',
      'Vercel & Vercel Blob Storage: Hosts the web application and delivers property photographs and video walkthroughs.',
      'OpenFreeMap & MapLibre GL: Loads interactive neighbourhood map tiles for Salem when you view the locality map. Standard network request headers (such as your IP address) are processed by the tile provider when loading map tiles.',
      'WhatsApp & Google Maps links: Clicking a "Chat on WhatsApp" or "Open in Google Maps" button opens WhatsApp or Google Maps outside this website under those platforms’ respective privacy policies.',
    ],
  },
  {
    id: 'cookies',
    num: '05',
    title: 'Cookies and browser storage',
    paragraphs: [
      'We use essential browser storage (cookies and IndexedDB/local storage managed by Firebase Authentication) solely to keep you signed in securely across page reloads.',
      'We do not run third-party advertising trackers or cross-site ad retargeting cookies on 45 Properties Salem.',
    ],
  },
  {
    id: 'retention-rights',
    num: '06',
    title: 'Your choices and deletion requests',
    paragraphs: [
      'You remain in control of the information linked to your account and enquiries:',
    ],
    bullets: [
      'Remove saved listings or cancel an active site visit request anytime directly from your Account page.',
      'Update or clear your saved mobile number from Contact Preferences in your Account page.',
      'Request removal of your account profile or historical site visit records by calling or messaging our Salem office using the contact details on this page.',
    ],
  },
  {
    id: 'updates',
    num: '07',
    title: 'Updates to this policy',
    paragraphs: [
      'We may update this Privacy Policy when we add new features or change service providers. Any changes take effect when published on this page with an updated revision date.',
    ],
  },
] as const;

export function PrivacyPolicyPage() {
  const {siteSettings} = useFirebase();

  return (
    <>
      <section className="relative overflow-hidden bg-forest text-cream">
        <div
          className="leaf-pattern absolute inset-0 opacity-50"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-content px-4 py-14 sm:px-6 sm:py-16">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sprout hover:text-cream"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to home
          </Link>

          <p className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-sprout">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Legal &amp; Data Protection
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Privacy Policy
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-cream/80 sm:text-base">
            How 45 Properties Salem collects, uses, and safeguards your contact
            details, saved listings, and site visit requests.
          </p>
          <p className="mt-4 text-xs font-medium text-cream/70">
            Last updated: 16 December 2026
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-content px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.6fr]">
          <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            <nav
              aria-label="Privacy policy sections"
              className="rounded-3xl bg-card p-6 ring-1 ring-border"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-leaf">
                Contents
              </p>
              <ol className="mt-4 space-y-2.5 text-sm">
                {POLICY_SECTIONS.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      className="flex items-baseline gap-2.5 font-medium text-ink/80 transition hover:text-forest"
                    >
                      <span className="font-mono text-xs text-leaf">
                        {sec.num}
                      </span>
                      <span>{sec.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="rounded-3xl bg-forest p-6 text-cream">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-sprout">
                <Lock className="size-3.5" aria-hidden="true" />
                Privacy desk contact
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold">
                Questions about your data?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-cream/80">
                Reach out to our Salem office to review, update, or remove your
                saved contact information or visit requests.
              </p>

              <ul className="mt-5 space-y-3 border-t border-cream/15 pt-4 text-sm text-cream/90">
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 size-4 shrink-0 text-sprout"
                    aria-hidden="true"
                  />
                  <span>{siteSettings.officeAddress}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone
                    className="size-4 shrink-0 text-sprout"
                    aria-hidden="true"
                  />
                  <a
                    href={`tel:${siteSettings.phoneTel}`}
                    className="font-semibold hover:text-sprout"
                  >
                    {siteSettings.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock
                    className="size-4 shrink-0 text-sprout"
                    aria-hidden="true"
                  />
                  <span>{siteSettings.officeHours}</span>
                </li>
              </ul>

              <div className="mt-5 flex flex-col gap-2.5">
                <a
                  href={buildWhatsappGeneralUrl(
                    'Hi 45 Properties, I have a question regarding my privacy or account data.',
                    siteSettings.whatsappNumber,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-sprout px-4 py-2.5 text-sm font-semibold text-forestdeep hover:bg-sproutlight"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Message on WhatsApp
                </a>
                <a
                  href={COMPANY.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-center text-xs font-medium text-cream/75 hover:text-sprout"
                >
                  View office directions →
                </a>
              </div>
            </div>
          </aside>

          <div className="space-y-6">
            {POLICY_SECTIONS.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-28 rounded-3xl bg-card p-6 ring-1 ring-border sm:p-8"
              >
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-leaf">
                  Section {section.num}
                </p>
                <h2 className="mt-2 font-display text-2xl font-semibold text-forest sm:text-3xl">
                  {section.title}
                </h2>
                {'paragraphs' in section &&
                  section.paragraphs?.map((para, idx) => (
                    <p
                      key={idx}
                      className="mt-3 max-w-reading text-sm leading-relaxed text-ink/85 sm:text-base"
                    >
                      {para}
                    </p>
                  ))}
                {'bullets' in section && section.bullets && (
                  <ul className="mt-4 max-w-reading space-y-2.5 text-sm leading-relaxed text-ink/85 sm:text-base">
                    {section.bullets.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span
                          className="mt-2 size-1.5 shrink-0 rounded-full bg-leaf"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-sage/55 p-6 ring-1 ring-border">
              <div>
                <p className="font-semibold text-forest">
                  Ready to explore Salem listings?
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Browse verified houses, plots, and farm land across Salem.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/properties"
                  className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream hover:bg-leaf"
                >
                  Browse properties
                </Link>
                <Link
                  to="/login"
                  className="rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-forest hover:bg-sage"
                >
                  My Account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
