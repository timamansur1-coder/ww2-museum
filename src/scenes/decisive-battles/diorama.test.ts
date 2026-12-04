import { describe, expect, it } from 'vitest';
import {
  ATOLL,
  BLUFF,
  cameraAt,
  clipRing,
  kurskGround,
  KURSK_TRENCHES,
  midwayGround,
  nodeCenter,
  normandyGround,
  project,
  shoreZ,
  stageRise,
  STAGES,
  stalingradGround,
  volgaZ,
  WATER_Y,
} from './diorama';
import { activeCampaign, CAMPAIGNS } from './timeline';

const dist = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)));

describe('экспозиция «Пять решающих кампаний»', () => {
  it('сцен — общий план и по одной на кампанию', () => {
    expect(STAGES).toBe(CAMPAIGNS.length + 1);
  });

  it('активная кампания: до первой — нет, дальше — по окнам слайдов', () => {
    expect(activeCampaign(0)).toBe(-1);
    expect(activeCampaign(0.11)).toBe(-1);
    CAMPAIGNS.forEach((_, i) => expect(activeCampaign(nodeCenter(i))).toBe(i));
    expect(activeCampaign(1)).toBe(CAMPAIGNS.length - 1);
  });

  it('в середине окна кампании на подиуме только её диорама, в начале — карта', () => {
    expect(stageRise(0)).toEqual([1, 0, 0, 0, 0, 0]);
    CAMPAIGNS.forEach((_, i) => {
      const rise = stageRise(nodeCenter(i));
      expect(rise[i + 1]).toBe(1);
      expect(rise.filter((r) => r > 0)).toHaveLength(1);
      expect(cameraAt(nodeCenter(i)).stage).toBe(i + 1);
    });
    expect(stageRise(1)[0]).toBe(1); // выход сцены — снова общий план
  });

  it('в кадре никогда не две сцены сразу: старая уходит под стол, затем поднимается новая', () => {
    for (let k = 0; k <= 2000; k++) {
      expect(stageRise(k / 2000).filter((r) => r > 0).length).toBeLessThanOrEqual(1);
    }
  });

  it('камера переставляется только когда подиум пуст; внутри окна путь плавный', () => {
    let prev = cameraAt(0);
    for (let k = 1; k <= 2000; k++) {
      const p = k / 2000;
      const cur = cameraAt(p);
      if (dist(cur.pos, prev.pos) > 0.1) {
        const empty = (q: number) => stageRise(q).every((r) => r < 0.05);
        expect(empty(p) || empty((k - 1) / 2000)).toBe(true);
      }
      prev = cur;
    }
  });

  it('карта: Мидуэй за 180° — к востоку от Москвы, Нормандия — к западу; Москва севернее Сталинграда', () => {
    const moscow = project(37.62, 55.75);
    const midway = project(-177.37, 28.21);
    const normandy = project(-0.87, 49.37);
    const stalingrad = project(44.52, 48.71);
    expect(midway[0]).toBeGreaterThan(moscow[0]);
    expect(normandy[0]).toBeLessThan(moscow[0]);
    expect(moscow[1]).toBeLessThan(stalingrad[1]); // север — дальше от зрителя (−z)
  });

  it('отсечение кольца окном карты', () => {
    const square: [number, number][] = [
      [-10, -10],
      [10, -10],
      [10, 10],
      [-10, 10],
    ];
    const cut = clipRing(square, 0, 20, 0, 20);
    expect(cut.length).toBeGreaterThanOrEqual(4);
    cut.forEach(([x, y]) => {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
    });
    expect(clipRing(square, 30, 40, 30, 40)).toEqual([]);
  });

  it('рельефы: Волга ниже воды у террас, пологий берег Нормандии, атолл с лагуной, траншеи врезаны', () => {
    expect(stalingradGround(0, volgaZ(0) + 0.5)).toBeLessThan(WATER_Y);
    expect(stalingradGround(0, -1)).toBeGreaterThan(WATER_Y + 0.4);
    // Нормандия: плато над пляжем, у моря — ниже воды; склон нигде не круче 40°
    expect(normandyGround(0, BLUFF.top - 0.5)).toBeGreaterThan(normandyGround(0, 1.2) + 1);
    expect(normandyGround(0, shoreZ(0) + 1)).toBeLessThan(WATER_Y);
    const step = 0.02;
    for (let z = BLUFF.top - 0.5; z < shoreZ(0); z += step) {
      for (const x of [-4, -1.5, 0, 1.5, 4]) {
        const dy = Math.abs(normandyGround(x, z + step) - normandyGround(x, z));
        expect(dy / step).toBeLessThan(Math.tan((40 * Math.PI) / 180));
      }
    }
    // Мидуэй: риф над водой, лагуна мельче океана, но под водой
    expect(midwayGround(ATOLL.x + ATOLL.reef * 1.15, ATOLL.z)).toBeGreaterThan(WATER_Y);
    const lagoon = midwayGround(ATOLL.x, ATOLL.z - 0.3);
    expect(lagoon).toBeLessThan(WATER_Y);
    expect(lagoon).toBeGreaterThan(midwayGround(ATOLL.x, 3) + 0.2);
    const [x, z] = KURSK_TRENCHES[1]?.[4] ?? [0, 0];
    expect(kurskGround(x, z)).toBeLessThan(kurskGround(x, z + 0.4) - 0.08);
  });
});
