import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { doodle, allAiSentences, readScene } from '../src/server/data/sketchDoodles.js';
import { SKETCH_PROMPTS } from '../src/server/data/sketchPrompts.js';
import type { MatchContext } from '../src/server/games/engine.js';
import { shiftGameDeadlines } from '../src/server/games/engine.js';
import { sketchGame as game, type SketchState } from '../src/server/games/sketch.js';
import { randomInt, seedRandom } from '../src/server/lib/random.js';
import { imageStore } from '../src/server/services/imageStore.js';
import {
  DRAWING_MAX_BYTES,
  canVoteForDrawing,
  type SketchOptions,
  type SketchPublicState,
} from '../src/shared/types/sketch.js';
import { SKETCH_OPTIONS } from '../src/shared/options/sketch.js';
import type { PlayerSeat } from '../src/shared/types.js';
import { Party } from './helpers/room.js';
import { makeSeats, simulate } from './helpers/simulate.js';

/** A real (one pixel) picture, made different by the bytes that follow it. */
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const picture = (bytes = 0) =>
  `data:image/png;base64,${Buffer.concat([Buffer.from(PIXEL, 'base64'), Buffer.alloc(bytes, 7)]).toString('base64')}`;

const people = (n: number): PlayerSeat[] => makeSeats(n).map((s) => ({ ...s, isBot: false }));

let restoreRandom: () => void;
beforeEach(() => {
  restoreRandom = seedRandom(7);
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
});
afterEach(() => {
  restoreRandom();
  vi.useRealTimers();
});

/** A table of people whose phones do what the test says. */
class Table {
  state: SketchState;
  scores: Record<string, number> = {};
  used: string[] = [];
  constructor(
    readonly seats: PlayerSeat[],
    context?: MatchContext,
    options: Partial<SketchOptions> = {},
  ) {
    const init = game.createInitialState(seats, { ...game.defaultOptions, ...options }, context);
    this.state = init.state;
  }
  get pub() {
    return game.projectPublic(this.state);
  }
  priv(id: string) {
    return game.projectPrivate(this.state, id);
  }
  act(id: string, action: Record<string, unknown>) {
    const res = game.applyAction(this.state, id, action as never, this.seats);
    this.take(res);
    return res;
  }
  tick(ms = 0) {
    vi.setSystemTime(Date.now() + ms);
    const res = game.onTick!(this.state, Date.now(), this.seats);
    if (res) this.take(res);
    return res;
  }
  /** Let the clock run in steps, as the room does. */
  pass(ms: number) {
    for (let t = 0; t < ms; t += 500) this.tick(500);
  }
  private take(res: { state: SketchState; scoreDeltas?: Record<string, number>; usedContent?: string[] }) {
    this.state = res.state;
    this.used.push(...(res.usedContent ?? []));
    for (const [id, d] of Object.entries(res.scoreDeltas ?? {})) this.scores[id] = (this.scores[id] ?? 0) + d;
  }
  submit(id: string, text = `${id} step ${this.state.step}`) {
    const { phase, step } = this.pub;
    if (phase === 'prompt') return this.act(id, { type: 'submit_prompt', step, text });
    if (phase === 'guess') return this.act(id, { type: 'submit_guess', step, text });
    return this.act(id, { type: 'submit_drawing', step, imageDataUrl: picture(this.state.step) });
  }
  round(except: string[] = []) {
    const { step } = this.state;
    for (const s of this.seats) if (!except.includes(s.id) && this.state.step === step) this.submit(s.id);
  }
  toExhibition() {
    while (this.pub.phase !== 'exhibition') this.round();
    return this;
  }
  next(by: string) {
    return this.act(by, { type: 'exhibition_next', position: this.pub.show!.position });
  }
  toVote() {
    this.toExhibition();
    while (this.pub.phase === 'exhibition') this.next('p1');
    return this;
  }
  vote(id: string, albumOwnerId: string | null, drawing: string | null) {
    return this.act(id, { type: 'vote', albumOwnerId, drawing });
  }
  drawingBy(id: string) {
    return this.pub.books!.flatMap((b) => b.entries).find((e) => e.kind === 'draw' && e.authorId === id)!.image!;
  }
}

