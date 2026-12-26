import type { GameCatalogEntry } from './entry.js';

export const SKETCH_CATALOG: GameCatalogEntry = {
  id: 'sketch',
  kind: 'words',
  title: { zh: '灵魂画手：传声晚宴', en: 'Sketch Relay' },
  subtitle: {
    zh: '全员同时画、同时猜，最后在大屏上看爆笑画展',
    en: 'Everyone draws and guesses at once, then the albums open in a grand exhibition',
  },
  classicTag: { zh: '传声画猜', en: 'Telephone with drawings' },
  minPlayers: 4,
  maxPlayers: 10,
  bestPlayers: [5, 10],
  durationMins: [10, 25],
  coverImage: '/images/cover-sketch.webp',
  stageImage: '/images/stage-sketch.webp',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#EC4899',
  quickRules: {
    zh: [
      '每人先写一句话，或者选一张题卡。',
      '画册在大家手里传，所有人同时动手：拿到一句话就画出来，拿到一幅画就写下你看到了什么。4 个人玩时，先画自己那句。',
      '每本画册最后都停在“猜”：4–7 人传 5 步，8 人以上传 7 步。',
      '时间到自动交。没写的用第一张题卡，没画的由 AI 代画，没猜的把上一句往下传；最后一步没猜就空着。',
      '然后一本一本展示，由画册主人或房主翻页。最后一页把第一句和最后一句放在一起。',
      '看完投票，不能投自己：最好笑的画册，主人得 1 分；最喜欢的画，画的人得 2 分。平票都得分，没人投就没有分。',
    ],
    en: [
      'Everyone writes a sentence or picks a card.',
      'The albums go round, and everyone works at the same time: draw the sentence you get, or write down what you see in the drawing. With 4 players you draw your own sentence first.',
      'Every album ends with a guess: 5 steps with 4–7 players, 7 steps with 8 or more.',
      'At zero your work is handed in by itself. Wrote nothing: your first card is used. Drew nothing: the AI draws for you. Guessed nothing: the last sentence is passed on, but a final guess stays empty.',
      'Then the albums are shown one by one. The owner or the host turns the pages, and the last page puts the first and the last sentence side by side.',
      'At the end you vote, never for yourself: the funniest album gives its owner 1 point, the favourite drawing gives its artist 2. Ties all score; no votes, no points.',
    ],
  },
};
