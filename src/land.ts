// Rules of the chocolate box game, where two players take the answers of the tables. No DOM, so they can be tested.
import type { Rng } from './game.ts';

/** Coins for one game. */
export const LAND_COST = 1;
export const LAND_SIDE = 6;
const LINE = 4;
const MAX_FACTOR = 9;

export const LAND_LEVELS = ['novice', 'chef', 'master'] as const;
export type LandLevel = (typeof LAND_LEVELS)[number];
/** Against the computer, or two people sharing the device. */
export const LAND_RIVALS = [...LAND_LEVELS, 'friend'] as const;
export type LandRival = (typeof LAND_RIVALS)[number];
export type LandTable = `land-${LandLevel}`;
export const landTable = (level: LandLevel): LandTable => `land-${level}`;
export const LAND_TABLES = LAND_LEVELS.map(landTable);

/** The tables from 1 to 9 have 36 different answers, which fill the box exactly. */
export const ANSWERS = [...new Set(Array.from({ length: 81 }, (_, i) => (Math.floor(i / 9) + 1) * ((i % 9) + 1)))].sort((a, b) => a - b);
const LINES: number[][] = [];
for (let y = 0; y < LAND_SIDE; y++) {
  for (let x = 0; x < LAND_SIDE; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const endX = x + dx * (LINE - 1);
      if (endX < 0 || endX >= LAND_SIDE || y + dy * (LINE - 1) >= LAND_SIDE) continue;
      LINES.push(Array.from({ length: LINE }, (_, i) => (y + dy * i) * LAND_SIDE + x + dx * i));
    }
  }
}
const THROUGH = ANSWERS.map((_, square) => LINES.filter((line) => line.includes(square)));

/** 0 is the player whose score counts, 1 the rival. */
export type Side = 0 | 1;
/** Which of the two factors moves. */
export type Row = 0 | 1;
export interface Position {
  owners: (Side | null)[];
  factors: [number, number];
  turn: Side;
}
export interface Move { row: Row; to: number; square: number }

const squareOf = (a: number, b: number): number => ANSWERS.indexOf(a * b);

/** Every move to a free square. Exactly one factor changes. */
export function movesOf(p: Position): Move[] {
  const moves: Move[] = [];
  const seen = new Set<number>();
  for (const row of [0, 1] as const) {
    const kept = p.factors[1 - row];
    for (let to = 1; to <= MAX_FACTOR; to++) {
      const square = squareOf(to, kept);
      // The same pair leads to the same position, whichever factor moved.
      const pair = Math.min(to, kept) * 10 + Math.max(to, kept);
      if (to === p.factors[row] || p.owners[square] !== null || seen.has(pair)) continue;
      seen.add(pair);
      moves.push({ row, to, square });
    }
  }
  return moves;
}

/** Four in a row through a square, if one side has them all. */
export function lineThrough(owners: Position['owners'], square: number): number[] | null {
  const owner = owners[square];
  return (owner !== null && THROUGH[square].find((line) => line.every((i) => owners[i] === owner))) || null;
}

function apply(p: Position, m: Move): Position {
  const owners = [...p.owners];
  owners[m.square] = p.turn;
  const factors: [number, number] = [...p.factors];
  factors[m.row] = m.to;
  return { owners, factors, turn: p.turn ? 0 : 1 };
}

/** Worth of a line held by one side only, by the number of its squares. */
const WORTH = [0, 1, 6, 30, 0];
const WIN = 10000;

/** How good the box looks for the side to move, without reading ahead. */
function outlook({ owners, turn }: Position): number {
  let sum = 0;
  for (const line of LINES) {
    let own = 0;
    let others = 0;
    for (const i of line) {
      if (owners[i] === turn) own++;
      else if (owners[i] !== null) others++;
    }
    if (!others) sum += WORTH[own];
    else if (!own) sum -= WORTH[others];
  }
  return sum;
}

/** Best result for the side to move, reading `depth` further moves. */
function search(p: Position, depth: number, alpha: number, beta: number): number {
  const next = movesOf(p).map((m) => ({ m, after: apply(p, m) }));
  if (!next.length) return 0;
  // Sooner is better, so that the computer does not play around with a won game.
  if (next.some(({ m, after }) => lineThrough(after.owners, m.square))) return WIN + depth;
  if (!depth) return outlook(p);
  for (const { after } of next) {
    alpha = Math.max(alpha, -search(after, depth - 1, -beta, -alpha));
    if (alpha >= beta) break;
  }
  return alpha;
}

/** `depth` counts the moves read after the own one. `slip` is the chance of a move without any thought. */
const SKILLS: Record<LandLevel, { depth: number; slip: number }> = {
  novice: { depth: 0, slip: 0.5 },
  chef: { depth: 1, slip: 0.12 },
  master: { depth: 3, slip: 0 },
};