describe('passing the albums on', () => {
  it.each([4, 5, 6, 7, 8, 9, 10])('%i players: every album ends with a guess and nobody works on one twice', (n) => {
    const t = new Table(people(n)).toExhibition();
    const steps = n >= 8 ? 7 : 5;
    expect(t.state.books).toHaveLength(n);
    for (const book of t.state.books) {
      expect(book.entries.map((e) => e.kind)).toEqual(
        Array.from({ length: steps }, (_, i) => (i === 0 ? 'prompt' : i % 2 ? 'draw' : 'guess')),
      );
      const authors = book.entries.map((e) => e.authorId);
      expect(authors[0]).toBe(book.ownerId);
      // With four players everybody draws their own sentence first.
      if (n === 4) expect(authors[1]).toBe(book.ownerId);
      expect(new Set(authors).size).toBe(n === 4 ? steps - 1 : steps);
    }
  });

  it('gives each player exactly what the previous one made, without saying who', () => {
    const t = new Table(people(6));
    t.round();
    const texts = t.seats.map((s) => t.priv(s.id).given);
    expect(texts.every((g) => /^p\d step 0$/.test(g!.text!))).toBe(true);
    t.seats.forEach((s, i) => expect(texts[i]!.text).not.toContain(s.id));
    t.round();
    for (const s of t.seats) {
      expect(Object.keys(t.priv(s.id).given!)).toEqual(['image']);
    }
  });

  it('keeps everything about the round secret until the exhibition', () => {
    const t = new Table(people(5));
    while (t.pub.phase !== 'exhibition') {
      t.submit('p1');
      const json = JSON.stringify(t.pub);
      expect(json).not.toMatch(/step \d|api\/images|data:/);
      expect(t.pub.show ?? t.pub.books).toBeUndefined();
      t.round(['p1']);
    }
    const { show } = t.pub;
    expect(show).toMatchObject({ bookIndex: 0, frame: 0, position: 0 });
    expect(show!.entries).toHaveLength(1);
  });

  it('lets a player take a submission back and change it while others are busy', () => {
    const t = new Table(people(4));
    t.submit('p1', 'first idea');
    expect(t.priv('p1').submitted).toEqual({ text: 'first idea' });
    t.act('p1', { type: 'take_back', step: 0 });
    expect(t.pub.doneIds).toEqual([]);
    t.submit('p1', 'better idea');
    t.round(['p1']);
    expect(t.state.books.find((b) => b.ownerId === 'p1')!.entries[0].text).toBe('better idea');
  });
});

describe('pictures', () => {
  it('stores the picture and sends only its address (sketch-03)', () => {
    const t = new Table(people(10));
    t.round();
    for (const s of t.seats) t.act(s.id, { type: 'submit_drawing', step: 1, imageDataUrl: picture(50_000) });
    t.toVote();
    expect(JSON.stringify(t.pub).length).toBeLessThan(20_000);
    expect(JSON.stringify(t.priv('p1')).length).toBeLessThan(500);
    const url = t.drawingBy('p1');
    expect(imageStore.get(url.replace('/api/images/', ''))!.mime).toBe('image/png');
  });

  it('refuses anything that is not a picture of reasonable size, and keeps the player in the round', () => {
    const t = new Table(people(4));
    t.round();
    const svg = `data:image/svg+xml;base64,${Buffer.from('<svg/>').toString('base64')}`;
    for (const imageDataUrl of [undefined, 5, '', 'x', '/api/images/x.png', svg, picture(DRAWING_MAX_BYTES)]) {
      const res = t.act('p1', { type: 'submit_drawing', step: 1, imageDataUrl });
      expect(res.error?.zh && res.error.en, String(imageDataUrl).slice(0, 30)).toBeTruthy();
    }
    expect(t.pub.doneIds).toEqual([]);
    expect(t.act('p1', { type: 'submit_drawing', step: 1, imageDataUrl: picture(DRAWING_MAX_BYTES - 100) }).error).toBeUndefined();
    expect(t.pub.doneIds).toEqual(['p1']);
  });

  it('takes a picture that arrives in the last moment, a little after zero (sketch-02)', () => {
    const t = new Table(people(4));
    t.round();
    t.tick(t.pub.phaseDeadline! - Date.now() + 1_500);
    expect(t.pub.phase).toBe('draw');
    t.round();
    expect(t.pub.phase).toBe('guess');
    expect(t.state.books.flatMap((b) => b.entries).some((e) => e.standIn)).toBe(false);
  });

  it('puts a late picture back in its place as long as nobody has guessed from the stand-in', () => {
    const t = new Table(people(5));
    t.round();
    t.round(['p2']);
    t.pass(120_000);
    expect(t.pub.phase).toBe('guess');
    const album = t.state.books.find((b) => b.entries[1].authorId === 'p2')!.ownerId;
    const entry = () => t.state.books.find((b) => b.ownerId === album)!.entries[1];
    expect(entry().standIn).toBe('timeout');
    expect(t.priv('p2').lateDrawingStep).toBe(1);
    expect(t.priv('p3').lateDrawingStep).toBeUndefined();

    expect(t.act('p2', { type: 'submit_drawing', step: 1, imageDataUrl: picture() }).error).toBeUndefined();
    expect(entry()).toEqual({ authorId: 'p2', kind: 'draw', image: expect.stringContaining('/api/images/') });
    expect(t.pub.doneIds).toEqual([]);
    // Once is enough, and nobody else may do it.
    expect(t.act('p2', { type: 'submit_drawing', step: 1, imageDataUrl: picture() }).error).toBeTruthy();
    expect(t.act('p3', { type: 'submit_drawing', step: 1, imageDataUrl: picture() }).error).toBeTruthy();
  });

  it('refuses the late picture once the next player has answered', () => {
    const t = new Table(people(5));
    t.round();
    t.round(['p2']);
    t.pass(120_000);
    const album = t.state.books.findIndex((b) => b.entries[1].authorId === 'p2');
    const image = t.state.books[album].entries[1].image;
    const guesser = t.seats.find((s) => t.priv(s.id).given?.image === image)!.id;
    t.submit(guesser);
    expect(t.act('p2', { type: 'submit_drawing', step: 1, imageDataUrl: picture() }).error).toBeTruthy();
    expect(t.state.books[album].entries[1].standIn).toBe('timeout');
  });
});

