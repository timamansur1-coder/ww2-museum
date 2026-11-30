import { useId, type ReactNode } from 'react';
import type { Source } from '../../types/history';
import { Figure } from '../ui/Figure';
import { SourceRef } from '../ui/SourceRef';
import styles from './memorial.module.css';

interface HeroCardProps {
  name: string;
  /** Годы жизни текстом, как в источнике */
  years: string;
  /** Звание или роль, например «Герой Советского Союза» */
  role?: string;
  awards?: readonly string[];
  /** Краткая биография */
  children: ReactNode;
  /** Фото только с лицензией; без него — мемориальный плейсхолдер */
  photo?: { src: string; alt: string; width: number; height: number };
  source: Source;
}

/** Карточка героя / участника войны (зал «Кыргызстан»). */
export function HeroCard({ name, years, role, awards, children, photo, source }: HeroCardProps) {
  const nameId = useId();
  return (
    <article aria-labelledby={nameId} className={styles.card}>
      <div className={styles.portrait}>
        {photo ? (
          <Figure {...photo} />
        ) : (
          <div className={styles.noPhoto} aria-hidden="true">
            <span className={styles.noPhotoText}>Без фотографии</span>
          </div>
        )}
      </div>
      <div className={styles.body}>
        <h3 id={nameId} className={styles.name}>
          {name}
        </h3>
        <p className={styles.years}>{years}</p>
        {role !== undefined && <p className={styles.role}>{role}</p>}
        {awards !== undefined && awards.length > 0 && (
          <ul aria-label="Награды" className={styles.awards}>
            {awards.map((award) => (
              <li key={award}>{award}</li>
            ))}
          </ul>
        )}
        <div className={styles.bio}>{children}</div>
        <SourceRef source={source} />
      </div>
    </article>
  );
}
