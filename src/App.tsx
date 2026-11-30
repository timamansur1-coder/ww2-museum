import { createBrowserRouter, RouterProvider } from 'react-router';
import { routes } from './app/router';
import { MotionProvider } from './features/motion/MotionProvider';

const router = createBrowserRouter(routes);

export function App() {
  return (
    <MotionProvider>
      <RouterProvider router={router} />
    </MotionProvider>
  );
}