describe('the clock', () => {
  it('gives every round the time the host chose', () => {
    for (const spec of SKETCH_OPTIONS) {
      if (spec.kind !== 'choice') throw new Error(`untested option ${spec.key}`);
      for (const { value } of spec.choices) {
        const t = new Table(people(4), undefined, { [spec.key]: value });
        t.round();
        if (spec.key === 'guessSeconds') t.round();
        expect(t.pub.phaseDeadline).toBe(Date.now() + Number(value) * 1_000);
      }
    }
  });

  it('fills in for people who ran out of time so that no album breaks, and says so', () => {
    const t = new Table(people(5));
    const card = t.priv('p1').promptChoices![0].zh;
    t.pass(70_000);
    expect(t.pub.phase).toBe('draw');
    const album = () => t.state.books.find((b) => b.ownerId === 'p1')!.entries;
    expect(album()[0]).toEqual({ authorId: 'p1', kind: 'prompt', text: card, standIn: 'timeout' });
    t.pass(90_000);
    expect(album()[1]).toMatchObject({ kind: 'draw', standIn: 'timeout', image: expect.stringMatching(/\.svg$/) });
    t.pass(60_000);
    // Nobody guessed: the sentence is passed on unchanged and the next artist has something to draw.
    expect(album()[2]).toMatchObject({ kind: 'guess', standIn: 'timeout', text: card });
    t.pass(150_000);
    // But the end of the album does not pretend to be a perfect guess.
    expect(album()[4]).toEqual({ authorId: album()[4].authorId, kind: 'guess', standIn: 'timeout' });
  });

  it('does not make the table wait for a phone that is gone (sketch-16)', () => {
    const seats = people(4);
    seats[3].connected = false;
    const t = new Table(seats);
    t.round(['p4']);
    t.tick();
    expect(t.pub.phaseDeadline! - Date.now()).toBeLessThanOrEqual(10_000);
    t.pass(12_000);
    expect(t.pub.phase).toBe('draw');
  });

  it('gives somebody who comes back in time the rest of the round', () => {
    const seats = people(4);
    seats[3].connected = false;
    const t = new Table(seats);
    const full = t.pub.phaseDeadline;
    t.round(['p4']);
    t.tick();
    expect(t.pub.phaseDeadline).toBeLessThan(full!);
    seats[3].connected = true;
    t.tick(3_000);
    expect(t.pub.phaseDeadline).toBe(full);
  });

  it('keeps both ends of a shortened round after a pause', () => {
    const seats = people(4);
    seats[3].connected = false;
    const t = new Table(seats);
    const full = t.pub.phaseDeadline!;
    t.round(['p4']);
    t.tick();
    const short = t.pub.phaseDeadline!;
    t.state = shiftGameDeadlines(game, t.state, 60_000);
    expect(t.pub.phaseDeadline).toBe(short + 60_000);
    seats[3].connected = true;
    t.tick();
    expect(t.pub.phaseDeadline).toBe(full + 60_000);
  });

  it('ends a skipped round with the usual last seconds for unfinished pictures', () => {
    const t = new Table(people(4));
    t.round();
    t.state = game.forceSkipCurrent(t.state, t.seats).state;
    expect(t.pub.phase).toBe('draw');
    expect(t.pub.phaseDeadline).toBe(Date.now());
    expect(game.forceSkipCurrent(t.state, t.seats).state).toBe(t.state);
    t.submit('p1');
    t.pass(3_500);
    expect(t.pub.phase).toBe('guess');
    const mine = t.state.books.find((b) => b.entries[1].authorId === 'p1')!.entries[1];
    expect(mine.standIn).toBeUndefined();
  });

  it('lets the host, and only the host, add time', () => {
    const t = new Table(people(4));
    const before = t.pub.phaseDeadline!;
    expect(t.act('p2', { type: 'more_time', step: 0 }).error).toBeTruthy();
    t.act('p1', { type: 'more_time', step: 0 });
    expect(t.pub.phaseDeadline).toBe(before + 30_000);
    t.act('p1', { type: 'more_time', step: 3 });
    expect(t.pub.phaseDeadline).toBe(before + 30_000);
  });
});

