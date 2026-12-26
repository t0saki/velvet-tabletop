import type { GameCatalogEntry } from './entry.js';

export const VAULT_CATALOG: GameCatalogEntry = {
  id: 'vault',
  kind: 'dice',
  title: { zh: '见好就收', en: 'One More Door' },
  subtitle: {
    zh: '再往里走一步，还是带着宝石回家',
    en: 'One more door, or home with the gems?',
  },
  classicTag: { zh: '探险撤退', en: 'Push your luck' },
  minPlayers: 3,
  maxPlayers: 10,
  bestPlayers: [4, 8],
  durationMins: [5, 10],
  coverImage: '/images/cover-vault.webp',
  stageImage: '/images/stage-vault.webp',
  bgmTrack: '/audio/bgm/suspense.mp3',
  accentColor: '#3FA66B',
  quickRules: {
    zh: [
      '大家一起闯密室，一扇一扇地开门。第 8 扇门后面就是出口。一局闯 5 次，也可以选 3 次或 7 次。',
      '门后有宝石，就由还在里面的人平分，分不完的留在地上。',
      '危险有五种，各藏 3 处。头一回碰上只是警告；同一种碰上第二回，这次探险马上结束，还在里面的人丢掉身上的宝石。之后这种危险少一处。',
      '每开一扇门，里面的人同时偷偷选：继续，还是回家。都选好才亮出来，之前可以改。超时算回家。',
      '回家的人把身上的宝石存进箱子，再平分地上的宝石。独自回家，还能带走地上的宝物。走到出口也算回家。到家后可以猜几个人回头，只图一乐。',
      '每次探险多藏一件宝物，依次值 4、6、8、10、12、14、16 颗。没碰上的留到下次，碰上了没人带走就没了。最后箱子里总数最多的人赢；一样多，宝物多的在前。',
    ],
    en: [
      'You all enter the vault together and open door after door. Behind door 8 is the way out. You go in 5 times, or 3 or 7 if you choose.',
      'Gems are shared by everyone still inside. What cannot be shared stays on the floor.',
      'There are five dangers, each hidden 3 times. The first of a kind is only a warning. The second ends the expedition at once, and everyone still inside loses the gems they carry. After that, this danger is hidden one time less.',
      'After every door, those inside secretly choose: go on, or go home. The choices are shown once all are made; until then you can change yours. If your time runs out, you go home.',
      'Going home puts your gems into your chest, and those who leave together share the gems on the floor. If you leave alone, you also take the relics lying there. Getting to the way out counts as going home. Once home, you can guess how many turn back, just for fun.',
      'Each expedition hides one more relic, worth 4, 6, 8, 10, 12, 14 and 16 gems in turn. One that is not found stays for the next expedition; one that is found but left behind is gone. The fullest chest wins; if equal, the one with more relics.',
    ],
  },
};
