import type { ReactNode } from 'react';
import { Footer } from './Footer';
import { Header } from './Header';
import { SkipLink } from './SkipLink';
import styles from './layout.module.css';

export type HallTheme =
  | 'home'
  | 'war'
  | 'nuclear'
  | 'holocaust'
  | 'kyrgyzstan'
  | 'map'
  | 'timeline'
  | 'figures'
  | 'archive';

const MAIN_ID = 'main';

export function PageShell({
  theme = 'home',
  children,
}: {
  theme?: HallTheme;
  children: ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <SkipLink targetId={MAIN_ID} />
      <Header />
      <main id={MAIN_ID} tabIndex={-1} className={styles.main} data-theme={theme}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
