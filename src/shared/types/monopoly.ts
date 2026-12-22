import type { LocalizedText } from './common.js';

// ------------------------------------------------------------------ board

export type MonopolyGroup = 'violet' | 'emerald' | 'copper' | 'sapphire' | 'rose' | 'ruby' | 'gold';

interface TileBase {
  index: number;
  name: LocalizedText;
}
export interface MonopolyStreet extends TileBase {
  kind: 'street';
  group: MonopolyGroup;
  price: number;
  rent: number;
  floorCost: number;
}
export interface MonopolyStation extends TileBase {
  kind: 'station';
  price: number;
  /** With one station; doubles for each further one. */
  rent: number;
}
export interface MonopolyUtility extends TileBase {
  kind: 'utility';
  price: number;
}
export type MonopolyProperty = MonopolyStreet | MonopolyStation | MonopolyUtility;
export interface MonopolySpecial extends TileBase {
  kind: 'start' | 'chance' | 'vault' | 'tax' | 'jail' | 'park' | 'go_jail';
}
export type MonopolyTile = MonopolyProperty | MonopolySpecial;

export const MONOPOLY_JAIL = 8;
export const MONOPOLY_PARK = 14;
export const MONOPOLY_SALARY = 1_500;
export const MONOPOLY_BAIL = 300;
export const MONOPOLY_TAX = 500;
/** What the pot on the square starts with, every time it has been emptied. */
export const MONOPOLY_POT = 500;
export const MONOPOLY_MAX_FLOORS = 3;
export const MONOPOLY_MIN_RAISE = 100;
/** Rent with 0, 1, 2 or 3 floors, as a multiple of the ground rent. */
export const MONOPOLY_FLOOR_RENT = [1, 2, 4, 6] as const;

const street = (
  index: number,
  zh: string,
  en: string,
  group: MonopolyGroup,
  price: number,
  rent: number,
  floorCost: number,
): MonopolyStreet => ({ index, kind: 'street', name: { zh, en }, group, price, rent, floorCost });
const station = (index: number, zh: string, en: string): MonopolyStation => ({
  index,
  kind: 'station',
  name: { zh, en },
  price: 1_200,
  rent: 200,
});
const utility = (index: number, zh: string, en: string): MonopolyUtility => ({
  index,
  kind: 'utility',
  name: { zh, en },
  price: 1_000,
});
const special = (
  index: number,
  kind: MonopolySpecial['kind'],
  zh: string,
  en: string,
): MonopolySpecial => ({ index, kind, name: { zh, en } });

/** Clockwise from the top left corner of a 9 x 7 board, so the corners are 0, 8, 14 and 22. */
export const MONOPOLY_TILES: readonly MonopolyTile[] = [
  special(0, 'start', '起点', 'Start'),
  street(1, '霓虹夜市', 'Neon Alley', 'violet', 600, 90, 300),
  special(2, 'vault', '金库', 'Vault'),
  street(3, '黑胶街区', 'Vinyl Row', 'violet', 700, 100, 300),
  station(4, '中央高铁', 'Central Rail'),
  street(5, '翡翠花园', 'Jade Garden', 'emerald', 900, 140, 400),
  street(6, '翠微大道', 'Emerald Ave', 'emerald', 1_000, 160, 400),
  utility(7, '星链电网', 'Grid Power'),
  special(MONOPOLY_JAIL, 'jail', '拘留所', 'Jail'),
  street(9, '琥珀歌剧院', 'Amber Opera', 'copper', 1_200, 200, 500),
  street(10, '鎏金画廊', 'Gilded Gallery', 'copper', 1_300, 220, 500),
  special(11, 'chance', '机会', 'Chance'),
  street(12, '蓝宝石码头', 'Sapphire Pier', 'sapphire', 1_500, 260, 600),
  street(13, '星港湾畔', 'Starlight Bay', 'sapphire', 1_600, 280, 600),
  special(MONOPOLY_PARK, 'park', '奖池广场', 'Jackpot'),
  street(15, '绯红公馆', 'Crimson Manor', 'rose', 1_800, 320, 700),
  station(16, '云端空港', 'Sky Terminal'),
  street(17, '天鹅绒会所', 'Velvet Club', 'rose', 1_900, 340, 700),
  special(18, 'vault', '金库', 'Vault'),
  street(19, '皇家交易所', 'Royal Exchange', 'ruby', 2_200, 400, 900),
  special(20, 'tax', '奢侈品税', 'Luxury Tax'),
  street(21, '天际摩天塔', 'Skyline Tower', 'ruby', 2_400, 440, 900),
  special(22, 'go_jail', '去拘留所', 'Go to Jail'),
  utility(23, '量子数据', 'Quantum Data'),
  special(24, 'chance', '机会', 'Chance'),
  station(25, '深海磁浮', 'Maglev Port'),
  street(26, '皇冠大道', 'Crown Blvd', 'gold', 2_800, 520, 1_100),
  street(27, '帝国顶峰', 'Imperial Peak', 'gold', 3_200, 620, 1_100),
];

