import { NavLink } from 'react-router';
import styles from './layout.module.css';
import { NAV_ITEMS } from './navItems';

interface NavigationProps {
  id: string;
  open: boolean;
  onNavigate: () => void;
}

export function Navigation({ id, open, onNavigate }: NavigationProps) {
  return (
    <nav id={id} aria-label="Залы музея" className={styles.nav} data-open={open}>
      <ol className={styles.navList}>
        {NAV_ITEMS.map((item, i) => (
          // NavLink сам ставит aria-current="page" на активный зал
          <li key={item.href}>
            <NavLink className={styles.navLink ?? ''} to={item.href} onClick={onNavigate}>
              <span className={styles.navIndex} aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ol>
    </nav>
  );
}
