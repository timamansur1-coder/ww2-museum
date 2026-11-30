import type { ReactNode } from 'react';
import styles from './ui.module.css';

/** Архивная подпись: шрифт Utility, приглушённый цвет. Внутри <Figure> рендерится как <figcaption>. */
export function Caption({
  as: Tag = 'p',
  children,
}: {
  as?: 'p' | 'figcaption';
  children: ReactNode;
}) {
  return <Tag className={styles.caption}>{children}</Tag>;
}
