import {
  AWARD_POINTS,
  DRAWING_MAX_BYTES,
  SENTENCE_MAX_LENGTH,
  canVoteForDrawing,
  drawsOwnSentence,
  isVoter,
  kindOfStep,
  type SketchBallot,
  type SketchBook,
  type SketchEntry,
  type SketchOptions,
  type SketchPhase,
  type SketchPrivateState,
  type SketchPublicState,
  type SketchResults,
} from '../../shared/types/sketch.js';
import type { LocalizedText } from '../../shared/types/common.js';
import type { Language, PlayerSeat } from '../../shared/types.js';
import { doodle, guessFrom } from '../data/sketchDoodles.js';
import { SKETCH_PROMPTS } from '../data/sketchPrompts.js';
import { pickOne, shuffle } from '../lib/random.js';
import { imageStore } from '../services/imageStore.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const CARDS_PER_PLAYER = 3;
const PROMPT_MS = 60_000;
const VOTE_MS = 90_000;
/** Phones hand in on their own at zero; this is how long their pictures may be on the way. */
const GRACE_MS = 2_500;
/** Once only vanished phones are missing, they get this long to come back. */
const AWAY_MS = 8_000;
const MORE_TIME_MS = 30_000;
const MAX_ROUND_MS = 600_000;
/** A page turns by itself after this long when its presenter does nothing. */
const PRESENTER_MS = 40_000;

export interface SketchState {
  options: SketchOptions;
  language: Language;
  phase: SketchPhase;
  /** Album owners in the order of the exhibition. */
  playerIds: string[];
  /**
   * The route of the albums, shuffled: the person who gets your picture is not
   * necessarily the one sitting next to you and looking at your phone.
   */
  route: string[];
  step: number;
  totalSteps: number;
  books: SketchBook[];
  /** Ids of cards that are not in anybody's hand. */
  deck: string[];
  cards: Record<string, string[]>;
  submissions: Record<string, SketchEntry>;
  page: { book: number; frame: number };
  autoPlay: boolean;
  ballots: Record<string, SketchBallot>;
  results?: SketchResults;
  stageOwnerId?: string;
  phaseDeadline?: number;
  /** The end of the round as planned, when phaseDeadline was brought forward. */
  roundEndsAt?: number;
}

/** Fields are whatever a phone sent; every handler checks its own. */
export type SketchAction = { type: string } & Record<string, unknown>;

type Step = GameStep<SketchState>;
type Result = GameStepResult<SketchState>;

const REFUSED = {
  emptySentence: { zh: '先写点什么', en: 'Write something first' },
  badPicture: { zh: '这张画没传成功，再交一次', en: 'That picture did not arrive. Hand it in again' },
  tooLate: { zh: '这一轮已经结束了', en: 'This round is already over' },
  notYours: { zh: '这一页由画册主人或房主来翻', en: 'Only the album’s owner or the host can turn the page' },
  hostOnly: { zh: '只有房主可以操作', en: 'Only the host can do that' },
  ownAlbum: { zh: '不能投给自己的画册', en: 'You cannot vote for your own album' },
  noSuchDrawing: { zh: '不能投这幅画', en: 'You cannot vote for that drawing' },
} satisfies Record<string, LocalizedText>;

const refuse = (state: SketchState, error: LocalizedText): Result => ({ state, error });

// ------------------------------------------------------------------ the route

/** Every album ends with a guess, so the number of steps is odd. */
const stepsFor = (players: number) => (players >= 8 ? 7 : 5);

function ownerAt(state: SketchState, playerId: string, step: number): string {
  const n = state.route.length;
  const moved = drawsOwnSentence(n) && step > 0 ? step - 1 : step;
  return state.route[(state.route.indexOf(playerId) - moved + n) % n];
}

const bookOf = (state: SketchState, ownerId: string) =>
  state.books.find((b) => b.ownerId === ownerId)!;

const previousEntry = (state: SketchState, playerId: string) =>
  bookOf(state, ownerAt(state, playerId, state.step)).entries.at(-1);