describe('the exhibition', () => {
  it('is led by the owner of the album and the host only (sketch-18)', () => {
    const t = new Table(people(5)).toExhibition();
    while (t.pub.show!.bookIndex === 0) t.next('p1');
    expect(t.pub.show).toMatchObject({ ownerId: 'p2', frame: 0 });
    expect(t.next('p3').error).toBeTruthy();
    expect(t.pub.show!.frame).toBe(0);
    t.next('p2');
    expect(t.pub.show!.frame).toBe(1);
    t.next('p1');
    expect(t.pub.show!.frame).toBe(2);
    t.act('p2', { type: 'exhibition_prev', position: t.pub.show!.position });
    expect(t.pub.show!.frame).toBe(1);
    expect(t.act('p2', { type: 'exhibition_auto', on: true }).error).toBeTruthy();
  });

  it('does not let the owner page back into an album that belongs to somebody else', () => {
    const t = new Table(people(5)).toExhibition();
    while (t.pub.show!.bookIndex === 0) t.next('p1');
    const { position } = t.pub.show!;
    expect(t.act('p2', { type: 'exhibition_prev', position }).state.page).toEqual({ book: 1, frame: 0 });
    t.act('p1', { type: 'exhibition_prev', position });
    expect(t.pub.show).toMatchObject({ bookIndex: 0, frame: 5 });
  });

  it('turns one page when two people tap at once', () => {
    const t = new Table(people(5)).toExhibition();
    const { position } = t.pub.show!;
    t.act('p1', { type: 'exhibition_next', position });
    t.act('p1', { type: 'exhibition_next', position });
    expect(t.pub.show!.position).toBe(position + 1);
  });

  it('shows one more entry per page, then first and last side by side, then the next album', () => {
    const t = new Table(people(5)).toExhibition();
    expect(t.pub.show!.frameCount).toBe(6);
    const seen: number[] = [];
    while (t.pub.show!.bookIndex === 0) {
      seen.push(t.pub.show!.entries.length);
      expect(JSON.stringify(t.pub)).not.toContain('"books"');
      t.next('p1');
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 5]);
    expect(t.pub.show!.entries).toHaveLength(1);
  });

  it('never ends early by one tap: a skip moves on to the next album (sketch-07)', () => {
    const t = new Table(people(5)).toExhibition();
    t.next('p1');
    t.state = game.forceSkipCurrent(t.state, t.seats).state;
    expect(t.pub.show).toMatchObject({ bookIndex: 1, frame: 0 });
    expect(t.act('p1', { type: 'finish_exhibition' }).state).toBe(t.state);
    for (let i = 0; i < 4; i++) t.state = game.forceSkipCurrent(t.state, t.seats).state;
    expect(t.pub.phase).toBe('vote');
  });

  it('runs by itself when nobody leads: owner gone, an AI album, or auto-play', () => {
    const seats = people(5);
    const t = new Table(seats).toExhibition();
    t.pass(12_000);
    expect(t.pub.show!.position).toBe(0);
    t.act('p1', { type: 'exhibition_auto', on: true });
    t.pass(12_000);
    expect(t.pub.show!.position).toBeGreaterThan(0);
    t.act('p1', { type: 'exhibition_auto', on: false });
    const at = t.pub.show!.position;
    t.pass(12_000);
    expect(t.pub.show!.position).toBe(at);
    seats[0].connected = false;
    t.pass(12_000);
    expect(t.pub.show!.position).toBeGreaterThan(at);
  });
});

