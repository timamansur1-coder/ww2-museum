import { Link, useRouteError } from 'react-router';
import { PageShell } from '../components/layout/PageShell';

/** errorElement маршрутов: ошибка рендера или незагрузившийся lazy-чанк (план, раздел 4.10). */
export function RouteErrorBoundary() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);

  return (
    <PageShell>
      <div className="page" role="alert">
        <h1>Зал временно недоступен</h1>
        <p>Не удалось открыть эту часть экспозиции. Попробуйте обновить страницу.</p>
        <Link to="/">Вернуться ко входу в музей</Link>
      </div>
    </PageShell>
  );
}