const isRound = (phase: SketchPhase) => phase === 'prompt' || phase === 'draw' || phase === 'guess';

// ------------------------------------------------------------------ cards

const CARDS = new Map(SKETCH_PROMPTS.map((p) => [p.zh, p]));
const cardText = (id: string, language: Language) => CARDS.get(id)?.[language] ?? id;
const cardIdOf = (text: string) => SKETCH_PROMPTS.find((p) => p.zh === text || p.en === text)?.zh;

/** Cards this room has not seen come first, then the ones it saw longest ago. */
function newDeck(usedContent: readonly string[]): string[] {
  const used = [...new Set(usedContent)].filter((id) => CARDS.has(id));
  const fresh = [...CARDS.keys()].filter((id) => !used.includes(id));
  return [...shuffle(fresh), ...used];
}

// ------------------------------------------------------------------ rounds

function entryForMissing(state: SketchState, playerId: string): SketchEntry {
  const base = { authorId: playerId, kind: kindOfStep(state.step), standIn: 'timeout' as const };
  if (base.kind === 'prompt') {
    return { ...base, text: cardText(state.cards[playerId][0], state.language) };
  }
  const { entries } = bookOf(state, ownerAt(state, playerId, state.step));
  const sentence = entries.findLast((e) => e.text)?.text ?? '';
  if (base.kind === 'draw') return { ...base, image: imageStore.putSvg(doodle(sentence)) };
  // The sentence goes on as it was, so that the next one has something to draw. The last
  // guess stays empty: it would look like a perfect one.
  return state.step === state.totalSteps - 1 ? base : { ...base, text: sentence };
}

function closeRound(state: SketchState, now: number): Step {
  const books = state.books.map((book) => {
    const playerId = state.route.find((id) => ownerAt(state, id, state.step) === book.ownerId)!;
    const entry = state.submissions[playerId] ?? entryForMissing(state, playerId);
    return { ...book, entries: [...book.entries, entry] };
  });
  const step = state.step + 1;
  const usedContent =
    state.step === 0 ? books.flatMap((b) => cardIdOf(b.entries[0].text ?? '') ?? []) : undefined;
  const next: SketchState = { ...state, books, step, submissions: {} };
  if (step >= state.totalSteps) {
    return {
      ...turnTo({ ...next, phase: 'exhibition', roundEndsAt: undefined }, 0, 0, now),
      voiceClip: 'exhibition_reveal',
      usedContent,
    };
  }
  const drawing = kindOfStep(step) === 'draw';
  const endsAt = now + (drawing ? state.options.drawSeconds : state.options.guessSeconds) * 1_000;
  return {
    state: { ...next, phase: drawing ? 'draw' : 'guess', phaseDeadline: endsAt, roundEndsAt: endsAt },
    voiceClip: drawing ? 'start_drawing' : 'start_guessing',
    sfx: 'cardSlide',
    usedContent,
  };
}

function handIn(state: SketchState, playerId: string, entry: SketchEntry): Result {
  const submissions = { ...state.submissions, [playerId]: entry };
  const next = { ...state, submissions };
  return Object.keys(submissions).length === state.route.length
    ? closeRound(next, Date.now())
    : { state: next, sfx: 'cardSlide' };
}

function cleanSentence(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value
    .slice(0, 1_000)
    .replace(/\s+/g, ' ')
    .replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .trim();
  return [...text].slice(0, SENTENCE_MAX_LENGTH).join('').trim();
}

/** The stand-in for a drawing that came too late, while the next player has not used it yet. */
function replaceableDrawing(state: SketchState, playerId: string) {
  if (state.phase !== 'guess') return null;
  const ownerId = ownerAt(state, playerId, state.step - 1);
  const entry = bookOf(state, ownerId).entries[state.step - 1];
  const guesser = state.route.find((id) => ownerAt(state, id, state.step) === ownerId)!;
  return entry.standIn === 'timeout' && !state.submissions[guesser] ? { ownerId } : null;
}

