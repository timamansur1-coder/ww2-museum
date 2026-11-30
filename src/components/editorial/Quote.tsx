import type { ReactNode } from 'react';
import type { Source } from '../../types/history';
import { SourceRef } from '../ui/SourceRef';
import styles from './editorial.module.css';

interface QuoteProps {
  /** Текст цитаты дословно, как в источнике */
  children: ReactNode;
  author: string;
  /** Должность, дата или обстоятельства, например «из письма с фронта, 1943» */
  context?: string;
  source: Source;
}

/** Документальная цитата с автором и источником. */
export function Quote({ children, author, context, source }: QuoteProps) {
  return (
    <figure className={styles.quote}>
      <blockquote className={styles.quoteText} cite={source.url}>
        {children}
      </blockquote>
      <figcaption className={styles.quoteCaption}>
        <span className={styles.quoteAuthor}>
          — {author}
          {context !== undefined && `, ${context}`}
        </span>
        <SourceRef source={source} />
      </figcaption>
    </figure>
  );
}
