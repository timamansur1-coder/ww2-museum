import { Link } from 'react-router';
import { toRoman } from '../editorial/roman';
import { Caption } from '../ui/Caption';
import { EXHIBITION } from './exhibitionSections';
import styles from './Exhibition.module.css';

export const EXHIBITION_ID = 'exhibition';

/**
 * «Экспозиция музея» на главной: шесть разделов редакционной сеткой (7/5, 5/7, 7/5 на десктопе,
 * две колонки на планшете, одна на телефоне). Вся карточка кликабельна через растянутую ссылку
 * заголовка; ссылки подписи к снимку лежат над ней. У кадров фиксированные пропорции:
 * высота блока не меняется после загрузки снимков, и пины сцен ниже не смещаются.
 */
export function Exhibition() {
  return (
    <section
      id={EXHIBITION_ID}
      className={styles.section}
      aria-labelledby="exhibition-title"
      tabIndex={-1}
    >
      <div className={styles.inner}>
        <div className={styles.head}>
          <h2 id="exhibition-title" className={styles.heading}>
            Экспозиция музея
          </h2>
          <p className={styles.lead}>
            Шесть разделов: атлас войны, залы о её ходе, людях, Кыргызстане, Холокосте и атомной
            эре.
          </p>
        </div>
        <ol className={styles.grid}>
          {EXHIBITION.map((s, i) => {
            const n = toRoman(i + 1);
            const { photo } = s;
            return (
              <li key={s.to} className={styles.card}>
                <figure className={styles.figure}>
                  <div className={styles.frame}>
                    <img
                      src={import.meta.env.BASE_URL + photo.src.slice(1)}
                      alt={photo.alt}
                      width={photo.width}
                      height={photo.height}
                      loading="lazy"
                      decoding="async"
                      style={{ objectPosition: s.focus }}
                    />
                  </div>
                  <Caption as="figcaption">
                    Фото: {photo.author}, {photo.year}. Лицензия:{' '}
                    {photo.licenseUrl ? (
                      <a href={photo.licenseUrl} rel="license noreferrer">
                        {photo.license}
                      </a>
                    ) : (
                      photo.license
                    )}
                    . <a href={photo.pageUrl}>Страница файла на Wikimedia Commons</a>
                  </Caption>
                </figure>
                <div className={styles.text}>
                  <span className={styles.number} aria-hidden="true">
                    {n}
                  </span>
                  <h3 className={styles.title}>
                    <Link to={s.to} className={styles.link}>
                      <span className="visually-hidden">Раздел {n}: </span>
                      {s.title}
                    </Link>
                  </h3>
                  <p className={styles.note}>{s.note}</p>
                  <span className={styles.go} aria-hidden="true">
                    Перейти в раздел
                    <svg viewBox="0 0 16 16" width="16" height="16">
                      <path d="M2 8h11M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