export const isProperty = (tile: MonopolyTile): tile is MonopolyProperty => 'price' in tile;
export const MONOPOLY_PROPERTIES: readonly MonopolyProperty[] = MONOPOLY_TILES.filter(isProperty);

/** The property at an index that may come from anywhere, or null. */
export function propertyAt(index: unknown): MonopolyProperty | null {
  return MONOPOLY_PROPERTIES.find((t) => t.index === index) ?? null;
}

// ------------------------------------------------------------------ cards

export type MonopolyCardEffect =
  | { kind: 'cash'; amount: number }
  /** From every other player, as far as they have it. */
  | { kind: 'collect'; amount: number }
  /** From the richest other player. */
  | { kind: 'richest'; amount: number }
  | { kind: 'repairs'; perFloor: number }
  | { kind: 'go'; to: number }
  | { kind: 'jail' }
  | { kind: 'pardon' };

export const MONOPOLY_CARDS = {
  chance: [
    { kind: 'cash', amount: 1_000 },
    { kind: 'cash', amount: -500 },
    { kind: 'go', to: 0 },
    { kind: 'go', to: MONOPOLY_PARK },
    { kind: 'go', to: 25 },
    { kind: 'go', to: 27 },
    { kind: 'jail' },
    { kind: 'collect', amount: 200 },
    { kind: 'richest', amount: 600 },
  ],
  vault: [
    { kind: 'cash', amount: 800 },
    { kind: 'cash', amount: 600 },
    { kind: 'cash', amount: 400 },
    { kind: 'cash', amount: -400 },
    { kind: 'cash', amount: -600 },
    { kind: 'collect', amount: 100 },
    { kind: 'repairs', perFloor: 150 },
    { kind: 'pardon' },
  ],
} as const satisfies Record<string, readonly MonopolyCardEffect[]>;

export type MonopolyDeck = keyof typeof MONOPOLY_CARDS;
export interface MonopolyCard {
  deck: MonopolyDeck;
  index: number;
}

// ------------------------------------------------------------------ state everybody sees

export type MonopolyLength = 'short' | 'standard' | 'long';

export interface MonopolyOptions {
  length: MonopolyLength;
  partyTurboRent: boolean;
}

export interface MonopolyHolding {
  ownerId: string | null;
  floors: number;
}
export type MonopolyHoldings = Readonly<Record<number, MonopolyHolding>>;

export interface MonopolyPlayer {
  playerId: string;
  /** Which of the ten player colours, by seat. */
  color: number;
  position: number;
  cash: number;
  inJail: boolean;
  /** Failed attempts to roll doubles. */
  jailTurns: number;
  pardons: number;
  rentCollected: number;
  /** Final place, set when this player goes bankrupt. */
  outPlace?: number;
}

export interface MonopolyPlayerPublic extends MonopolyPlayer {
  netWorth: number;
  /** Let the clock run out on their last turn; their clock is short until they tap again. */
  away: boolean;
}

