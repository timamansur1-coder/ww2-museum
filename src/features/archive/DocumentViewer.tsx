import { useEffect, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useMotion } from '../motion/MotionProvider';
import type { Source } from '../../types/history';
import { KIND_LABELS } from './archiveState';
import styles from './Archive.module.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${iso}T00:00:00`),
  );

interface DocumentViewerProps {
  source: Source;
  onClose: () => void;
}

/**
 * Модальная карточка источника (WCAG 2.1 AA): фокус внутри окна, Escape и клик по фону закрывают,
 * прокрутка страницы заблокирована, после закрытия фокус возвращается на открывший элемент.
 */
export function DocumentViewer({ source, onClose }: DocumentViewerProps) {
  const { lockScroll } = useMotion();
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => lockScroll(), [lockScroll]);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      // Открывший элемент мог пропасть (открытие по ссылке ?source=) — тогда фокус на карточку в списке
      const fallback = document.querySelector<HTMLElement>(
        `#source-${CSS.escape(source.id)} button`,
      );
      (opener?.isConnected && opener !== document.body ? opener : fallback)?.focus();
    };
  }, [source.id]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !dialog.current) return;
    const items = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className={styles.overlay}
      data-testid="viewer-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="viewer-title"
        className={styles.dialog}
        onKeyDown={onKeyDown}
      >
        <header className={styles.dialogHead}>
          <p className="label">{KIND_LABELS[source.kind]}</p>
          <button type="button" className={styles.close} onClick={onClose} data-autofocus>
            Закрыть
          </button>
        </header>
        <h2 id="viewer-title" className={styles.dialogTitle}>
          {source.title}
        </h2>
        <dl className={styles.meta}>
          <dt>Издатель / хранитель</dt>
          <dd>{source.publisher}</dd>
          <dt>Шифр или издание</dt>
          <dd>{source.reference ?? 'Не указаны'}</dd>
          <dt>Лицензия</dt>
          <dd>{source.license ?? 'Не указана'}</dd>
          <dt>Ссылка проверена</dt>
          <dd>{formatDate(source.accessedAt)}</dd>
        </dl>
        {source.url && (
          <a
            className={styles.external}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Открыть первоисточник
            <span className="visually-hidden"> (откроется в новой вкладке)</span>
          </a>
        )}
      </div>
    </div>,
    document.body,
  );
}
