import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import styles from './layout.module.css';
import { Navigation } from './Navigation';

const NAV_ID = 'site-nav';

export function Header() {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={styles.header}>
      <Link className={styles.brand} to="/" onClick={() => setOpen(false)}>
        <span className={styles.brandTitle}>World War II</span>
        <span className={styles.brandSub}>Digital Museum</span>
      </Link>
      <button
        ref={toggleRef}
        type="button"
        className={styles.menuToggle}
        aria-expanded={open}
        aria-controls={NAV_ID}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? 'Закрыть' : 'Залы'}
      </button>
      <Navigation id={NAV_ID} open={open} onNavigate={() => setOpen(false)} />
    </header>
  );
}
