// Rules of the pop puzzle. No DOM, so it can be simulated in tests.
import { createRound, factKey, type Stats } from './game.ts';
import { Pile, STEP, type Ball } from './physics.ts';

/** Coins for one game. */
export const POP_COST = 1;
export const COLORS = 4;
export const SWEET_COUNT = 18;
export const START_MOVES = 25;
/** A blast this large earns a star bomb. */
export const STAR_BLAST = 5;
/** A blast this large refunds the move. */
export const REFUND_BLAST = 8;
const CENTER_PULL = 6;
const TOUCH_GAP = 0.025;
const RECENT_FACTS = 6;

export interface Fact { a: number; b: number }

export interface Sphere extends Ball {
  fact: Fact;
  value: number;
  color: number;
  star: boolean;
  /** Already claimed by a blast. */
  dying: boolean;
}

export interface Hit { body: Sphere; depth: number }

export interface Shape { height: number; radius: number }
/** The same number of sweets in a tall or a wide jar. */
export const TALL: Shape = { height: 1.15, radius: 0.106 };
export const WIDE: Shape = { height: 0.6, radius: 0.074 };

/** From this bonus on, the answer also gets the wide blast. */
export const WIDE_BONUS = 3;

export const blastPoints = (count: number, multiplier: number): number => 10 * count * count * multiplier;

export class Board extends Pile<Sphere> {
  orders: Fact[] = [];
  /** Score factor of each formula. It grows while the player avoids that formula. */
  bonus = [1, 1];
  private shape: Shape;
  private stats: Stats;
  private rng: () => number;
  private deck: Fact[] = [];
  private lastRound: string[] = [];
  private recent: string[] = [];
  /** Facts whose sweets must come back because a formula still needs them. */
  private owed: Fact[] = [];
  private starsDue = 0;

  constructor(shape: Shape, stats: Stats, rng: () => number = Math.random) {
    super(shape.height);
    this.shape = shape;
    this.stats = stats;
    this.rng = rng;
    this.refill();
    this.orders = [this.nextOrder(), this.nextOrder()];
  }

  step(): void {
    // A slight pull to the middle topples towers that would otherwise balance on a wall.
    for (const b of this.bodies) b.x += (0.5 - b.x) * CENTER_PULL * STEP * STEP;
    this.advance();
  }

  /** Pairs of touching sweets that would blow up together. */
  links(): [Sphere, Sphere][] {
    const alive = this.alive();
    const reach = this.shape.radius * 2 + TOUCH_GAP;
    return alive.flatMap((a, i) => alive.slice(i + 1)
      .filter((b) => a.color === b.color && Math.hypot(a.x - b.x, a.y - b.y) <= reach)
      .map((b): [Sphere, Sphere] => [a, b]));
  }

  alive(): Sphere[] {
    return this.bodies.filter((b) => !b.dying);
  }

  /** Index of the formula this number answers, or -1. */
  orderFor(value: number): number {
    return this.orders.findIndex((o) => o.a * o.b === value);
  }

  /**
   * Everything a blast takes: the touching group of the same colour, plus all
   * neighbours if `wide`. Star bombs caught in it blow up their surroundings too.
   */
  blast(start: Sphere, wide: boolean): Hit[] {
    const alive = this.alive();
    const { radius } = this.shape;
    const hits = new Map<Sphere, number>([[start, 0]]);
    const queue: { body: Sphere; spreads: boolean }[] = [{ body: start, spreads: true }];
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { body, spreads } = item;
      const reach = body.star ? radius * 3.6 : radius * 2 + TOUCH_GAP;
      for (const other of alive) {
        if (hits.has(other) || Math.hypot(other.x - body.x, other.y - body.y) > reach) continue;
        const same = other.color === start.color && spreads;
        if (!same && !body.star && !(wide && body === start)) continue;
        hits.set(other, hits.get(body)! + 1);
        // Sweets of another colour are swept along but do not spread further, unless they are bombs.
        queue.push({ body: other, spreads: same });
      }
    }
    return [...hits].map(([body, depth]) => ({ body, depth }));
  }

  /** Pop the answer to order `index`. The sweets stay until `remove` is called. */
  solve(index: number, body: Sphere, wide: boolean): Hit[] {
    const hits = this.blast(body, wide);
    for (const h of hits) h.body.dying = true;
    if (hits.length >= STAR_BLAST) this.starsDue++;
    const kept = this.orders[1 - index];
    if (!this.alive().some((b) => b.value === kept.a * kept.b)) this.owed.push(kept);
    this.orders[index] = this.nextOrder();
    this.bonus[index] = 1;
    this.bonus[1 - index] = Math.min(5, this.bonus[1 - index] + 1);
    return hits;
  }

  remove(body: Sphere): void {
    this.bodies = this.bodies.filter((b) => b !== body);
  }

  /** Drop new sweets in from above until the jar is full again. */
  refill(): void {
    const { radius: r } = this.shape;
    for (let i = 0; this.bodies.length < SWEET_COUNT; i++) {
      const fact = this.owed.shift() ?? this.nextFact();
      const x = r + this.rng() * (1 - 2 * r);
      const y = -r - i * r * 0.9;
      const star = this.starsDue > 0;
      if (star) this.starsDue--;
      this.bodies.push({
        x, y, px: x, py: y - 0.01, r, rot: 0, age: 0,
        fact, value: fact.a * fact.b, color: Math.floor(this.rng() * COLORS), star, dying: false,
      });
    }
  }

  /** Next fact to put in the jar, avoiding numbers already in it. */
  private nextFact(): Fact {
    for (let tries = 0; ; tries++) {
      if (!this.deck.length) {
        const round = createRound(this.stats, this.lastRound, this.rng);
        this.lastRound = round.map((q) => factKey(q.a, q.b));
        this.deck = round.map(({ a, b }) => ({ a, b }));
      }
      const fact = this.deck.shift()!;
      const value = fact.a * fact.b;
      if (tries > 60 || !this.alive().some((b) => b.value === value)) return fact;
    }
  }

  /** Ask for a number that is already in the jar, so new arrivals give nothing away. */
  private nextOrder(): Fact {
    const taken = this.orders.map((o) => o.a * o.b);
    const free = this.alive().filter((b) => !taken.includes(b.value));
    const fresh = free.filter((b) => !this.recent.includes(factKey(b.fact.a, b.fact.b)));
    const from = fresh.length ? fresh : free;
    if (!from.length) {
      // The blast emptied the jar: promise a sweet for a new formula.
      let fact = this.nextFact();
      while (taken.includes(fact.a * fact.b)) fact = this.nextFact();
      this.owed.push(fact);
      return fact;
    }
    const { fact } = from[Math.floor(this.rng() * from.length)];
    this.recent = [...this.recent, factKey(fact.a, fact.b)].slice(-RECENT_FACTS);
    return this.rng() < 0.5 ? fact : { a: fact.b, b: fact.a };
  }
}
