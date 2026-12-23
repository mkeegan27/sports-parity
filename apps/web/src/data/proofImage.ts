import type { SeasonTeam } from '@sports-parity/core';
import { darkTheme, readableTextOn } from '../theme/tokens';

export interface ProofImage {
  /** "The Dolphins are better than the 49ers." */
  claim: string;
  /** Best to worst. `win` is how each team beat the next ("24–17, Week 6"); null for the last. */
  chain: { team: SeasonTeam; record: string; win: string | null }[];
  /** "NFL 2026" */
  season: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 80;
const { color, font } = darkTheme;

/** Break text into lines no wider than `width` in the context's current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return [...lines, line];
}

/** Draw a proof as a 4:5 picture for sharing. */
export async function proofImage({ claim, chain, season }: ProofImage): Promise<Blob> {
  await Promise.all(
    [`400 88px ${font.display}`, `600 32px ${font.body}`, `800 32px ${font.body}`].map((f) =>
      document.fonts.load(f),
    ),
  );
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  ctx.fillStyle = color.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textBaseline = 'middle';

  // The claim.
  ctx.font = `400 88px ${font.display}`;
  ctx.fillStyle = color.text;
  const lines = wrap(ctx, claim, WIDTH - MARGIN * 2);
  lines.forEach((line, i) => ctx.fillText(line, MARGIN, 128 + i * 96));

  // The chain fills what's left between the claim and the footer, drawn larger when it's short.
  const top = 128 + lines.length * 96 + 30;
  const bottom = HEIGHT - 190;
  const radius = Math.min(68, (bottom - top) / chain.length / 3.4);
  const gap = Math.min(radius * 4, (bottom - top - radius * 2) / (chain.length - 1));
  const x = MARGIN + radius;
  const textX = x + radius + 32;
  const y = (i: number) => top + radius + i * gap;
  ctx.fillStyle = color.accent;
  ctx.fillRect(x - 3, y(0), 6, y(chain.length - 1) - y(0));
  chain.forEach(({ team, record, win }, i) => {
    ctx.beginPath();
    ctx.arc(x, y(i), radius, 0, Math.PI * 2);
    ctx.fillStyle = team.colors.primary;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = color.text;
    ctx.stroke();
    ctx.fillStyle = readableTextOn(team.colors.primary);
    ctx.font = `800 ${radius * 0.66}px ${font.body}`;
    ctx.textAlign = 'center';
    ctx.fillText(team.abbr, x, y(i) + 1);
    ctx.textAlign = 'left';

    ctx.fillStyle = color.text;
    ctx.font = `400 ${radius * 1.15}px ${font.display}`;
    ctx.fillText(team.nickname, textX, y(i));
    const nameWidth = ctx.measureText(team.nickname).width;
    ctx.fillStyle = color.textMuted;
    ctx.font = `600 ${radius * 0.68}px ${font.body}`;
    ctx.fillText(record, textX + nameWidth + 20, y(i) + 3);

    if (!win) return;
    const middle = y(i) + gap / 2;
    ctx.fillStyle = color.accent;
    ctx.font = `800 ${radius * 0.68}px ${font.body}`;
    ctx.fillText('beat', textX, middle);
    const beatWidth = ctx.measureText('beat').width;
    ctx.fillStyle = color.text;
    ctx.font = `600 ${radius * 0.68}px ${font.body}`;
    ctx.fillText(win, textX + beatWidth + 14, middle);
  });

  // The wordmark: a slanted bar, the name, and where to find it.
  const foot = HEIGHT - 92;
  ctx.fillStyle = color.accent;
  ctx.beginPath();
  ctx.moveTo(MARGIN + 13, foot - 27);
  ctx.lineTo(MARGIN + 26, foot - 27);
  ctx.lineTo(MARGIN + 13, foot + 27);
  ctx.lineTo(MARGIN, foot + 27);
  ctx.fill();
  ctx.fillStyle = color.text;
  ctx.font = `400 44px ${font.display}`;
  ctx.fillText('Circle of Parity', MARGIN + 42, foot);
  ctx.fillStyle = color.textMuted;
  ctx.font = `600 30px ${font.body}`;
  ctx.textAlign = 'right';
  ctx.fillText(season, WIDTH - MARGIN, foot - 20);
  ctx.fillText('parity.mikekeegan.com', WIDTH - MARGIN, foot + 20);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the image'))),
      'image/png',
    ),
  );
}
