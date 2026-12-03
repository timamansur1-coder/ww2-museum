import { describe, expect, it } from 'vitest';
import { cameraAt, heightAt, NODES, nodeCenter, SEA, volgaZ } from './diorama';
import { activeCampaign, CAMPAIGNS } from './timeline';

const dist = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)));

describe('диорама «Пять решающих кампаний»', () => {
  it('узлы — по одному на кампанию, в том же порядке', () => {
    expect(NODES.map((n) => n.id)).toEqual(CAMPAIGNS.map((c) => c.id));
  });

  it('активная кампания: до первой — нет, дальше — по окнам слайдов', () => {
    expect(activeCampaign(0)).toBe(-1);
    expect(activeCampaign(0.11)).toBe(-1);
    CAMPAIGNS.forEach((_, i) => expect(activeCampaign(nodeCenter(i))).toBe(i));
    expect(activeCampaign(1)).toBe(CAMPAIGNS.length - 1);
  });

  it('в середине окна кампании камера смотрит на её узел вплотную, между узлами — отъезжает', () => {
    NODES.forEach((node, i) => {
      const { pos, target } = cameraAt(nodeCenter(i));
      expect(dist(target, node.at)).toBeLessThan(1);
      expect(dist(pos, node.at)).toBeLessThan(8);
    });
    for (let i = 0; i < NODES.length - 1; i++) {
      const mid = cameraAt((nodeCenter(i) + nodeCenter(i + 1)) / 2);
      expect(dist(mid.pos, mid.target)).toBeGreaterThan(
        dist(cameraAt(nodeCenter(i)).pos, cameraAt(nodeCenter(i)).target),
      );
    }
  });

  it('путь камеры непрерывен: без скачков на всей прокрутке', () => {
    let prev = cameraAt(0).pos;
    for (let k = 1; k <= 1000; k++) {
      const { pos } = cameraAt(k / 1000);
      expect(dist(pos, prev)).toBeLessThan(0.5);
      prev = pos;
    }
  });

  it('рельеф стола: вода у Мидуэя, Волга у Сталинграда, море и уступ в Нормандии, суша под стеной Кремля', () => {
    const h = (i: number, dx: number, dz: number) => {
      const n = NODES[i];
      if (!n) throw new Error('нет узла');
      return heightAt(n.at[0] + dx, n.at[2] + dz);
    };
    expect(h(0, 0, -0.3)).toBeGreaterThan(SEA + 0.1); // Кремлёвская стена
    expect(h(1, -1.35, 0.75)).toBeLessThan(SEA - 0.2); // авианосец — в океане
    expect(h(1, 0.45, -0.6)).toBeGreaterThan(SEA); // остров с полосой
    expect(h(2, 0, volgaZ(0))).toBeLessThan(SEA - 0.2); // русло Волги
    expect(h(2, -0.15, 0.05)).toBeGreaterThan(SEA + 0.1); // берег с городом
    expect(h(3, 0, -0.45)).toBeGreaterThan(SEA + 0.1); // степь под Курском
    expect(h(4, 0, 1.4)).toBeLessThan(SEA); // катера — на воде
    expect(h(4, 0, -0.7)).toBeGreaterThan(h(4, 0, 0.25) + 0.6); // уступ над пляжем
  });
});
