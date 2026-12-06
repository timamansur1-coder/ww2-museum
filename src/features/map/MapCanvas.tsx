import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { HOLDERS, iconUrl } from './atlas';
import { SLICES, spanOf, type MappedEvent } from './mapState';
import styles from './MapCanvas.module.css';

// MapLibre ищет воркер рядом со своим модулем, а Vite склеивает его в чанк: отдаём файл воркера ассетом
setWorkerUrl(workerUrl);

// MapLibre не читает CSS-переменные: значения продублированы из tokens.css
const C = {
  bg: '#151513', // --c-charcoal-900
  land: '#22211e', // --c-charcoal-700
  coast: '#3a3833', // --c-charcoal-500
  grid: '#8f887a', // --c-ivory-500
  point: '#56613f', // --c-military-500
  ivory: '#efe8d8', // --c-ivory-100
  black: '#0a0a09', // --c-black
};

/** Сетка меридианов и параллелей через 15°. */
function graticule(step = 15) {
  const lines: [number, number][][] = [];
  for (let lon = -180; lon <= 180; lon += step)
    lines.push([
      [lon, -80],
      [lon, 80],
    ]);
  for (let lat = -75; lat <= 75; lat += step)
    lines.push([
      [-180, lat],
      [180, lat],
    ]);
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'MultiLineString' as const, coordinates: lines },
  };
}

/** Точки событий, начавшихся к выбранному месяцу; завершённые — приглушены. */
const toCollection = (events: readonly MappedEvent[], month: number) => ({
  type: 'FeatureCollection' as const,
  features: events
    .filter((e) => spanOf(e).from <= month)
    .map((e) => ({
      type: 'Feature' as const,
      properties: { id: e.id, past: spanOf(e).to < month },
      geometry: { type: 'Point' as const, coordinates: [e.location.lon, e.location.lat] },
    })),
});

const mapUrl = (file: string) =>
  new URL(`${import.meta.env.BASE_URL}map/${file}`, location.href).href;
const TERRITORY_OPACITY = 0.5;
const FLAG_OPACITY = 0.9;

/** Цвет заливки территории по держателю (`holder` в territories.geojson). */
// приведение: типы MapLibre не описывают match с переменным числом пар «значение — цвет»
const HOLDER_FILL = [
  'match',
  ['get', 'holder'],
  ...HOLDERS.flatMap((h) => [h.id, h.fill]),
  C.land,
] as unknown as ExpressionSpecification;
const ICON_SIZE: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 0.5, 0.6, 3, 1];