function submitDrawing(state: SketchState, playerId: string, action: SketchAction): Result {
  const inTime = state.phase === 'draw' && action.step === state.step;
  const late = action.step === state.step - 1 ? replaceableDrawing(state, playerId) : null;
  if (!inTime && !late) return refuse(state, REFUSED.tooLate);
  const image = imageStore.putDataUrl(action.imageDataUrl, DRAWING_MAX_BYTES);
  if (!image) return refuse(state, REFUSED.badPicture);
  const entry: SketchEntry = { authorId: playerId, kind: 'draw', image };
  if (inTime) return handIn(state, playerId, entry);
  return {
    state: {
      ...state,
      books: state.books.map((b) =>
        b.ownerId === late!.ownerId ? { ...b, entries: b.entries.with(-1, entry) } : b,
      ),
    },
  };
}

function submitSentence(state: SketchState, playerId: string, seat: PlayerSeat | undefined, action: SketchAction): Result {
  const kind = action.type === 'submit_prompt' ? 'prompt' : 'guess';
  if (state.phase !== kind || action.step !== state.step) {
    return isRound(state.phase) ? refuse(state, REFUSED.tooLate) : { state };
  }
  const text = cleanSentence(action.text);
  if (!text) return refuse(state, REFUSED.emptySentence);
  const standIn = action.byAi === true && seat && !seat.isBot ? ({ standIn: 'ai' } as const) : {};
  return handIn(state, playerId, { authorId: playerId, kind, text, ...standIn });
}

function submitDoodle(state: SketchState, playerId: string, seat: PlayerSeat | undefined, action: SketchAction): Result {
  if (state.phase !== 'draw' || action.step !== state.step) return { state };
  if (!seat?.isBot && !seat?.botTakeover) return refuse(state, REFUSED.badPicture);
  return handIn(state, playerId, {
    authorId: playerId,
    kind: 'draw',
    image: imageStore.putSvg(doodle(previousEntry(state, playerId)?.text ?? '')),
    ...(seat.isBot ? {} : { standIn: 'ai' as const }),
  });
}

function refreshCards(state: SketchState, playerId: string): Result {
  if (state.phase !== 'prompt' || state.submissions[playerId]) return { state };
  return {
    state: {
      ...state,
      cards: { ...state.cards, [playerId]: state.deck.slice(0, CARDS_PER_PLAYER) },
      deck: [...state.deck.slice(CARDS_PER_PLAYER), ...state.cards[playerId]],
    },
  };
}

function takeBack(state: SketchState, playerId: string, action: SketchAction): Result {
  if (!isRound(state.phase) || action.step !== state.step || !state.submissions[playerId]) return { state };
  const { [playerId]: _, ...submissions } = state.submissions;
  return { state: { ...state, submissions } };
}

function moreTime(state: SketchState, action: SketchAction, now: number): Result {
  if (!isRound(state.phase) || action.step !== state.step) return { state };
  const endsAt = Math.min(Math.max(state.roundEndsAt ?? now, now) + MORE_TIME_MS, now + MAX_ROUND_MS);
  return { state: { ...state, phaseDeadline: endsAt, roundEndsAt: endsAt } };
}

// ------------------------------------------------------------------ exhibition

/** After the last entry comes one more page: the first sentence next to the last guess. */
const framesPerBook = (state: SketchState) => state.totalSteps + 1;
const positionOf = (state: SketchState) => state.page.book * framesPerBook(state) + state.page.frame;

/** How long a page stays when it turns by itself: long enough to read it out. */
function readingTime(state: SketchState): number {
  const entry = state.books[state.page.book].entries[state.page.frame];
  if (!entry) return 8_000;
  if (entry.image) return 7_000;
  const letters = [...(entry.text ?? '')].reduce((n, ch) => n + (/\p{Script=Han}/u.test(ch) ? 1 : 0.35), 0);
  return Math.round(4_000 + letters * 110);
}