describe('voting', () => {
  it('starts after the last album and accepts nobody who votes for themselves (sketch-14)', () => {
    const t = new Table(people(5)).toExhibition();
    expect(t.vote('p2', 'p1', null).state).toBe(t.state);
    t.toVote();
    expect(t.pub.books).toHaveLength(5);
    expect(t.vote('p2', 'p2', null).error).toBeTruthy();
    expect(t.vote('p2', null, t.drawingBy('p2')).error).toBeTruthy();
    expect(t.pub.doneIds).toEqual([]);
  });

  it('keeps the count secret until everybody has voted, and lets people change their vote', () => {
    const t = new Table(people(5)).toVote();
    t.vote('p1', 'p2', t.drawingBy('p3'));
    t.vote('p1', 'p3', t.drawingBy('p2'));
    expect(t.priv('p1').ballot).toEqual({ albumOwnerId: 'p3', drawing: t.drawingBy('p2') });
    expect(t.priv('p2').ballot).toBeUndefined();
    expect(t.pub.doneIds).toEqual(['p1']);
    expect(t.pub.results).toBeUndefined();
    for (const id of ['p2', 'p4', 'p5']) t.vote(id, 'p1', null);
    expect(t.pub.phase).toBe('vote');
    t.vote('p3', null, null);
    expect(t.pub.phase).toBe('game_over');
    expect(t.pub.results).toEqual({
      albumVotes: { p3: 1, p1: 3 },
      drawingVotes: { [t.drawingBy('p2')]: 1 },
      bestAlbumOwnerIds: ['p1'],
      bestDrawings: [t.drawingBy('p2')],
      points: { p1: 1, p2: 2 },
    });
    expect(t.scores).toEqual({ p1: 1, p2: 2 });
  });

  it('shares ties', () => {
    const t = new Table(people(4)).toVote();
    t.vote('p1', 'p2', t.drawingBy('p2'));
    t.vote('p2', 'p1', t.drawingBy('p1'));
    t.vote('p3', null, null);
    t.vote('p4', null, null);
    expect(t.scores).toEqual({ p1: 3, p2: 3 });
  });

  it('gives no points when nobody votes', () => {
    const t = new Table(people(4)).toVote();
    vi.setSystemTime(t.pub.phaseDeadline! + 60_000);
    expect(t.tick()!.sfx).not.toBe('victoryFanfare');
    expect(t.pub.phase).toBe('game_over');
    expect(t.pub.results).toMatchObject({ bestAlbumOwnerIds: [], bestDrawings: [], points: {} });
    expect(t.scores).toEqual({});
  });

  it('does not wait for AI players, who do not vote', () => {
    const seats = people(4).map((s, i) => ({ ...s, isBot: i > 1 }));
    const t = new Table(seats);
    while (t.pub.phase !== 'exhibition') {
      const { step } = t.state;
      for (const s of seats) {
        if (t.state.step !== step) break;
        if (!s.isBot) t.submit(s.id);
        else t.act(s.id, game.computeBotAction(t.state, s.id, seats)!);
      }
    }
    while (t.pub.phase === 'exhibition') t.next('p1');
    expect(game.computeBotAction(t.state, 'p3', seats)).toBeNull();
    t.vote('p1', 'p3', null);
    t.vote('p2', 'p3', null);
    expect(t.pub.phase).toBe('game_over');
    expect(t.scores).toEqual({ p3: 1 });
  });

  it('leaves pictures drawn by a stand-in out of the vote', () => {
    const t = new Table(people(5));
    t.round();
    t.round(['p2']);
    t.pass(120_000);
    t.toVote();
    const standIn = t.pub.books!.flatMap((b) => b.entries).find((e) => e.kind === 'draw' && e.standIn)!;
    expect(canVoteForDrawing(standIn, 'p1')).toBe(false);
    expect(t.vote('p1', null, standIn.image!).error).toBeTruthy();
  });

  it('lets the host put an album on the TV afterwards', () => {
    const t = new Table(people(4)).toVote();
    t.pass(200_000);
    expect(t.act('p2', { type: 'show_book', ownerId: 'p3' }).error).toBeTruthy();
    t.act('p1', { type: 'show_book', ownerId: 'p3' });
    expect(t.pub.stageOwnerId).toBe('p3');
    t.act('p1', { type: 'show_book', ownerId: 'nobody' });
    expect(t.pub.stageOwnerId).toBe('p3');
    t.act('p1', { type: 'show_book', ownerId: null });
    expect(t.pub.stageOwnerId).toBeUndefined();
  });
});

