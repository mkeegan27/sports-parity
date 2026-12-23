import type { Reel } from './proof';

/**
 * How one proof turns into the next. Elements marked `data-move` with the same key before and
 * after are the same thing to the viewer, so they travel from the old place to the new one.
 */

/** Sent along with the navigation that changes the teams. */
export type ProofMove =
  /** The two teams trade places. */
  | { kind: 'swap' }
  /** One or both names spin to a new team. After a full spin the proof waits for the reels. */
  | { kind: 'spin'; better?: Reel; worse?: Reel; proofWaits: boolean };

/** What was on screen just before the teams changed. Positions are relative to the page part. */
export interface Before {
  places: Map<string, DOMRect>;
  origin: DOMRect;
  chain: { copy: HTMLElement; box: DOMRect } | null;
}

export const SWAP_MS = 700;
const FADE_MS = 220;
const EASE = 'cubic-bezier(0.6, 0, 0.2, 1)';

const movers = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-move]')];

/** Note where everything is. Mid-animation this is where it's drawn, so a new move carries on. */
export function capture(root: HTMLElement): Before {
  root.querySelectorAll('[data-leaving]').forEach((el) => el.remove());
  const chain = root.querySelector<HTMLElement>('[data-chain]');
  return {
    places: new Map(movers(root).map((el) => [el.dataset.move!, el.getBoundingClientRect()])),
    origin: root.getBoundingClientRect(),
    chain: chain && {
      copy: chain.cloneNode(true) as HTMLElement,
      box: chain.getBoundingClientRect(),
    },
  };
}

/** Animate from what `capture` saw to what's on the page now. */
export function play(root: HTMLElement, before: Before, move: ProofMove): void {
  const waits = move.kind === 'spin' && move.proofWaits;
  const all = movers(root);
  // Earlier moves would skew the measurements below.
  for (const el of all) for (const a of el.getAnimations()) if (a.id === 'move') a.cancel();
  const origin = root.getBoundingClientRect();
  const now = new Map(all.map((el) => [el, el.getBoundingClientRect()]));
  const stays = new Set<string>();

  for (const [el, to] of now) {
    const key = el.dataset.move!;
    if (move.kind === 'spin' && key.startsWith('name-')) continue; // the reels bring the names
    const from = before.places.get(key);
    const inChain = key.startsWith('team-');
    if (inChain && waits) continue; // drawn step by step once the reels stop
    if (!from) {
      if (inChain) {
        el.animate({ opacity: [0, 1] }, { id: 'move', delay: 300, duration: 300, fill: 'backwards' });
      }
      continue;
    }
    if (inChain) stays.add(key);
    const x = from.left - before.origin.left - (to.left - origin.left);
    const y = from.top - before.origin.top - (to.top - origin.top);
    if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
    const timing = { id: 'move', duration: SWAP_MS, easing: EASE };
    el.animate({ translate: [`${x}px ${y}px`, '0px 0px'] }, timing);
    if (move.kind !== 'swap' || !('trades' in el.dataset)) continue;
    // The pair pass each other: the one going down swings out in front, the other goes behind.
    const down = y < 0;
    el.animate(
      {
        transform: ['none', down ? 'translateX(44px) scale(1.06)' : 'scale(0.8)', 'none'],
        opacity: [1, down ? 1 : 0.35, 1],
        zIndex: down ? [2, 2] : [0, 0],
      },
      { ...timing, easing: 'ease-in-out' },
    );
  }

  // Clear the way for the names: the words between them dim, and the full stop waits its turn.
  const passed = root.querySelector('[data-between]');
  if (move.kind === 'swap') {
    passed?.animate({ opacity: [1, 0.12, 0.12, 1] }, { id: 'move', duration: SWAP_MS });
  } else if (move.worse) {
    const end = root.querySelector('[data-move="end"]');
    end?.animate({ opacity: [0, 0] }, { id: 'move', duration: move.worse.ms });
  }

  if (!before.chain) return;
  // The old chain's lines, scores and dropped teams fade where they stood.
  const { copy, box } = before.chain;
  copy.dataset.leaving = '';
  copy.setAttribute('aria-hidden', 'true');
  for (const el of movers(copy)) {
    if (stays.has(el.dataset.move!)) el.style.visibility = 'hidden';
    delete el.dataset.move;
  }
  copy.style.left = `${box.left - before.origin.left}px`;
  copy.style.top = `${box.top - before.origin.top}px`;
  copy.style.width = `${box.width}px`;
  root.append(copy);
  const fade = copy.animate({ opacity: [1, 0] }, { duration: FADE_MS, fill: 'forwards' });
  fade.onfinish = () => copy.remove();
  fade.oncancel = () => copy.remove();
}

/** Spin a reel: names run downward past the window, then the last settles into place. */
export function spin(
  picker: HTMLElement,
  word: HTMLElement,
  strip: HTMLElement,
  { names, ms }: Reel,
  oldWidth: number | undefined,
): () => void {
  const line = 100 / names.length;
  const hidden = { opacity: [0, 0] };
  const animations = [
    word.animate(hidden, ms),
    strip.animate(
      [
        { opacity: 1, translate: `0 ${line - 100}%`, easing: 'cubic-bezier(0.2, 0.5, 0.25, 1)' },
        { opacity: 1, translate: `0 ${line * 0.12}%`, offset: 0.88, easing: 'ease-in-out' },
        { opacity: 1, translate: '0 0' },
      ],
      ms,
    ),
  ];
  if (oldWidth !== undefined) {
    const width = picker.getBoundingClientRect().width;
    animations.push(
      picker.animate(
        { width: [`${oldWidth}px`, `${width}px`] },
        { duration: ms, easing: 'ease-in-out' },
      ),
    );
  }
  return () => animations.forEach((a) => a.cancel());
}