function turnTo(state: SketchState, book: number, frame: number, now: number): Step {
  if (book >= state.books.length) {
    return {
      state: { ...state, phase: 'vote', phaseDeadline: now + VOTE_MS, roundEndsAt: now + VOTE_MS },
      voiceClip: 'sketch_vote',
      sfx: 'revealDrum',
    };
  }
  const next: SketchState = { ...state, page: { book, frame } };
  return {
    state: { ...next, phaseDeadline: now + (state.autoPlay ? readingTime(next) : PRESENTER_MS) },
    sfx: frame === 0 ? 'revealDrum' : 'cardFlip',
  };
}

function turnPage(state: SketchState, now: number): Step {
  const { book, frame } = state.page;
  return frame + 1 < framesPerBook(state)
    ? turnTo(state, book, frame + 1, now)
    : turnTo(state, book + 1, 0, now);
}

function presentAction(state: SketchState, seat: PlayerSeat | undefined, playerId: string, action: SketchAction): Result {
  if (state.phase !== 'exhibition') return { state };
  const now = Date.now();
  if (action.type === 'exhibition_auto') {
    if (typeof action.on !== 'boolean') return { state };
    if (!seat?.isHost) return refuse(state, REFUSED.hostOnly);
    const next = { ...state, autoPlay: action.on };
    return { state: { ...next, phaseDeadline: now + (action.on ? readingTime(next) : PRESENTER_MS) } };
  }
  if (!seat?.isHost && playerId !== state.books[state.page.book].ownerId) {
    return refuse(state, REFUSED.notYours);
  }
  // Somebody else turned the page a moment earlier.
  if (action.position !== positionOf(state)) return { state };
  if (action.type === 'exhibition_next') return turnPage(state, now);
  const { book, frame } = state.page;
  if (frame > 0) return turnTo(state, book, frame - 1, now);
  // The album before belongs to somebody else, and only the host can come back from there.
  return book > 0 && seat?.isHost ? turnTo(state, book - 1, framesPerBook(state) - 1, now) : { state };
}

// ------------------------------------------------------------------ voting

const isAway = (seat: PlayerSeat) => !seat.isBot && !seat.botTakeover && !seat.connected;

const votersOf = (state: SketchState, seats: PlayerSeat[]) =>
  seats.filter((s) => state.playerIds.includes(s.id) && isVoter(s));

function tally(votes: Array<string | null>): { votes: Record<string, number>; best: string[] } {
  const counts: Record<string, number> = {};
  for (const v of votes) if (v) counts[v] = (counts[v] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(counts));
  return { votes: counts, best: Object.keys(counts).filter((id) => counts[id] === top) };
}

function countVotes(state: SketchState): Step {
  const ballots = Object.values(state.ballots);
  const albums = tally(ballots.map((b) => b.albumOwnerId));
  const drawings = tally(ballots.map((b) => b.drawing));
  const artists = new Set(
    state.books.flatMap((b) => b.entries).filter((e) => drawings.best.includes(e.image ?? '')).map((e) => e.authorId),
  );
  const points: Record<string, number> = {};
  for (const id of albums.best) points[id] = AWARD_POINTS.album;
  for (const id of artists) points[id] = (points[id] ?? 0) + AWARD_POINTS.drawing;
  return {
    state: {
      ...state,
      phase: 'game_over',
      phaseDeadline: undefined,
      roundEndsAt: undefined,
      results: {
        albumVotes: albums.votes,
        drawingVotes: drawings.votes,
        bestAlbumOwnerIds: albums.best,
        bestDrawings: drawings.best,
        points,
      },
    },
    sfx: Object.keys(points).length ? 'victoryFanfare' : 'cardSlide',
    scoreDeltas: points,
  };
}