/** The last throw and where it led. `seq` tells one throw from the next. */
export interface MonopolyRoll {
  seq: number;
  playerId: string;
  dice: [number, number];
  from: number;
  steps: number;
  /** After arriving: sent on to another tile by a card or the police. */
  hop?: number;
}

export interface MonopolyAuction {
  no: number;
  tile: number;
  reason: 'declined' | 'short' | 'round';
  minBid: number;
  highestBid: number;
  leaderId: string | null;
  /** Said no, or not at the table. */
  outIds: string[];
  /** When the last bid was made. */
  movedAt: number;
}

export interface MonopolyOffer {
  fromId: string;
  toId: string;
  tile: number;
  price: number;
}

export interface MonopolyDebt {
  amount: number;
  /** null: the bank. */
  toId: string | null;
  reason: 'rent' | 'tax' | 'card';
  tile: number;
}

export interface MonopolySale {
  tile: number;
  floors: number;
  /** The property itself goes too; only when all its floors go. */
  land: boolean;
}

export type MonopolyEvent =
  | { kind: 'opening'; playerId: string }
  | { kind: 'salary'; playerId: string }
  | { kind: 'visit'; playerId: string; tile: number }
  | { kind: 'own'; playerId: string; tile: number }
  | { kind: 'bought'; playerId: string; tile: number; amount: number }
  | { kind: 'declined'; playerId: string; tile: number; timedOut: boolean }
  /** Too expensive for whoever landed there, and nobody at the table could bid. */
  | { kind: 'no_buyer'; playerId: string; tile: number }
  | { kind: 'auction'; tile: number; reason: MonopolyAuction['reason']; playerId?: string }
  | { kind: 'auction_won'; playerId: string; tile: number; amount: number }
  | { kind: 'auction_unsold'; tile: number }
  | { kind: 'set'; playerId: string; group: MonopolyGroup }
  | { kind: 'built'; playerId: string; tile: number; floors: number; amount: number }
  | { kind: 'rent'; playerId: string; toId: string; tile: number; amount: number }
  | { kind: 'tax'; playerId: string; tile: number; amount: number }
  | { kind: 'card'; playerId: string; card: MonopolyCard; amount?: number; toId?: string }
  | { kind: 'jackpot'; playerId: string; amount: number }
  | { kind: 'jailed'; playerId: string; reason: 'tile' | 'doubles' | 'card' }
  | { kind: 'jail_stays'; playerId: string; attempt: number }
  | { kind: 'freed'; playerId: string; how: 'doubles' | 'third' | 'cash' | 'card' }
  | { kind: 'offer'; playerId: string; toId: string; tile: number; amount: number }
  | { kind: 'offer_yes'; playerId: string; toId: string; tile: number; amount: number }
  | { kind: 'offer_no'; playerId: string; toId: string; tile: number; amount: number; timedOut: boolean }
  | { kind: 'short'; playerId: string; debt: MonopolyDebt }
  | { kind: 'sold'; playerId: string; sales: MonopolySale[]; amount: number; timedOut: boolean }
  | { kind: 'bankrupt'; playerId: string; debt: MonopolyDebt; paid: number; tiles: number[]; place: number };

export type MonopolyLogEntry = MonopolyEvent & {
  seq: number;
  round: number;
  /** Groups what happened in one player's turn. */
  rollSeq: number;
};

export interface MonopolyRanking {
  playerId: string;
  place: number;
  points: number;
  netWorth: number;
  properties: number;
  rentCollected: number;
  bankrupt: boolean;
}

export type MonopolyPhase =
  /** The active player may do one extra thing (build or make an offer) and then rolls. */
  | 'roll'
  | 'buy'
  | 'auction'
  | 'offer'
  | 'debt'
  /** Nothing to decide: time to see what happened. */
  | 'show'
  | 'game_over';

