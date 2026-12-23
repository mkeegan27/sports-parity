/**
 * NBA and WNBA franchises by ESPN team ID, which follows a franchise through moves and renames.
 * The feed has each season's names, but its colors and abbreviations for past seasons are a mix of
 * old, new and missing, so those come from here. Folded teams' colors are approximate.
 */
interface Look {
  abbr: string;
  primary: string;
  secondary: string;
}

export interface Franchise extends Look {
  /** Stable across seasons; today's abbreviation unless another franchise has it. */
  id: string;
  /** How the franchise looked through past seasons, oldest first. `to` is the last season. */
  before?: (Look & { to: number })[];
}

const look = (abbr: string, primary: string, secondary: string): Look => ({
  abbr,
  primary: `#${primary}`,
  secondary: `#${secondary}`,
});
const team = (
  abbr: string,
  primary: string,
  secondary: string,
  before?: (Look & { to: number })[],
): Franchise => ({ id: abbr, ...look(abbr, primary, secondary), ...(before ? { before } : {}) });
const until = (to: number, abbr: string, primary: string, secondary: string) => ({
  to,
  ...look(abbr, primary, secondary),
});

export const NBA_FRANCHISES: Record<string, Franchise> = {
  1: team('ATL', 'c8102e', 'fdb927'),
  2: team('BOS', '008348', 'ffffff'),
  3: team('NO', '0a2240', 'b4975a', [
    until(2002, 'CHA', '00778b', '280071'),
    until(2013, 'NO', '00778b', 'fdb927'),
  ]),
  4: team('CHI', 'ce1141', '000000'),
  5: team('CLE', '860038', 'bc945c'),
  6: team('DAL', '0064b1', 'bbc4ca'),
  7: team('DEN', '0e2240', 'fec524'),
  8: team('DET', '1d428a', 'c8102e'),
  9: team('GS', 'fdb927', '1d428a'),
  10: team('HOU', 'ce0e2d', '000000'),
  11: team('IND', '0c2340', 'ffd520'),
  12: team('LAC', '12173f', 'c8102e'),
  13: team('LAL', '552583', 'fdb927'),
  14: team('MIA', '98002e', '000000'),
  15: team('MIL', '00471b', 'eee1c6'),
  16: team('MIN', '266092', '79bc43'),
  17: team('BKN', '000000', 'ffffff', [until(2012, 'NJ', '002a60', 'cd1041')]),
  18: team('NY', '1d428a', 'f58426'),
  19: team('ORL', '0150b5', '9ca0a3'),
  20: team('PHI', '1d428a', 'e01234'),
  21: team('PHX', '29127a', 'e56020'),
  22: team('POR', 'e03a3e', '000000'),
  23: team('SAC', '5a2d81', '6a7a82'),
  24: team('SA', '000000', 'c4ced4'),
  25: team('OKC', '007ac1', 'ef3b24', [until(2008, 'SEA', '00653a', 'ffc200')]),
  26: team('UTAH', '4e008e', '79a3dc'),
  27: team('WSH', 'e31837', '002b5c'),
  28: team('TOR', 'd91244', '000000'),
  29: team('MEM', '5d76a9', '12173f'),
  30: team('CHA', '008ca8', '1d1060', [until(2014, 'CHA', 'f26532', '1a3e6e')]),
};

/** The Miracle became the Sun and the Starzz the Silver Stars, but ESPN gave them new IDs. */
export const WNBA_FRANCHISES: Record<string, Franchise> = {
  1: team('CHA', '00778b', 'f26532'),
  2: team('CLE', '0057b8', 'f58426'),
  3: team('DAL', '002b5c', 'c4d600', [
    until(2009, 'DET', '006bb6', 'ed174c'),
    until(2015, 'TUL', 'c8102e', 'fdb927'),
  ]),
  4: team('HOU', 'ba0c2f', '041e42'),
  5: team('IND', '002d62', 'e03a3e'),
  6: team('LA', '552583', 'fdb927'),
  7: team('MIA', 'e4572e', '000000'),
  8: team('MIN', '266092', '79bc43'),
  9: team('NY', '86cebc', '000000'),
  10: { ...team('ORL', '0077c0', '000000'), id: 'CON' },
  11: team('PHX', '3c286e', 'fa4b0a'),
  // The first Portland Fire (2000-2002); today's team is a new franchise with the same name.
  12: { ...team('POR', 'c8102e', '000000'), id: 'POR-2000' },
  13: team('SAC', '5a2d81', 'c4ced4'),
  14: team('SEA', '2c5235', 'fee11a'),
  15: { ...team('UTAH', '00788c', '753bbd'), id: 'LV' },
  16: team('WSH', 'e03a3e', '002b5c'),
  17: team('LV', 'a7a8aa', '000000', [until(2017, 'SA', '000000', 'c4ced4')]),
  18: team('CON', 'f05023', '0a2240'),
  19: team('CHI', '5091cd', 'ffd520'),
  20: team('ATL', 'e31837', '5091cc'),
  129689: team('GS', 'b38fcf', '000000'),
  131935: team('TOR', '33476d', '7b1b38'),
  132052: team('POR', 'cee5eb', '000000'),
};

/** The franchise's look in one season. */
export const lookIn = (f: Franchise, season: number): Look =>
  f.before?.find((b) => season <= b.to) ?? f;