// Полностью локальный стиль: ни тайл-серверов, ни ключей, ни шрифтов-глифов (текста на карте нет).
// Территории — схема из public/map/territories.geojson; поверх неё «маска океана» обрезает
// полигоны по береговой линии. Срезы переключаются прозрачностью (fill-opacity-transition).
// Флаги — значки по одному на каждую часть территории (MapLibre ставит их в «полюс недоступности»
// полигона), поверх маски океана; переключаются вместе с заливкой.
const style = (reduced: boolean): StyleSpecification => ({
  version: 8,
  sources: {
    land: { type: 'geojson', data: mapUrl('ne_110m_land.geojson') },
    territories: { type: 'geojson', data: mapUrl('territories.geojson') },
    ocean: { type: 'geojson', data: mapUrl('ocean-mask.geojson') },
    grid: { type: 'geojson', data: graticule() },
    events: { type: 'geojson', data: toCollection([], 0) },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': C.bg } },
    { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': C.land } },
    ...SLICES.map((s) => ({
      id: `territory-${s.id}`,
      type: 'fill' as const,
      source: 'territories',
      filter: ['==', ['get', 'slice'], s.id] as ['==', ['get', string], string],
      paint: {
        'fill-color': HOLDER_FILL,
        'fill-opacity': 0,
        'fill-opacity-transition': { duration: reduced ? 0 : 900, delay: 0 },
      },
    })),
    { id: 'ocean', type: 'fill', source: 'ocean', paint: { 'fill-color': C.bg } },
    {
      id: 'coast',
      type: 'line',
      source: 'land',
      paint: { 'line-color': C.coast, 'line-width': 1 },
    },
    {
      id: 'grid',
      type: 'line',
      source: 'grid',
      paint: { 'line-color': C.grid, 'line-width': 0.5, 'line-opacity': 0.25 },
    },
    ...SLICES.map((s) => ({
      id: `flags-${s.id}`,
      type: 'symbol' as const,
      source: 'territories',
      filter: ['==', ['get', 'slice'], s.id] as ['==', ['get', string], string],
      layout: {
        'icon-image': ['concat', 'flag-', ['get', 'holder']] as ['concat', string, ['get', string]],
        // все срезы лежат друг на друге: значки не вытесняют друг друга, видимость — прозрачностью
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-size': ICON_SIZE,
      },
      paint: {
        'icon-opacity': 0,
        'icon-opacity-transition': { duration: reduced ? 0 : 900, delay: 0 },
      },
    })),
    {
      id: 'events',
      type: 'circle',
      source: 'events',
      paint: {
        'circle-radius': 6,
        'circle-color': C.point,
        'circle-opacity': ['case', ['get', 'past'], 0.45, 1],
        'circle-stroke-opacity': ['case', ['get', 'past'], 0.45, 1],
        'circle-stroke-color': C.ivory,
        'circle-stroke-width': 1,
      },
    },
    {
      id: 'event-selected',
      type: 'circle',
      source: 'events',
      filter: ['==', ['get', 'id'], ''],
      paint: {
        'circle-radius': 9,
        'circle-color': C.ivory,
        'circle-stroke-color': C.black,
        'circle-stroke-width': 2,
      },
    },
  ],
});

const LOCALE = {
  'Map.Title': 'Карта событий. Те же события перечислены в списке под картой',
  'NavigationControl.ZoomIn': 'Приблизить',
  'NavigationControl.ZoomOut': 'Отдалить',
  'CooperativeGesturesHandler.WindowsHelpText':
    'Чтобы изменить масштаб, прокручивайте с зажатым Ctrl',
  'CooperativeGesturesHandler.MacHelpText': 'Чтобы изменить масштаб, прокручивайте с зажатым ⌘',
  'CooperativeGesturesHandler.MobileHelpText': 'Двигайте карту двумя пальцами',
};

interface MapCanvasProps {
  events: readonly MappedEvent[];
  month: number;
  sliceId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  reduced: boolean;
}

/** Холст MapLibre. Грузится лениво: maplibre-gl не попадает в основной бандл. */
export default function MapCanvas({
  events,
  month,
  sliceId,
  selectedId,
  onSelect,
  reduced,
}: MapCanvasProps) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const reducedAtStart = useRef(reduced);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: style(reducedAtStart.current),
        center: [20, 30],
        zoom: 1,
        minZoom: 0.5,
        maxZoom: 7,
        renderWorldCopies: false,
        attributionControl: false, // подпись об источнике подложки — текстом под картой
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        // Один палец и колесо прокручивают страницу; карта — двумя пальцами или с Ctrl/⌘
        cooperativeGestures: true,
        locale: LOCALE,
      });
    } catch {
      // WebGL есть в браузере, но контекст не создаётся (драйвер, блокировка GPU)
      queueMicrotask(() => setFailed(true));
      return;
    }
    map.touchZoomRotate.disableRotation();
    // Узоры флагов (SVG) грузятся по запросу стиля: flag-<держатель>. Resolver, а не событие
    // styleimagemissing: MapLibre ждёт его до проверки и не пишет «Image … could not be loaded»
    map.setMissingStyleImageResolver(async (id) => {
      const holder = HOLDERS.find((h) => `flag-${h.id}` === id);
      if (!holder) return;
      const img = new Image();
      img.src = iconUrl(holder);
      await img.decode();
      // карта могла быть снята, а узор — добавлен параллельным запросом, пока шла декодировка
      if (mapRef.current === map && !map.hasImage(id)) map.addImage(id, img, { pixelRatio: 2 });
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => setReady(true));
    map.on('error', () => setFailed(true));
    map.on('click', 'events', (e: MapLayerMouseEvent) => {
      const id: unknown = e.features?.[0]?.properties['id'];
      if (typeof id === 'string') onSelectRef.current(id);
    });
    map.on('mouseenter', 'events', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'events', () => (map.getCanvas().style.cursor = ''));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready)
      mapRef.current?.getSource<GeoJSONSource>('events')?.setData(toCollection(events, month));
  }, [ready, events, month]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    for (const s of SLICES) {
      const on = s.id === sliceId;
      map.setPaintProperty(`territory-${s.id}`, 'fill-opacity', on ? TERRITORY_OPACITY : 0);
      map.setPaintProperty(`flags-${s.id}`, 'icon-opacity', on ? FLAG_OPACITY : 0);
    }
  }, [ready, sliceId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.setFilter('event-selected', ['==', ['get', 'id'], selectedId ?? '']);
    const target = events.find((e) => e.id === selectedId);
    if (!target) return;
    const view = {
      center: [target.location.lon, target.location.lat] as [number, number],
      zoom: Math.max(map.getZoom(), 3),
    };
    // reduced motion: мгновенный переход без перелёта
    if (reduced) map.jumpTo(view);
    else map.flyTo({ ...view, duration: 1200, essential: false });
  }, [ready, events, selectedId, reduced]);

  return (
    <>
      <div ref={box} className={styles.map} hidden={failed} />
      {failed && (
        <p className={styles.note} role="status">
          Карта не загрузилась. Все события перечислены в списке ниже.
        </p>
      )}
    </>
  );
}
