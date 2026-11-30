import { useState, type ReactNode } from 'react';
import { Caption } from './Caption';
import styles from './ui.module.css';

interface FigureProps {
  src: string;
  alt: string;
  /** Обязательны: резервируют место и защищают от CLS */
  width: number;
  height: number;
  caption?: ReactNode;
  /** true — для первого экрана (LCP): без lazy, с высоким приоритетом */
  priority?: boolean;
}

/** Архивное изображение с подписью; при ошибке загрузки — плейсхолдер в стиле архивной карточки. */
export function Figure({ src, alt, width, height, caption, priority = false }: FigureProps) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={styles.figure}>
      {failed ? (
        <div
          className={styles.placeholder}
          role="img"
          aria-label={alt}
          style={{ aspectRatio: `${width} / ${height}` }}
        >
          <span className={styles.placeholderText} aria-hidden="true">
            Изображение недоступно
          </span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onError={() => setFailed(true)}
        />
      )}
      {caption !== undefined && <Caption as="figcaption">{caption}</Caption>}
    </figure>
  );
}
