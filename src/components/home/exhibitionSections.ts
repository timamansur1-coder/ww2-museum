import type { MediaItem } from '../../types/history';

/** Поля снимка, нужные карточке: копия записи из реестра `media.ts`. */
export type ExhibitionPhoto = Pick<
  MediaItem,
  | 'id'
  | 'src'
  | 'alt'
  | 'author'
  | 'year'
  | 'license'
  | 'licenseUrl'
  | 'pageUrl'
  | 'width'
  | 'height'
>;

export interface ExhibitionSection {
  to: string;
  title: string;
  /** Анонс описывает устройство экспозиции, без новых исторических утверждений */
  note: string;
  photo: ExhibitionPhoto;
  /** object-position кадра: без обрезки лиц при object-fit: cover */
  focus: string;
}

/**
 * Витрина «Экспозиция музея» на главной: шесть разделов и по одному снимку 1939–1945 гг.
 * Снимки скопированы из реестра `media.ts`, а не импортированы: главная входит в основной
 * бандл, а реестр грузится лениво вместе с залами. Совпадение с реестром проверяет тест.
 */
export const EXHIBITION: readonly ExhibitionSection[] = [
  {
    to: '/map',
    title: 'Карта и хронология 1939–1945',
    note: 'Интерактивный атлас: шкала времени по месяцам, смена границ на схеме и ключевые события на карте.',
    focus: '50% 35%',
    photo: {
      id: 'war-moscow',
      src: '/images/war/moscow.jpg',
      alt: 'Аэростат заграждения над памятником А. С. Пушкину в Москве',
      author: 'Наум Грановский / РИА Новости',
      year: '1941',
      license: 'CC BY-SA 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
      pageUrl:
        'https://commons.wikimedia.org/wiki/File:RIAN_archive_43140_Barrage_balloon_above_the_Pushkin_monument.jpg',
      width: 1024,
      height: 833,
    },
  },
  {
    to: '/war',
    title: 'Ход войны и пять решающих кампаний',
    note: 'Причины, участники и ход войны с сентября 1939 по сентябрь 1945 года; пять кампаний — в отдельных очерках.',
    focus: '50% 55%',
    photo: {
      id: 'war-normandy',
      src: '/images/war/normandy.jpg',
      alt: 'Американские солдаты бредут по воде от десантного катера к пляжу «Омаха»',
      author: 'Роберт Ф. Сарджент / Береговая охрана США',
      year: '1944',
      license: 'Общественное достояние',
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Into_the_Jaws_of_Death_23-0455M_edit.jpg',
      width: 1200,
      height: 966,
    },
  },
  {
    to: '/figures',
    title: 'Личности эпохи',
    note: 'Справки о руководителях держав, полководцах, учёных и героях — у каждой ссылка на источник.',
    focus: '55% 30%',
    photo: {
      id: 'person-chuikov',
      src: '/images/figures/chuikov.jpg',
      alt: 'В. И. Чуйков и К. А. Гуров в Сталинграде',
      author: 'Автор неизвестен / Главархив Москвы',
      year: '1942',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0',
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Vasily_Chuikov_(mos.ru)_01.jpg',
      width: 600,
      height: 423,
    },
  },
  {
    to: '/kyrgyzstan',
    title: 'Кыргызстан в годы войны',
    note: 'Мобилизация и Панфиловская дивизия, Герои Советского Союза, работа тыла и эвакуация.',
    focus: '50% 18%',
    photo: {
      id: 'person-panfilov',
      src: '/images/figures/panfilov.jpg',
      alt: 'Портрет И. В. Панфилова',
      author: 'Михаил Калашников / ТАСС',
      year: '1941',
      license: 'Общественное достояние',
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Photo_of_Ivan_Panfilov.jpg',
      width: 600,
      height: 827,
    },
  },
  {
    to: '/holocaust',
    title: 'Холокост',
    note: 'Зал памяти: преследование, гетто, массовые расстрелы, лагеря смерти, сопротивление и освобождение.',
    focus: '50% 50%',
    photo: {
      id: 'holocaust-warsaw-ghetto-wall',
      src: '/images/holocaust/warsaw-ghetto-wall.jpg',
      alt: 'Прохожие на улице вдоль высокой стены гетто',
      author: 'Автор неизвестен',
      year: '1940',
      license: 'Общественное достояние',
      pageUrl:
        'https://commons.wikimedia.org/wiki/File:Warsaw_Ghetto_wall_at_the_edge_of_Plac_%C5%BBelaznej_Bramy.jpg',
      width: 1200,
      height: 903,
    },
  },
  {
    to: '/nuclear',
    title: 'Атомная эра',
    note: 'От открытия деления ядра до Манхэттенского проекта и атомных бомбардировок Хиросимы и Нагасаки.',
    focus: '50% 45%',
    photo: {
      id: 'nuclear-trinity',
      src: '/images/nuclear/trinity.jpg',
      alt: 'Облако взрыва над пустыней на испытании Trinity',
      author: 'Министерство энергетики США',
      year: '1945',
      license: 'Общественное достояние',
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Trinity_Detonation_T%26B.jpg',
      width: 1200,
      height: 706,
    },
  },
];
