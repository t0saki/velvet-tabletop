import type { Language } from '../../shared/types.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { pickOne, randomInt } from '../lib/random.js';

/**
 * How AI players draw and guess. A sentence is read as "who does what where"; every part that
 * is recognised has a doodle and a phrase. Drawing goes from words to doodles, guessing from
 * doodles back to words, so what the AI writes can be drawn again.
 */

interface Doodle {
  /** What it is called in a sentence, in both languages. Latin words match whole words only. */
  words: readonly string[];
  /** The phrase the AI writes. */
  text: LocalizedText;
  svg: string;
}

export interface SceneReading {
  subjects: string[];
  props: string[];
  place: string | null;
}

// ------------------------------------------------------------------ pen strokes

const INK = '#2b2622';
const SKIN = '#f6d3b3';

const oval = (x: number, y: number, rx: number, ry: number, fill = 'none') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const disc = (x: number, y: number, r: number, fill = 'none') => oval(x, y, r, r, fill);
const box = (x: number, y: number, w: number, h: number, fill = 'none', r = 6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const path = (d: string, fill = 'none') => `<path d="${d}" fill="${fill}"/>`;
const thick = (d: string, width: number, colour: string) =>
  `<path d="${d}" stroke="${colour}" stroke-width="${width}"/>`;
const dot = (x: number, y: number, r = 8) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/>`;
const at = (x: number, y: number, scale: number, svg: string) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${svg}</g>`;

const eyes = (y: number, gap = 26) => dot(-gap, y) + dot(gap, y);
const smile = (y: number, w = 20) => path(`M${-w} ${y} Q0 ${y + w} ${w} ${y}`);

// ------------------------------------------------------------------ who
// Subjects stand around (0, 0): head near y = -90, feet at y = 190, about 200 wide.

const EARS = {
  pointed: (c: string) => path('M-76 -110 L-66 -182 L-22 -146 Z', c) + path('M76 -110 L66 -182 L22 -146 Z', c),
  round: (c: string) => disc(-62, -138, 27, c) + disc(62, -138, 27, c),
  long: (c: string) => oval(-32, -192, 18, 62, c) + oval(32, -192, 18, 62, c),
  floppy: (c: string) => oval(-80, -78, 22, 48, c) + oval(80, -78, 22, 48, c),
  big: (c: string) => disc(-88, -112, 40, c) + disc(88, -112, 40, c),
  none: () => '',
};

const NOSES = {
  button: `${oval(0, -68, 11, 8, INK)}${path('M-20 -50 Q-10 -38 0 -52 Q10 -38 20 -50')}`,
  beak: path('M-26 -76 L0 -42 L26 -76 Z', '#f5a623'),
  bill: `${oval(0, -62, 44, 17, '#f5a623')}${path('M-38 -62 L38 -62')}`,
  koala: `${oval(0, -74, 17, 25, INK)}${smile(-42, 14)}`,
  pig: `${oval(0, -66, 28, 19, '#ef9aa8')}${dot(-9, -66, 4)}${dot(9, -66, 4)}${smile(-40, 14)}`,
};

function animal(o: {
  fur: string;
  belly?: string;
  ears: keyof typeof EARS;
  earFur?: string;
  nose: keyof typeof NOSES;
  /** Behind the body, such as a tail. */
  behind?: string;
  extra?: string;
}): string {
  return (
    (o.behind ?? '') +
    oval(-38, 180, 32, 16, o.fur) +
    oval(38, 180, 32, 16, o.fur) +
    oval(0, 88, 74, 92, o.fur) +
    (o.belly ? oval(0, 100, 46, 62, o.belly) : '') +
    path('M-66 50 Q-108 82 -94 116') +
    path('M66 50 Q108 60 118 28') +
    EARS[o.ears](o.earFur ?? o.fur) +
    disc(0, -84, 82, o.fur) +
    (o.extra ?? '') +
    eyes(-98, 30) +
    NOSES[o.nose]
  );
}

function person(o: {
  shirt: string;
  skin?: string;
  /** A long dress or a robe instead of trousers. */
  robe?: boolean;
  /** Behind the head, such as long hair or a cape. */
  behind?: string;
  extra?: string;
}): string {
  const skin = o.skin ?? SKIN;
  const legs = o.robe
    ? path('M-44 -12 L-84 186 L84 186 L44 -12 Z', o.shirt)
    : thick('M-26 90 L-30 178 M26 90 L30 178', 26, '#47536b') +
      path('M-30 188 L-56 188 M30 188 L56 188') +
      box(-50, -14, 100, 118, o.shirt, 24);
  return (
    (o.behind ?? '') +
    thick('M-46 8 Q-96 40 -92 92 M46 8 Q92 20 112 -14', 14, INK) +
    legs +
    disc(-92, 96, 12, skin) +
    disc(114, -20, 12, skin) +
    disc(0, -78, 64, skin) +
    eyes(-82, 22) +
    smile(-56) +
    (o.extra ?? '')
  );
}

const face = (y: number) => eyes(y, 22) + smile(y + 22, 16);
const limbs =
  path('M-70 40 L-112 78 M70 40 L112 0 M-30 120 L-34 186 L-58 186 M30 120 L34 186 L58 186');

const hair = {
  short: (c: string) => path('M-66 -84 Q-70 -148 0 -150 Q70 -148 66 -84 Q40 -120 0 -118 Q-40 -120 -66 -84 Z', c),
  long: (c: string) => path('M-66 -110 Q-96 40 -58 34 L58 34 Q96 40 66 -110 Q0 -190 -66 -110 Z', c),
  wild: (c: string) =>
    path('M-60 -84 L-108 -96 L-80 -124 L-104 -160 L-54 -150 L-40 -194 L-6 -154 L32 -194 L46 -148 L100 -162 L78 -122 L108 -92 L60 -84 Q30 -126 0 -122 Q-30 -126 -60 -84 Z', c),
  bun: (c: string) => disc(0, -158, 25, c) + path('M-64 -88 Q-60 -150 0 -146 Q60 -150 64 -88 Q30 -118 0 -116 Q-30 -118 -64 -88 Z', c),
};
const beard = (c: string) => path('M-58 -62 Q-54 24 0 28 Q54 24 58 -62 Q30 -44 0 -46 Q-30 -44 -58 -62 Z', c) + smile(-40, 12);
const crown = path('M-48 -130 L-56 -190 L-24 -160 L0 -200 L24 -160 L56 -190 L48 -130 Z', '#f2c230');
const glasses = `${disc(-24, -82, 19, '#ffffff')}${disc(24, -82, 19, '#ffffff')}${path('M-5 -82 L5 -82')}${eyes(-82, 24)}`;
const shades = `${box(-50, -98, 44, 26, INK, 8)}${box(6, -98, 44, 26, INK, 8)}${path('M-6 -88 L6 -88')}`;
const chefHat = path('M-44 -122 L-44 -162 Q-78 -176 -56 -204 Q-30 -226 0 -208 Q30 -226 56 -204 Q78 -176 44 -162 L44 -122 Z', '#ffffff');

const cat = animal({ fur: '#f3a950', ears: 'pointed', nose: 'button', behind: thick('M66 140 Q140 140 122 70', 20, '#f3a950'), extra: path('M-52 -66 L-108 -76 M-52 -54 L-106 -46 M52 -66 L108 -76 M52 -54 L106 -46') });
const bear = animal({ fur: '#a86f3d', belly: '#d9ad7c', ears: 'round', nose: 'button' });

const SUBJECTS: Record<string, Doodle> = {
  // Animals
  cat: { words: ['猫', '猫咪', 'cat', 'kitten', 'tabby', 'kitty'], text: { zh: '猫', en: 'a cat' }, svg: cat },
  dog: { words: ['狗', '犬', '柴犬', '斗牛犬', '哈士奇', 'dog', 'puppy', 'shiba', 'bulldog'], text: { zh: '狗', en: 'a dog' }, svg: animal({ fur: '#d9a066', belly: '#fff3df', ears: 'floppy', earFur: '#8a5a33', nose: 'button', extra: path('M-10 -46 Q-4 -14 10 -44', '#ef7f8a') }) },
  trex: { words: ['霸王龙', '恐龙', 't-rex', 'dinosaur', 'dino'], text: { zh: '霸王龙', en: 'a T-Rex' }, svg: path('M-150 150 Q-90 150 -60 60 Q-50 -20 -20 -90 Q0 -170 90 -160 Q150 -150 146 -110 L60 -96 L136 -84 Q110 -50 60 -48 Q80 40 60 110 L64 186 L20 186 L10 130 L-20 130 L-24 186 L-68 186 L-66 140 Q-100 176 -150 150 Z', '#7cc36a') + path('M66 -98 L76 -82 L88 -97 L100 -82 L112 -97') + dot(56, -126) + path('M48 0 L86 6 L80 24') },
  panda: { words: ['熊猫', 'panda'], text: { zh: '熊猫', en: 'a panda' }, svg: animal({ fur: '#ffffff', ears: 'round', earFur: INK, nose: 'button', extra: oval(-32, -98, 22, 28, INK) + oval(32, -98, 22, 28, INK) + disc(-30, -98, 9, '#ffffff') + disc(30, -98, 9, '#ffffff') + thick('M-60 40 Q-100 74 -94 112 M60 40 Q104 58 116 28', 30, INK) }) },
  octopus: { words: ['章鱼', 'octopus', 'squid'], text: { zh: '章鱼', en: 'an octopus' }, svg: thick('M-60 40 Q-130 60 -120 150 M-36 60 Q-80 120 -70 186 M-12 60 Q-20 130 -22 188 M14 60 Q24 130 26 188 M38 60 Q80 120 76 184 M60 40 Q128 50 126 -10', 24, '#d9698c') + path('M-90 -40 Q-90 -170 0 -170 Q90 -170 90 -40 Q90 60 0 64 Q-90 60 -90 -40 Z', '#e88aa8') + eyes(-50, 32) + smile(-22) },
  sloth: { words: ['树懒', 'sloth'], text: { zh: '树懒', en: 'a sloth' }, svg: animal({ fur: '#b49a7c', ears: 'none', nose: 'button', extra: oval(0, -84, 62, 54, '#eadbc3') + thick('M-54 -92 L-18 -98 M54 -92 L18 -98', 16, '#6b5238') }) },
  bear: { words: ['熊', 'bear', 'bears'], text: { zh: '熊', en: 'a bear' }, svg: bear },
  gorilla: { words: ['猩猩', '猴子', '猴', 'gorilla', 'monkey', 'ape'], text: { zh: '猩猩', en: 'a gorilla' }, svg: animal({ fur: '#5a5560', ears: 'round', earFur: '#c9a58a', nose: 'button', extra: oval(0, -70, 58, 52, '#c9a58a') }) },
  rooster: { words: ['公鸡', '小鸡', '母鸡', '鸡', 'rooster', 'chicken', 'hen'], text: { zh: '公鸡', en: 'a rooster' }, svg: animal({ fur: '#fffaf0', ears: 'none', nose: 'beak', behind: thick('M-60 120 Q-140 100 -130 30 M-60 130 Q-160 140 -160 70', 20, '#3f8f6b'), extra: path('M-34 -160 Q-30 -206 -10 -176 Q0 -214 14 -176 Q32 -206 36 -158 Z', '#dd4b3e') + oval(0, -28, 12, 18, '#dd4b3e') }) },
  penguin: { words: ['企鹅', 'penguin'], text: { zh: '企鹅', en: 'a penguin' }, svg: animal({ fur: '#3b4356', belly: '#ffffff', ears: 'none', nose: 'beak', extra: oval(-28, -88, 30, 40, '#ffffff') + oval(28, -88, 30, 40, '#ffffff') }) },
  tiger: { words: ['老虎', '虎', 'tiger'], text: { zh: '老虎', en: 'a tiger' }, svg: animal({ fur: '#f59a33', belly: '#fff3df', ears: 'round', nose: 'button', behind: thick('M66 140 Q150 140 128 60', 20, '#f59a33'), extra: thick('M0 -164 L0 -132 M-24 -160 L-18 -136 M24 -160 L18 -136 M-80 -84 L-56 -80 M80 -84 L56 -80 M-76 -62 L-54 -62 M76 -62 L54 -62', 10, INK) }) },
  lion: { words: ['狮子', '狮', 'lion'], text: { zh: '狮子', en: 'a lion' }, svg: animal({ fur: '#f0bd62', ears: 'none', nose: 'button', behind: disc(0, -84, 118, '#a8622c') }) },
  frog: { words: ['青蛙', '蛙', '蛤蟆', 'frog', 'toad'], text: { zh: '青蛙', en: 'a frog' }, svg: disc(-46, -138, 32, '#6fbf5f') + disc(46, -138, 32, '#6fbf5f') + oval(0, 80, 82, 90, '#6fbf5f') + oval(0, 100, 50, 60, '#dff0c4') + oval(-70, 176, 44, 16, '#6fbf5f') + oval(70, 176, 44, 16, '#6fbf5f') + oval(0, -70, 100, 70, '#6fbf5f') + eyes(-140, 46) + path('M-62 -52 Q0 -8 62 -52') + path('M78 60 Q116 50 120 14') },
  hedgehog: { words: ['刺猬', 'hedgehog', 'porcupine'], text: { zh: '刺猬', en: 'a hedgehog' }, svg: animal({ fur: '#eed0a6', ears: 'round', nose: 'button', behind: path('M0 -200 L-24 -176 L-66 -190 L-74 -156 L-116 -146 L-104 -108 L-136 -76 L-104 -48 L-126 -4 L-90 12 L-104 62 L-68 84 L0 100 L68 84 L104 62 L90 12 L126 -4 L104 -48 L136 -76 L104 -108 L116 -146 L74 -156 L66 -190 L24 -176 Z', '#7a5a43') }) },
  raccoon: { words: ['浣熊', 'raccoon'], text: { zh: '浣熊', en: 'a raccoon' }, svg: animal({ fur: '#a3a5ad', belly: '#e3e4e8', ears: 'pointed', nose: 'button', behind: thick('M66 140 Q150 140 134 50', 28, '#a3a5ad') + thick('M100 138 L110 118 M126 112 L104 100 M134 80 L112 80', 10, INK), extra: path('M-74 -112 Q0 -80 74 -112 Q70 -66 24 -74 L0 -82 L-24 -74 Q-70 -66 -74 -112 Z', INK) + disc(-32, -96, 8, '#ffffff') + disc(32, -96, 8, '#ffffff') }) },
  duck: { words: ['鸭子', '鸭', 'duck', 'goose'], text: { zh: '鸭子', en: 'a duck' }, svg: animal({ fur: '#f7d64a', ears: 'none', nose: 'bill', extra: path('M-8 -164 Q-18 -196 8 -190 M8 -164 Q14 -186 30 -182') }) },
  koala: { words: ['考拉', '树袋熊', 'koala'], text: { zh: '考拉', en: 'a koala' }, svg: animal({ fur: '#a9b2bd', belly: '#e7ebee', ears: 'big', nose: 'koala' }) },
  hamster: { words: ['仓鼠', '土拨鼠', '老鼠', '鼠', 'hamster', 'marmot', 'mouse', 'rat'], text: { zh: '仓鼠', en: 'a hamster' }, svg: animal({ fur: '#dcae76', belly: '#fff6e6', ears: 'round', earFur: '#f1b7a5', nose: 'button', extra: disc(-54, -56, 24, '#fff6e6') + disc(54, -56, 24, '#fff6e6') + box(-9, -44, 18, 16, '#ffffff', 2) }) },
  giraffe: { words: ['长颈鹿', 'giraffe'], text: { zh: '长颈鹿', en: 'a giraffe' }, svg: thick('M-40 110 L-44 186 M-10 110 L-12 186 M40 110 L42 186 M70 110 L74 186', 18, '#f1c75b') + oval(14, 84, 82, 44, '#f1c75b') + path('M-56 76 L-48 -130 L-10 -130 L2 60 Z', '#f1c75b') + path('M-38 -178 L-42 -206 M-16 -178 L-14 -206') + oval(-46, -150, 54, 32, '#f1c75b') + disc(-28, -90, 10, '#9a6230') + disc(-32, -40, 12, '#9a6230') + disc(-28, 10, 11, '#9a6230') + disc(12, 76, 15, '#9a6230') + disc(56, 92, 13, '#9a6230') + dot(-42, -158) + smile(-140, 0) + path('M-92 -142 Q-80 -132 -66 -138') },
  crab: { words: ['螃蟹', '龙虾', 'crab', 'lobster'], text: { zh: '螃蟹', en: 'a crab' }, svg: path('M-70 120 L-128 178 M-50 136 L-86 188 M50 136 L86 188 M70 120 L128 178 M-84 60 L-126 10 M84 60 L126 10') + path('M-150 -10 A36 36 0 1 0 -104 -34 L-122 -4 Z', '#e4573d') + path('M150 -10 A36 36 0 1 1 104 -34 L122 -4 Z', '#e4573d') + oval(0, 80, 104, 68, '#e4573d') + path('M-28 20 L-28 -16 M28 20 L28 -16') + disc(-28, -28, 16, '#ffffff') + disc(28, -28, 16, '#ffffff') + eyes(-28, 28) + smile(86) },
  flamingo: { words: ['火烈鸟', 'flamingo'], text: { zh: '火烈鸟', en: 'a flamingo' }, svg: path('M-8 100 L-12 186 M22 100 L22 140 L0 150') + oval(10, 66, 76, 46, '#f48fb1') + thick('M-52 58 Q-110 -30 -40 -70 Q0 -96 -20 -136', 22, '#f48fb1') + disc(-28, -146, 32, '#f48fb1') + path('M-56 -148 Q-92 -140 -84 -108 L-58 -130 Z', '#ffffff') + dot(-34, -152) + path('M20 50 Q60 40 78 70') },
  alpaca: { words: ['羊驼', '山羊', '绵羊', '羊', 'alpaca', 'llama', 'sheep', 'goat'], text: { zh: '羊驼', en: 'an alpaca' }, svg: thick('M-40 110 L-42 184 M40 110 L42 184', 20, '#d9c3a0') + path('M-80 60 Q-96 10 -52 8 L-44 -90 L40 -90 L48 8 Q98 10 82 70 Q86 130 0 130 Q-86 130 -80 60 Z', '#f7ecd9') + oval(-26, -178, 12, 28, '#f7ecd9') + oval(26, -178, 12, 28, '#f7ecd9') + oval(0, -112, 54, 56, '#f7ecd9') + oval(0, -96, 34, 32, '#fffaf0') + eyes(-118, 24) + oval(0, -100, 8, 6, INK) + smile(-90, 12) },
  rabbit: { words: ['兔子', '兔', 'rabbit', 'bunny', 'hare'], text: { zh: '兔子', en: 'a rabbit' }, svg: animal({ fur: '#ffffff', ears: 'long', nose: 'button', extra: box(-9, -44, 18, 18, '#ffffff', 2) }) },
  pig: { words: ['猪', '小猪', 'pig', 'piggy'], text: { zh: '猪', en: 'a pig' }, svg: animal({ fur: '#f6b7bf', ears: 'pointed', nose: 'pig' }) },
  cow: { words: ['奶牛', '牛', 'cow', 'bull'], text: { zh: '奶牛', en: 'a cow' }, svg: animal({ fur: '#ffffff', ears: 'floppy', nose: 'pig', extra: path('M-40 -150 Q-70 -176 -54 -200 M40 -150 Q70 -176 54 -200') + oval(-44, -120, 22, 26, INK) + oval(36, 70, 24, 30, INK) }) },
  horse: { words: ['马', '半人马', '独角兽', 'horse', 'centaur', 'unicorn', 'pony'], text: { zh: '马', en: 'a horse' }, svg: thick('M-50 100 L-54 184 M-18 106 L-18 184 M50 106 L50 184 M82 100 L86 184', 18, '#b9814f') + thick('M100 60 Q144 80 128 150', 16, INK) + oval(18, 76, 92, 46, '#b9814f') + path('M-62 90 L-74 -60 L-18 -96 L10 50 Z', '#b9814f') + path('M-30 -140 L-22 -176 L-6 -140 Z', '#b9814f') + path('M-14 -140 Q30 -110 -140 -60 Q-150 -90 -120 -104 L-50 -146 Z', '#b9814f') + thick('M-10 -140 Q20 -70 14 -10', 18, INK) + dot(-54, -112) },
  ant: { words: ['蚂蚁', 'ant'], text: { zh: '蚂蚁', en: 'an ant' }, svg: path('M-30 40 L-90 0 M-30 50 L-100 60 M-30 110 L-80 180 M30 40 L90 0 M30 50 L100 60 M30 110 L80 180 M-20 -150 Q-50 -190 -76 -180 M20 -150 Q50 -190 76 -180') + oval(0, 126, 48, 60, '#6d4030') + oval(0, 36, 32, 40, '#6d4030') + disc(0, -84, 68, '#8a5540') + disc(-24, -92, 14, '#ffffff') + disc(24, -92, 14, '#ffffff') + eyes(-92, 24) + smile(-54, 18) },
  bee: { words: ['蜜蜂', '蜂', 'bee', 'bees', 'wasp'], text: { zh: '蜜蜂', en: 'a bee' }, svg: oval(-44, -90, 40, 66, '#e5f3fb') + oval(44, -90, 40, 66, '#e5f3fb') + oval(0, 30, 116, 84, '#f7cf3d') + thick('M20 -50 L20 110 M62 -38 L62 98', 22, INK) + path('M116 30 L148 30') + dot(-66, 14) + path('M-92 40 Q-76 58 -56 46') },
  fish: { words: ['鱼', '鲨鱼', '鲸鱼', 'fish', 'shark', 'whale'], text: { zh: '鱼', en: 'a fish' }, svg: path('M80 20 L160 -44 L160 84 Z', '#5aa9d6') + oval(-10, 20, 112, 72, '#7cc4ea') + dot(-66, 0, 10) + path('M-112 34 Q-92 46 -76 38 M0 -14 Q24 20 0 54 M-20 -52 Q10 -100 44 -42') },
  bird: { words: ['小鸟', '鸟', '鹦鹉', '猫头鹰', 'bird', 'parrot', 'owl'], text: { zh: '小鸟', en: 'a bird' }, svg: animal({ fur: '#6fb3e0', belly: '#e8f4fb', ears: 'none', nose: 'beak', extra: path('M-10 -164 L-16 -192 M4 -166 L6 -196 M18 -162 L30 -186') }) },
  snake: { words: ['蛇', 'snake'], text: { zh: '蛇', en: 'a snake' }, svg: thick('M110 170 Q-120 190 -100 110 Q-80 50 40 80 Q120 90 90 20 Q50 -40 -20 -20 Q-70 -10 -50 -80', 40, INK) + thick('M110 170 Q-120 190 -100 110 Q-80 50 40 80 Q120 90 90 20 Q50 -40 -20 -20 Q-70 -10 -50 -80', 28, '#7cc36a') + oval(-46, -108, 48, 36, '#7cc36a') + eyes(-116, 0) + dot(-64, -116) + path('M-94 -100 L-124 -96 L-134 -108 M-124 -96 L-134 -84') },
  dragon: { words: ['喷火龙', '龙', 'dragon'], text: { zh: '喷火龙', en: 'a dragon' }, svg: animal({ fur: '#5fae8b', belly: '#f3e2a4', ears: 'pointed', nose: 'pig', behind: path('M-60 40 L-164 -44 L-150 20 L-172 56 L-130 60 L-120 96 L-60 90 Z', '#c4564a') + path('M60 40 L164 -44 L150 20 L172 56 L130 60 L120 96 L60 90 Z', '#c4564a'), extra: path('M60 -56 Q120 -80 140 -40 Q120 -44 128 -20 Q100 -36 60 -40 Z', '#f28a2e') }) },

  // Monsters, robots, space
  vampire: { words: ['吸血鬼', '伯爵', 'dracula', 'vampire'], text: { zh: '吸血鬼', en: 'a vampire' }, svg: person({ shirt: '#2f2b3a', skin: '#e8e6ea', behind: path('M-40 -30 L-110 170 L110 170 L40 -30 L70 -70 L-70 -70 Z', '#a3202f'), extra: path('M-66 -84 Q-70 -148 0 -150 Q70 -148 66 -84 Q34 -128 0 -96 Q-34 -128 -66 -84 Z', INK) + path('M-14 -52 L-9 -36 L-4 -50 M4 -50 L9 -36 L14 -52', '#ffffff') }) },
  witch: { words: ['女巫', '巫婆', 'witch'], text: { zh: '女巫', en: 'a witch' }, svg: person({ shirt: '#5c4a7d', robe: true, skin: '#cfe3a6', behind: hair.long('#7a4a2a'), extra: oval(0, -126, 104, 20, '#3a3046') + path('M-52 -132 L10 -240 L52 -132 Z', '#3a3046') }) },
  alien: { words: ['外星人', '火星人', 'alien', 'martian'], text: { zh: '外星人', en: 'an alien' }, svg: path('M-30 -150 L-50 -200 M30 -150 L50 -200') + disc(-52, -206, 12, '#8fd16a') + disc(52, -206, 12, '#8fd16a') + path('M-30 20 L-90 60 M30 20 L100 -10 M-18 130 L-24 186 M18 130 L24 186') + oval(0, 70, 48, 70, '#8fd16a') + path('M0 -10 Q-104 -50 -86 -110 Q-60 -166 0 -166 Q60 -166 86 -110 Q104 -50 0 -10 Z', '#8fd16a') + oval(-36, -88, 22, 32, INK) + oval(36, -88, 22, 32, INK) + smile(-38, 12) },
  astronaut: { words: ['宇航员', '太空人', 'astronaut', 'spaceman'], text: { zh: '宇航员', en: 'an astronaut' }, svg: box(-76, -10, 152, 118, '#c9d1d9', 16) + thick('M-30 100 L-32 178 M30 100 L32 178', 38, INK) + thick('M-30 100 L-32 178 M30 100 L32 178', 26, '#ffffff') + thick('M-56 20 Q-104 50 -98 90 M56 20 Q100 24 116 -14', 36, INK) + thick('M-56 20 Q-104 50 -98 90 M56 20 Q100 24 116 -14', 24, '#ffffff') + box(-56, -20, 112, 124, '#ffffff', 26) + box(-24, 24, 48, 30, '#d9534f') + disc(0, -90, 84, '#ffffff') + oval(0, -86, 62, 54, '#bfe3f5') + eyes(-92, 22) + smile(-70, 18) },
  robot: { words: ['机器人', 'robot'], text: { zh: '机器人', en: 'a robot' }, svg: path('M0 -150 L0 -190') + disc(0, -198, 12, '#d9534f') + thick('M-60 30 L-104 60 L-100 100 M60 30 L112 -10', 14, '#6b7683') + box(-40, 110, 30, 76, '#93a4b5') + box(10, 110, 30, 76, '#93a4b5') + box(-64, -8, 128, 120, '#b5c4d1', 12) + disc(-24, 50, 14, '#d9534f') + disc(20, 50, 14, '#f2c230') + box(-76, -150, 152, 124, '#d3dde6', 18) + disc(-32, -96, 20, '#ffffff') + disc(32, -96, 20, '#ffffff') + eyes(-96, 32) + path('M-36 -52 L36 -52 M-18 -60 L-18 -44 M0 -60 L0 -44 M18 -60 L18 -44') },
  zombie: { words: ['丧尸', '僵尸', 'zombie'], text: { zh: '丧尸', en: 'a zombie' }, svg: person({ shirt: '#6e7f5c', skin: '#a9c79a', extra: path('M-30 -140 L-10 -124 M-22 -128 L-14 -142 M30 -132 L46 -118') + disc(-22, -82, 17, '#ffffff') + disc(22, -82, 12, '#ffffff') + eyes(-82, 22) + path('M-24 -42 L-12 -52 L0 -42 L12 -52 L24 -42') }) },
  ghost: { words: ['幽灵', '鬼魂', '鬼', 'ghost', 'ghosts', 'soul'], text: { zh: '幽灵', en: 'a ghost' }, svg: path('M-90 170 L-90 -40 Q-90 -170 0 -170 Q90 -170 90 -40 L90 170 L60 136 L30 170 L0 136 L-30 170 L-60 136 Z', '#ffffff') + oval(-30, -56, 14, 22, INK) + oval(30, -56, 14, 22, INK) + oval(0, 4, 16, 22, INK) + path('M-90 20 L-130 -10 M90 20 L130 -10') },
  wizard: { words: ['魔法师', '巫师', '魔术师', 'wizard', 'magician', 'sorcerer'], text: { zh: '魔法师', en: 'a wizard' }, svg: person({ shirt: '#4668a8', robe: true, extra: beard('#e8e8ea') + path('M-72 -122 L6 -250 L72 -122 Z', '#4668a8') + path('M-4 -186 L4 -168 L22 -168 L8 -156 L14 -138 L-4 -150 L-22 -138 L-16 -156 L-30 -168 L-12 -168 Z', '#f2c230') }) },
  mermaid: { words: ['美人鱼', 'mermaid'], text: { zh: '美人鱼', en: 'a mermaid' }, svg: hair.long('#d6603f') + path('M-44 40 Q-60 120 10 150 L-20 190 L60 180 L110 120 L54 124 Q60 90 44 40 Z', '#4fae9d') + box(-44, -14, 88, 62, SKIN, 20) + disc(-20, 18, 16, '#c878b0') + disc(20, 18, 16, '#c878b0') + path('M-44 4 L-94 50 M44 4 L108 -20') + disc(0, -78, 62, SKIN) + path('M-62 -88 Q-40 -150 0 -146 Q40 -150 62 -88 Q20 -120 -62 -88 Z', '#d6603f') + eyes(-80, 22) + smile(-56) },
  yeti: { words: ['雪怪', 'yeti'], text: { zh: '雪怪', en: 'a yeti' }, svg: path('M-90 -60 L-116 -30 L-92 -14 L-120 30 L-90 40 L-112 90 L-80 96 L-90 150 L-60 184 L-10 184 L0 150 L10 184 L60 184 L90 150 L80 96 L112 90 L90 40 L120 30 L92 -14 L116 -30 L90 -60 Q90 -176 0 -176 Q-90 -176 -90 -60 Z', '#eef4f8') + oval(0, -80, 52, 46, '#9fc3da') + eyes(-88, 20) + path('M-26 -60 Q0 -40 26 -60 L18 -48 L10 -56 L0 -46 L-10 -56 L-18 -48 Z', '#ffffff') },
  werewolf: { words: ['狼人', '狼', 'werewolf', 'wolf'], text: { zh: '狼人', en: 'a werewolf' }, svg: animal({ fur: '#77808c', ears: 'pointed', nose: 'button', extra: path('M-60 30 L60 30 L68 80 L50 70 L40 96 L20 78 L0 100 L-20 78 L-40 96 L-50 70 L-68 80 Z', '#a34b3c') + path('M-20 -46 L-14 -30 L-8 -44 M8 -44 L14 -30 L20 -46', '#ffffff') }) },
  snowman: { words: ['雪人', 'snowman'], text: { zh: '雪人', en: 'a snowman' }, svg: disc(0, 112, 78, '#ffffff') + disc(0, 0, 60, '#ffffff') + path('M-56 -4 L-120 -40 M-98 -28 L-108 -56 M56 -4 L120 -40 M98 -28 L108 -56') + disc(0, -96, 48, '#ffffff') + box(-40, -192, 80, 56, INK, 4) + path('M-62 -136 L62 -136') + eyes(-104, 18) + path('M0 -92 L48 -84 L0 -80 Z', '#f28a2e') + dot(0, -10) + dot(0, 14) + thick('M-44 -52 Q0 -34 44 -52', 18, '#d9534f') },
  medusa: { words: ['美杜莎', 'medusa'], text: { zh: '美杜莎', en: 'Medusa' }, svg: person({ shirt: '#c9b45a', robe: true, skin: '#cfe3a6', extra: thick('M-50 -120 Q-100 -130 -90 -180 M-28 -136 Q-60 -180 -30 -216 M0 -140 Q20 -190 0 -226 M28 -136 Q70 -170 50 -212 M50 -120 Q110 -130 100 -176 M-60 -96 Q-110 -90 -116 -50 M60 -96 Q110 -90 116 -50', 13, '#5b9a4a') }) },

  // People
  knight: { words: ['骑士', '武士', '战士', 'knight', 'warrior', 'samurai'], text: { zh: '骑士', en: 'a knight' }, svg: person({ shirt: '#aab4bf', skin: '#aab4bf', extra: path('M-66 -70 Q-70 -150 0 -150 Q70 -150 66 -70 L60 -20 L-60 -20 Z', '#c5ced7') + box(-46, -96, 92, 24, INK) + path('M0 -72 L0 -22 M-20 -50 L-20 -30 M20 -50 L20 -30') + path('M0 -150 Q30 -220 80 -190 Q40 -186 14 -150 Z', '#d9534f') }) },
  chef: { words: ['大厨', '厨师', 'chef', 'cook'], text: { zh: '厨师', en: 'a chef' }, svg: person({ shirt: '#ffffff', extra: chefHat + path('M-30 -46 Q-14 -60 0 -48 Q14 -60 30 -46', INK) }) },
  agent: { words: ['特工', '管家', '保镖', 'agent', 'butler', 'spy', 'waiter'], text: { zh: '特工', en: 'a secret agent' }, svg: person({ shirt: '#2f3440', extra: hair.short(INK) + shades + path('M-14 -12 L0 6 L14 -12 M0 6 L-10 60 L0 74 L10 60 Z', '#d9534f') }) },
  king: { words: ['国王', '拿破仑', '皇帝', '凯撒大帝', '凯撒', 'king', 'napoleon', 'caesar', 'emperor', 'julius caesar'], text: { zh: '国王', en: 'a king' }, svg: person({ shirt: '#a3202f', extra: crown + path('M-60 -52 Q-50 6 0 8 Q50 6 60 -52 Q30 -36 0 -38 Q-30 -36 -60 -52 Z', '#a8743f') }) },
  queen: { words: ['女王', '公主', '自由女神像', '自由女神', '埃及艳后', 'queen', 'princess', 'statue of liberty', 'cleopatra'], text: { zh: '女王', en: 'a queen' }, svg: person({ shirt: '#5fae9b', robe: true, behind: hair.long(INK), extra: crown }) },
  mona: { words: ['蒙娜丽莎', '女孩', '女人', '妈妈', '明星', 'mona lisa', 'girl', 'woman', 'mom', 'star'], text: { zh: '女孩', en: 'a girl' }, svg: person({ shirt: '#c9688a', robe: true, behind: hair.long('#5a3b28'), extra: path('M-64 -88 Q-56 -152 0 -148 Q56 -152 64 -88 Q30 -122 0 -132 Q-30 -122 -64 -88 Z', '#5a3b28') }) },
  pharaoh: { words: ['法老王', '法老', '木乃伊', 'pharaoh', 'mummy'], text: { zh: '法老', en: 'a pharaoh' }, svg: person({ shirt: '#f2e2b8', behind: path('M-60 -130 L-108 20 L-50 20 L-50 -60 L50 -60 L50 20 L108 20 L60 -130 Q0 -176 -60 -130 Z', '#e0ad2f') + path('M-88 -40 L-54 -40 M-98 -10 L-52 -10 M88 -40 L54 -40 M98 -10 L52 -10'), extra: path('M-64 -100 Q0 -134 64 -100 Q60 -150 0 -152 Q-60 -150 -64 -100 Z', '#e0ad2f') + box(-10, -20, 20, 34, INK) }) },
  zeus: { words: ['宙斯', '波塞冬', '神仙', '原始人', '白胡子老人', 'zeus', 'poseidon', 'god', 'caveman', 'old man with a white beard'], text: { zh: '白胡子老人', en: 'an old man with a white beard' }, svg: person({ shirt: '#f4f1e6', robe: true, extra: hair.wild('#e8e8ea') + beard('#e8e8ea') }) },
  professor: { words: ['爱因斯坦', '贝多芬', '教授', '科学家', 'einstein', 'beethoven', 'professor', 'scientist'], text: { zh: '科学家', en: 'a scientist' }, svg: person({ shirt: '#ffffff', extra: hair.wild('#d8d8dc') + path('M-28 -48 Q-14 -64 0 -52 Q14 -64 28 -48 Z', '#d8d8dc') }) },
  detective: { words: ['侦探', '警察', '保安', 'detective', 'police', 'cop', 'guard'], text: { zh: '侦探', en: 'a detective' }, svg: person({ shirt: '#a98a5b', extra: path('M-92 -112 Q0 -150 92 -112 L58 -122 Q60 -184 0 -182 Q-60 -184 -58 -122 Z', '#8a6b3f') + path('M-14 -12 L0 20 L14 -12') }) },
  scholar: { words: ['书生', '学生', '老师', 'scholar', 'student', 'teacher'], text: { zh: '书生', en: 'a scholar' }, svg: person({ shirt: '#7aa5b8', robe: true, extra: hair.bun(INK) + path('M-36 -166 L36 -166') }) },
  soldier: { words: ['兵马俑', '角斗士', '士兵', 'terracotta', 'gladiator', 'soldier', 'statue'], text: { zh: '士兵', en: 'a soldier' }, svg: person({ shirt: '#b98a5e', skin: '#d8ae85', extra: hair.bun('#8a5f3c') + path('M-50 20 L50 20 M-50 50 L50 50 M-20 -10 L-20 100 M20 -10 L20 100') + path('M-26 -44 Q-12 -56 0 -46 Q12 -56 26 -44') }) },
  grandma: { words: ['奶奶', '外婆', '老奶奶', 'grandma', 'granny', 'grandmother'], text: { zh: '奶奶', en: 'a grandma' }, svg: person({ shirt: '#a86f9b', robe: true, extra: hair.bun('#dcdce0') + glasses + smile(-50, 16) }) },
  grandpa: { words: ['爷爷', '外公', '农夫', 'grandpa', 'grandfather', 'farmer'], text: { zh: '爷爷', en: 'a grandpa' }, svg: person({ shirt: '#5b7fa8', extra: oval(0, -124, 100, 18, '#e0bd6a') + path('M-48 -128 Q-46 -178 0 -178 Q46 -178 48 -128 Z', '#e0bd6a') + path('M-30 -46 Q-14 -62 0 -50 Q14 -62 30 -46 Z', '#dcdce0') }) },
  santa: { words: ['圣诞老人', 'santa'], text: { zh: '圣诞老人', en: 'Santa' }, svg: person({ shirt: '#d23f3a', extra: beard('#ffffff') + path('M-62 -122 Q-20 -210 70 -170 L96 -120 L52 -140 L62 -118 Z', '#d23f3a') + box(-70, -132, 140, 24, '#ffffff', 12) + disc(98, -112, 14, '#ffffff') }) },
  rockstar: { words: ['摇滚明星', '歌手', '歌星', 'rockstar', 'singer', 'rapper'], text: { zh: '歌手', en: 'a singer' }, svg: person({ shirt: '#3a3046', extra: hair.wild('#c8559a') + shades }) },
  pirate: { words: ['海盗', 'pirate'], text: { zh: '海盗', en: 'a pirate' }, svg: person({ shirt: '#d9534f', extra: path('M-96 -112 Q0 -210 96 -112 Q0 -136 -96 -112 Z', INK) + disc(0, -146, 13, '#ffffff') + oval(24, -82, 18, 16, INK) + path('M-62 -106 L62 -70') + path('M-30 -50 L-10 -38 L10 -38 L30 -50') }) },
  barber: { words: ['理发师', '医生', '护士', 'barber', 'doctor', 'nurse', 'hairdresser'], text: { zh: '医生', en: 'a doctor' }, svg: person({ shirt: '#ffffff', extra: hair.short('#7a4a2a') + path('M0 14 L0 54 M-20 34 L20 34') }) },
  kid: { words: ['小孩', '孩子', '宝宝', '小朋友', '婴儿', 'kid', 'child', 'baby', 'boy'], text: { zh: '小孩', en: 'a kid' }, svg: at(0, 46, 0.76, person({ shirt: '#f2c230', extra: path('M-10 -140 Q-20 -176 10 -170 Q0 -160 8 -140') + disc(-40, -60, 10, '#f3a8a0') + disc(40, -60, 10, '#f3a8a0') })) },
  man: { words: ['游客', '男人', '司机', '爸爸', '先生', '老板', '人', 'tourist', 'man', 'driver', 'dad', 'guy', 'boss', 'person', 'people', 'someone'], text: { zh: '游客', en: 'a tourist' }, svg: person({ shirt: '#4f9fc4', extra: hair.short('#7a4a2a') + path('M-30 -14 L-20 60 M30 -14 L20 60') }) },

  // Food that walks
  pineapple: { words: ['菠萝', '凤梨', 'pineapple'], text: { zh: '菠萝', en: 'a pineapple' }, svg: limbs + path('M0 -100 L-50 -170 L-16 -140 L-24 -206 L0 -156 L24 -206 L16 -140 L50 -170 Z', '#5fa04e') + oval(0, 14, 82, 116, '#f2c230') + path('M-70 -40 L50 104 M-20 -96 L80 30 M70 -40 L-50 104 M20 -96 L-80 30') + disc(0, 6, 46, '#f7db7a') + face(-2) },
  durian: { words: ['榴莲', 'durian'], text: { zh: '榴莲', en: 'a durian' }, svg: limbs + path('M0 -118 L-26 -92 L-62 -96 L-70 -58 L-106 -44 L-92 -6 L-116 26 L-84 50 L-84 88 L-46 94 L-24 126 L0 104 L24 126 L46 94 L84 88 L84 50 L116 26 L92 -6 L106 -44 L70 -58 L62 -96 L26 -92 Z', '#a8b54a') + path('M0 -116 L0 -150') + face(-4) },
  sushi: { words: ['寿司', '饭团', 'sushi'], text: { zh: '寿司', en: 'a piece of sushi' }, svg: limbs + box(-92, 6, 184, 112, '#ffffff', 46) + path('M-108 10 Q-110 -58 0 -60 Q110 -58 108 10 Q0 40 -108 10 Z', '#f28a5e') + path('M-60 -34 L-40 16 M-10 -46 L6 20 M42 -42 L54 14') + face(62) },
  egg: { words: ['鸡蛋', '蛋', 'egg'], text: { zh: '鸡蛋', en: 'an egg' }, svg: limbs + path('M0 -130 Q88 -60 88 40 Q88 130 0 130 Q-88 130 -88 40 Q-88 -60 0 -130 Z', '#fff4dd') + face(20) },
  broccoli: { words: ['西兰花', '花椰菜', '蔬菜', 'broccoli', 'vegetable'], text: { zh: '西兰花', en: 'a broccoli' }, svg: limbs + path('M-40 -20 L-32 130 L32 130 L40 -20 Z', '#a9cf7a') + disc(-66, -50, 46, '#4f9a4a') + disc(66, -50, 46, '#4f9a4a') + disc(-34, -106, 48, '#4f9a4a') + disc(34, -106, 48, '#4f9a4a') + disc(0, -56, 52, '#4f9a4a') + face(50) },
  chili: { words: ['辣椒', 'chili', 'pepper', 'chilli'], text: { zh: '辣椒', en: 'a chili pepper' }, svg: limbs + path('M-70 -90 Q-90 60 60 158 Q40 90 70 -90 Q0 -130 -70 -90 Z', '#d9362e') + path('M0 -108 Q-6 -160 30 -168', '#5fa04e') + path('M-60 -96 Q0 -76 60 -96 Q40 -124 0 -118 Q-40 -124 -60 -96 Z', '#5fa04e') + face(-24) },
  bacon: { words: ['培根', 'bacon'], text: { zh: '培根', en: 'a strip of bacon' }, svg: limbs + path('M-56 -130 Q-84 -80 -56 -30 Q-28 20 -56 70 Q-70 100 -56 130 L56 130 Q42 100 56 70 Q84 20 56 -30 Q28 -80 56 -130 Z', '#c4513f') + thick('M-20 -126 Q-48 -80 -20 -30 Q8 20 -20 70 Q-34 100 -20 126', 16, '#f6d3b3') + disc(24, -10, 40, '#e88f7c') + at(24, 0, 0.8, face(-14)) },
  toast: { words: ['吐司', '面包', 'toast', 'bread'], text: { zh: '面包', en: 'a slice of toast' }, svg: limbs + path('M-84 130 L-84 -30 Q-124 -60 -88 -100 Q-50 -128 0 -126 Q50 -128 88 -100 Q124 -60 84 -30 L84 130 Z', '#c98a4b') + path('M-62 108 L-62 -36 Q-90 -62 -66 -84 Q-30 -104 0 -102 Q30 -104 66 -84 Q90 -62 62 -36 L62 108 Z', '#f3d9a8') + face(0) },
  sugar: { words: ['方糖', '豆腐', 'sugar', 'tofu'], text: { zh: '方糖', en: 'a sugar cube' }, svg: limbs + path('M-80 -40 L-40 -84 L104 -84 L70 -40 Z', '#ffffff') + path('M70 -40 L104 -84 L104 70 L70 124 Z', '#e4e8ec') + box(-80, -40, 150, 164, '#ffffff', 4) + at(-5, 40, 1, face(-10)) },
  sausage: { words: ['香肠', '热狗', '火腿肠', 'sausage', 'hotdog', 'hot dog'], text: { zh: '香肠', en: 'a sausage' }, svg: limbs + box(-54, -140, 108, 270, '#c9523f', 54) + path('M-30 60 L30 44 M-30 96 L30 80') + path('M-8 -138 L-18 -158 M8 -138 L18 -158') + face(-50) },
  onion: { words: ['洋葱', '大蒜', 'onion', 'garlic'], text: { zh: '洋葱', en: 'an onion' }, svg: limbs + path('M0 -150 Q10 -96 60 -70 Q112 -30 84 60 Q50 130 0 130 Q-50 130 -84 60 Q-112 -30 -60 -70 Q-10 -96 0 -150 Z', '#d9a0c0') + path('M-30 -76 Q-70 20 -30 124 M30 -76 Q70 20 30 124') + face(10) },
  watermelon: { words: ['西瓜', 'watermelon'], text: { zh: '西瓜', en: 'a watermelon' }, svg: limbs + oval(0, 20, 108, 104, '#5fa04e') + thick('M-60 -62 Q-90 20 -60 104 M-22 -82 Q-40 20 -22 122 M22 -82 Q40 20 22 122 M60 -62 Q90 20 60 104', 12, '#2f6a35') + disc(0, 16, 46, '#8fcf7a') + face(8) },
  pancake: { words: ['煎饼', '大饼', '饼', 'pancake', 'pancakes', 'crepe'], text: { zh: '煎饼', en: 'a pancake' }, svg: limbs + oval(0, 60, 124, 44, '#b87a35') + oval(0, 44, 124, 44, '#efc075') + oval(0, -10, 124, 44, '#b87a35') + oval(0, -26, 124, 44, '#efc075') + face(-36) },
};

// ------------------------------------------------------------------ what they do or hold
// Props are drawn around (0, 0), about 190 wide and high.

const phone = box(-44, -80, 88, 160, INK, 14) + box(-34, -64, 68, 122, '#a9d8ef', 4);
const wheel = (x: number, y: number, r = 26) => disc(x, y, r, '#4a4a50') + disc(x, y, r * 0.4, '#ffffff');
const steam = path('M-30 -60 Q-44 -80 -30 -96 Q-16 -112 -30 -128 M6 -60 Q-8 -80 6 -96 Q20 -112 6 -128 M42 -60 Q28 -80 42 -96 Q56 -112 42 -128');

const PROPS: Record<string, Doodle> = {
  hotpot: { words: ['火锅', '煮汤', '汤', 'hotpot', 'hot pot', 'soup'], text: { zh: '吃火锅', en: 'eating hotpot' }, svg: steam + path('M-94 -20 L94 -20 Q90 72 40 72 L-40 72 Q-90 72 -94 -20 Z', '#c4a24a') + oval(0, -20, 94, 24, '#d9432f') + path('M0 -44 L0 4') + disc(-44, -20, 11, '#fff4dd') + disc(44, -16, 11, '#8fcf7a') },
  barbell: { words: ['举重', '举铁', '杠铃', '健身', 'bench-pressing', 'barbell', 'lifting weights', 'gym', 'weights'], text: { zh: '举重', en: 'lifting weights' }, svg: path('M-110 0 L110 0') + box(-96, -58, 22, 116, '#4a4a50') + box(-70, -40, 18, 80, '#6b7683') + box(74, -58, 22, 116, '#4a4a50') + box(52, -40, 18, 80, '#6b7683') },
  boba: { words: ['奶茶', '珍珠奶茶', '可乐', '饮料', 'boba', 'bubble tea', 'boba tea', 'cola', 'soda'], text: { zh: '喝奶茶', en: 'drinking bubble tea' }, svg: path('M14 -60 L34 -124', '') + path('M-54 -56 L54 -56 L38 86 L-38 86 Z', '#dcb283') + box(-60, -70, 120, 18, '#ffffff') + dot(-22, 66, 11) + dot(6, 70, 11) + dot(26, 52, 11) + dot(-8, 46, 11) },
  car: { words: ['开车', '驾照', '赛车', '卡丁车', '汽车', '堵车', '出租车', '车', 'driving', 'car', 'cars', 'taxi', 'go-kart', 'drive'], text: { zh: '开车', en: 'driving a car' }, svg: path('M-104 34 L-98 -10 L-58 -16 L-34 -60 L40 -60 L66 -16 L104 -6 L106 34 Z', '#d9534f') + path('M-44 -16 L-26 -48 L0 -48 L0 -16 Z M10 -16 L10 -48 L34 -48 L52 -16 Z', '#d9eefa') + wheel(-58, 38) + wheel(60, 38) },
  skateboard: { words: ['滑板', '旱冰鞋', '溜冰', '滑冰', '旱冰', 'skateboard', 'roller-skating', 'skating', 'skates'], text: { zh: '玩滑板', en: 'riding a skateboard' }, svg: path('M-110 -16 Q-90 10 -66 10 L66 10 Q90 10 110 -16 L96 -22 Q80 -6 66 -6 L-66 -6 Q-80 -6 -96 -22 Z', '#e08a3c') + wheel(-54, 30, 18) + wheel(54, 30, 18) + path('M-120 60 L-150 60 M-116 36 L-140 36') },
  parcel: { words: ['快递', '包裹', '纸箱', '盒子', '箱子', '礼物', 'packages', 'package', 'parcel', 'box', 'shoebox', 'gift'], text: { zh: '搬纸箱', en: 'carrying a box' }, svg: box(-76, -46, 152, 118, '#d3a066', 3) + path('M-76 -46 L-100 -84 L-20 -84 L0 -46 M76 -46 L100 -84 L20 -84 L0 -46', '#e2ba86') + box(-14, -46, 28, 40, '#f0dcb8', 0) },
  book: { words: ['看书', '小说', '读书', '书', '说明书', '图书馆', 'reading a book', 'book', 'novel', 'manual', 'library', 'reading'], text: { zh: '看书', en: 'reading a book' }, svg: path('M0 -50 Q-50 -76 -104 -56 L-104 56 Q-50 36 0 62 Z', '#ffffff') + path('M0 -50 Q50 -76 104 -56 L104 56 Q50 36 0 62 Z', '#ffffff') + path('M-84 -30 Q-50 -42 -20 -28 M-84 0 Q-50 -12 -20 2 M84 -30 Q50 -42 20 -28 M84 0 Q50 -12 20 2') },
  bath: { words: ['洗澡', '泡澡', '温泉', '浴缸', '面膜', '泳池', '游泳池', 'bath', 'bathtub', 'hot spring', 'pool', 'face mask', 'bathing'], text: { zh: '泡澡', en: 'taking a bath' }, svg: disc(-60, -44, 24, '#ffffff') + disc(-24, -54, 28, '#ffffff') + disc(16, -46, 24, '#ffffff') + disc(52, -52, 28, '#ffffff') + path('M-110 -26 L110 -26 Q108 66 54 66 L-54 66 Q-108 66 -110 -26 Z', '#bfe3f5') + path('M-56 66 L-66 88 M56 66 L66 88') + disc(-20, -96, 11) + disc(24, -106, 8) },
  sing: { words: ['唱歌', '美声', '麦克风', '卡拉ok', 'ktv', '直播', '新闻', 'singing', 'opera', 'karaoke', 'microphone', 'news', 'anchor'], text: { zh: '唱歌', en: 'singing' }, svg: path('M-14 -20 L-34 92 L-8 96 L18 -20 Z', '#4a4a50') + disc(0, -52, 40, '#c5ced7') + path('M-34 -62 L34 -62 M-38 -44 L38 -44 M-14 -90 L-14 -16 M14 -90 L14 -16') + path('M70 -20 L70 -90 L104 -98 L104 -32') + oval(58, -18, 14, 10, INK) + oval(92, -30, 14, 10, INK) },
  ring: { words: ['游泳圈', '游泳', '潜水', 'swim ring', 'swimming', 'diving', 'floatie'], text: { zh: '带着游泳圈', en: 'with a swim ring' }, svg: disc(0, 0, 86, '#ffffff') + path('M-86 0 A86 86 0 0 1 -43 -74 L-20 -34 A40 40 0 0 0 -40 0 Z M86 0 A86 86 0 0 1 43 74 L20 34 A40 40 0 0 0 40 0 Z', '#d9534f') + path('M43 -74 A86 86 0 0 1 86 0 L40 0 A40 40 0 0 0 20 -34 Z M-43 74 A86 86 0 0 1 -86 0 L-40 0 A40 40 0 0 0 -20 34 Z', '#d9534f') + disc(0, 0, 40, '#fffdf7') },
  dance: { words: ['跳舞', '芭蕾', '跳芭蕾', '派对', '蹦迪', 'dancing', 'ballet', 'party', 'disco', 'dance'], text: { zh: '跳舞', en: 'dancing' }, svg: path('M0 -120 L0 -84') + disc(0, -40, 46, '#d3dde6') + path('M-46 -40 L46 -40 M0 -86 L0 6 M-40 -62 L40 -62 M-40 -18 L40 -18 M-24 -80 Q-34 -40 -24 0 M24 -80 Q34 -40 24 0') + path('M-80 90 L-80 34 L-44 26 L-44 80') + oval(-92, 92, 13, 9, INK) + oval(-56, 82, 13, 9, INK) + path('M50 90 L50 40') + oval(38, 92, 13, 9, INK) },
  massage: { words: ['按摩', '仙人掌', 'massage', 'cactus'], text: { zh: '抱着仙人掌', en: 'hugging a cactus' }, svg: thick('M-24 0 L-66 0 L-66 -44 M24 -20 L64 -20 L64 -60', 38, INK) + thick('M-24 0 L-66 0 L-66 -44 M24 -20 L64 -20 L64 -60', 27, '#5fa04e') + box(-28, -96, 56, 140, '#5fa04e', 28) + path('M-54 40 L54 40 L40 98 L-40 98 Z', '#c97b4a') + path('M-10 -70 L-10 -56 M12 -40 L12 -26 M-8 -10 L-8 4') + disc(0, -102, 12, '#e88aa8') },
  sums: { words: ['算账', '电脑', '上班', '写作业', '加班', 'taxes', 'computer', 'laptop', 'working', 'homework', 'accountant'], text: { zh: '用电脑', en: 'working at a computer' }, svg: box(-84, -76, 168, 112, INK, 10) + box(-72, -64, 144, 88, '#a9d8ef', 3) + path('M-108 66 L-84 36 L84 36 L108 66 Z', '#c5ced7') + path('M-50 -40 L10 -40 M-50 -18 L40 -18 M-50 4 L-10 4') },
  traffic: { words: ['指挥交通', '交通', '红绿灯', 'directing traffic', 'traffic light', 'traffic', 'rush-hour'], text: { zh: '指挥交通', en: 'directing traffic' }, svg: path('M0 70 L0 110') + box(-40, -110, 80, 182, '#4a4a50', 16) + disc(0, -74, 22, '#d9534f') + disc(0, -20, 22, '#f2c230') + disc(0, 34, 22, '#5fae5b') },
  stethoscope: { words: ['听诊器', '看病', '打针', 'stethoscope', 'checkup', 'medicine'], text: { zh: '拿着听诊器', en: 'holding a stethoscope' }, svg: path('M-50 -90 L-56 -30 Q-50 20 -10 20 Q30 20 36 -30 L30 -90 M-10 20 L-10 54 Q-8 92 34 90 Q70 86 68 50') + disc(68, 28, 24, '#c5ced7') + disc(68, 28, 10) },
  dj: { words: ['打碟', '夜店', '唱片', 'dj', 'spinning records', 'records', 'vinyl', 'club'], text: { zh: '打碟', en: 'spinning records' }, svg: box(-116, -30, 232, 90, '#4a4a50', 8) + oval(-56, 4, 46, 26, INK) + oval(-56, 4, 13, 8, '#d9534f') + oval(56, 4, 46, 26, INK) + oval(56, 4, 13, 8, '#f2c230') + path('M-6 40 L-6 -14 M6 40 L6 -14') + path('M-20 -110 L-20 -60 M-20 -110 L20 -118 L20 -68') + oval(-32, -58, 13, 9, INK) + oval(8, -66, 13, 9, INK) },
  ladder: { words: ['消防车', '救火', '梯子', '爬树', 'firefighter', 'fire truck', 'ladder', 'climbing'], text: { zh: '爬梯子', en: 'climbing a ladder' }, svg: thick('M-50 96 L-20 -120 M50 96 L20 -120', 12, '#a8743f') + thick('M-45 64 L45 64 M-40 24 L40 24 M-34 -16 L34 -16 M-28 -56 L28 -56 M-22 -94 L22 -94', 10, '#a8743f') },
  scissors: { words: ['剪头发', '理发', '剪刀', '吹头发', '做造型', '理发店', '剃', 'haircut', 'scissors', 'salon', 'blow-dry', 'shaving', 'cutting hair'], text: { zh: '剪头发', en: 'cutting hair' }, svg: path('M-8 10 L56 -108 L18 -4 Z M8 10 L-56 -108 L-18 -4 Z', '#d3dde6') + disc(-38, 56, 28) + disc(38, 56, 28) + path('M-14 12 L-24 34 M14 12 L24 34') + dot(0, 4, 6) },
  yoga: { words: ['瑜伽', '瑜伽垫', '劈叉', '倒立', 'yoga', 'the splits', 'splits'], text: { zh: '练瑜伽', en: 'doing yoga' }, svg: path('M-110 60 L-70 10 L110 10 L70 60 Z', '#9a7fc4') + disc(-104, 48, 16, '#9a7fc4') + path('M-10 -100 Q-46 -60 -10 -24 Q26 -60 -10 -100 Z M-24 -24 Q-76 -36 -70 -76 Q-34 -70 -24 -24 Z M4 -24 Q56 -36 50 -76 Q14 -70 4 -24 Z', '#f3b6cf') },
  plates: { words: ['端盘子', '端菜', '八盘菜', '盘子', '端着', 'balancing plates', 'plates', 'dishes', 'serving'], text: { zh: '端盘子', en: 'carrying plates' }, svg: oval(0, 60, 90, 18, '#ffffff') + oval(-6, 30, 80, 17, '#ffffff') + oval(6, 0, 72, 16, '#ffffff') + oval(-4, -28, 62, 14, '#ffffff') + path('M-46 -32 Q-40 -92 0 -92 Q40 -92 44 -32 Z', '#c5ced7') + disc(0, -100, 9, '#f2c230') },
  newspaper: { words: ['看报纸', '报纸', 'newspaper'], text: { zh: '看报纸', en: 'reading a newspaper' }, svg: path('M-90 -80 L0 -64 L90 -80 L90 76 L0 92 L-90 76 Z', '#f4f1e6') + path('M0 -64 L0 92') + box(-74, -46, 56, 40, '#c5ced7', 2) + path('M-74 14 L-18 22 M-74 34 L-18 42 M18 -40 L74 -50 M18 -20 L74 -30 M18 0 L74 -10 M18 20 L74 10 M18 40 L74 30') },
  vacuum: { words: ['扫地机器人', '吸尘器', '扫地', '拖地', '打扫', 'vacuum cleaner', 'robot vacuum', 'vacuum', 'vacuuming', 'roomba', 'cleaning'], text: { zh: '用吸尘器', en: 'using a vacuum cleaner' }, svg: path('M-80 -100 L-30 -80 L-6 60') + box(-40, 58, 90, 26, '#6b7683', 8) + oval(-62, 10, 40, 56, '#d9534f') + path('M-40 -30 Q30 -40 -10 20') + path('M66 70 L90 60 M66 84 L96 86') },
  digger: { words: ['挖掘机', '工地', '安全帽', 'excavator', 'digger', 'hard hat'], text: { zh: '开挖掘机', en: 'driving an excavator' }, svg: box(-100, 44, 130, 36, '#4a4a50', 18) + wheel(-80, 62, 13) + wheel(-36, 62, 13) + wheel(10, 62, 13) + box(-96, -24, 100, 68, '#f2c230') + box(-76, -76, 58, 56, '#d9eefa') + thick('M4 0 L56 -84 L98 -30', 18, '#e0a92a') + path('M80 -30 L118 -34 L110 12 L78 6 Z', '#6b7683') },
  knit: { words: ['织毛衣', '织围巾', '织', '毛衣', '围巾', 'knitting', 'sweater', 'scarf'], text: { zh: '织毛衣', en: 'knitting' }, svg: disc(0, 24, 64, '#d9698c') + path('M-50 -14 Q0 20 50 -14 M-62 20 Q0 60 62 20 M-20 -36 Q-40 30 -10 84 M24 -34 Q44 30 10 86') + thick('M-66 -100 L36 60 M66 -100 L-36 60', 10, '#e2ba86') + disc(-68, -104, 9, '#a8743f') + disc(68, -104, 9, '#a8743f') },
  takeout: { words: ['外卖', '点外卖', '外卖袋', 'takeout', 'food delivery'], text: { zh: '点外卖', en: 'ordering takeout' }, svg: path('M-64 -40 L64 -40 L54 88 L-54 88 Z', '#e2ba86') + path('M-34 -40 Q-34 -92 0 -92 Q34 -92 34 -40') + disc(0, 24, 26, '#ffffff') + path('M-12 14 L-12 34 M-4 14 L-4 34 M8 12 L8 36') },
  broom: { words: ['扫帚', '骑着扫帚', 'broomstick', 'broom'], text: { zh: '骑着扫帚', en: 'riding a broomstick' }, svg: thick('M-120 -30 L40 6', 11, '#a8743f') + path('M36 -8 L120 -14 L130 24 L118 50 L32 22 Z', '#e0bd6a') + path('M52 6 L116 10 M48 16 L112 32') },
  bus: { words: ['公交车', '地铁', '火车', '高铁', '抢座位', 'bus', 'train', 'subway', 'metro'], text: { zh: '追公交车', en: 'chasing a bus' }, svg: box(-116, -70, 232, 116, '#d9534f', 14) + box(-98, -52, 40, 42, '#d9eefa') + box(-48, -52, 40, 42, '#d9eefa') + box(2, -52, 40, 42, '#d9eefa') + box(56, -52, 40, 78, '#d9eefa') + wheel(-66, 50, 22) + wheel(60, 50, 22) },
  toilet: { words: ['马桶', '上厕所', '厕所', 'toilet', 'bathroom'], text: { zh: '坐马桶', en: 'sitting on a toilet' }, svg: box(26, -92, 60, 92, '#ffffff', 8) + path('M-84 -6 L50 -6 Q50 56 -4 60 L6 96 L-46 96 L-36 60 Q-80 50 -84 -6 Z', '#ffffff') + oval(-18, -8, 70, 16, '#e4e8ec') + box(40, -80, 18, 9, '#c5ced7', 3) },
  bbq: { words: ['烧烤', '烤肉', '烧烤摊', '烤串', 'bbq', 'barbecue', 'grill', 'grilling'], text: { zh: '烧烤', en: 'having a barbecue' }, svg: steam + path('M-90 -20 L90 -20 Q80 44 0 46 Q-80 44 -90 -20 Z', '#d9534f') + path('M-94 -22 L94 -22 M-50 40 L-74 100 M50 40 L74 100') + path('M-60 -36 L-6 -36 M8 -36 L62 -36') + box(-52, -48, 40, 20, '#a8622c') + box(18, -48, 40, 20, '#a8622c') },
  onions: { words: ['切洋葱', '切菜', '做饭', '做菜', '炒菜', 'chopping onions', 'chopping', 'cooking', 'frying pan', '平底锅'], text: { zh: '切菜', en: 'cooking' }, svg: box(-104, 30, 208, 26, '#d3a066', 6) + disc(-48, 0, 30, '#d9a0c0') + path('M-48 -30 L-52 -48 M-60 -26 Q-72 0 -58 26 M-36 -26 Q-24 0 -38 26') + path('M0 -80 L74 -80 L74 -30 Q20 -30 0 -80 Z', '#d3dde6') + thick('M80 -68 L122 -68', 16, '#7a4a2a') },
  sleep: { words: ['打呼噜', '睡觉', '床', '躺', '做梦', 'snoring', 'sleeping', 'bed', 'asleep', 'dreaming'], text: { zh: '睡觉', en: 'sleeping' }, svg: path('M-40 -110 L0 -110 L-40 -70 L0 -70 M24 -72 L54 -72 L24 -42 L54 -42') + path('M-116 -30 L-116 76 M116 20 L116 76') + box(-116, 14, 232, 40, '#7aa5b8', 6) + oval(-78, 2, 34, 18, '#ffffff') },
  ufo: { words: ['飞碟', 'ufo', 'flying saucer'], text: { zh: '开飞碟', en: 'flying a UFO' }, svg: path('M-44 10 L44 10 L84 104 L-84 104 Z', '#f7e7a0') + path('M-46 -22 Q-44 -78 0 -78 Q44 -78 46 -22 Z', '#bfe3f5') + oval(0, -10, 104, 28, '#93a4b5') + disc(-60, -8, 8, '#f2c230') + disc(0, 0, 8, '#d9534f') + disc(60, -8, 8, '#f2c230') },
  socks: { words: ['袜子', '晾衣服', '晾衣架', '洗衣服', 'socks', 'laundry', 'sock'], text: { zh: '晾袜子', en: 'hanging up socks' }, svg: path('M-116 -70 Q0 -46 116 -70') + path('M-84 -66 L-50 -62 L-50 -4 L-20 16 Q-20 40 -44 36 L-84 10 Z', '#d9534f') + path('M10 -58 L44 -62 L44 0 L74 18 Q74 42 50 38 L10 14 Z', '#7aa5b8') },
  door: { words: ['旋转门', '电梯', '门', 'revolving door', 'elevator', 'door'], text: { zh: '卡在门里', en: 'stuck in a door' }, svg: box(-66, -112, 132, 210, '#a8743f', 4) + box(-46, -92, 38, 78, '#c98f54', 2) + box(8, -92, 38, 78, '#c98f54', 2) + box(-46, 4, 38, 78, '#c98f54', 2) + box(8, 4, 38, 78, '#c98f54', 2) + disc(52, 0, 8, '#f2c230') },
  shoes: { words: ['球鞋', '鞋子', '鞋', '拖鞋', '高跟鞋', '高跷', 'sneakers', 'shoes', 'slippers', 'flip-flops', 'shoe', 'stilts', 'boots'], text: { zh: '试穿新鞋', en: 'trying on shoes' }, svg: path('M-104 -20 L-60 -34 L-20 4 Q22 10 20 40 L-104 40 Z', '#d9534f') + box(-108, 38, 132, 16, '#ffffff', 6) + path('M-62 -12 L-44 -26 M-46 0 L-30 -12') + at(66, 40, 0.7, path('M-104 -20 L-60 -34 L-20 4 Q22 10 20 40 L-104 40 Z', '#d9534f') + box(-108, 38, 132, 16, '#ffffff', 6)) },
  bike: { words: ['骑自行车', '自行车', '动感单车', '单车', '滑板车', '摩托车', '电动车', '杂技', 'bicycle', 'bike', 'spin bike', 'cycling', 'scooter', 'motorcycle'], text: { zh: '骑自行车', en: 'riding a bicycle' }, svg: disc(-62, 34, 46) + disc(62, 34, 46) + thick('M-62 34 L-26 -34 L40 -34 L0 34 Z M-26 -34 L0 34 M40 -34 L62 34', 9, '#d9534f') + path('M-44 -46 L-10 -46 M36 -34 L30 -66 L58 -70') },
  sun: { words: ['晒太阳', '晒伤', '太阳', '晒', 'sunburnt', 'sunburn', 'sunbathing', 'sun', 'sunny'], text: { zh: '晒太阳', en: 'sunbathing' }, svg: disc(0, -20, 50, '#f7cf3d') + path('M0 -86 L0 -112 M0 46 L0 72 M-66 -20 L-92 -20 M66 -20 L92 -20 M-46 -66 L-64 -84 M46 -66 L64 -84 M-46 26 L-64 44 M46 26 L64 44') },
  shopping: { words: ['超市', '购物车', '购物', '买菜', 'supermarket', 'shopping cart', 'grocery', 'shopping'], text: { zh: '推购物车', en: 'pushing a shopping cart' }, svg: path('M-114 -66 L-84 -66 L-60 36 L70 36') + path('M-78 -44 L92 -44 L74 14 L-64 14 Z', '#d9eefa') + path('M-40 -44 L-34 14 M0 -44 L2 14 M42 -44 L36 14 M-72 -16 L84 -16') + wheel(-44, 62, 15) + wheel(54, 62, 15) + disc(-10, -62, 20, '#d9534f') + box(20, -84, 34, 40, '#5fae5b') },
  sword: { words: ['激光剑', '宝剑', '决斗', '剑', '刀', '打架', 'laser sword', 'lightsaber', 'sword', 'duel', 'knife', 'fighting'], text: { zh: '挥着剑', en: 'swinging a sword' }, svg: path('M-10 40 L70 -108 L88 -98 L10 52 Z', '#a9e6f7') + thick('M-26 26 L26 62', 14, '#e0a92a') + thick('M0 50 L-28 98', 18, '#7a4a2a') },
  cake: { words: ['生日蛋糕', '结婚蛋糕', '蛋糕', '生日', 'birthday cake', 'wedding cake', 'cake', 'birthday'], text: { zh: '吃蛋糕', en: 'eating cake' }, svg: box(-92, 10, 184, 66, '#f7d9e3', 8) + box(-58, -50, 116, 60, '#ffffff', 8) + path('M-92 24 Q-70 48 -46 24 Q-22 48 0 24 Q22 48 46 24 Q70 48 92 24') + path('M-28 -50 L-28 -82 M0 -50 L0 -86 M28 -50 L28 -82') + oval(-28, -94, 7, 12, '#f28a2e') + oval(0, -98, 7, 12, '#f28a2e') + oval(28, -94, 7, 12, '#f28a2e') },
  carpet: { words: ['魔毯', '飞毯', '红毯', 'flying carpet', 'magic carpet', 'red carpet', 'carpet'], text: { zh: '坐着魔毯', en: 'on a flying carpet' }, svg: path('M-120 10 Q-70 -34 -10 0 Q50 34 120 -14 L104 40 Q50 80 -14 50 Q-70 20 -132 60 Z', '#a3202f') + path('M-100 22 Q-60 -4 -10 22 Q46 48 96 14') + path('M-134 60 L-146 74 M-126 46 L-140 56 M106 40 L118 54') },
  pizza: { words: ['披萨', '比萨', 'pizza'], text: { zh: '吃披萨', en: 'eating pizza' }, svg: path('M-84 -56 L84 -56 L0 100 Z', '#f7d667') + path('M-96 -60 Q0 -108 96 -60 L84 -44 Q0 -84 -84 -44 Z', '#c98a4b') + disc(-30, -26, 16, '#d9432f') + disc(32, -20, 16, '#d9432f') + disc(0, 28, 16, '#d9432f') + disc(2, -44, 6, '#5fa04e') },
  fridge: { words: ['冰箱', '避暑', '空调', 'refrigerator', 'fridge', 'freezer'], text: { zh: '开冰箱', en: 'opening the fridge' }, svg: box(-64, -110, 128, 208, '#dbe7ee', 12) + path('M-64 -30 L64 -30 M44 -84 L44 -54 M44 -8 L44 40') + path('M-46 -70 L-18 -70 M-32 -84 L-32 -56 M-42 -80 L-22 -60 M-22 -80 L-42 -60') },
  icecream: { words: ['冰淇淋', '雪糕', '冰棍', 'ice cream', 'popsicle'], text: { zh: '吃冰淇淋', en: 'eating ice cream' }, svg: path('M-44 -8 L44 -8 L0 104 Z', '#e0a75c') + path('M-26 34 L18 58 M26 34 L-18 58') + disc(-24, -34, 34, '#f7b8c8') + disc(24, -34, 34, '#fff4dd') + disc(0, -74, 34, '#b98a5e') },
  chopsticks: { words: ['筷子', '果冻', 'chopsticks', 'jelly'], text: { zh: '用筷子夹果冻', en: 'eating jelly with chopsticks' }, svg: thick('M-10 10 L104 -112 M10 26 L124 -92', 11, '#a8743f') + path('M-90 60 Q-86 -30 -34 -30 Q20 -30 24 60 Z', '#d9698c') + dot(-46, 14, 6) + dot(-20, 14, 6) + oval(-34, 64, 80, 12, '#ffffff') },
  moon: { words: ['月亮', '满月', '咬月亮', 'full moon'], text: { zh: '抱着月亮', en: 'holding the full moon' }, svg: disc(0, 0, 84, '#f7e7a0') + disc(-26, -26, 16, '#ead17a') + disc(30, 14, 20, '#ead17a') + disc(-16, 42, 11, '#ead17a') },
  parachute: { words: ['跳伞', '降落伞', '蹦极', 'skydiving', 'parachute', 'bungee-jumping'], text: { zh: '跳伞', en: 'skydiving' }, svg: path('M-108 -20 Q-100 -114 0 -114 Q100 -114 108 -20 Q80 -44 54 -20 Q28 -44 0 -20 Q-28 -44 -54 -20 Q-80 -44 -108 -20 Z', '#f28a2e') + path('M-54 -20 Q-44 -90 0 -114 Q44 -90 54 -20 M-108 -20 L0 92 L108 -20 M-54 -20 L0 92 L54 -20') },
  noodles: { words: ['泡面', '面条', '拉面', '方便面', '吃面', 'noodles', 'cup noodles', 'ramen', 'noodle', 'spaghetti'], text: { zh: '吃面条', en: 'eating noodles' }, svg: path('M-92 0 L92 0 Q84 84 24 84 L-24 84 Q-84 84 -92 0 Z', '#d9534f') + path('M-70 0 Q-50 -30 -30 0 Q-10 -30 10 0 Q30 -30 50 0 Q62 -24 74 0', '#f7d667') + path('M-20 -8 L-20 -84 M-6 -8 L-6 -88 M8 -8 L8 -84') + thick('M-60 -76 L90 -104 M-58 -92 L88 -122', 8, '#a8743f') },
  sign: { words: ['抗议牌', '牌子', '抗议', '举牌', 'protest sign', 'sign', 'protest', 'protesting'], text: { zh: '举着牌子', en: 'holding up a sign' }, svg: thick('M0 10 L0 110', 14, '#a8743f') + box(-92, -98, 184, 108, '#ffffff', 6) + thick('M-20 -72 L20 -18 M20 -72 L-20 -18', 14, '#d9432f') },
  bomb: { words: ['炸弹', '爆炸', '拆弹', 'bomb', 'explosion', 'dynamite'], text: { zh: '抱着炸弹', en: 'holding a bomb' }, svg: disc(-10, 24, 68, '#4a4a50') + box(22, -66, 34, 26, '#4a4a50', 4) + path('M42 -66 Q56 -104 88 -92') + path('M98 -110 L98 -80 M84 -96 L114 -96 M88 -106 L108 -84', '#f28a2e') + path('M-46 6 Q-40 -16 -20 -22') },
  splash: { words: ['打翻', '破案', 'spilled', 'solving the case', 'crime'], text: { zh: '看着打翻的杯子', en: 'staring at a spilled cup' }, svg: path('M-110 60 Q-90 34 -40 44 Q20 30 60 50 Q120 60 96 82 Q0 104 -90 84 Z', '#dcb283') + `<g transform="rotate(-70)">${path('M-40 -50 L40 -50 L28 50 L-28 50 Z', '#f0dcb8')}</g>` + dot(70, 66, 9) + dot(30, 72, 9) + dot(-60, 66, 9) },
  mirror: { words: ['照镜子', '镜子', 'mirror'], text: { zh: '照镜子', en: 'looking into a mirror' }, svg: path('M0 50 L0 96 M-44 98 L44 98') + oval(0, -30, 66, 84, '#e0a92a') + oval(0, -30, 50, 68, '#d9eefa') + path('M-24 -20 L10 -66 M-10 -6 L26 -50') },
  coconut: { words: ['椰子', '石头', 'coconut', 'rock', 'stone'], text: { zh: '举着椰子', en: 'lifting a coconut' }, svg: disc(0, 0, 84, '#8a5a33') + dot(-22, -22, 9) + dot(22, -22, 9) + dot(0, 8, 9) + path('M-60 30 Q-40 54 -20 60 M34 58 Q54 46 62 28 M-66 -10 L-58 8') },
  boat: { words: ['划船', '划小船', '小船', '船', '皮划艇', '咖啡杯', 'rowing a boat', 'boat', 'kayak', 'kayaking', 'ship', 'sailing'], text: { zh: '划船', en: 'rowing a boat' }, svg: path('M-112 -6 L112 -6 Q90 62 40 62 L-40 62 Q-90 62 -112 -6 Z', '#b9814f') + path('M-96 20 L96 20') + thick('M-70 -90 L50 86', 11, '#e2ba86') + oval(58, 98, 15, 28, '#e2ba86') + path('M-130 78 Q-110 64 -90 78 Q-70 92 -50 78') },
  coffee: { words: ['咖啡', '喝咖啡', '咖啡店', '喝茶', '茶', 'coffee', 'espresso', 'cafe', 'tea'], text: { zh: '喝咖啡', en: 'drinking coffee' }, svg: at(0, 34, 0.7, steam) + path('M-66 -22 L54 -22 L42 72 L-54 72 Z', '#ffffff') + path('M52 -6 Q100 -8 92 24 Q84 50 46 46') + oval(-6, -22, 60, 12, '#7a4a2a') + oval(-6, 82, 84, 12, '#ffffff') },
  donut: { words: ['甜甜圈', '饼干', 'donut', 'donuts', 'cookie'], text: { zh: '吃甜甜圈', en: 'eating a donut' }, svg: disc(0, 0, 82, '#e0a75c') + path('M-74 0 Q-80 -74 0 -74 Q80 -74 74 0 Q60 26 40 10 Q20 40 0 20 Q-24 46 -44 16 Q-64 30 -74 0 Z', '#f29ab8') + disc(0, -4, 26, '#fffdf7') + thick('M-44 -34 L-34 -44 M-10 -54 L4 -56 M36 -44 L46 -32 M-52 -6 L-46 6 M48 -8 L52 4', 7, '#ffffff') },
  guitar: { words: ['电吉他', '吉他', '弹吉他', '小提琴', 'electric guitar', 'guitar', 'violin', 'ukulele'], text: { zh: '弹吉他', en: 'playing the guitar' }, svg: thick('M-10 10 L82 -98', 17, '#7a4a2a') + path('M-4 -16 Q26 0 18 30 Q34 66 0 88 Q-44 110 -74 78 Q-100 44 -66 14 Q-40 -6 -30 -14 Q-16 -22 -4 -16 Z', '#d9862f') + disc(-28, 42, 17, '#4a2f1c') + path('M74 -104 L96 -88 M84 -114 L106 -98') },
  piano: { words: ['弹钢琴', '钢琴', '耳机', '作曲', '听音乐', 'playing the piano', 'piano', 'headphones', 'composing', 'music'], text: { zh: '弹钢琴', en: 'playing the piano' }, svg: path('M-108 -90 L108 -90 L108 10 L-108 10 Z', '#4a4a50') + box(-116, 10, 232, 42, '#ffffff', 3) + path('M-83 10 L-83 52 M-50 10 L-50 52 M-17 10 L-17 52 M16 10 L16 52 M49 10 L49 52 M82 10 L82 52') + thick('M-83 14 L-83 34 M-50 14 L-50 34 M16 14 L16 34 M49 14 L49 34', 13, INK) + path('M-96 52 L-96 98 M96 52 L96 98') + path('M-20 -30 L-20 -70 L14 -76 L14 -38') + `<g stroke="#ffffff">${path('M-20 -30 L-20 -70 L14 -76 L14 -38')}</g>` },
  mahjong: { words: ['麻将', '打麻将', '扑克', '打牌', '下棋', 'mahjong', 'poker', 'cards', 'chess'], text: { zh: '打麻将', en: 'playing mahjong' }, svg: box(-104, -44, 60, 84, '#ffffff', 8) + box(-30, -56, 60, 84, '#ffffff', 8) + box(44, -44, 60, 84, '#ffffff', 8) + disc(-74, -2, 18, '#d9534f') + thick('M-10 -34 L-10 6 M10 -34 L10 6', 10, '#3f8f6b') + thick('M58 -20 L90 -20 M74 -30 L74 24 M60 0 L88 0', 7, '#d9432f') + box(-116, 40, 232, 18, '#3f8f6b', 4) },
  phone: { words: ['玩手机', '手机', '自拍', '刷手机', 'smartphone', 'phone', 'selfie', 'scrolling'], text: { zh: '玩手机', en: 'playing with a phone' }, svg: phone + disc(0, -16, 20, '#f6d3b3') + dot(-7, -20, 3) + dot(7, -20, 3) + path('M-7 -9 Q0 -3 7 -9') + path('M66 -60 L92 -74 M70 -30 L100 -30') },
  lightning: { words: ['闪电', '打雷', '充电', 'lightning bolt', 'lightning', 'charging', 'thunder'], text: { zh: '拿着闪电', en: 'holding a lightning bolt' }, svg: path('M24 -116 L-58 14 L-6 14 L-32 112 L64 -30 L10 -30 L46 -116 Z', '#f7cf3d') },
  brush: { words: ['毛笔', '写字', '画画', '画家', 'writing', 'painting', 'brush', 'drawing', 'painter'], text: { zh: '画画', en: 'painting a picture' }, svg: path('M-60 98 L-20 -100 L20 -100 L60 98') + box(-84, -84, 168, 122, '#ffffff', 3) + path('M-64 22 L-24 -34 L4 2 L24 -18 L62 22 Z', '#8fcf7a') + disc(40, -52, 14, '#f2c230') },
  salad: { words: ['沙拉', '蔬菜沙拉', '吃草', 'salad', 'lettuce'], text: { zh: '端着沙拉', en: 'holding a bowl of salad' }, svg: disc(-46, -22, 34, '#8fcf7a') + disc(0, -40, 40, '#5fa04e') + disc(46, -22, 34, '#8fcf7a') + disc(-18, -26, 17, '#d9432f') + disc(28, -34, 15, '#d9432f') + path('M-96 -8 L96 -8 Q88 78 26 78 L-26 78 Q-88 78 -96 -8 Z', '#f4f1e6') },
  magnifier: { words: ['放大镜', '找东西', '眼镜', 'magnifying glass', 'looking for something', 'glasses'], text: { zh: '拿着放大镜', en: 'holding a magnifying glass' }, svg: thick('M28 30 L88 96', 24, '#7a4a2a') + disc(-14, -22, 68, '#d9eefa') + path('M-52 -30 Q-44 -62 -14 -66') },
  peace: { words: ['剪刀手', '比耶', '打招呼', '挥手', 'peace sign', 'waving'], text: { zh: '比剪刀手', en: 'making a peace sign' }, svg: path('M-44 90 L-44 10 Q-60 -10 -44 -26 L-26 -18 L-46 -100 Q-30 -122 -14 -100 L4 -26 L30 -104 Q50 -118 60 -94 L36 -14 Q60 10 40 40 L36 90 Z', SKIN) + path('M-26 -18 Q0 -10 -6 14 M4 -26 L36 -14') },
  tree: { words: ['圣诞树', '树', '爬树', '花', '森林', '种花', 'christmas tree', 'tree', 'flower', 'flowers', 'forest'], text: { zh: '扛着一棵树', en: 'carrying a tree' }, svg: box(-14, 62, 28, 38, '#8a5a33', 2) + path('M0 -112 L50 -44 L26 -44 L70 12 L38 12 L88 66 L-88 66 L-38 12 L-70 12 L-26 -44 L-50 -44 Z', '#3f8f6b') + disc(-14, -20, 8, '#d9534f') + disc(24, 28, 8, '#f2c230') + disc(-34, 44, 8, '#7aa5b8') },
  tennis: { words: ['网球', '打网球', '羽毛球', '足球', '篮球', '踢球', '打球', 'tennis', 'football', 'soccer', 'basketball', 'ball'], text: { zh: '打网球', en: 'playing tennis' }, svg: thick('M6 40 L34 104', 15, '#7a4a2a') + oval(-20, -26, 54, 70, '#ffffff') + path('M-46 -78 L-46 26 M-20 -96 L-20 44 M6 -78 L6 26 M-72 -48 L32 -48 M-74 -22 L34 -22 M-70 4 L30 4') + disc(80, -64, 24, '#d8e24a') + path('M62 -78 Q80 -64 66 -46') },
  coaster: { words: ['过山车', '游乐园', '游乐场', 'roller coaster', 'theme park', 'amusement park'], text: { zh: '坐过山车', en: 'riding a roller coaster' }, svg: path('M-116 80 Q-60 80 -40 -10 Q-10 -110 40 -60 Q80 -10 116 80') + path('M-70 58 L-70 96 M-34 -20 L-34 96 M2 -72 L2 96 M42 -56 L42 96 M80 10 L80 96') + `<g transform="rotate(-62 -56 20)">${box(-90, -8, 66, 32, '#d9534f', 8)}</g>` },
  tractor: { words: ['拖拉机', '种地', 'tractor', 'farm'], text: { zh: '开拖拉机', en: 'driving a tractor' }, svg: box(-20, -26, 118, 54, '#5fa04e') + box(-84, -92, 76, 116, '#d9eefa', 6) + path('M64 -26 L64 -74') + wheel(-50, 40, 52) + wheel(74, 58, 30) },
  brick: { words: ['积木', '搭积木', 'toy brick', 'toy bricks', 'lego'], text: { zh: '踩到积木', en: 'stepping on a toy brick' }, svg: box(-84, -26, 168, 88, '#d9432f', 6) + box(-64, -52, 38, 28, '#d9432f', 4) + box(-18, -52, 38, 28, '#d9432f', 4) + box(28, -52, 38, 28, '#d9432f', 4) + path('M-110 -60 L-94 -44 M110 -60 L94 -44 M0 -96 L0 -74') },
  wine: { words: ['红酒杯', '酒杯', '红酒', '啤酒', '喝酒', '干杯', 'wine glass', 'wine', 'beer', 'champagne'], text: { zh: '喝红酒', en: 'drinking wine' }, svg: path('M-50 -100 L50 -100 Q58 0 0 6 Q-58 0 -50 -100 Z', '#e8f1f6') + path('M-52 -56 L52 -56 Q46 -2 0 0 Q-46 -2 -52 -56 Z', '#a3202f') + path('M0 6 L0 86 M-40 92 L40 92') + path('M70 -90 L92 -112 M76 -60 L106 -64') },
  jar: { words: ['罐头', '拧不开', '瓶子', 'pickle jar', 'jar', 'bottle', 'can'], text: { zh: '开罐头', en: 'opening a jar' }, svg: box(-56, -64, 112, 152, '#cfe3a6', 18) + box(-60, -92, 120, 34, '#d9534f', 6) + oval(-18, 20, 17, 42, '#5fa04e') + oval(22, 26, 17, 42, '#5fa04e') },
  umbrella: { words: ['雨伞', '打伞', '伞', 'umbrella'], text: { zh: '打着伞', en: 'holding an umbrella' }, svg: path('M0 -90 L0 70 Q0 98 -24 94 Q-40 88 -36 70') + path('M-110 -10 Q-104 -96 0 -98 Q104 -96 110 -10 Q82 -34 56 -10 Q28 -34 0 -10 Q-28 -34 -56 -10 Q-82 -34 -110 -10 Z', '#7a5aa8') },
  banana: { words: ['香蕉皮', '香蕉', '滑倒', '摔倒', 'banana peel', 'banana', 'slipping'], text: { zh: '踩到香蕉皮', en: 'slipping on a banana peel' }, svg: path('M-8 -70 L12 -72 Q26 -20 104 40 Q60 52 20 14 Q24 60 4 88 Q-24 60 -16 14 Q-60 56 -104 40 Q-26 -20 -8 -70 Z', '#f7d64a') + path('M12 -10 L20 14 M-12 -10 L-16 14') },
  popcorn: { words: ['爆米花', '看电影', '电影', '薯条', '零食', 'popcorn', 'movie', 'fries', 'snack', 'cinema'], text: { zh: '吃爆米花', en: 'eating popcorn' }, svg: path('M-60 -30 L60 -30 L42 96 L-42 96 Z', '#ffffff') + path('M-34 -30 L-24 96 L-6 96 L-10 -30 Z M12 -30 L8 96 L26 96 L38 -30 Z', '#d9534f') + disc(-40, -46, 22, '#fff1c4') + disc(0, -56, 26, '#fff1c4') + disc(40, -46, 22, '#fff1c4') + disc(-20, -78, 20, '#fff1c4') + disc(22, -80, 20, '#fff1c4') },
  tower: { words: ['斜塔', '铁塔', '塔', '城堡', '房子', 'leaning tower', 'tower', 'castle', 'house'], text: { zh: '扶着斜塔', en: 'holding up a leaning tower' }, svg: `<g transform="rotate(12)">${box(-40, -100, 80, 196, '#f4f1e6', 4)}${path('M-40 -60 L40 -60 M-40 -20 L40 -20 M-40 20 L40 20 M-40 60 L40 60')}${path('M-20 -46 L-20 -28 M0 -46 L0 -28 M20 -46 L20 -28 M-20 -6 L-20 12 M0 -6 L0 12 M20 -6 L20 12 M-20 34 L-20 52 M0 34 L0 52 M20 34 L20 52')}</g>` },
  camera: { words: ['拍照', '相机', '照相', 'camera', 'photo', 'posing'], text: { zh: '拍照', en: 'taking a photo' }, svg: box(-94, -50, 188, 118, '#4a4a50', 14) + box(-40, -76, 80, 30, '#4a4a50', 8) + disc(0, 8, 44, '#c5ced7') + disc(0, 8, 24, '#7aa5b8') + box(54, -36, 26, 16, '#f7e7a0', 3) },
  dandelion: { words: ['蒲公英', 'dandelion'], text: { zh: '拿着蒲公英', en: 'holding a dandelion' }, svg: path('M0 -30 Q10 40 -6 100') + disc(0, -40, 16, '#dcdce0') + path('M0 -56 L0 -104 M0 -24 L0 6 M-16 -40 L-64 -40 M16 -40 L64 -40 M-11 -51 L-45 -85 M11 -51 L45 -85 M-11 -29 L-45 5 M11 -29 L45 5') + [[0, -108], [-68, -40], [68, -40], [-49, -89], [49, -89], [-49, 9], [49, 9]].map(([x, y]) => disc(x, y, 9, '#ffffff')).join('') },
  fire: { words: ['喷火', '着火', '火', 'breathing fire', 'breathing flames', 'fire', 'flames'], text: { zh: '喷火', en: 'breathing fire' }, svg: path('M0 -112 Q14 -60 54 -34 Q92 6 64 62 Q40 98 0 98 Q-40 98 -64 62 Q-88 14 -46 -26 Q-34 -8 -24 -6 Q-34 -60 0 -112 Z', '#f28a2e') + path('M2 -20 Q36 14 30 54 Q18 82 0 82 Q-24 82 -30 54 Q-34 22 2 -20 Z', '#f7d667') },
  cry: { words: ['大哭', '哭', '流泪', '打喷嚏', '喷嚏', 'crying', 'sneezing', 'tears', 'sad'], text: { zh: '大哭', en: 'crying' }, svg: [[-60, -50, 1], [0, -10, 1.3], [58, -56, 0.9], [-40, 56, 0.9], [50, 48, 1]].map(([x, y, s]) => at(x, y, s, path('M0 -34 Q28 6 22 22 Q12 38 0 38 Q-12 38 -22 22 Q-28 6 0 -34 Z', '#8fd0ef'))).join('') },
  run: { words: ['逃跑', '追着', '跑步', '躲开', '跑', '追', 'running away', 'running', 'chasing', 'chased', 'escaping'], text: { zh: '跑步', en: 'running' }, svg: path('M-90 -40 L-20 -40 M-110 0 L-10 0 M-90 40 L-20 40') + oval(50, 60, 40, 18, '#e4dfd0') + oval(86, 44, 24, 14, '#e4dfd0') },
};

// ------------------------------------------------------------------ where
// Places fill the sheet of 800 x 600 behind everything else.

const star = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="5" fill="#f7e7a0" stroke="none"/>`;
const ground = (fill: string) => path('M-20 520 Q200 500 400 516 Q620 530 820 508 L820 620 L-20 620 Z', fill);
const house = (x: number, h: number, fill: string) =>
  box(x, 510 - h, 110, h, fill, 2) +
  [0, 1, 2].map((row) => (row * 60 + 60 < h ? box(x + 18, 530 - h + row * 60, 26, 30, '#f7e7a0', 1) + box(x + 66, 530 - h + row * 60, 26, 30, '#f7e7a0', 1) : '')).join('');

const PLACES: Record<string, Doodle> = {
  sea: { words: ['海底', '水里', '水下', 'under the sea', 'underwater'], text: { zh: '在海底', en: 'under the sea' }, svg: box(-20, -20, 840, 640, '#cdeaf5') + thick('M70 610 Q50 540 84 480 Q110 430 80 380 M740 610 Q766 550 730 490 Q706 440 736 400', 14, '#5fae8b') + disc(120, 120, 16) + disc(150, 76, 10) + disc(680, 180, 14) + disc(706, 130, 8) + ground('#f3e2b3') },
  beach: { words: ['海滩', '沙滩', '海边', '大海', '海面', 'at the beach', 'beach', 'ocean', 'sea', 'waves'], text: { zh: '在海边', en: 'at the beach' }, svg: disc(690, 100, 46, '#f7cf3d') + path('M-20 430 Q60 410 140 430 Q220 450 300 430 Q380 410 460 430 Q540 450 620 430 Q700 410 820 430 L820 620 L-20 620 Z', '#a9dcef') + ground('#f3e2b3') + thick('M80 520 Q100 380 84 260', 18, '#a8743f') + path('M84 260 Q20 220 -6 280 Q40 256 84 260 Q30 180 90 160 Q80 210 84 260 Q140 190 180 240 Q120 236 84 260 Z', '#5fa04e') },
  space: { words: ['火星', '太空', '月球', '宇宙', '外太空', 'in space', 'on mars', 'mars', 'space', 'moon', 'craters'], text: { zh: '在太空', en: 'in space' }, svg: box(-20, -20, 840, 640, '#dcd8ee') + star(90, 90) + star(240, 60) + star(420, 100) + star(60, 260) + star(740, 300) + disc(660, 110, 50, '#e8a86a') + oval(660, 110, 88, 16) + ground('#c9b8a6') + oval(140, 556, 50, 12, '#b5a28d') + oval(640, 566, 66, 13, '#b5a28d') },
  city: { words: ['城市', '街上', '马路', '街头', '早高峰', '宜家', 'in the city', 'city', 'street', 'downtown', 'road'], text: { zh: '在街上', en: 'in the city' }, svg: house(20, 330, '#d9cfc4') + house(140, 230, '#c4d0d9') + house(560, 260, '#e0cdb8') + house(680, 360, '#cfd6c8') + box(-20, 508, 840, 110, '#c9c9cc', 0) + thick('M40 566 L140 566 M240 566 L340 566 M440 566 L540 566 M640 566 L740 566', 10, '#ffffff') },
  snow: { words: ['雪地', '雪山', '下雪', '南极', 'in the snow', 'snow', 'snowy', 'south pole'], text: { zh: '在雪地里', en: 'in the snow' }, svg: path('M-20 500 L130 250 L230 380 L330 220 L520 500 Z', '#e6edf2') + path('M88 320 L130 250 L176 310 L150 330 L128 312 L108 336 Z', '#ffffff') + ground('#ffffff') + [[90, 120], [220, 80], [380, 130], [540, 70], [660, 160], [740, 90], [600, 260]].map(([x, y]) => path(`M${x - 12} ${y} L${x + 12} ${y} M${x} ${y - 12} L${x} ${y + 12} M${x - 8} ${y - 8} L${x + 8} ${y + 8} M${x + 8} ${y - 8} L${x - 8} ${y + 8}`)).join('') },
  night: { words: ['半夜', '深夜', '晚上', '夜里', 'in the middle of the night', 'midnight', 'night'], text: { zh: '在半夜', en: 'at midnight' }, svg: box(-20, -20, 840, 640, '#d3d6e8') + path('M660 60 A60 60 0 1 0 720 150 A48 48 0 1 1 660 60 Z', '#f7e7a0') + star(100, 80) + star(260, 120) + star(420, 60) + star(540, 140) + ground('#b9bfb0') },
  rain: { words: ['雨中', '下雨', '大雨', '台风', '大风', '暴风雨', 'in the rain', 'rain', 'typhoon', 'storm', 'gale', 'wind'], text: { zh: '在雨中', en: 'in the rain' }, svg: [[120, 90], [380, 70], [640, 96]].map(([x, y]) => path(`M${x - 80} ${y + 30} Q${x - 100} ${y - 14} ${x - 50} ${y - 16} Q${x - 30} ${y - 60} ${x + 14} ${y - 34} Q${x + 70} ${y - 50} ${x + 74} ${y - 4} Q${x + 110} ${y + 30} ${x + 60} ${y + 32} Z`, '#c5ced7')).join('') + `<g stroke="#7ab8d9">${[60, 130, 200, 330, 400, 470, 580, 650, 720].map((x, i) => path(`M${x} ${170 + (i % 3) * 30} L${x - 14} ${220 + (i % 3) * 30} M${x + 20} ${300 + (i % 2) * 40} L${x + 6} ${350 + (i % 2) * 40}`)).join('')}</g>` + ground('#cfd6c8') },
  sky: { words: ['天上', '空中', '云上', '吹上天', 'up in the sky', 'sky', 'into the air', 'clouds'], text: { zh: '在天上', en: 'up in the sky' }, svg: box(-20, -20, 840, 640, '#d3ecf8') + [[130, 120], [640, 90], [90, 530], [420, 570], [720, 520]].map(([x, y]) => path(`M${x - 80} ${y + 30} Q${x - 100} ${y - 14} ${x - 50} ${y - 16} Q${x - 30} ${y - 60} ${x + 14} ${y - 34} Q${x + 70} ${y - 50} ${x + 74} ${y - 4} Q${x + 110} ${y + 30} ${x + 60} ${y + 32} Z`, '#ffffff')).join('') },
  stage: { words: ['舞台', '台上', '斗兽场', 'on stage', 'stage', 'colosseum'], text: { zh: '在舞台上', en: 'on stage' }, svg: path('M-20 -20 L150 -20 Q130 260 40 500 L-20 500 Z', '#c4564a') + path('M820 -20 L650 -20 Q670 260 760 500 L820 500 Z', '#c4564a') + path('M60 -20 Q56 240 0 460 M740 -20 Q744 240 800 460') + box(-20, 508, 840, 110, '#d3a066', 0) + path('M-20 540 L820 540') },
};

// ------------------------------------------------------------------ reading a sentence

/** Words that contain a keyword but mean something else. */
const NOT_KEYWORDS = ['罗马', '马上', '人生', '别人', '客人', '工人', '老花镜', '花生', '花式', '摸鱼', '书包', '专门', '门口', '火车站', 'duck-face', 'running a'];

type Kind = 'subject' | 'prop' | 'place' | 'ignored';
interface Keyword {
  word: string;
  kind: Kind;
  id: string;
  latin: RegExp | null;
}

const escapeRegExp = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const KEYWORDS: readonly Keyword[] = [
  ...(['subject', 'prop', 'place'] as const).flatMap((kind) =>
    Object.entries({ subject: SUBJECTS, prop: PROPS, place: PLACES }[kind]).flatMap(([id, d]) =>
      [...d.words, d.text.zh, d.text.en.toLowerCase()].map((word) => ({ word, kind, id })),
    ),
  ),
  ...NOT_KEYWORDS.map((word) => ({ word, kind: 'ignored' as const, id: '' })),
]
  // The longest match wins: a panda (熊猫) is neither a bear nor a cat.
  .sort((a, b) => b.word.length - a.word.length)
  .map((k) => ({
    ...k,
    latin: /[a-z]/.test(k.word) ? new RegExp(`(?<![a-z])${escapeRegExp(k.word)}(?:e?s)?(?![a-z])`) : null,
  }));

export function readScene(sentence: string): SceneReading {
  let rest = sentence.toLowerCase();
  const found: Array<Keyword & { at: number }> = [];
  for (const k of KEYWORDS) {
    for (;;) {
      const hit = k.latin?.exec(rest);
      const start = k.latin ? (hit?.index ?? -1) : rest.indexOf(k.word);
      if (start < 0) break;
      const length = hit ? hit[0].length : k.word.length;
      rest = rest.slice(0, start) + ' '.repeat(length) + rest.slice(start + length);
      if (k.kind !== 'ignored') found.push({ ...k, at: start });
    }
  }
  // Chinese puts the main character last ("…的猫"), English puts it first ("A cat that…").
  const chinese = /\p{Script=Han}/u.test(sentence);
  const of = (kind: Kind) =>
    [...new Set(found.filter((k) => k.kind === kind).sort((a, b) => a.at - b.at).map((k) => k.id))];
  const subjects = of('subject');
  return {
    subjects: chinese ? subjects.reverse() : subjects,
    props: of('prop'),
    place: of('place')[0] ?? null,
  };
}

// ------------------------------------------------------------------ drawing

/** The picture an AI player draws for this sentence. It never contains any writing. */
export function doodle(sentence: string): string {
  const scene = readScene(sentence);
  const [main = pickOne(['man', 'kid', 'mona']), other] = scene.subjects;
  const [first, second] = scene.props;
  // Nobody draws the same thing twice: shift, mirror and wobble the parts a little.
  const jitter = (n: number) => randomInt(2 * n + 1) - n;
  const mainX = 285 + jitter(35);
  const mirrored = randomInt(2) === 1;
  const figures =
    (scene.place ? PLACES[scene.place].svg : path('M60 540 Q300 524 740 542')) +
    (other ? at(620 + jitter(20), first ? 165 : 330 + jitter(20), first ? 0.6 : 0.95, SUBJECTS[other].svg) : '') +
    (second ? at(105 + jitter(12), 150 + jitter(20), 0.85, PROPS[second].svg) : '') +
    at(mainX, 312 + jitter(8), 1.22, SUBJECTS[main].svg) +
    (first ? at(600 + jitter(20), 415 + jitter(12), 1.28, PROPS[first].svg) : '');
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720" viewBox="0 0 800 600">' +
    '<filter id="hand" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse">' +
    `<feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="${1 + randomInt(900)}"/>` +
    '<feDisplacementMap in="SourceGraphic" scale="11" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    '<rect width="800" height="600" fill="#ffffff"/>' +
    `<g filter="url(#hand)" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"` +
    `${mirrored ? ' transform="translate(800 0) scale(-1 1)"' : ''}>${figures}</g></svg>`
  );
}

