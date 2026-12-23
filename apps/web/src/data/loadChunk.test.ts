import { describe, expect, it } from 'vitest';
import { claimReload } from './loadChunk';

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
};

describe('claimReload', () => {
  it('allows one reload, then none until a minute has passed', () => {
    const storage = memory();
    expect(claimReload(storage, 1_000_000)).toBe(true);
    expect(claimReload(storage, 1_005_000)).toBe(false);
    expect(claimReload(storage, 1_060_000)).toBe(true);
  });

  it('never reloads when storage is blocked, since nothing would stop a loop', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {},
    };
    expect(claimReload(blocked, 0)).toBe(false);
  });
});