export interface MonopolyPublicState {
  phase: MonopolyPhase;
  /** Goes up with every new decision; actions carry it, so late taps are recognised. */
  turn: number;
  round: number;
  maxRounds: number;
  activePlayerId: string;
  /** In turn order. */
  players: MonopolyPlayerPublic[];
  properties: MonopolyHoldings;
  roll: MonopolyRoll | null;
  card: MonopolyCard | null;
  rollAgain: boolean;
  extraUsed: boolean;
  auction: MonopolyAuction | null;
  offer: MonopolyOffer | null;
  debt: MonopolyDebt | null;
  pot: number;
  log: MonopolyLogEntry[];
  partyTurboRent: boolean;
  rankings?: MonopolyRanking[];
  phaseDeadline?: number;
}

/** There are no secrets in this game. */
export interface MonopolyPrivateState {
  playerId: string;
}

/** `turn` and `auction` are the numbers the player saw; anything older is a late tap and ignored. */
export type MonopolyAction =
  | { type: 'roll'; turn: number }
  | { type: 'bail'; turn: number; pay: 'cash' | 'card' }
  | { type: 'build'; turn: number; tile: number }
  | { type: 'offer'; turn: number; tile: number; price: number }
  | { type: 'answer'; turn: number; accept: boolean }
  | { type: 'buy'; turn: number }
  | { type: 'decline'; turn: number }
  | { type: 'bid'; auction: number; amount: number }
  | { type: 'leave'; auction: number }
  | { type: 'sell'; turn: number; sales: MonopolySale[] }
  | { type: 'back' };

// ------------------------------------------------------------------ arithmetic shared by server and phones

/** How long the screens take to show a throw. The server adds it to the clock that follows. */
export const MONOPOLY_MOTION = { diceMs: 1_000, stepMs: 150, hopMs: 1_900 } as const;

export function rollMs({ steps, hop }: MonopolyRoll): number {
  const { diceMs, stepMs, hopMs } = MONOPOLY_MOTION;
  return diceMs + steps * stepMs + (hop === undefined ? 0 : hopMs);
}

const ROUNDS: Record<MonopolyLength, (players: number) => number> = {
  short: (n) => Math.min(18, Math.max(6, Math.round(60 / n))),
  standard: (n) => Math.min(25, Math.max(9, Math.round(95 / n))),
  long: (n) => Math.min(35, Math.max(13, Math.round(140 / n))),
};
export const monopolyRounds = (length: MonopolyLength, players: number) => ROUNDS[length](players);

export const isIn = (player: MonopolyPlayer) => player.outPlace === undefined;

export const minBidOf = ({ minBid, highestBid, leaderId }: MonopolyAuction) =>
  leaderId ? highestBid + MONOPOLY_MIN_RAISE : minBid;

/** The bank buys everything back at half of what it cost. */
export const buyBack = (cost: number) => cost / 2;
export const openingBid = (tile: MonopolyProperty) => Math.ceil(tile.price / 200) * 100;

export const groupTiles = (group: MonopolyGroup) =>
  MONOPOLY_PROPERTIES.filter((t): t is MonopolyStreet => t.kind === 'street' && t.group === group);

export const ownsGroup = (holdings: MonopolyHoldings, playerId: string, group: MonopolyGroup) =>
  groupTiles(group).every((t) => holdings[t.index].ownerId === playerId);

export const ownedTiles = (holdings: MonopolyHoldings, playerId: string) =>
  MONOPOLY_PROPERTIES.filter((t) => holdings[t.index].ownerId === playerId);

/** What the bank price of this property is right now, floors included. */
export const worthOf = (holdings: MonopolyHoldings, tile: MonopolyProperty) =>
  tile.price + (tile.kind === 'street' ? holdings[tile.index].floors * tile.floorCost : 0);

export const netWorthOf = (holdings: MonopolyHoldings, player: MonopolyPlayer) =>
  isIn(player)
    ? player.cash + ownedTiles(holdings, player.playerId).reduce((sum, t) => sum + worthOf(holdings, t), 0)
    : 0;