function vote(state: SketchState, playerId: string, seats: PlayerSeat[], action: SketchAction): Result {
  if (state.phase !== 'vote') return { state };
  const { albumOwnerId, drawing } = action;
  if (albumOwnerId !== null && (albumOwnerId === playerId || !state.playerIds.includes(albumOwnerId as string))) {
    return refuse(state, REFUSED.ownAlbum);
  }
  const allowed = state.books.flatMap((b) => b.entries).some((e) => e.image === drawing && canVoteForDrawing(e, playerId));
  if (drawing !== null && !allowed) return refuse(state, REFUSED.noSuchDrawing);
  const ballot = { albumOwnerId, drawing } as SketchBallot;
  const next = { ...state, ballots: { ...state.ballots, [playerId]: ballot } };
  return votersOf(next, seats).every((s) => next.ballots[s.id])
    ? countVotes(next)
    : { state: next, sfx: 'emojiPop' };
}

// ------------------------------------------------------------------ clock

/** Nobody who could still act is missing, only phones that are gone. */
function onlyAwayMissing(state: SketchState, seats: PlayerSeat[]): boolean {
  if (state.phase === 'vote') return votersOf(state, seats).every((s) => state.ballots[s.id] || isAway(s));
  return state.route.every((id) => {
    const seat = seats.find((s) => s.id === id);
    return state.submissions[id] || !seat || isAway(seat);
  });
}

function tickExhibition(state: SketchState, now: number, seats: PlayerSeat[]): Step | null {
  if (now >= state.phaseDeadline!) return turnPage(state, now);
  const owner = seats.find((s) => s.id === state.books[state.page.book].ownerId);
  const unattended = !owner || owner.isBot || owner.botTakeover || !owner.connected;
  const soon = now + readingTime(state);
  return unattended && state.phaseDeadline! > soon ? { state: { ...state, phaseDeadline: soon } } : null;
}

function tickRound(state: SketchState, now: number, seats: PlayerSeat[]): Step | null {
  const planned = state.roundEndsAt!;
  const hurry = onlyAwayMissing(state, seats);
  if (hurry && state.phaseDeadline === planned && planned > now + AWAY_MS) {
    return { state: { ...state, phaseDeadline: now + AWAY_MS } };
  }
  if (!hurry && state.phaseDeadline! < planned) return { state: { ...state, phaseDeadline: planned } };
  if (now < state.phaseDeadline! + GRACE_MS) return null;
  return state.phase === 'vote' ? countVotes(state) : closeRound(state, now);
}

export const sketchGame: GameDefinition<
  SketchState,
  SketchOptions,
  SketchPublicState,
  SketchPrivateState,
  SketchAction