describe('sentences', () => {
  const context = (language: 'zh' | 'en', usedContent: string[] = []) => ({ language, usedContent });

  it('offers cards nobody else has, and three new ones on request', () => {
    const t = new Table(people(10));
    const all = t.seats.flatMap((s) => t.priv(s.id).promptChoices!.map((c) => c.zh));
    expect(new Set(all).size).toBe(30);
    t.act('p1', { type: 'refresh_prompts' });
    const fresh = t.priv('p1').promptChoices!.map((c) => c.zh);
    expect(fresh).toHaveLength(3);
    expect(fresh.some((zh) => all.includes(zh))).toBe(false);
    t.submit('p1');
    const after = t.act('p1', { type: 'refresh_prompts' });
    expect(after.sfx).toBeUndefined();
    expect(t.priv('p1').promptChoices!.map((c) => c.zh)).toEqual(fresh);
  });

  it('reports the cards that were used and does not deal them again tonight', () => {
    const t = new Table(people(4));
    const card = t.priv('p1').promptChoices![1];
    t.submit('p1', card.en);
    t.round(['p1']);
    expect(t.used).toEqual([card.zh]);

    const used = SKETCH_PROMPTS.slice(0, SKETCH_PROMPTS.length - 12).map((p) => p.zh);
    const later = new Table(people(4), context('zh', used));
    const dealt = later.seats.flatMap((s) => later.priv(s.id).promptChoices!.map((c) => c.zh));
    expect(dealt.filter((zh) => used.includes(zh))).toEqual([]);
  });

  it('cleans up what people type', () => {
    const t = new Table(people(4));
    for (const text of [undefined, null, 7, {}, '', '   \n ', '\u202e\u0007']) {
      expect(t.act('p1', { type: 'submit_prompt', step: 0, text }).error).toBeTruthy();
    }
    t.submit('p1', `  a\n\tcat \u202e${'😀'.repeat(100)}`);
    expect(t.priv('p1').submitted!.text).toBe(`a cat ${'😀'.repeat(54)}`);
  });

  it('keeps an English room English, also when AI players or the clock write (sketch-09)', () => {
    const seats = makeSeats(6).map((s, i) => ({ ...s, isBot: i > 0 }));
    const t = new Table(seats, context('en'));
    while (t.pub.phase !== 'exhibition') {
      const { step } = t.state;
      for (const s of seats.slice(1)) t.act(s.id, game.computeBotAction(t.state, s.id, seats)!);
      while (t.state.step === step) t.tick(1_000);
    }
    const texts = t.state.books.flatMap((b) => b.entries).flatMap((e) => e.text ?? []);
    expect(texts.length).toBeGreaterThan(12);
    for (const text of texts) expect(text).not.toMatch(/\p{Script=Han}/u);
  });
});

describe('AI artists', () => {
  it('recognises something to draw in every card, in both languages', () => {
    expect(new Set(SKETCH_PROMPTS.map((p) => p.zh)).size).toBe(SKETCH_PROMPTS.length);
    expect(SKETCH_PROMPTS.length).toBeGreaterThanOrEqual(90);
    for (const p of SKETCH_PROMPTS) {
      expect(p.en.length, p.en).toBeLessThanOrEqual(60);
      for (const text of [p.zh, p.en]) {
        const { subjects, props, place } = readScene(text);
        expect(subjects.length + props.length + (place ? 1 : 0), text).toBeGreaterThan(0);
      }
    }
  });

  it('can read back everything it writes', () => {
    for (const language of ['zh', 'en'] as const) {
      // Every seventh is enough to meet each character, each thing and each place.
      for (const [i, s] of [...allAiSentences(language)].entries()) {
        if (i % 7) continue;
        expect(s.text.length, s.text).toBeLessThanOrEqual(60);
        expect(readScene(s.text), s.text).toEqual({ subjects: [s.subject], props: [s.prop], place: s.place });
      }
    }
  });

  it('does not take a panda for a bear or Rome for a horse', () => {
    expect(readScene('熊猫').subjects).toEqual(['panda']);
    expect(readScene('罗马假日').subjects).toEqual([]);
    expect(readScene('a caterpillar with headphones').subjects).toEqual([]);
  });

  it('never writes the sentence into the picture (sketch-17)', () => {
    for (const p of SKETCH_PROMPTS) {
      for (const text of [p.zh, p.en]) {
        const svg = doodle(text);
        expect(svg).not.toMatch(/<text|<title|<desc|\p{Script=Han}|<script|undefined|NaN/u);
        expect(svg).not.toContain(text);
      }
    }
  });

  it('draws only for seats that are played by the AI', () => {
    const t = new Table(people(4));
    t.round();
    expect(t.act('p1', { type: 'doodle', step: 1 }).error).toBeTruthy();
    t.seats[0].botTakeover = true;
    const action = game.computeBotAction(t.state, 'p1', t.seats)!;
    t.act('p1', action);
    expect(t.pub.doneIds).toEqual(['p1']);
    expect(t.state.submissions.p1.standIn).toBe('ai');
  });
});

