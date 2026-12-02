import type { ReactNode } from 'react';
import { Chapter } from '../components/editorial/Chapter';
import { ChapterNav } from '../components/editorial/ChapterNav';
import { SourcesPanel } from '../components/ui/SourcesPanel';
import type { Source } from '../types/history';
import styles from './HallLayout.module.css';

export interface HallChapter {
  id: string;
  title: string;
  /** Нейтральная аннотация о том, что будет в главе. Не исторический текст. */
  summary: string;
  /** Материалы главы под аннотацией (например, список кампаний с якорями) */
  content?: ReactNode;
}

interface HallLayoutProps {
  title: string;
  lead: ReactNode;
  /** Должен быть стабильным массивом (константой модуля): по нему ChapterNav ставит наблюдатели */
  chapters: readonly HallChapter[];
  /** Блок между шапкой и главами (мемориальное вступление и т. п.) */
  intro?: ReactNode;
  /** Боковая колонка (мини-хронология) с заголовком */
  aside?: { title: string; content: ReactNode };
  /** Тихий режим зала: больше воздуха, медленный ритм (Холокост, план 6.6) */
  quiet?: boolean;
  /** Источники страницы для блока «Источники и архивные ссылки» */
  sources?: readonly Source[];
}

/** Каркас опорного зала: шапка, оглавление (sticky на десктопе) и главы (план, 5.2–5.5). */
export function HallLayout({
  title,
  lead,
  chapters,
  intro,
  aside,
  quiet = false,
  sources = [],
}: HallLayoutProps) {
  return (
    <div className={`${styles.hall} ${quiet ? styles.quiet : ''}`}>
      <header className={styles.head}>
        <h1>{title}</h1>
        <div className={styles.lead}>{lead}</div>
        <p className={styles.status}>
          Тексты глав публикуются по мере проверки: у каждого факта будет ссылка на источник.
        </p>
      </header>
      {intro}
      <div className={`${styles.body} ${aside ? styles.withAside : ''}`}>
        <div className={styles.nav}>
          <ChapterNav chapters={chapters} label="Главы зала" />
        </div>
        <div className={styles.chapters}>
          {chapters.map((chapter, i) => (
            <Chapter key={chapter.id} id={chapter.id} number={i + 1} title={chapter.title}>
              <p className={styles.summary}>{chapter.summary}</p>
              {chapter.content}
            </Chapter>
          ))}
        </div>
        {aside && (
          <aside className={styles.aside} aria-labelledby="hall-aside-title">
            <h2 id="hall-aside-title" className={styles.asideTitle}>
              {aside.title}
            </h2>
            {aside.content}
          </aside>
        )}
      </div>
      <SourcesPanel sources={sources} />
    </div>
  );
}
