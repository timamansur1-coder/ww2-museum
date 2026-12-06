import type { MediaItem } from '../../types/history';
import { Figure } from './Figure';

/**
 * Фотография из реестра медиа: подпись, автор и год, лицензия и ссылка на страницу файла.
 * Размеры из реестра резервируют место (без CLS), загрузка ленивая.
 */
export function MediaFigure({ media }: { media: MediaItem }) {
  return (
    <Figure
      src={import.meta.env.BASE_URL + media.src.slice(1)}
      alt={media.alt}
      width={media.width}
      height={media.height}
      caption={
        <>
          {media.caption} Фото: {media.author}, {media.year}. Лицензия:{' '}
          {media.licenseUrl ? (
            <a href={media.licenseUrl} rel="license noreferrer">
              {media.license}
            </a>
          ) : (
            media.license
          )}
          . <a href={media.pageUrl}>Страница файла на Wikimedia Commons</a>
        </>
      }
    />
  );
}