describe('hostile input', () => {
  const nasty = [undefined, null, NaN, -1, 1.5, 1e9, '1', '', {}, [], true, '__proto__'];
  const actions: Array<(v: unknown) => Record<string, unknown>> = [
    (v) => ({ type: 'submit_prompt', step: v, text: 'x' }),
    (v) => ({ type: 'submit_prompt', step: 1e9, text: v }),
    (v) => ({ type: 'submit_drawing', step: v, imageDataUrl: picture() }),
    (v) => ({ type: 'submit_guess', step: v, text: 'x' }),
    (v) => ({ type: 'doodle', step: v }),
    (v) => ({ type: 'take_back', step: v }),
    (v) => ({ type: 'more_time', step: v }),
    (v) => ({ type: 'exhibition_next', position: v }),
    (v) => ({ type: 'exhibition_prev', position: v }),
    (v) => ({ type: 'exhibition_auto', on: v === true ? 1 : v }),
    (v) => ({ type: 'vote', albumOwnerId: v ?? 3, drawing: null }),
    (v) => ({ type: 'vote', albumOwnerId: null, drawing: v ?? 3 }),
    (v) => ({ type: 'show_book', ownerId: v ?? 3 }),
    (v) => ({ type: v }),
  ];

  it('changes nothing in any phase', () => {
    const t = new Table(people(4));
    const attack = () => {
      const before = structuredClone(t.state);
      for (const make of actions) {
        for (const v of nasty) {
          for (const id of ['p1', 'stranger']) {
            const res = game.applyAction(t.state, id, make(v) as never, t.seats);
            expect(res.state, JSON.stringify(make(v))).toBe(t.state);
            if (res.error) expect(res.error.zh && res.error.en).toBeTruthy();
          }
        }
      }
      expect(t.state).toEqual(before);
    };
    const phases = new Set<string>();
    while (t.pub.phase !== 'exhibition') {
      phases.add(t.pub.phase);
      attack();
      t.round();
    }
    attack();
    t.toVote();
    attack();
    // Strangers have no hand in anything.
    for (const action of [
      { type: 'vote', albumOwnerId: 'p1', drawing: null },
      { type: 'refresh_prompts' },
      { type: 'submit_guess', step: 4, text: 'x' },
    ]) {
      expect(game.applyAction(t.state, 'stranger', action as never, t.seats).state).toBe(t.state);
    }
    t.pass(200_000);
    attack();
    expect([...phases]).toEqual(['prompt', 'draw', 'guess']);
  });
});

