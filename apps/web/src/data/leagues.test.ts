import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LEAGUES } from './leagues';

it('has a rule in _redirects for every league’s routes', () => {
  const file = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8');
  const rules = file.split('\n').filter((line) => line.startsWith('/'));
  const expected = Object.keys(LEAGUES).flatMap((id) => [`/${id} / 200`, `/${id}/* / 200`]);
  expect(rules.sort()).toEqual(expected.sort());
});
