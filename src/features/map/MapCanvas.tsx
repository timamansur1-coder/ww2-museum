import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import type { MappedEvent } from './mapState';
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

const toCollection = (events: readonly MappedEvent[]) => ({
  type: 'FeatureCollection' as const,
  features: events.map((e) => ({
    type: 'Feature' as const,
    properties: { id: e.id },
    geometry: { type: 'Point' as const, coordinates: [e.location.lon, e.location.lat] },
  })),
});

// Полностью локальный стиль: ни тайл-серверов, ни ключей, ни шрифтов-глифов (текста на карте нет)
const STYLE: StyleSpecification = {
  version: 8,
  sources: {
    land: {
      type: 'geojson',
      data: new URL(`${import.meta.env.BASE_URL}map/ne_110m_land.geojson`, location.href).href,
    },
    grid: { type: 'geojson', data: graticule() },
    events: { type: 'geojson', data: toCollection([]) },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': C.bg } },
    { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': C.land } },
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
    {
      id: 'events',
      type: 'circle',
      source: 'events',
      paint: {
        'circle-radius': 6,
        'circle-color': C.point,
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
};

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
  selectedId: string | null;
  onSelect: (id: string) => void;
  reduced: boolean;
}

/** Холст MapLibre. Грузится лениво: maplibre-gl не попадает в основной бандл. */
export default function MapCanvas({ events, selectedId, onSelect, reduced }: MapCanvasProps) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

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
        style: STYLE,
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
    if (ready) mapRef.current?.getSource<GeoJSONSource>('events')?.setData(toCollection(events));
  }, [ready, events]);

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
