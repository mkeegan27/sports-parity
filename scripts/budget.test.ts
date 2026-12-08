import { describe, expect, it } from 'vitest';
import { initialAssets } from './budget';

describe('initialAssets', () => {
  it('finds the entry script, module preloads and stylesheets, once each', () => {
    const html = `
      <script type="module" crossorigin src="/assets/index-a1.js"></script>
      <link rel="modulepreload" crossorigin href="/assets/vendor-b2.js">
      <link rel="stylesheet" crossorigin href="/assets/index-c3.css">
      <link rel="stylesheet" href="/assets/index-c3.css">
      <link rel="icon" href="/favicon.svg">`;
    expect(initialAssets(html)).toEqual(['index-a1.js', 'vendor-b2.js', 'index-c3.css']);
  });
});
