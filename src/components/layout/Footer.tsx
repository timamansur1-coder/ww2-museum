import { Link } from 'react-router';
import styles from './layout.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.footerTitle}>World War II — Digital Museum</p>
      <p className={styles.footerNote}>
        Каждый факт экспозиции сопровождается ссылкой на источник. Изображения публикуются только с
        проверенной лицензией и указанием автора.
      </p>
      <nav aria-label="Справочные разделы" className={styles.footerLinks}>
        <Link className={styles.footerLink} to="/figures">
          Личности
        </Link>
        <Link className={styles.footerLink} to="/archive">
          Архив и источники
        </Link>
      </nav>
    </footer>
  );
}
