import React, {useEffect} from 'react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {FirebaseProvider, useFirebase} from './components/FirebaseContext';
import {RouterProvider, useRouter} from './components/RouterLink';
import {
  SiteFooter,
  SiteHeader,
  TopUtilityBar,
  WhatsAppFloatButton,
} from './components/SiteChrome';
import {AdminPage} from './pages/AdminPage';
import {AuthPage} from './pages/AuthPage';
import {HomePage} from './pages/HomePage';
import {PrivacyPolicyPage} from './pages/PrivacyPolicyPage';
import {PropertiesPage} from './pages/PropertiesPage';
import {PropertyDetailPage} from './pages/PropertyDetailPage';

function AppRoutes() {
  const {pathname} = useRouter();
  const {publicProperties} = useFirebase();

  const isAdminDashboard = pathname === '/admin';
  const isUserLogin = pathname === '/login' || pathname === '/account';
  const isAdminLogin = pathname === '/admin/login';
  const isProperties = pathname === '/properties';
  const isPrivacyPolicy = pathname === '/privacy-policy';
  const propertyMatch = pathname.match(/^\/property\/([^/]+)$/);
  const propertySlug = propertyMatch?.[1] ?? null;

  useEffect(() => {
    if (isAdminDashboard) {
      document.title = 'Admin Console – 45 Properties Salem';
    } else if (isUserLogin) {
      document.title = 'Account & Sign in – 45 Properties Salem';
    } else if (isAdminLogin) {
      document.title = 'Team login – 45 Properties Salem';
    } else if (isProperties) {
      document.title = 'Properties in Salem – 45 Properties Salem';
    } else if (isPrivacyPolicy) {
      document.title = 'Privacy Policy – 45 Properties Salem';
    } else if (propertySlug) {
      const found = publicProperties.find((p) => p.slug === propertySlug);
      document.title = found
        ? `${found.title} – 45 Properties Salem`
        : 'Property details – 45 Properties Salem';
    } else {
      document.title =
        '45 Properties Salem – Houses, plots and farm land in Salem';
    }
  }, [
    isAdminDashboard,
    isAdminLogin,
    isPrivacyPolicy,
    isProperties,
    isUserLogin,
    propertySlug,
    publicProperties,
  ]);

  if (isAdminDashboard) {
    return <AdminPage />;
  }

  if (isUserLogin) {
    return <AuthPage variant="user" />;
  }

  if (isAdminLogin) {
    return <AuthPage variant="admin" />;
  }

  return (
    <>
      <TopUtilityBar />
      <SiteHeader />
      <main id="main">
        {isProperties ? (
          <PropertiesPage />
        ) : isPrivacyPolicy ? (
          <PrivacyPolicyPage />
        ) : propertyMatch ? (
          <PropertyDetailPage slug={propertyMatch[1]} />
        ) : (
          <HomePage />
        )}
      </main>
      <SiteFooter />
      <WhatsAppFloatButton />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <RouterProvider>
          <AppRoutes />
        </RouterProvider>
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
