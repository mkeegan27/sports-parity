import { describe, expect, it } from 'vitest';
import { gamesAwayText, stripBars } from './strip';

describe('stripBars', () => {
  it('scales open weeks from zero to the highest week', () => {
    expect(stripBars([20, 10, 5]).map((b) => b.height)).toEqual([1, 0.5, 0.25]);
  });

  it('marks the first closed week as the closing one', () => {
    expect(stripBars([2, 0, 0]).map((b) => b.kind)).toEqual(['open', 'closing', 'closed']);
  });

  it('keeps impossible and unknown weeks apart, and out of the scale', () => {
    expect(stripBars([4, 'unknown', 2, 'impossible'])).toEqual([
      { kind: 'open', height: 1 },
      { kind: 'unknown', height: 0 },
      { kind: 'open', height: 0.5 },
      { kind: 'impossible', height: 0 },
    ]);
  });

  it('leaves weeks still being worked out as loading', () => {
    expect(stripBars([4, undefined]).map((b) => b.kind)).toEqual(['open', 'loading']);
  });

  it('handles a season with no numbers', () => {
    expect(stripBars(['impossible'])).toEqual([{ kind: 'impossible', height: 0 }]);
    expect(stripBars([])).toEqual([]);
  });
});

describe('gamesAwayText', () => {
  it('says each state in words', () => {
    expect(gamesAwayText(3)).toBe('3 games away');
    expect(gamesAwayText(1)).toBe('1 game away');
    expect(gamesAwayText(0)).toBe('Closed');
    expect(gamesAwayText('impossible')).toBe('Out of reach');
    expect(gamesAwayText('unknown')).toBe('Not known');
    expect(gamesAwayText(undefined)).toBe('');
  });
});
