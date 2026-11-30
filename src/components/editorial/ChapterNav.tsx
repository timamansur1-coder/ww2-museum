import { useEffect, useState } from 'react';
import styles from './editorial.module.css';
import { toRoman } from './roman';

export interface ChapterLink {
  /** id секции Chapter */
  id: string;
  title: string;
}

interface ChapterNavProps {
  chapters: readonly ChapterLink[];
  label?: string;
}

/**
 * Оглавление зала. Активная глава — та, что пересекает полосу у середины экрана (IntersectionObserver).
 * Ссылки — обычные якоря: работают без JS и сохраняют нативное перемещение фокуса.
 */
export function ChapterNav({ chapters, label = 'Главы' }: ChapterNavProps) {
  const [active, setActive] = useState(chapters[0]?.id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries.filter((e) => e.isIntersecting).at(-1);
        if (current) setActive(current.target.id);
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    for (const { id } of chapters) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [chapters]);

  return (
    <nav aria-label={label} className={styles.chapterNav}>
      <ol className={styles.navList}>
        {chapters.map((chapter, i) => (
          <li key={chapter.id}>
            <a
              href={`#${chapter.id}`}
              className={styles.navLink}
              aria-current={chapter.id === active ? 'location' : undefined}
              onClick={() => setActive(chapter.id)}
            >
              <span className={styles.navNumber} aria-hidden="true">
                {toRoman(i + 1)}
              </span>
              <span className={styles.navTitle}>{chapter.title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
