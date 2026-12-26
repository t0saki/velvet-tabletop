import type { LocalizedText } from '../../../shared/types/common.js';
import { INTRIGUE_COPIES, claimedRole, type IntrigueLossReason, type IntrigueMove, type IntrigueRole } from '../../../shared/types/intrigue.js';
import { youFinished } from '../../ui/results.js';

export const ROLE_NAME: Record<IntrigueRole, LocalizedText> = {
  treasurer: { zh: '司库', en: 'Treasurer' },
  assassin: { zh: '刺客', en: 'Assassin' },
  thief: { zh: '窃贼', en: 'Thief' },
  envoy: { zh: '信使', en: 'Envoy' },
  bodyguard: { zh: '护卫', en: 'Bodyguard' },
};

export const MOVE_NAME: Record<IntrigueMove, LocalizedText> = {
  wages: { zh: '领俸', en: 'Wages' },
  aid: { zh: '求援', en: 'Aid' },
  banish: { zh: '放逐', en: 'Banish' },
  treasurer: ROLE_NAME.treasurer,
  assassin: ROLE_NAME.assassin,
  thief: ROLE_NAME.thief,
  envoy: ROLE_NAME.envoy,
};

/** As short as it can be said, for buttons and the list of roles. */
export const MOVE_EFFECT: Record<IntrigueMove, LocalizedText> = {
  wages: { zh: '拿 1 枚', en: 'Take 1' },
  aid: { zh: '拿 2 枚', en: 'Take 2' },
  banish: { zh: '付 7，对方丢 1 张', en: 'Pay 7: they lose a card' },
  treasurer: { zh: '拿 3 枚', en: 'Take 3 coins' },
  assassin: { zh: '付 3，对方丢 1 张', en: 'Pay 3: they lose a card' },
  thief: { zh: '拿走一人 2 枚', en: 'Take 2 from a player' },
  envoy: { zh: '抽 2 张，还 2 张', en: 'Draw 2, put 2 back' },
};

/** The same for the narrow columns on the TV. */
export const ROLE_BRIEF: Record<IntrigueRole, LocalizedText | null> = {
  treasurer: { zh: '拿 3 枚', en: 'Take 3' },
  assassin: { zh: '付 3 刺杀', en: 'Pay 3, kill' },
  thief: { zh: '偷 2 枚', en: 'Steal 2' },
  envoy: { zh: '换牌', en: 'Swap cards' },
  bodyguard: null,
};

/** What a role protects against, for the list of roles. */
export const ROLE_BLOCKS: Record<IntrigueRole, LocalizedText | null> = {
  treasurer: { zh: '拦求援', en: 'Stops aid' },
  assassin: null,
  thief: { zh: '拦窃贼', en: 'Stops a thief' },
  envoy: { zh: '拦窃贼', en: 'Stops a thief' },
  bodyguard: { zh: '拦刺客', en: 'Stops an assassin' },
};

/** What happens, and what can go wrong, once a move is picked. */
export const MOVE_DETAIL: Record<IntrigueMove, LocalizedText> = {
  wages: { zh: '稳拿 1 枚，谁也拦不住。', en: '1 coin for certain. Nobody can stop it.' },
  aid: { zh: '拿 2 枚。别人可以自称司库来拦。', en: '2 coins. Anybody may claim the Treasurer to block it.' },
  banish: { zh: '付 7 枚，让一个人丢 1 张牌。谁也拦不住。', en: 'Pay 7 and somebody loses a card. Nobody can stop it.' },
  treasurer: { zh: '拿 3 枚。没人能拦，但可能有人质疑。', en: '3 coins. Nobody can block it, but they may challenge you.' },
  assassin: {
    zh: '付 3 枚，让一个人丢 1 张牌。对方可以自称护卫来拦，拦下不退钱。',
    en: 'Pay 3 and somebody loses a card. They may claim the Bodyguard; blocked, the 3 coins are gone.',
  },
  thief: { zh: '拿走一个人 2 枚。对方可以自称窃贼或信使来拦。', en: 'Take 2 coins from somebody. They may claim the Thief or the Envoy.' },
  envoy: { zh: '抽 2 张牌，挑好留下的，再放回 2 张。', en: 'Draw 2 cards, keep the ones you like, put 2 back.' },
};