> = {
  id: 'sketch',
  minPlayers: 4,
  maxPlayers: 10,
  defaultOptions: { drawSeconds: 80, guessSeconds: 45 },

  createInitialState(seats, options, context = { language: 'zh', usedContent: [] }) {
    const playerIds = seats.map((s) => s.id);
    const deck = newDeck(context.usedContent);
    const cards = Object.fromEntries(playerIds.map((id) => [id, deck.splice(0, CARDS_PER_PLAYER)]));
    const endsAt = Date.now() + PROMPT_MS;
    return {
      state: {
        options: { drawSeconds: options.drawSeconds, guessSeconds: options.guessSeconds },
        language: context.language,
        phase: 'prompt',
        playerIds,
        route: shuffle(playerIds),
        step: 0,
        totalSteps: stepsFor(playerIds.length),
        books: playerIds.map((ownerId) => ({ ownerId, entries: [] })),
        deck,
        cards,
        submissions: {},
        page: { book: 0, frame: 0 },
        autoPlay: false,
        ballots: {},
        phaseDeadline: endsAt,
        roundEndsAt: endsAt,
      },
      voiceClip: 'sketch_start',
    };
  },

  applyAction(state, playerId, action, seats) {
    if (!state.playerIds.includes(playerId)) return { state };
    const seat = seats.find((s) => s.id === playerId);
    switch (action.type) {
      case 'refresh_prompts':
        return refreshCards(state, playerId);
      case 'submit_prompt':
      case 'submit_guess':
        return submitSentence(state, playerId, seat, action);
      case 'submit_drawing':
        return submitDrawing(state, playerId, action);
      case 'doodle':
        return submitDoodle(state, playerId, seat, action);
      case 'take_back':
        return takeBack(state, playerId, action);
      case 'more_time':
        return seat?.isHost ? moreTime(state, action, Date.now()) : refuse(state, REFUSED.hostOnly);
      case 'exhibition_next':
      case 'exhibition_prev':
      case 'exhibition_auto':
        return presentAction(state, seat, playerId, action);
      case 'vote':
        return vote(state, playerId, seats, action);
      case 'show_book': {
        if (state.phase !== 'game_over') return { state };
        if (!seat?.isHost) return refuse(state, REFUSED.hostOnly);
        const ownerId = action.ownerId ?? undefined;
        if (action.ownerId !== null && !state.playerIds.includes(ownerId as string)) return { state };
        return { state: { ...state, stageOwnerId: ownerId as string | undefined }, sfx: 'cardFlip' };
      }
      default:
        return { state };
    }
  },

  onTick(state, now, seats) {
    if (state.phase === 'game_over') return null;
    return state.phase === 'exhibition' ? tickExhibition(state, now, seats) : tickRound(state, now, seats);
  },

  forceSkipCurrent(state) {
    const now = Date.now();
    if (state.phase === 'game_over') return { state };
    if (state.phase === 'exhibition') return turnTo(state, state.page.book + 1, 0, now);
    // The round is over now, but phones still hand in what is on the screen.
    return state.phaseDeadline! <= now ? { state } : { state: { ...state, phaseDeadline: now, roundEndsAt: now } };
  },

  shiftDeadlines(state, deltaMs) {
    const shift = (t: number | undefined) => (t === undefined ? undefined : t + deltaMs);
    return { ...state, phaseDeadline: shift(state.phaseDeadline), roundEndsAt: shift(state.roundEndsAt) };
  },

  projectPublic(state) {
    const { phase, page } = state;
    const book = state.books[page.book];
    return {
      phase,
      playerIds: state.playerIds,
      step: state.step,
      totalSteps: state.totalSteps,
      doneIds: Object.keys(phase === 'vote' ? state.ballots : state.submissions),
      show:
        phase === 'exhibition'
          ? {
              position: positionOf(state),
              bookIndex: page.book,
              bookCount: state.books.length,
              frame: page.frame,
              frameCount: framesPerBook(state),
              ownerId: book.ownerId,
              entries: book.entries.slice(0, page.frame + 1),
              autoPlay: state.autoPlay,
            }
          : undefined,
      books: phase === 'vote' || phase === 'game_over' ? state.books : undefined,
      results: state.results,
      stageOwnerId: state.stageOwnerId,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    const shown = ({ text, image }: SketchEntry) => (image ? { image } : { text });
    const previous = state.phase === 'draw' || state.phase === 'guess' ? previousEntry(state, playerId) : undefined;
    const submitted = state.submissions[playerId];
    return {
      playerId,
      promptChoices:
        state.phase === 'prompt' ? state.cards[playerId].map((id) => CARDS.get(id)!) : undefined,
      given: previous && shown(previous),
      submitted: submitted && shown(submitted),
      lateDrawingStep: replaceableDrawing(state, playerId) ? state.step - 1 : undefined,
      ballot: state.phase === 'vote' ? state.ballots[playerId] : undefined,
    };
  },

  botPaceMs(state) {
    if (state.phase === 'draw') return [6_000, 16_000];
    return [3_000, 9_000];
  },

  computeBotAction(state, botId) {
    if (!isRound(state.phase) || state.submissions[botId]) return null;
    const { step } = state;
    if (state.phase === 'draw') return { type: 'doodle', step };
    if (state.phase === 'prompt') {
      const text = cardText(pickOne(state.cards[botId]), state.language);
      return { type: 'submit_prompt', step, text, byAi: true };
    }
    const { entries } = bookOf(state, ownerAt(state, botId, step));
    const text = guessFrom(entries.findLast((e) => e.text)?.text ?? '', state.language);
    return { type: 'submit_guess', step, text, byAi: true };
  },
};
