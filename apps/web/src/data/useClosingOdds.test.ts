import { expect, it } from 'vitest';
import { likelyBy, percent } from './useClosingOdds';

const odds = (...chances: number[]) => ({
  periods: chances.map((chance, i) => ({ periodIndex: i + 1, label: `Week ${i + 1}`, chance })),
  closer: null,
});

it('never rounds a chance to certain or impossible', () => {
  expect([0.001, 0.035, 0.296, 0.999].map(percent)).toEqual(['<1%', '4%', '30%', '>99%']);
});

it('names the first week the circle is more likely closed than not', () => {
  expect(likelyBy(odds(0.3, 0.1, 0.2, 0.3))).toBe('Week 3');
  expect(likelyBy(odds(0.2, 0.2))).toBeNull();
});
