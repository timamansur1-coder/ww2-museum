import { useEffect, useRef } from 'react';
import styles from './FilmGrain.module.css';
import { useMotion } from './MotionProvider';

const TILE = 128; // сторона тайла шума, px
const FRAME_MS = 1000 / 15; // ~15 кадров/с, как у плёнки (план, 7.4)
const MAX_DPR = 1.5;
const SCALE = 0.5; // рендер в половинном разрешении (план, 3.2)

/**
 * Процедурное плёночное зерно (Canvas 2D): шум рисуется в offscreen-тайл и тайлится по холсту.
 * Цикл стоит, пока блок вне экрана; при reduced motion — один статичный кадр.
 * Состояние для e2e-проверок — в data-animating.
 */
export function FilmGrain() {
  const { reduced } = useMotion();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    const tile = document.createElement('canvas');
    tile.width = tile.height = TILE;
    const tileCtx = tile.getContext('2d');
    if (!canvas || !ctx || !tileCtx) return; // нет Canvas 2D — зерна нет, страница работает

    const noise = tileCtx.createImageData(TILE, TILE);
    const draw = () => {
      const d = noise.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 22; // ~9% непрозрачности: зерно заметно, но не мешает тексту
      }
      tileCtx.putImageData(noise, 0, 0);
      const pattern = ctx.createPattern(tile, 'repeat');
      if (!pattern) return;
      // Случайный сдвиг тайла — чтобы повтор узора не читался глазом
      ctx.setTransform(1, 0, 0, 1, (Math.random() * TILE) | 0, (Math.random() * TILE) | 0);
      ctx.clearRect(-TILE, -TILE, canvas.width + TILE, canvas.height + TILE);
      ctx.fillStyle = pattern;
      ctx.fillRect(-TILE, -TILE, canvas.width + TILE, canvas.height + TILE);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * SCALE;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      draw();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    if (reduced) {
      canvas.dataset.animating = 'false';
      return () => resizeObserver.disconnect();
    }

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < FRAME_MS) return;
      last = t;
      draw();
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      canvas.dataset.animating = 'false';
    };
    const start = () => {
      if (raf) return;
      raf = requestAnimationFrame(loop);
      canvas.dataset.animating = 'true';
    };

    const visibility = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) start();
      else stop();
    });
    visibility.observe(canvas);

    return () => {
      stop();
      visibility.disconnect();
      resizeObserver.disconnect();
    };
  }, [reduced]);

  return <canvas ref={ref} className={styles.grain} aria-hidden="true" data-animating="false" />;
}
