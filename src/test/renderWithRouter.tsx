import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { routes } from '../app/router';
import { MotionProvider } from '../features/motion/MotionProvider';

/** Рендер реальных маршрутов приложения (или переданного элемента) в памяти, как в App: внутри MotionProvider. */
export function renderWithRouter(path = '/', element?: ReactElement) {
  const routeList: RouteObject[] = element ? [{ path: '*', element }] : routes;
  const router = createMemoryRouter(routeList, { initialEntries: [path] });
  return {
    router,
    ...render(
      <MotionProvider>
        <RouterProvider router={router} />
      </MotionProvider>,
    ),
  };
}