/** Only for positions with a move left. */
export function chooseMove(p: Position, level: LandLevel, rng: Rng = Math.random): Move {
  const { depth, slip } = SKILLS[level];
  const moves = movesOf(p);
  if (rng() < slip) return moves[Math.floor(rng() * moves.length)];
  const rate = (m: Move): number => {
    const after = apply(p, m);
    if (lineThrough(after.owners, m.square)) return 2 * WIN;
    // Novices look at the box only, and overlook what they leave for the player.
    return depth ? -search(after, depth - 1, -Infinity, Infinity) : -outlook(after);
  };
  // Less than one point of chance, which only decides between equals.
  return moves.map((m) => ({ m, score: rate(m) + rng() })).reduce((a, b) => (b.score > a.score ? b : a)).m;
}

const WIN_BONUS = 500;
/** For each square still free at a win. Two squares are worth more than any answer, so winning sooner always pays. */
export const FREE_SQUARE = 50;

export type Turn =
  | { kind: 'same' }
  | { kind: 'taken' }
  | { kind: 'took'; by: Side; square: number };

/** Games of two people in a row. Nothing of it is saved. */
export class LandSeries {
  wins: [number, number] = [0, 0];
  draws = 0;
  /** Who starts the next game. */
  first: Side;

  constructor(rng: Rng = Math.random) {
    this.first = rng() < 0.5 ? 0 : 1;
  }

  /** Count a finished game. The sides take turns at starting, whoever won. */
  record(winner: Side | null): void {
    if (winner === null) this.draws++;
    else this.wins[winner]++;
    this.first = this.first ? 0 : 1;
  }
}

/** A last move shown before the game. The squares are given by their answers. */
export interface LandDemo {
  /** Four in a row. The last move takes the final one. */
  line: readonly number[];
  factors: readonly [number, number];
  /** New value of the second factor. */
  to: number;
}
/** Across, down and aslant. All start from the same formula, so that only the changed number makes the difference. */
export const LAND_DEMOS: readonly LandDemo[] = [
  { line: [25, 27, 28, 30], factors: [6, 4], to: 5 },
  { line: [9, 18, 28, 42], factors: [6, 4], to: 7 },
  { line: [8, 18, 30, 48], factors: [6, 4], to: 8 },
];
/** Squares of the rival in every demo. The last move of the rival was 6×4. */
export const DEMO_RIVAL: readonly number[] = [12, 40, 24];

interface Snapshot { position: Position; score: number; latest: number | null }

export class LandGame {
  position: Position;
  /** Points of side 0. */
  score = 0;
  /** Square taken last. */
  latest: number | null = null;
  over = false;
  /** Null after a draw, or while the game goes on. */
  winner: Side | null = null;
  line: number[] | null = null;
  /** A hint or taking a move back halves the bonus for winning. */
  helped = false;
  private history: Snapshot[] = [];

  /** `first` starts the game, or either side by chance. */
  constructor(rng: Rng = Math.random, first?: Side) {
    const factor = () => 1 + Math.floor(rng() * MAX_FACTOR);
    this.position = { owners: Array(ANSWERS.length).fill(null), factors: [factor(), factor()], turn: first ?? (rng() < 0.5 ? 0 : 1) };
  }

  play(row: Row, to: number): Turn {
    const { position: before } = this;
    if (this.over || to === before.factors[row]) return { kind: 'same' };
    const square = squareOf(to, before.factors[1 - row]);
    if (before.owners[square] !== null) return { kind: 'taken' };
    this.history.push({ position: before, score: this.score, latest: this.latest });
    this.position = apply(before, { row, to, square });
    this.latest = square;
    if (before.turn === 0) this.score += ANSWERS[square];
    this.line = lineThrough(this.position.owners, square);
    if (this.line) this.winner = before.turn;
    this.over = this.line !== null || !movesOf(this.position).length;
    if (this.winner === 0) this.score += this.winBonus;
    return { kind: 'took', by: before.turn, square };
  }

  get winBonus(): number {
    const free = this.position.owners.filter((o) => o === null).length;
    return (WIN_BONUS + free * FREE_SQUARE) / (this.helped ? 2 : 1);
  }

  /** Whether the side to move, or anybody of two people, can take a move back. */
  canUndo(friend: boolean): boolean {
    return !this.over && this.history.some((s) => friend || s.position.turn === 0);
  }

  /** Go back to the player's latest own move, or by a single one between two people. */
  undo(friend: boolean): void {
    if (!this.canUndo(friend)) return;
    let last: Snapshot;
    do last = this.history.pop()!;
    while (!friend && last.position.turn !== 0);
    ({ position: this.position, score: this.score, latest: this.latest } = last);
    this.helped = true;
  }

  /** A good square to aim for. Finding the formula is left to the player. */
  hint(rng: Rng = Math.random): number {
    this.helped = true;
    return chooseMove(this.position, 'master', rng).square;
  }
}
