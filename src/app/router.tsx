import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, Outlet, useLocation, useMatches, type RouteObject } from 'react-router';
import { PageShell, type HallTheme } from '../components/layout/PageShell';
import HomePage from '../pages/HomePage';
import NotFoundPage from '../pages/NotFoundPage';
import { RouteErrorBoundary } from './ErrorBoundary';

const WarPage = lazy(() => import('../pages/WarPage'));
const NuclearPage = lazy(() => import('../pages/NuclearPage'));
const HolocaustPage = lazy(() => import('../pages/HolocaustPage'));
const KyrgyzstanPage = lazy(() => import('../pages/KyrgyzstanPage'));
const MapPage = lazy(() => import('../pages/MapPage'));
const TimelinePage = lazy(() => import('../pages/TimelinePage'));
const FiguresPage = lazy(() => import('../pages/FiguresPage'));
const ArchivePage = lazy(() => import('../pages/ArchivePage'));

interface RouteHandle {
  theme: HallTheme;
}

function RootLayout() {
  const matches = useMatches();
  const theme = (matches.at(-1)?.handle as RouteHandle | undefined)?.theme ?? 'home';
  return (
    <PageShell theme={theme}>
      <Suspense
        fallback={
          <p className="page label" role="status">
            Загрузка зала…
          </p>
        }
      >
        <Outlet />
      </Suspense>
    </PageShell>
  );
}

/** Старый адрес /sources: ссылки продолжают работать, query и якорь сохраняются. */
function LegacySourcesRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '/archive', search, hash }} replace />;
}

const hall = (path: string, theme: HallTheme, Page: ComponentType): RouteObject => ({
  path,
  element: <Page />,
  handle: { theme } satisfies RouteHandle,
});

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <HomePage />, handle: { theme: 'home' } satisfies RouteHandle },
      hall('war', 'war', WarPage),
      hall('nuclear', 'nuclear', NuclearPage),
      hall('holocaust', 'holocaust', HolocaustPage),
      hall('kyrgyzstan', 'kyrgyzstan', KyrgyzstanPage),
      hall('map', 'map', MapPage),
      hall('timeline', 'timeline', TimelinePage),
      hall('figures', 'figures', FiguresPage),
      hall('archive', 'archive', ArchivePage),
      { path: 'sources', element: <LegacySourcesRedirect /> },
      { path: '*', element: <NotFoundPage />, handle: { theme: 'home' } satisfies RouteHandle },
    ],
  },
];
