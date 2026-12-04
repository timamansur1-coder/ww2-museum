import { describe, expect, it } from 'vitest';
import {
  bridges,
  BURST,
  cameraAt,
  cityHouses,
  DOME,
  embankments,
  FIRE_R,
  fireLit,
  fireSpots,
  flashColor,
  HYPO,
  pairs,
  PARKS,
  RELEASE,
  shoreDist,
  stateAt,
  T_BRIDGE,
} from './drop3d';
import { FLASH_PEAK } from './timeline';

const steps = Array.from({ length: 401 }, (_, i) => i / 400);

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

  it('цвет вспышки только остывает: тёплый белый → янтарный, без возврата', () => {
    expect(flashColor(stateAt(0.47).warmth)).toEqual(flashColor(0));
    expect(flashColor(stateAt(0.56).warmth)).toEqual(flashColor(1));
    for (const [p, q] of pairs(steps))
      expect(stateAt(q).warmth).toBeGreaterThanOrEqual(stateAt(p).warmth);
  });

  it('до вспышки (p < 45 %) все поля взрыва, пожаров и дыма равны нулю', () => {
    for (const p of steps.filter((q) => q < 0.45)) {
      const s = stateAt(p);
      for (const v of [
        s.flash,
        s.shock.radius,
        s.shock.ring,
        s.shock.dome,
        s.dust,
        s.cloud,
        s.swirl,
        s.glow,
        s.fire,
        s.smoke,
      ])
        expect(v).toBeCloseTo(0);
    }
  });

  it('фазы по порядку: самолёт до 40 %, объект 25–46 %, облако с 52 %, пожары с 58 %', () => {
    for (const p of steps) {
      const s = stateAt(p);
      if (p >= 0.4) expect(s.plane.opacity).toBeLessThanOrEqual(0);
      if (p < 0.25 || p > 0.46) expect(s.object.opacity).toBeLessThanOrEqual(0);
      if (p <= 0.52) expect(s.cloud).toBeCloseTo(0);
      if (p <= 0.58) expect(s.fire).toBeCloseTo(0);
    }
    expect(stateAt(1).cloud).toBe(1);
    expect(stateAt(0.27).object.at).toEqual(RELEASE);
    expect(stateAt(0.45).object.at).toEqual(BURST);
  });

  it('очаг загорается только после прохода фронта ударной волны', () => {
    for (const spot of fireSpots())
      for (const p of steps) {
        const s = stateAt(p);
        if (s.shock.radius <= spot.d) expect(fireLit(spot.d, s)).toBe(0);
      }
    // К концу сцены горят все очаги зоны
    for (const spot of fireSpots()) expect(fireLit(spot.d, stateAt(1))).toBe(1);
  });

  it('конец и начало устойчивы: одинаковое состояние при повторном расчёте', () => {
    expect(stateAt(1)).toEqual(stateAt(1));
    expect(stateAt(0)).toEqual(stateAt(0));
    expect(stateAt(0.7)).toEqual(stateAt(0.7)); // чистая функция — прокрутка назад даёт то же
  });

  it('камера движется плавно, без скачков', () => {
    for (const [p, q] of pairs(steps)) {
      const a = cameraAt(p).pos;
      const b = cameraAt(q).pos;
      expect(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])).toBeLessThan(0.2);
    }
  });
});

describe('3D-макет «Атомная эра»: город', () => {
  const houses = cityHouses();

  it('дома на суше, вне набережных, двора здания с куполом и парков; малоэтажные', () => {
    expect(houses.length).toBeGreaterThan(1500);
    for (const h of houses) {
      expect(shoreDist([h.x, h.z])).toBeGreaterThan(Math.max(h.w, h.d) / 2);
      expect(Math.hypot(h.x - DOME[0], h.z - DOME[1])).toBeGreaterThan(0.3);
      for (const p of PARKS) expect(Math.hypot(h.x - p.x, h.z - p.z)).toBeGreaterThanOrEqual(p.r);
      expect(h.h + h.roof).toBeLessThan(0.21);
    }
    expect(cityHouses()).toEqual(houses); // одинаков при каждой загрузке
    // Есть и двускатные, и вальмовые крыши
    expect(houses.some((h) => h.kind === 'gable')).toBe(true);
    expect(houses.some((h) => h.kind === 'hip')).toBe(true);
  });

  it('ориентиры: здание с куполом на берегу, Т-образный мост через обе протоки развилки', () => {
    const d = shoreDist(DOME);
    expect(d).toBeGreaterThan(0.08);
    expect(d).toBeLessThan(0.4);
    expect(shoreDist([T_BRIDGE.west, T_BRIDGE.z])).toBeGreaterThan(0); // концы — на берегах
    expect(shoreDist([T_BRIDGE.east, T_BRIDGE.z])).toBeGreaterThan(0);
    expect(shoreDist([T_BRIDGE.stemX, T_BRIDGE.stemZ])).toBeGreaterThan(0); // ножка — на мысу
    expect(shoreDist([-0.4, T_BRIDGE.z])).toBeLessThan(0); // под перекладиной — вода
    expect(shoreDist([0.2, T_BRIDGE.z])).toBeLessThan(0);
    for (const p of PARKS) expect(shoreDist([p.x, p.z])).toBeGreaterThan(p.r);
  });

  it('мосты над водой, набережные вдоль каждого берега, очаги — в зоне вокруг HYPO', () => {
    for (const b of bridges()) expect(shoreDist([b.x, b.z])).toBeLessThan(0);
    expect(embankments().length).toBeGreaterThan(30);
    const spots = fireSpots();
    expect(spots.length).toBeGreaterThan(20);
    expect(spots.length).toBeLessThan(400);
    for (const s of spots) expect(Math.hypot(s.x - HYPO[0], s.z - HYPO[1])).toBeLessThan(FIRE_R);
  });
});
