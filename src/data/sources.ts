import type { Source } from '../types/history';

// Только страницы, которые открыты и прочитаны 30.11.2026 (выдержки — в отчёте F4-01 для сверки).
// Шифр (reference) указан, только если он приведён на самой странице. Лицензия — только если указана.

const BSE = 'Большая советская энциклопедия. 3-е изд. — М.: Советская энциклопедия, 1969–1978';
const BSE_REF = 'БСЭ, 3-е изд.; электронная копия на dic.academic.ru';
const ACCESSED = '2026-11-30';

const bse = (id: string, title: string, path: string): Source => ({
  id,
  title,
  publisher: BSE,
  kind: 'encyclopedia',
  reference: BSE_REF,
  url: `https://dic.academic.ru/dic.nsf/bse/${path}`,
  accessedAt: ACCESSED,
});

export const sources: Source[] = [
  bse('bse-moscow-battle', 'Московская битва 1941–42', '110893/Московская'),
  bse('bse-stalingrad-battle', 'Сталинградская битва 1942–43', '135501'),
  bse('bse-kursk-battle', 'Курская битва 1943', '101276/Курская'),
  bse('bse-zhukov', 'Жуков Георгий Константинович', '87502/Жуков'),
  bse('bse-rokossovsky', 'Рокоссовский Константин Константинович', '128050/Рокоссовский'),
  bse('bse-panfilov', 'Панфилов Иван Васильевич', '118308/Панфилов'),
  bse('bse-chuikov', 'Чуйков Василий Иванович', '150630/Чуйков'),
  bse('bse-kurchatov', 'Курчатов Игорь Васильевич', '101321/Курчатов'),
  {
    id: 'ushmm-invasion-of-poland',
    title: 'Invasion of Poland, Fall 1939',
    publisher: 'United States Holocaust Memorial Museum. Holocaust Encyclopedia',
    kind: 'museum',
    url: 'https://encyclopedia.ushmm.org/content/en/article/invasion-of-poland-fall-1939',
    accessedAt: ACCESSED,
  },
  {
    id: 'ushmm-invasion-of-ussr',
    title: 'Invasion of the Soviet Union, June 1941',
    publisher: 'United States Holocaust Memorial Museum. Holocaust Encyclopedia',
    kind: 'museum',
    url: 'https://encyclopedia.ushmm.org/content/en/article/invasion-of-the-soviet-union-june-1941',
    accessedAt: ACCESSED,
  },
  {
    id: 'ushmm-ww2-in-depth',
    title: 'World War II: In Depth',
    publisher: 'United States Holocaust Memorial Museum. Holocaust Encyclopedia',
    kind: 'museum',
    url: 'https://encyclopedia.ushmm.org/content/en/article/world-war-ii-in-depth',
    accessedAt: ACCESSED,
  },
  {
    id: 'ushmm-d-day',
    title: 'D-Day',
    publisher: 'United States Holocaust Memorial Museum. Holocaust Encyclopedia',
    kind: 'museum',
    url: 'https://encyclopedia.ushmm.org/content/en/article/d-day',
    accessedAt: ACCESSED,
  },
  {
    id: 'nam-el-alamein',
    title: 'Second Battle of El Alamein',
    publisher: 'National Army Museum (London)',
    kind: 'museum',
    url: 'https://www.nam.ac.uk/explore/battle-alamein',
    accessedAt: ACCESSED,
  },
  {
    id: 'nam-montgomery',
    title: 'Bernard Law Montgomery: Unbeatable and unbearable',
    publisher: 'National Army Museum (London)',
    kind: 'museum',
    url: 'https://www.nam.ac.uk/explore/bernard-montgomery',
    accessedAt: ACCESSED,
  },
  {
    id: 'nam-defeat-west',
    title: 'Defeat in the West, 1940',
    publisher: 'National Army Museum (London)',
    kind: 'museum',
    url: 'https://www.nam.ac.uk/explore/defeat-west',
    accessedAt: ACCESSED,
  },
  {
    id: 'nww2m-midway',
    title: 'Battle of Midway',
    publisher: 'The National WWII Museum (New Orleans)',
    kind: 'museum',
    url: 'https://www.nationalww2museum.org/war/topics/battle-of-midway',
    accessedAt: ACCESSED,
  },
  {
    id: 'nps-eisenhower',
    title: 'Dwight D. Eisenhower',
    publisher: 'U.S. National Park Service. Dwight D. Eisenhower Memorial',
    kind: 'official-report',
    url: 'https://www.nps.gov/ddem/learn/historyculture/ikebio.htm',
    accessedAt: ACCESSED,
  },
  {
    id: 'nps-military-leaders',
    title: 'Military Leaders — American Military',
    publisher: 'U.S. National Park Service',
    kind: 'official-report',
    url: 'https://www.nps.gov/subjects/military/leaders.htm',
    accessedAt: ACCESSED,
  },
  {
    id: 'nara-surrender-of-japan',
    title: 'Surrender of Japan (1945). Instrument of Surrender',
    publisher: 'U.S. National Archives and Records Administration',
    kind: 'document',
    reference:
      'Instrument of Surrender; September 2, 1945; Records of the U.S. Joint Chiefs of Staff; Record Group 218; National Archives',
    url: 'https://www.archives.gov/milestone-documents/surrender-of-japan',
    accessedAt: ACCESSED,
  },
  {
    id: 'nara-day-of-infamy',
    title:
      '«A Date Which Will Live in Infamy»: The First Typed Draft of Franklin D. Roosevelt’s War Address',
    publisher: 'U.S. National Archives and Records Administration',
    kind: 'document',
    reference:
      'Franklin D. Roosevelt Library; Speeches of President Franklin D. Roosevelt 1933–1945',
    url: 'https://www.archives.gov/education/lessons/day-of-infamy',
    accessedAt: ACCESSED,
  },
  {
    id: 'ahf-hiroshima-nagasaki',
    title: 'Bombings of Hiroshima and Nagasaki — 1945',
    publisher: 'Atomic Heritage Foundation / National Museum of Nuclear Science & History',
    kind: 'database',
    url: 'https://ahf.nuclearmuseum.org/ahf/history/bombings-hiroshima-and-nagasaki-1945/',
    accessedAt: ACCESSED,
  },
  {
    id: 'ahf-oppenheimer',
    title: 'J. Robert Oppenheimer',
    publisher: 'Atomic Heritage Foundation / National Museum of Nuclear Science & History',
    kind: 'database',
    url: 'https://ahf.nuclearmuseum.org/ahf/profile/j-robert-oppenheimer/',
    accessedAt: ACCESSED,
  },
];