/** Everything the bank would pay if this player had to sell out. */
export const sellOutValue = (holdings: MonopolyHoldings, playerId: string) =>
  ownedTiles(holdings, playerId).reduce((sum, t) => sum + buyBack(worthOf(holdings, t)), 0);

export function streetRent(tile: MonopolyStreet, floors: number, wholeGroup: boolean, turbo: boolean): number {
  const rent = tile.rent * MONOPOLY_FLOOR_RENT[floors] * (wholeGroup ? 2 : 1) * (turbo ? 1.25 : 1);
  return Math.round(rent / 10) * 10;
}
export const stationRent = (tile: MonopolyStation, stations: number, turbo: boolean) =>
  tile.rent * 2 ** (stations - 1) * (turbo ? 1.25 : 1);
export const utilityRentPerPip = (utilities: number, turbo: boolean) =>
  (utilities > 1 ? 100 : 40) * (turbo ? 1.25 : 1);

/** What landing here costs; 0 while nobody owns it. */
export function rentOf(
  holdings: MonopolyHoldings,
  tile: MonopolyProperty,
  diceSum: number,
  turbo: boolean,
): number {
  const { ownerId, floors } = holdings[tile.index];
  if (!ownerId) return 0;
  if (tile.kind === 'street') {
    return streetRent(tile, floors, ownsGroup(holdings, ownerId, tile.group), turbo);
  }
  const sameKind = ownedTiles(holdings, ownerId).filter((t) => t.kind === tile.kind).length;
  return tile.kind === 'station'
    ? stationRent(tile, sameKind, turbo)
    : diceSum * utilityRentPerPip(sameKind, turbo);
}

export const canBuildOn = (holdings: MonopolyHoldings, player: MonopolyPlayer, tile: MonopolyTile): boolean =>
  tile.kind === 'street' &&
  holdings[tile.index].ownerId === player.playerId &&
  holdings[tile.index].floors < MONOPOLY_MAX_FLOORS &&
  player.cash >= tile.floorCost;

export function saleValue(sale: MonopolySale): number {
  const tile = propertyAt(sale.tile);
  if (!tile) return 0;
  const floors = tile.kind === 'street' ? sale.floors * tile.floorCost : 0;
  return buyBack(floors + (sale.land ? tile.price : 0));
}

export const salesValue = (sales: readonly MonopolySale[]) =>
  sales.reduce((sum, sale) => sum + saleValue(sale), 0);

/**
 * A sensible way to raise `needed`: whole sets go last, and as little as possible is sold.
 * Phones start from this, and it is what happens when the player lets the clock run out.
 */
export function suggestSales(holdings: MonopolyHoldings, playerId: string, needed: number): MonopolySale[] {
  const sales = new Map<number, MonopolySale>();
  const tiles = ownedTiles(holdings, playerId);
  const nextUnit = (tile: MonopolyProperty) => {
    const sold = sales.get(tile.index) ?? { tile: tile.index, floors: 0, land: false };
    if (sold.land) return null;
    const sale =
      sold.floors < holdings[tile.index].floors
        ? { ...sold, floors: sold.floors + 1 }
        : { ...sold, land: true };
    const inSet = tile.kind === 'street' && ownsGroup(holdings, playerId, tile.group);
    return { sale, value: saleValue(sale) - saleValue(sold), inSet };
  };
  for (let missing = needed; missing > 0; ) {
    const units = tiles.map(nextUnit).filter((u) => u !== null);
    if (units.length === 0) break;
    units.sort((a, b) => {
      if (a.inSet !== b.inSet) return a.inSet ? 1 : -1;
      const [aCovers, bCovers] = [a.value >= missing, b.value >= missing];
      if (aCovers !== bCovers) return aCovers ? -1 : 1;
      return aCovers ? a.value - b.value : b.value - a.value;
    });
    const [{ sale, value }] = units;
    sales.set(sale.tile, sale);
    missing -= value;
  }
  return [...sales.values()];
}
