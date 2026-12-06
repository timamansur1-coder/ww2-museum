import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Chapter } from '../components/editorial/Chapter';
import { ChapterNav } from '../components/editorial/ChapterNav';
import { SourceRef } from '../components/ui/SourceRef';
import { SourcesPanel } from '../components/ui/SourcesPanel';
import type { Source } from '../types/history';
import styles from './HallLayout.module.css';

export interface HallChapter {
  id: string;
  title: string;
  /** Основной текст главы (центральная колонка) */
  body: ReactNode;
  /** Маргиналии: фото, врезки, цитаты, карточки — правая колонка на десктопе, после текста на узком */
  margin?: ReactNode;
  /** Источники текста главы — список под текстом */
  sources?: readonly Source[];
  /** Событие реестра для ссылки «Показать на карте» (/map?event=…) */
  mapEventId?: string;
}

interface HallLayoutProps {
  title: string;
  lead: ReactNode;
  /** Должен быть стабильным массивом (константой модуля): по нему ChapterNav ставит наблюдатели */
  chapters: readonly HallChapter[];
  /** Блок между шапкой и главами (мемориальное вступление и т. п.) */
  intro?: ReactNode;
  /** Мини-хронология зала: в левой колонке под оглавлением; на узком экране — после глав */
  timeline?: { title: string; content: ReactNode };
  /** Тихий режим зала: больше воздуха, медленный ритм (Холокост, план 6.6) */
  quiet?: boolean;
  /** Источники страницы для блока «Источники и архивные ссылки» */
  sources?: readonly Source[];
}

/**
 * Экспозиционный разворот зала (F5-02): слева — оглавление и хронология (sticky), в центре —
 * текст глав, справа — маргиналии каждой главы. Ниже 1100px — один поток в порядке DOM.
 */
export function HallLayout({
  title,
  lead,
  chapters,
  intro,
  timeline,
  quiet = false,
  sources = [],
}: HallLayoutProps) {
  return (
    <div className={`${styles.hall} ${quiet ? styles.quiet : ''}`}>
      <header className={styles.head}>
        <h1>{title}</h1>
        <div className={styles.lead}>{lead}</div>
      </header>
      {intro}
      <div className={styles.body}>
        {/* Своя прокрутка левой колонки: Lenis не перехватывает колесо над ней */}
        <div className={styles.rail} data-lenis-prevent>
          <div className={styles.nav}>
            <ChapterNav chapters={chapters} label="Главы зала" />
          </div>
          {timeline && (
            <aside className={styles.timeline} aria-labelledby="hall-timeline-title">
              <h2 id="hall-timeline-title" className={styles.timelineTitle}>
                {timeline.title}
              </h2>
              {timeline.content}
            </aside>
          )}
        </div>
        <div className={styles.chapters}>
          {chapters.map((chapter, i) => (
            <Chapter key={chapter.id} id={chapter.id} number={i + 1} title={chapter.title}>
              <div className={styles.spread}>
                <div className={styles.text}>
                  {chapter.body}
                  {chapter.sources && chapter.sources.length > 0 && (
                    <ul className={styles.refs} aria-label={`Источники главы «${chapter.title}»`}>
                      {chapter.sources.map((s) => (
                        <li key={s.id}>
                          <SourceRef source={s} />
                        </li>
                      ))}
                    </ul>
                  )}
                  {chapter.mapEventId && (
                    <p className={styles.mapLink}>
                      <Link to={`/map?event=${chapter.mapEventId}`}>Показать на карте</Link>
                    </p>
                  )}
                </div>
                {chapter.margin && <div className={styles.margin}>{chapter.margin}</div>}
              </div>
            </Chapter>
          ))}
        </div>
      </div>
      <SourcesPanel sources={sources} />
    </div>
  );
}
