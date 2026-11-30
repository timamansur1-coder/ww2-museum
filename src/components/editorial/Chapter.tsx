import type { ReactNode } from 'react';
import styles from './editorial.module.css';
import { toRoman } from './roman';

interface ChapterProps {
  /** Якорь главы: на него ссылается ChapterNav */
  id: string;
  /** Порядковый номер, выводится римскими цифрами */
  number: number;
  title: string;
  children: ReactNode;
}

/** Глава зала: номер, заголовок <h2> и содержимое. */
export function Chapter({ id, number, title, children }: ChapterProps) {
  const titleId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={titleId} className={styles.chapter}>
      <h2 id={titleId} className={styles.chapterTitle}>
        <span className={styles.chapterNumber}>{toRoman(number)}.</span> {title}
      </h2>
      <div className={styles.chapterBody}>{children}</div>
    </section>
  );
}