export const coinsText = (n: number): LocalizedText => ({ zh: `${n} 枚金币`, en: n === 1 ? '1 coin' : `${n} coins` });

export const withArticle = (role: IntrigueRole) =>
  `${/^[AE]/.test(ROLE_NAME[role].en) ? 'an' : 'a'} ${ROLE_NAME[role].en}`;

export const LOSS_REASON: Record<IntrigueLossReason, LocalizedText> = {
  exposed: { zh: '吹牛被拆穿', en: 'Caught lying' },
  wrong_challenge: { zh: '质疑错了', en: 'Wrong challenge' },
  assassin: { zh: '刺客得手', en: 'The assassin struck' },
  banish: { zh: '被放逐', en: 'Banished' },
};

export const T = {
  lookFirst: { zh: '看清你的两张牌', en: 'Look at your two cards' },
  lookHint: { zh: '丢光两张就出局，留到最后的人赢', en: 'Lose both and you are out. The last one left wins' },
  ready: { zh: '看好了', en: 'Got it' },
  readyWait: (done: number, all: number) => ({ zh: `等其他人看牌（${done}/${all}）`, en: `Waiting for the others (${done}/${all})` }),
  starts: (name: string) => ({ zh: `${name} 先来`, en: `${name} starts` }),

  believe: { zh: '信吗？不信就质疑', en: 'Believe it? If not, challenge' },
  believeSome: (role: IntrigueRole, open: number) => ({
    zh: `信吗？${INTRIGUE_COPIES} 张${ROLE_NAME[role].zh}，已经翻开 ${open} 张`,
    en: `Believe it? ${open} of ${INTRIGUE_COPIES} ${open === 1 ? 'is' : 'are'} face up`,
  }),
  believeNone: (role: IntrigueRole) => ({
    zh: `${INTRIGUE_COPIES} 张${ROLE_NAME[role].zh}都翻开了，一定是假的`,
    en: `All ${INTRIGUE_COPIES} are face up: it must be a lie`,
  }),
  believeCaught: { zh: '已经拆穿过：没有这张牌，一定是假的', en: 'Caught without one before: it’s a lie' },
  aidOpen: { zh: '谁都可以自称司库来拦', en: 'Anybody may claim the Treasurer to block it' },
  lastWordAssassin: { zh: '刺客是真的。自称护卫，还来得及', en: 'The assassin is real. Is there a Bodyguard?' },
  lastWordThief: { zh: '窃贼是真的。自称窃贼或信使，还来得及', en: 'The thief is real. Any Thief or Envoy?' },
  stakes: { zh: '有，质疑的人丢 1 张牌；没有，吹牛的人丢 1 张', en: 'If so, the challenger loses a card. If not, the liar does.' },
  byClock: { zh: '超时，自动行动', en: 'Time ran out: played automatically' },
  cardByClock: { zh: '超时，自动翻开左边那张', en: 'Time ran out: the left card was turned' },
  passed: { zh: '放过了', en: 'Let it go' },
  thinking: { zh: '在想', en: 'Thinking' },

  yourTurn: { zh: '轮到你：做一件事', en: 'Your turn: do one thing' },
  yourBanish: { zh: '满 10 枚了，选一个人放逐', en: 'You have 10 coins: pick somebody to banish' },
  claimHint: { zh: '自称身份，手里没有也行', en: 'Claim a role, whether you have it or not' },
  pickMove: { zh: '选一个行动', en: 'Pick a move' },
  pickTarget: { zh: '选一个人', en: 'Pick somebody' },
  back: { zh: '返回', en: 'Back' },
  doMove: (move: IntrigueMove, whom: string): LocalizedText => {
    const name = MOVE_NAME[move];
    if (!claimedRole(move)) return { zh: whom ? `${name.zh} ${whom}` : name.zh, en: whom ? `${name.en} ${whom}` : name.en };
    return { zh: `自称${name.zh}${whom && `，对 ${whom} 下手`}`, en: `Claim the ${name.en}${whom && `: ${whom}`}` };
  },
  costs: (n: number) => ({ zh: `要 ${n} 枚`, en: `Needs ${n}` }),
  nobodyHasCoins: { zh: '没人有金币', en: 'Nobody has coins' },
  caughtBefore: { zh: '刚被拆穿过', en: 'Caught before' },
  onlyBanish: { zh: '必须放逐', en: 'Must banish' },

  waitTurn: (name: string) => ({ zh: `等 ${name} 决定`, en: `Waiting for ${name}` }),
  outWait: (name: string) => ({ zh: `你已出局。轮到 ${name}`, en: `You are out. ${name} to move` }),
  youPassed: { zh: '你放过了。想反悔，现在还来得及', en: 'You let it go. You can still object' },
  waitObjections: (done: number, all: number) => ({ zh: `等大家表态（${done}/${all}）`, en: `Waiting for the others (${done}/${all})` }),
  askClaim: (name: string, role: IntrigueRole) => ({ zh: `信 ${name} 是${ROLE_NAME[role].zh}吗？`, en: `Is ${name} really the ${ROLE_NAME[role].en}?` }),
  askAid: (name: string) => ({ zh: `拦 ${name} 的 2 枚吗？`, en: `Stop ${name}’s 2 coins?` }),
  askStab: (name: string) => ({ zh: `${name} 要刺杀你！怎么办？`, en: `${name} is after you! What now?` }),
  askTheft: (name: string, n: number) => ({ zh: `${name} 要拿你 ${n} 枚！怎么办？`, en: `${name} wants ${coinsText(n).en} of yours! What now?` }),
  challenge: { zh: '质疑', en: 'Challenge' },
  confirmChallenge: { zh: '确定质疑？', en: 'Really challenge?' },
  pass: { zh: '放过', en: 'Let it go' },
  acceptStab: { zh: '认了，丢 1 张', en: 'Give in: lose a card' },
  acceptStabOut: { zh: '认了，出局', en: 'Give in: you are out' },
  acceptTheft: (n: number) => ({ zh: `认了，给 ${n} 枚`, en: `Give in: pay ${n}` }),
  confirmAccept: { zh: '确定认了？', en: 'Really give in?' },
  block: (role: IntrigueRole) => ({ zh: `自称${ROLE_NAME[role].zh}，拦`, en: `Block as ${ROLE_NAME[role].en}` }),
  confirmBlock: (role: IntrigueRole) => ({ zh: `确定自称${ROLE_NAME[role].zh}？`, en: `Claim the ${ROLE_NAME[role].en}?` }),
  challengeRisk: { zh: '质疑：说谎的丢 1 张牌；要是真的，你丢 1 张', en: 'Challenge: a liar loses a card. If it is true, you do.' },
  blockRisk: { zh: '阻拦也是自称，别人可以质疑', en: 'Blocking is a claim too: you may be challenged' },
  blockRiskStab: { zh: '自称护卫被拆穿，会连丢 2 张', en: 'If you are caught lying, you lose 2 cards' },

  youLose: (reason: IntrigueLossReason) => ({ zh: `${LOSS_REASON[reason].zh}：选一张牌翻开`, en: `${LOSS_REASON[reason].en}: pick a card to turn up` }),
  left: { zh: '翻开左边', en: 'Turn the left' },
  right: { zh: '翻开右边', en: 'Turn the right' },
  confirmTurn: { zh: '确定翻开？', en: 'Turn it up?' },
  leftIs: { zh: '左', en: 'L' },
  rightIs: { zh: '右', en: 'R' },
  keep: (n: number) => ({ zh: `留下 ${n} 张，按编号选`, en: n === 1 ? 'Keep 1 card, by number' : `Keep ${n} cards, by number` }),
  keepThese: (cards: readonly number[]) => ({ zh: `留下 ${cards.map((i) => i + 1).join(' 和 ')} 号`, en: `Keep ${cards.map((i) => i + 1).join(' and ')}` }),
  keepMore: (n: number) => ({ zh: `还差 ${n} 张`, en: `Pick ${n} more` }),
  wasYours: { zh: '原来的', en: 'Yours' },
  isNew: { zh: '新抽的', en: 'New' },

  myCards: { zh: '你的牌', en: 'Your cards' },
  myCardsHint: { zh: '别让旁边的人看见', en: 'Do not let your neighbours see' },
  cardSwapped: { zh: '亮过的牌换了新的，看一眼', en: 'The card you showed was swapped. Take a look' },
  myCoins: { zh: '你的金币', en: 'Coins' },
  coins: coinsText,
  you: { zh: '你', en: 'You' },
  out: { zh: '出局', en: 'Out' },

  roles: { zh: '五种身份，各 3 张', en: 'Five roles, 3 cards each' },
  faceUp: (n: number) => ({ zh: `翻开 ${n}/${INTRIGUE_COPIES}`, en: `${n}/${INTRIGUE_COPIES} up` }),
  claimedRole: (role: IntrigueRole, exposed: boolean) =>
    exposed
      ? { zh: `被拆穿不是${ROLE_NAME[role].zh}`, en: `Was not the ${ROLE_NAME[role].en}` }
      : { zh: `自称过${ROLE_NAME[role].zh}`, en: `Claimed the ${ROLE_NAME[role].en}` },
  hasClaimed: { zh: '自称过', en: 'Claimed' },
  marksHint: { zh: '小圆标是自称过的身份，划掉的已被拆穿', en: 'Round marks: roles they claimed. Struck through: caught lying' },
  claiming: { zh: '自称', en: 'Claims' },
  proven: { zh: '是真的', en: 'Real' },
  /** In front of a role on a small button. English names leave no room for it. */
  claimPrefix: { zh: '自称 ', en: '' },
  isTrue: { zh: '真', en: 'TRUE' },
  isLie: { zh: '假', en: 'LIE' },
  history: { zh: '前几步', en: 'Last turns' },

  betNow: (turns: number) => ({
    zh: `押谁会赢？押中得 1 分（${turns} 步之内）`,
    en: `Who will win? 1 point if you are right (within ${turns} ${turns === 1 ? 'turn' : 'turns'})`,
  }),
  bet: (name: string) => ({ zh: `押 ${name} 赢`, en: `Bet on ${name}` }),
  confirmBet: { zh: '只能押一次，确定？', en: 'One bet only. Sure?' },
  betOn: (name: string) => ({ zh: `押 ${name}`, en: `Bets on ${name}` }),
  betWon: { zh: '押中', en: 'Bet won' },
  allCards: { zh: '所有人的底牌', en: 'Everybody’s cards' },
  allCardsHint: { zh: '你已出局，可以偷看，别说出来', en: 'You are out, so you may look. Keep a straight face' },

  stillIn: (n: number, all: number) => ({ zh: `宫里还有 ${n} / ${all} 人`, en: `${n} of ${all} still at court` }),
  winner: (name: string) => ({ zh: `${name} 掌控了宫廷！`, en: `${name} rules the court!` }),
  youWin: { zh: '你掌控了宫廷！', en: 'You rule the court!' },
  yourPlace: youFinished,
  results: { zh: '名次', en: 'Final places' },
  lies: (lies: number, claims: number) => ({
    zh: claims ? `自称 ${claims} 次，假 ${lies} 次` : '一次身份也没自称',
    en: claims ? `${claims} ${claims === 1 ? 'claim' : 'claims'}, ${lies} untrue` : 'Never claimed a role',
  }),
  topLiar: { zh: '最能吹', en: 'Boldest liar' },
  finalHand: { zh: '最后的底牌', en: 'The last cards' },
};
