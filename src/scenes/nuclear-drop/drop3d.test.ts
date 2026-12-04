import { describe, expect, it } from 'vitest';
import {
  bridges,
  BURST,
  cameraAt,
  cityBlocks,
  DOME,
  pairs,
  RELEASE,
  shoreDist,
  stateAt,
} from './drop3d';
import { FLASH_PEAK } from './timeline';

const steps = Array.from({ length: 201 }, (_, i) => i / 200);

describe('3D-макет «Атомная эра»: состояние по прогрессу', () => {
  it('вспышка одна, не выше FLASH_PEAK и только на отрезке 45–55 %', () => {
    for (const p of steps) {
      const { flash } = stateAt(p);
      expect(flash).toBeLessThanOrEqual(FLASH_PEAK);
      if (p < 0.45 || p > 0.55) expect(flash).toBeCloseTo(0);
    }
    expect(stateAt(0.49).flash).toBeCloseTo(FLASH_PEAK);
    // Один пик: рост до 49 %, затем только спад
    const curve = steps.filter((p) => p >= 0.45 && p <= 0.55).map((p) => stateAt(p).flash);
    const peak = curve.indexOf(Math.max(...curve));
    curve.forEach((v, i) => {
      const prev = curve[i - 1] ?? v;
      if (i <= peak) expect(v).toBeGreaterThanOrEqual(prev);
      else expect(v).toBeLessThanOrEqual(prev);
    });
  });

  it('фазы не пересекаются: самолёт до 40 %, объект 25–46 %, облако с 55 %', () => {
    for (const p of steps) {
      const s = stateAt(p);
      if (p >= 0.4) expect(s.plane.opacity).toBeLessThanOrEqual(0);
      if (p < 0.25 || p > 0.46) expect(s.object.opacity).toBeLessThanOrEqual(0);
      if (p <= 0.55) expect(s.cloud).toBeCloseTo(0);
    }
    expect(stateAt(1).cloud).toBe(1);
    expect(stateAt(0.27).object.at).toEqual(RELEASE);
    expect(stateAt(0.45).object.at).toEqual(BURST);
  });

  it('камера движется плавно, без скачков', () => {
    for (const [p, q] of pairs(steps)) {
      const a = cameraAt(p).pos;
      const b = cameraAt(q).pos;
      expect(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])).toBeLessThan(0.3);
    }
  });
});

describe('3D-макет «Атомная эра»: город', () => {
  it('кварталы стоят на суше, не в рукавах реки и не у здания с куполом', () => {
    const blocks = cityBlocks();
    expect(blocks.length).toBeGreaterThan(300);
    for (const b of blocks) {
      expect(shoreDist([b.x, b.z])).toBeGreaterThan(Math.max(b.w, b.d) / 2);
      expect(Math.hypot(b.x - DOME[0], b.z - DOME[1])).toBeGreaterThan(0.4);
      expect(b.h).toBeLessThan(0.25); // низкая застройка
    }
    expect(cityBlocks()).toEqual(blocks); // одинаков при каждой загрузке
  });

  it('здание с куполом — на берегу, мосты — над водой', () => {
    const d = shoreDist(DOME);
    expect(d).toBeGreaterThan(0.12);
    expect(d).toBeLessThan(0.4);
    for (const b of bridges()) expect(shoreDist([b.x, b.z])).toBeLessThan(0);
  });
});