describe('whole matches', () => {
  const checkSecrets = (state: SketchState, pub: SketchPublicState) => {
    const json = JSON.stringify(pub);
    if (['prompt', 'draw', 'guess'].includes(state.phase)) {
      expect(json).not.toContain('/api/images/');
      for (const b of state.books) for (const e of b.entries) if (e.text) expect(json).not.toContain(e.text);
    }
    if (state.phase === 'exhibition') {
      const { bookIndex, frame } = pub.show!;
      const hidden = state.books.flatMap((b, i) => (i > bookIndex ? b.entries : i === bookIndex ? b.entries.slice(frame + 1) : []));
      for (const e of hidden) if (e.image) expect(json).not.toContain(e.image);
    }
  };

  it.each([4, 5, 6, 7, 8, 9, 10])('%i AI players', (players) => {
    for (const seed of [1, 2]) {
      let entries = 0;
      const { state, scores, ms } = simulate(game, {
        players,
        seed,
        onStep: (s) => {
          checkSecrets(s, game.projectPublic(s));
          const now = s.books.reduce((n, b) => n + b.entries.length, 0);
          expect(now).toBeGreaterThanOrEqual(entries);
          entries = now;
          expect(typeof s.phaseDeadline === 'number' || s.phase === 'game_over').toBe(true);
          expect(JSON.parse(JSON.stringify(s))).toEqual(s);
        },
      });
      expect(entries).toBe(players * state.totalSteps);
      expect(scores).toEqual({});
      expect(ms).toBeLessThan(20 * 60_000);
    }
  });

  it('tells nobody but the next player what somebody wrote', () => {
    /** Everything the other phones and the TV receive while p2 writes `secret` in every round. */
    const watch = (secret: string) => {
      const restore = seedRandom(9);
      vi.setSystemTime(1_700_000_000_000);
      const t = new Table(people(7));
      const seen: string[][] = [];
      while (!t.pub.show) {
        const { step } = t.state;
        for (const { id } of t.seats) {
          if (t.state.step !== step) break;
          const { state: _, ...effects } = t.submit(id, id === 'p2' ? `${secret}${step}` : undefined);
          const others = t.seats.filter((s) => s.id !== 'p2').map((s) => t.priv(s.id));
          const { pub } = t;
          if (pub.phase === 'exhibition') break;
          seen.push([pub, effects, ...others].map((x) => JSON.stringify(x).replace(/images\/\w+/g, 'images')));
        }
      }
      restore();
      return seen;
    };
    const a = watch('短');
    const b = watch('something much longer');
    const told = a.map((views, i) => views.flatMap((v, k) => (v === b[i][k] ? [] : k)));
    // Views 0 and 1 are the room and its sounds.
    expect(told.flat().every((k) => k > 1)).toBe(true);
    expect(told.every((ks) => ks.length <= 1)).toBe(true);
    expect(told.flat().length).toBeGreaterThan(0);
  });

  it.each([4, 6, 8, 10])('%i people who come and go: nothing handed in is lost and the count is right', (n) => {
    const chance = (percent: number) => randomInt(10_000) < percent * 100;
    for (const seed of [11, 12, 13]) {
      restoreRandom();
      restoreRandom = seedRandom(seed);
      const seats = people(n).map((s, i) => ({ ...s, isBot: i > 0 && chance(20) }));
      const t = new Table(seats);
      const handedIn = new Map<string, string | undefined>();
      while (!t.pub.results) {
        t.tick(500);
        if (t.pub.results) break;
        const seat = seats[randomInt(n)];
        if (!seat.isBot && chance(1)) seat.connected = !seat.connected;
        if (!seat.isBot && chance(1)) seat.botTakeover = !seat.botTakeover;
        if (chance(0.1)) t.state = game.forceSkipCurrent(t.state, seats).state;
        const { id } = seat;
        const { phase, step, show, books } = t.pub;
        const key = `${id}:${step}`;
        if (seat.isBot || seat.botTakeover) {
          const action = chance(20) && game.computeBotAction(t.state, id, seats);
          if (action) {
            expect(t.act(id, action).error).toBeUndefined();
            handedIn.delete(key);
          }
        } else if (seat.connected && chance(10)) {
          if (phase === 'exhibition') t.act(id, { type: 'exhibition_next', position: show!.position });
          else if (phase === 'vote') {
            const albums = books!.filter((b) => b.ownerId !== id);
            const drawings = books!.flatMap((b) => b.entries).filter((e) => canVoteForDrawing(e, id));
            const drawing = drawings.length && chance(70) ? drawings[randomInt(drawings.length)].image! : null;
            expect(t.vote(id, chance(70) ? albums[randomInt(albums.length)].ownerId : null, drawing).error).toBeUndefined();
          } else if (t.priv(id).submitted && chance(50)) {
            t.act(id, { type: 'take_back', step });
            handedIn.delete(key);
          } else {
            const text = `${id} ${randomInt(1e6)}`;
            handedIn.set(key, phase === 'draw' ? undefined : text);
            expect(t.submit(id, text).error).toBeUndefined();
          }
        }
      }
      for (const book of t.state.books) {
        expect(book.entries).toHaveLength(n >= 8 ? 7 : 5);
        expect(book.entries.slice(0, -1).every((e) => e.text || e.image)).toBe(true);
        book.entries.forEach((e, step) => {
          const key = `${e.authorId}:${step}`;
          if (!handedIn.has(key)) return;
          expect(e.standIn).toBeUndefined();
          expect(e.text).toBe(handedIn.get(key));
        });
      }
      const favourites = (votes: Array<string | null>) => {
        const count = (v: string) => votes.filter((x) => x === v).length;
        const named = [...new Set(votes.filter((v) => v !== null))];
        return named.filter((v) => named.every((w) => count(w) <= count(v)));
      };
      const ballots = Object.values(t.state.ballots);
      const expected: Record<string, number> = {};
      for (const id of favourites(ballots.map((b) => b.albumOwnerId))) expected[id] = 1;
      const liked = favourites(ballots.map((b) => b.drawing));
      const artists = t.state.books.flatMap((b) => b.entries).filter((e) => liked.includes(e.image ?? '')).map((e) => e.authorId);
      for (const id of new Set(artists)) expected[id] = (expected[id] ?? 0) + 2;
      expect(t.scores).toEqual(expected);
    }
  });

  it('is carried by the clock when people put their phones down', () => {
    const { state } = simulate(game, { players: 6, seed: 4, absent: ['p1', 'p4'] });
    for (const b of state.books) {
      for (const e of b.entries) expect(e.standIn).toBe(['p1', 'p4'].includes(e.authorId) ? 'timeout' : undefined);
    }
    simulate(game, { players: 4, seed: 5, absent: ['p1', 'p2', 'p3', 'p4'] });
  });
});

it('serves a drawing over HTTP and keeps it out of the broadcast', async () => {
  vi.useRealTimers();
  const party = await Party.open();
  try {
    const host = await party.create();
    for (let i = 0; i < 3; i++) await host.device.send('room:addBot');
    await host.device.send('room:selectGame', { gameId: 'sketch' });
    await host.device.send('room:startGame');
    const room = party.room(host.code);
    const state = room.gameState as SketchState;
    room.gameState = {
      ...state,
      phase: 'draw',
      step: 1,
      submissions: {},
      books: state.books.map((b) => ({ ...b, entries: [{ authorId: b.ownerId, kind: 'prompt', text: 'a cat' }] })),
    } satisfies SketchState;
    const reply = await host.device.send('game:action', { type: 'submit_drawing', step: 1, imageDataUrl: picture(9_000) });
    expect(reply.ok).toBe(true);
    const sync = await host.device.until((s) => Boolean((s.priv as { submitted?: object } | null)?.submitted));
    const url = (sync.priv as { submitted: { image: string } }).submitted.image;
    expect(JSON.stringify(sync).length).toBeLessThan(4_000);
    expect(JSON.stringify(sync.room)).not.toContain(url);
    const res = await fetch(`http://127.0.0.1:${party.server.port}${url}`);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(9_000);
  } finally {
    await party.close();
  }
});
