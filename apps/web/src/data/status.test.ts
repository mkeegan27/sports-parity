import type { SeasonTeam, Snapshot } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { describeStatus } from './status';

const teams = ['Bills', 'Jets', 'Bears'].map((nickname) => ({ nickname }) as SeasonTeam);
const snapshot = (over: Partial<Snapshot> = {}) =>
  ({
    status: 'chain',
    order: [0, 1, 2],
    blockers: { unbeaten: [], winless: [] },
    ...over,
  }) as Snapshot;

describe('describeStatus', () => {
  it('leads with games away', () => {
    expect(describeStatus(snapshot(), teams, null, 2).headline).toBe('2 games away');
    expect(describeStatus(snapshot(), teams, null, 1).headline).toBe('1 game away');
  });
  it('says so when no circle is possible any more', () => {
    expect(describeStatus(snapshot(), teams, null, 'impossible').headline).toBe(
      'No circle this season',
    );
  });
  it('falls back to the plain status while the count is missing', () => {
    expect(describeStatus(snapshot(), teams, null).headline).toBe('Almost there');
    expect(describeStatus(snapshot(), teams, null, 'unknown').headline).toBe('Almost there');
    expect(describeStatus(snapshot({ status: 'partial' }), teams, null).headline).toBe(
      'No circle yet',
    );
  });
  it('announces a closed circle whatever the count', () => {
    const closed = { periodIndex: 10, periodLabel: 'Week 10' };
    const s = describeStatus(snapshot({ status: 'circle' }), teams, closed, 0);
    expect(s).toMatchObject({ headline: 'The circle is complete', detail: 'Closed Week 10.' });
  });
});
