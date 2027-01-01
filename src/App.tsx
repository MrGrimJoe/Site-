import { RouterProvider, useRouter } from './lib/router';
import { getProductBySlug } from './data/products';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import {
  ProductDevelopersPage,
  ProductOverviewPage,
  ProductUsersPage,
  ProjectsDirectoryPage,
} from './pages/projects/ProductPages';
import { TokiDownloadPage } from './pages/downloads/TokiDownloadPage';
import { NewbaruLanding } from './pages/newbaru/NewbaruLanding';
import { NewbaruLoginPage, NewbaruRegisterPage } from './pages/newbaru/NewbaruAuth';
import { NewbaruDashboard } from './pages/newbaru/NewbaruDashboard';
import { NewbaruCliPage, NewbaruDownloadPage, NewbaruPackagePage } from './pages/newbaru/NewbaruRegistry';
import { TvmateLandingPage } from './pages/stream/TvmateLanding';
import { StreamLoginPage, StreamRegisterPage } from './pages/stream/StreamAuth';
import { StreamPortal } from './pages/stream/StreamPortal';
import { AdminConsole } from './pages/admin/AdminConsole';
import { NotFoundPage } from './pages/NotFound';

function AppRoutes() {
  const { pathname } = useRouter();
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  // Dynamic product family routes: /projects/:slug, /projects/:slug/users, /projects/:slug/developers
  if (normalized === '/projects') {
    return <ProjectsDirectoryPage />;
  }
  if (normalized.startsWith('/projects/')) {
    const parts = normalized.slice('/projects/'.length).split('/');
    const slug = parts[0];
    const subroute = parts[1];
    const product = slug ? getProductBySlug(slug) : undefined;

    if (product && parts.length === 1) {
      return <ProductOverviewPage product={product} />;
    }
    if (product && parts.length === 2 && subroute === 'users' && product.hasUsersPage) {
      return <ProductUsersPage product={product} />;
    }
    if (product && parts.length === 2 && subroute === 'developers' && product.hasDevelopersPage) {
      return <ProductDevelopersPage product={product} />;
    }
    return <NotFoundPage attemptedPath={pathname} />;
  }

  switch (normalized) {
    case '/':
      return <HomePage />;
    case '/about':
      return <AboutPage />;
    case '/download/toki':
      return <TokiDownloadPage />;
    case '/newbaru':
      return <NewbaruLanding />;
    case '/newbaru/login':
      return <NewbaruLoginPage />;
    case '/newbaru/register':
      return <NewbaruRegisterPage />;
    case '/newbaru/dashboard':
      return <NewbaruDashboard />;
    case '/newbaru/cli':
      return <NewbaruCliPage />;
    case '/newbaru/package':
      return <NewbaruPackagePage />;
    case '/newbaru/download':
      return <NewbaruDownloadPage />;
    // Canonical TVMate OP provider portal routes
    case '/tvmate':
      return <TvmateLandingPage />;
    case '/tvmate/login':
      return <StreamLoginPage />;
    case '/tvmate/register':
      return <StreamRegisterPage />;
    case '/tvmate/dashboard':
      return <StreamPortal section="dashboard" />;
    case '/tvmate/tokens':
      return <StreamPortal section="tokens" />;
    case '/tvmate/customers':
      return <StreamPortal section="customers" />;
    case '/tvmate/settings':
      return <StreamPortal section="settings" />;
    // Backwards-compatible aliases from earlier /stream shell paths
    case '/stream':
      return <TvmateLandingPage />;
    case '/stream/login':
      return <StreamLoginPage />;
    case '/stream/register':
      return <StreamRegisterPage />;
    case '/stream/dashboard':
      return <StreamPortal section="dashboard" />;
    case '/stream/tokens':
      return <StreamPortal section="tokens" />;
    case '/stream/customers':
      return <StreamPortal section="customers" />;
    case '/stream/settings':
      return <StreamPortal section="settings" />;
    case '/admin':
      return <AdminConsole />;
    default:
      return <NotFoundPage attemptedPath={pathname} />;
  }
}

export default function App() {
  return (
    <RouterProvider>
      <AppRoutes />
    </RouterProvider>
  );
}
