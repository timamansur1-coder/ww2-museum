# F4-01: таблица сверки событий и биографий

> **F4-02:** владелец утвердил сверку, записи переведены в `verified: true`. Уточнения (годы жизни Жукова и Чуйкова, рамки Нормандии) — в `docs/F4-02-source-check.md`.

Все записи в `src/data/events.ts`, `src/data/campaigns.ts` и `src/data/figures.ts` внесены с `verified: false`. По CONTENT_GUIDE (раздел 3) их сверяет человек, не являющийся автором записи (автор — Claude). После сверки владелец ставит `verified: true`, и запись появится в production.

Цитаты взяты дословно со страниц, открытых 30.11.2026. Ссылки — в `src/data/sources.ts`.

## События

| id                    | Дата в записи           | Источник                                 | Цитата со страницы                                                                                                                                                                        |
| --------------------- | ----------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| invasion-of-poland    | 1939-09-01              | USHMM, Invasion of Poland                | «German troops invaded Poland on September 1, 1939»; «declared war on Germany on September 3, 1939»; «the Soviet Union invaded Poland from the east on September 17»                      |
| dunkirk-evacuation    | 1940-05-26 — 06-03      | NAM, Defeat in the West                  | «on 26 May … Lord Gort was ordered to evacuate through Dunkirk»; «By 3 June 1940 … taken off the Dunkirk beaches and shipped back to England»                                             |
| invasion-of-ussr      | 1941-06-22              | USHMM, Invasion of the Soviet Union      | «Under the codename Operation “Barbarossa,” Nazi Germany invaded the Soviet Union on June 22, 1941»                                                                                       |
| battle-of-moscow      | 1941-09-30 — 1942-04-20 | БСЭ, Московская битва 1941–42            | «с 30 сентября 1941 по 20 апреля 1942»; «Контрнаступление началось 5—6 декабря на фронте от Калинина до Ельца»                                                                            |
| pearl-harbor          | 1941-12-07              | NARA, «A Date Which Will Live in Infamy» | «Early in the afternoon of December 7, 1941 … told that the Japanese had attacked Pearl Harbor»                                                                                           |
| battle-of-midway      | 1942-06-03 — 06-07      | National WWII Museum, Battle of Midway   | «The five-day battle, fought from June 3-7, 1942»; названия авианосцев Akagi, Kaga, Soryu, Hiryu — там же                                                                                 |
| battle-of-stalingrad  | 1942-07-17 — 1943-02-02 | БСЭ, Сталинградская битва 1942–43        | «с 17 июля 1942 по 2 февраля 1943»; «оборонительный (17 июля — 18 ноября 1942) и наступательный (19 ноября 1942 — 2 февраля 1943)»                                                        |
| el-alamein            | 1942-10-23 — 11-04      | NAM, Second Battle of El Alamein         | «between 23 October and 4 November 1942»; Монтгомери — «In August 1942, he was appointed Eighth Army's commander»                                                                         |
| north-africa-landings | 1942-11-08              | NAM, Second Battle of El Alamein         | «the Allied landings on the coast of Algeria and Morocco»; «The landings began on 8 November»                                                                                             |
| battle-of-kursk       | 1943-07-05 — 08-23      | БСЭ, Курская битва 1943                  | «с 5 июля по 23 августа 1943»; «оборонительное сражение (5—23 июля) и контрнаступление (12 июля — 23 августа)»                                                                            |
| normandy-landings     | 1944-06-06              | USHMM, D-Day                             | «on June 6, 1944, marked the launch of Operation Overlord»; «under the overall command of US General Dwight D. Eisenhower, Supreme Commander»; пляжи «Utah, Omaha, Gold, Juno, and Sword» |
| surrender-reims       | 1945-05-07              | USHMM, World War II: In Depth            | «On May 7, 1945, Germany surrendered unconditionally to the western Allies at Reims»                                                                                                      |
| surrender-karlshorst  | 1945-05-08              | БСЭ, Жуков; USHMM                        | БСЭ: «8 мая 1945 в Карлсхорсте (Берлин) принял капитуляцию фашистской Германии»; USHMM: «and on May 9 to the Soviets in Berlin» — **расхождение дат показано в тексте записи**            |
| hiroshima             | 1945-08-06              | AHF                                      | «On August 6, 1945, the United States dropped an atomic bomb on the city of Hiroshima»                                                                                                    |
| nagasaki              | 1945-08-09              | AHF                                      | «a second atomic bomb was dropped on Nagasaki on August 9»                                                                                                                                |
| surrender-of-japan    | 1945-09-02              | NARA, Surrender of Japan; USHMM          | «this instrument of surrender was signed on September 2, 1945»; «on the deck of the USS Missouri in Tokyo Bay»                                                                            |

