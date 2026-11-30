import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="page">
      <p className="label">Ошибка 404</p>
      <h1>Такого зала нет</h1>
      <p>Возможно, ссылка устарела или в адресе опечатка.</p>
      <Link to="/">Вернуться ко входу в музей</Link>
    </div>
  );
}
