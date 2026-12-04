import { lazy, Suspense, useLayoutEffect, type ComponentType } from 'react';
import { Navigate, Outlet, useLocation, useMatches, type RouteObject } from 'react-router';
import { PageShell, type HallTheme } from '../components/layout/PageShell';
import { useMotion } from '../features/motion/MotionProvider';
import HomePage from '../pages/HomePage';
import NotFoundPage from '../pages/NotFoundPage';
import { RouteErrorBoundary } from './ErrorBoundary';

const WarPage = lazy(() => import('../pages/WarPage'));
const NuclearPage = lazy(() => import('../pages/NuclearPage'));
const HolocaustPage = lazy(() => import('../pages/HolocaustPage'));
const KyrgyzstanPage = lazy(() => import('../pages/KyrgyzstanPage'));
const MapPage = lazy(() => import('../pages/MapPage'));
const FiguresPage = lazy(() => import('../pages/FiguresPage'));

interface RouteHandle {
  theme: HallTheme;
}

function RootLayout() {
  const matches = useMatches();
  const { pathname, hash } = useLocation();
  const { lenis } = useMotion();
  // Новая страница — сверху. С #якорем прокручивает useHashScroll; смена ?query (карта) не сбрасывает.
  // force: остановленный Lenis (открыт диалог) иначе пропускает scrollTo
  useLayoutEffect(() => {
    if (hash) return;
    if (lenis.current) lenis.current.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- только при смене страницы
  }, [pathname]);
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

// F5-03: хронология объединена с картой. Старые ссылки /timeline?year=&event= ведут в /map
// с тем же query и якорем (/map понимает ?year= и ?event=).
function TimelineRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '/map', search, hash }} replace />;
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
      { path: 'timeline', element: <TimelineRedirect /> },
      hall('figures', 'figures', FiguresPage),
      // Отдельного архива больше нет (F5-01): источники — внизу каждой страницы; старые ссылки ведут на главную
      { path: 'archive', element: <Navigate to="/" replace /> },
      { path: 'sources', element: <Navigate to="/" replace /> },
      { path: '*', element: <NotFoundPage />, handle: { theme: 'home' } satisfies RouteHandle },
    ],
  },
];