Координаты — точка названного места (город, атолл, залив, побережье), не линия фронта. Для «Нападения на СССР» точка — Брест с подписью «Западная граница СССР (Брест)»: в источнике конкретного места нет, это решение для карты.

## Биографии

| id          | Годы и роль в записи                        | Источник              | Цитата со страницы                                                                                                                                                         |
| ----------- | ------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| zhukov      | род. 1896; Маршал (1943), четырежды Герой   | БСЭ                   | «р. 19.11(1.12).1896»; «Маршал Советского Союза (18.1.1943)»; «четырежды Герой Советского Союза (29.8. 1939, 29.7.1944, 1.6.1945, 1.12.1956)»                              |
| rokossovsky | 1896–1968; Маршал (1944), дважды Герой      | БСЭ                   | «9(21).12.1896 … ‒ 3.8.1968»; «16-й армией на Западном фронте (август 1941 ‒ июль 1942)»; «Донским (сентябрь 1942 ‒ февраль 1943)»; «Центральным (февраль ‒ октябрь 1943)» |
| chuikov     | род. 1900; Маршал (1955), дважды Герой      | БСЭ                   | «р. 31.1(12.2).1900»; «62-й (сентябрь 1942 ‒ апрель 1943)»; «дважды Герой Советского Союза (19.3.1944 и 6.4.1945)»                                                         |
| panfilov    | 1893–1941; генерал-майор, Герой (посмертно) | БСЭ                   | «20.12. 1892 (1.1.1893)» — «19.11.1941, деревня Гуськово Волоколамского района»; «командовал 316-й стрелковой дивизией»; «Герой Советского Союза (12.4.1942, посмертно)»   |
| eisenhower  | 1890–1969                                   | USHMM D-Day; NPS      | «born on October 14, 1890»; «After passing away in 1969»; «In 1952 he ran for president … and won»; «Eisenhower left the White House in 1961»                              |
| montgomery  | 1887–1976; фельдмаршал                      | NAM                   | «born in London in 1887»; «died … on 24 March 1976»; «appointed Montgomery commander of the Eighth Army»; «In June 1944, Montgomery commanded all the ground forces»       |
| nimitz      | 1885–1966                                   | NPS, Military Leaders | «Born: 1885»; «Died: 1966»; «On December 31, 1941 he assumed command of the Pacific Fleet»; «On September 2, 1945, Nimitz signed for the United States»                    |
| oppenheimer | 1904–1967                                   | AHF                   | «J. Robert Oppenheimer (1904-1967)»; «director of the Los Alamos Laboratory»; в хронологии на странице: 1943–1945                                                          |
| kurchatov   | 1903–1960; академик (1943)                  | БСЭ                   | «30.12.1902 (12.1.1903)» — «7.2.1960»; «академик АН СССР (1943)»; «С 1943 К. возглавлял научные работы, связанные с атомной проблемой»; «первая сов. атомная бомба (1949)» |

## Что не внесено и почему

- **Ч. Тулебердиев и Д. Асанов.** Не открылись pamyat-naroda.ru, podvignaroda.ru и encyclopedia.mil.ru (соединение отклонено), а также pobeda.srs.kg (502). В БСЭ статей о них нет. Сведения есть только в Википедии и в прессе, а по CONTENT_GUIDE это не источник. Кроме того, источники расходятся в дате указа о награждении Тулебердиева (1943 или 1944).
- **Годы смерти Жукова и Чуйкова.** Их нет в БСЭ 3-го издания (вышла при их жизни), поэтому указан только год рождения.
- **Прорыв блокады Ленинграда (операция «Искра»).** Статья Минобороны не открылась, статья БСЭ не найдена.
- **Мемуары.** Ни одного мемуара в открытом и законно доступном виде прочитать не удалось.
- **Britannica, БРЭ, шифры ЦАМО.** Сайты закрыты для автоматического чтения; шифров ЦАМО на прочитанных страницах нет.

## Расхождения с ТЗ

- **Мидуэй.** В ТЗ указано 4–7 июня 1942, а у источника (National WWII Museum) — «June 3-7, 1942». В записи взяты даты источника.
- **Нормандия.** В ТЗ указано 6 июня — 25 августа 1944. USHMM даёт только 6 июня (начало «Оверлорда») и освобождение Парижа 25 августа; даты окончания кампании на странице нет. В записи — только 6 июня 1944.