// ------------------------------------------------------------------ guessing

const compose = (subject: string, prop: string, place: string | null, language: Language): string => {
  const s = SUBJECTS[subject].text[language];
  const p = PROPS[prop].text[language];
  const w = place ? PLACES[place].text[language] : '';
  return language === 'zh'
    ? `${w}${p}的${s}`
    : `${s[0].toUpperCase()}${s.slice(1)} ${p}${w && ` ${w}`}`;
};

/**
 * What an AI player writes under a picture. The AI cannot look at pictures, so it is told some
 * of what the artist was asked to draw, the way a person recognises some of a drawing, and
 * gets one thing wrong more often than not.
 */
export function guessFrom(sentence: string, language: Language): string {
  const scene = readScene(sentence);
  const anything = (from: Record<string, Doodle>, not?: string) =>
    pickOne(Object.keys(from).filter((id) => id !== not));
  const slip = randomInt(10);
  const subject = scene.subjects[0];
  const prop = scene.props[0];
  return compose(
    !subject || slip < 3 ? anything(SUBJECTS, subject) : subject,
    !prop || (slip >= 3 && slip < 7) ? anything(PROPS, prop) : prop,
    scene.place && randomInt(4) > 0 ? scene.place : null,
    language,
  );
}

/** For tests: every sentence the AI could write, next to what it stands for. */
export function* allAiSentences(language: Language) {
  for (const subject of Object.keys(SUBJECTS)) {
    for (const prop of Object.keys(PROPS)) yield { subject, prop, place: null, text: compose(subject, prop, null, language) };
  }
  for (const place of Object.keys(PLACES)) {
    for (const prop of Object.keys(PROPS)) yield { subject: 'cat', prop, place, text: compose('cat', prop, place, language) };
  }
}
