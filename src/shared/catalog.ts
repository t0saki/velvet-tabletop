import type { GameId } from './types.js';
import type { LocalizedText } from './types/common.js';

export interface GameCatalogEntry {
  id: GameId;
  title: LocalizedText;
  subtitle: LocalizedText;
  classicTag: LocalizedText;
  minPlayers: number;
  maxPlayers: number;
  /** Player counts where the game is at its best; drives the lobby's suggestions. */
  bestPlayers: [min: number, max: number];
  durationMins: [min: number, max: number];
  coverImage: string;
  /** Still backdrop, shown on phones and while the video loads. */
  stageImage: string;
  /** Looping backdrop for the TV. */
  backdropVideo?: string;
  bgmTrack: string;
  accentColor: string;
  quickRules: {
    zh: string[];
    en: string[];
  };
}

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'avalon',
    title: { zh: '圆桌暗影：圣杯骑士', en: 'Crown & Chalice' },
    subtitle: {
      zh: '阵营推理，全程无人出局，梅林与刺客的终极博弈',
      en: 'Hidden loyalties, no elimination, and a last duel between Merlin and the Assassin',
    },
    classicTag: { zh: '阿瓦隆', en: 'Avalon' },
    minPlayers: 5,
    maxPlayers: 10,
    bestPlayers: [7, 10],
    durationMins: [20, 35],
    coverImage: '/images/cover-avalon.webp',
    stageImage: '/images/stage-avalon.webp',
    backdropVideo: '/videos/stage-avalon.mp4',
    bgmTrack: '/audio/bgm/suspense.mp3',
    accentColor: '#D4AF37',
    quickRules: {
      zh: [
        '按住手机看身份。梅林知道谁是坏人，坏人互相认识；派西维尔看到两个人，其中一个是梅林。',
        '每次任务由队长挑人，大家讨论后一起投票。赞成要超过全桌一半才出发，没投票不算赞成。',
        '队员每人暗中出一张牌，好人只能出成功，坏人可以出失败。出现一张失败，任务就失败；7 人起，第 4 次任务要两张。',
        '好人要完成三次任务。三次任务失败，或者连续五支队伍没通过，坏人赢。',
        '好人完成三次任务后，刺客还有一次机会：指出梅林，坏人就翻盘。',
        '可选角色：梅林看不见莫德雷德；奥伯伦和同伴互不认识；湖中仙女可以查一个人是好是坏（7 人起）。',
      ],
      en: [
        'Hold your phone to see your role. Merlin knows who is evil, and evil players know each other. Percival sees two players; one is Merlin.',
        'For each quest a leader picks a team, everyone talks, then all vote. It goes ahead only if more than half the table approves; no vote is not an approval.',
        'Each team member secretly plays a card. Good must play Success, evil may play Fail. One Fail sinks the quest; with 7 or more players, quest 4 needs two.',
        'Good needs three successful quests. Evil wins with three failed quests, or if five teams in a row are voted down.',
        'After three successes the Assassin gets one chance: name Merlin, and evil wins after all.',
        'Optional roles: Merlin cannot see Mordred; Oberon and his allies do not know each other; the Lady of the Lake checks one player’s side (7+ players).',
      ],
    },
  },
  {
    id: 'werewolf',
    title: { zh: '月蚀古堡：暗夜审判', en: 'Moonlit Coven' },
    subtitle: {
      zh: '全自动语音法官，预女猎守标准局，彻底解放真人主持',
      en: 'An automatic voice judge runs the night: Seer, Witch, Hunter and Guard, no moderator needed',
    },
    classicTag: { zh: '经典狼人杀', en: 'Werewolf' },
    minPlayers: 4,
    maxPlayers: 10,
    bestPlayers: [7, 10],
    durationMins: [10, 40],
    coverImage: '/images/cover-werewolf.webp',
    stageImage: '/images/stage-werewolf.webp',
    backdropVideo: '/videos/stage-werewolf.mp4',
    bgmTrack: '/audio/bgm/suspense.mp3',
    accentColor: '#E11D48',
    quickRules: {
      zh: [
        '每人一个身份，只给自己看。狼人互相认识，好人不知道谁是狼人。狼人全部出局，好人赢；狼人和好人一样多，狼人赢。',
        '天黑后所有人同时在手机上选一个人，出局的人也要选。狼人选谁出局，预言家查一个人，守卫保护一个人，然后女巫决定用不用药，其他人选怀疑对象。',
        '白天轮流发言，再一起投票，票最多的人被放逐。平票的人各说几句再投一次，又平票就没有人被放逐。',
        '第一晚出局的人和被放逐的人有遗言。猎人出局时可以开枪带走一个人，被毒死的不行。',
        '4 人和 6 人局第一晚没有人出局。5 人局加女巫或守卫，女巫只有毒药；6 人起都有女巫，7 人起有猎人，10 人再加守卫。',
      ],
      en: [
        'Everyone gets a role only they may see. Wolves know each other; nobody else knows who they are. The village wins when every wolf is out, the wolves when they are as many as the others.',
        'At night everyone picks a player on their phone at the same time, even those who are out. Wolves attack, the seer checks, the guard protects; then the witch decides about her potions. Everyone else names a suspect.',
        'By day people speak in turn, then all vote at once. Most votes means out. Tied players speak again before one more vote; a second tie sends nobody out.',
        'Players lost on the first night or voted out get last words. The hunter may shoot someone when taken out, but not when poisoned.',
        'At 4 and 6 players nobody dies on the first night. At 5 there is a witch, with poison only, or a guard. From 6 there is always a witch, from 7 a hunter, at 10 also a guard.',
      ],
    },
  },
  {
    id: 'texas',
    title: { zh: '皇家德州：丝绒牌桌', en: "Royal Hold'em: Velvet Stakes" },
    subtitle: {
      zh: '无限注德州，多人全下边池自动算清，手机实时提示牌型',
      en: 'No-limit Hold’em with exact side pots and your best hand shown live on the phone',
    },
    classicTag: { zh: '德州扑克', en: "Texas Hold'em" },
    minPlayers: 2,
    maxPlayers: 10,
    bestPlayers: [4, 8],
    durationMins: [15, 45],
    coverImage: '/images/cover-texas.webp',
    stageImage: '/images/stage-texas.webp',
    backdropVideo: '/videos/stage-texas.mp4',
    bgmTrack: '/audio/bgm/lobby.mp3',
    accentColor: '#10B981',
    quickRules: {
      zh: [
        '每人两张底牌，只有自己能看。桌上翻开五张公共牌，从这七张里挑最好的五张比大小，手机会告诉你现在是什么牌。',
        '一手牌下注四轮：看完底牌、翻三张后、第四张后、第五张后。没人下注可以免费过牌，有人下注就跟注、加注或弃牌。',
        '全下以后不用再决定。所有人都没得选时，底牌翻开，公共牌慢慢发完。筹码少的人只能赢自己跟得起的那部分。',
        '每隔几手盲注就涨。打满选好的手数就结算，按输赢排名，输得一样多时撑得久的在前。也可以选打到只剩一人，按出局先后排名。',
        '筹码输光会问你要不要再买一份，买入的钱算进输赢。最后一手之前都可以买；打到只剩一人时，只有前 10 手可以。',
        '超时会替你过牌，要花钱就弃牌，之后每次只有 6 秒，点一下手机就恢复。',
      ],
      en: [
        'You get two cards only you can see. Five more are turned up on the table. The best five of those seven count, and your phone tells you what you have.',
        'There are four rounds of betting: on your two cards, after three on the table, after the fourth and after the fifth. With no bet you may check for free; facing a bet you call, raise or fold.',
        'After going all-in you have nothing more to decide. Once nobody can bet any more, all hands are turned up and the board is dealt slowly. A short stack can only win what it could match.',
        'The blinds go up every few hands. The session ends after the chosen number of hands, and places go by chips won or lost; if equal, whoever lasted longer is ahead. Or play until one player is left, and places go by who lasted longest.',
        'If you run out of chips you are asked whether to buy in again, and that counts against you. This is possible until the last hand, or only in the first 10 hands when playing until one is left.',
        'If your time runs out you check, or fold if it would cost chips. After that you get 6 seconds per turn until you tap your phone.',
      ],
    },
  },
  {
    id: 'monopoly',
    title: { zh: '星耀大亨：财阀帝国', en: 'Metropolis Tycoon' },
    subtitle: {
      zh: '快节奏大富翁，没人买的地全员抢拍，盖楼收租争当首富',
      en: 'Party-paced property trading: roll, bid against everyone, build, and become the tycoon',
    },
    classicTag: { zh: '大富翁', en: 'Property trading' },
    minPlayers: 2,
    maxPlayers: 10,
    bestPlayers: [3, 8],
    durationMins: [20, 35],
    coverImage: '/images/cover-monopoly.webp',
    stageImage: '/images/stage-monopoly.webp',
    backdropVideo: '/videos/stage-monopoly.mp4',
    bgmTrack: '/audio/bgm/party.mp3',
    accentColor: '#F59E0B',
    quickRules: {
      zh: [
        '轮到你就掷骰子往前走。经过起点领 ¥1,500，掷出双数再走一次，连续三次双数进拘留所。',
        '停在没人要的地上可以按原价买。不买或买不起就全桌拍卖，半价起拍。两轮之间再拍卖一块空地。',
        '停在别人的地上要付租金。同色两块都归一个人，租金翻倍；楼盖得越高租金越高，最多三层。',
        '轮到你、掷骰子之前，可以做一件事：在自己的一条街上盖一层，或者出价向别人买一处地产。',
        '钱不够付时，自己挑楼层或地产按半价卖给银行。全卖了还不够，就破产出局，这一局没有分。',
        '走完最后一轮，现金加地产和楼的原价最多的人赢。超时会替你走，之后每步只有 6 秒，点一下手机就恢复。',
      ],
      en: [
        'On your turn, roll and move. Passing Start pays ¥1,500. Doubles give you another go, but three in a row send you to jail.',
        'Land on a free property and you may buy it at its price. If you do not or cannot, everyone may bid, starting at half price. Between rounds one more free property is auctioned.',
        'Land on somebody’s property and you pay rent. Owning both streets of a colour doubles it, and every floor raises it, up to three.',
        'Before you roll you may do one thing: build one floor on a street of yours, or make an offer for someone else’s property.',
        'If you cannot pay, choose floors or properties to sell to the bank at half price. If even that is not enough, you are bankrupt, out, and score nothing.',
        'After the last round, the most cash plus property and floors at full price wins. If your time runs out the game moves for you, and your turns are 6 seconds until you tap your phone.',
      ],
    },
  },
  {
    id: 'sketch',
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
  },
  {
    id: 'undercover',
    title: { zh: '假面卧底：谍影晚宴', en: 'Masquerade Undercover' },
    subtitle: {
      zh: '大家的词都一样，只有卧底的差一点点',
      en: 'Everyone has the same word, except someone',
    },
    classicTag: { zh: '谁是卧底', en: 'Undercover' },
    minPlayers: 3,
    maxPlayers: 10,
    bestPlayers: [5, 9],
    durationMins: [8, 25],
    coverImage: '/images/cover-undercover.webp',
    stageImage: '/images/stage-undercover.webp',
    backdropVideo: '/videos/stage-undercover.mp4',
    bgmTrack: '/audio/bgm/party.mp3',
    accentColor: '#A855F7',
    quickRules: {
      zh: [
        '平民拿到同一个词，卧底的词很接近，但不一样。没人知道自己是不是卧底，白板则没有词。',
        '轮流说一句描述自己的词，不能说出这个词。可以打字，也可以直接说。',
        '讨论后投票，得票最多的人出局并公开身份。不投算弃票。',
        '平票时，平票的人各补一句，由其他人重投；再平就没人出局。',
        '卧底全部出局，平民赢。卧底人数追平平民，或撑过最后一轮，卧底赢。',
        '白板出局，或卧底全部出局时，白板可以猜一次平民的词，猜中就独自获胜。',
      ],
      en: [
        'Civilians share one word. An Undercover has a similar one. Nobody is told if they are Undercover. A Blank has no word.',
        'Take turns saying one thing about your word, without saying the word. Type it or say it out loud.',
        'Talk it over, then vote. Whoever gets the most votes is out and shows their role. No vote counts as abstaining.',
        'After a tie, the tied players add one more clue and the others vote again. Another tie, and nobody leaves.',
        'Civilians win when every Undercover is out. Undercovers win when as many of them as civilians are left, or when one survives the last round.',
        'When voted out, or when every Undercover is out, the Blank gets one guess at the civilians’ word. Right, and the Blank wins alone.',
      ],
    },
  },
  {
    id: 'liarsdice',
    title: { zh: '红绒骰局：大话骰', en: 'Velvet Liar’s Dice' },
    subtitle: {
      zh: '摇骰、吹牛、开！输光骰子就出局',
      en: 'Shake, bluff, call. Lose your dice and you are out.',
    },
    classicTag: { zh: '大话骰', en: 'Liar’s Dice' },
    minPlayers: 2,
    maxPlayers: 10,
    bestPlayers: [3, 8],
    durationMins: [5, 15],
    coverImage: '/images/cover-liarsdice.webp',
    stageImage: '/images/stage-liarsdice.webp',
    bgmTrack: '/audio/bgm/lobby.mp3',
    accentColor: '#F43F5E',
    quickRules: {
      zh: [
        '每人一个骰盅，摇好只看自己的。2–4 人各 5 颗骰子，5–6 人各 4 颗，7–10 人各 3 颗，也可以自己选。',
        '轮流叫数，比如「6 个 4」：全场至少有 6 个 4。每次都要叫得更大：个数更多，或者个数一样、点数更大。第一次叫有最少个数，屏幕上会写。',
        '1 点万能，可以当任何点数；这一轮有人叫了 1，1 就不再万能。',
        '不信就「开」，掀盅一起数。叫多了，叫的人丢骰子；没叫多，开的人丢。输家先叫下一轮，出局了就由下一位先叫。',
        '每次丢 1 颗；满 5 人开局时，差 2 个或更多丢 2 颗。从第 10 轮起（满 8 人是第 5 轮），输一次就出局。',
        '骰子丢光就出局，最后剩下的人赢。超时会替你叫最小的数；如果那样太悬，就替你开。',
      ],
      en: [
        'Everyone shakes a cup and looks only at their own dice: 5 each for 2–4 players, 4 for 5–6, 3 for 7–10, or as many as you choose.',
        'Take turns bidding, for example “six fours”: at least 6 fours on the whole table. Every bid must be higher: more dice, or as many of a higher face. The screen shows the lowest first bid.',
        'Ones are wild and count as any face. Once somebody bids ones, they stop being wild for that round.',
        'Don’t believe it? Call, and all cups are lifted. Too high: the bidder loses dice. Otherwise the caller does. The loser starts the next round, or the next player if the loser is out.',
        'You lose 1 die each time, or 2 if the bid was off by 2 or more and 5 or more people started. From round 10 (round 5 if 8 or more started) losing once puts you out.',
        'No dice left and you are out. The last one with dice wins. If your time runs out, the lowest bid is made for you, or a call if that bid is too unlikely.',
      ],
    },
  },
  {
    id: 'codewords',
    title: { zh: '双城密令', en: 'Cipher Courts' },
    subtitle: {
      zh: '两队对抗，队长用一个词让队友找对暗号',
      en: 'Two teams, one-word clues, twenty-five secrets on the table',
    },
    classicTag: { zh: '队长给提示', en: 'Team word clues' },
    minPlayers: 4,
    maxPlayers: 10,
    bestPlayers: [4, 8],
    durationMins: [10, 20],
    coverImage: '/images/cover-codewords.webp',
    stageImage: '/images/stage-codewords.webp',
    bgmTrack: '/audio/bgm/suspense.mp3',
    accentColor: '#3B82F6',
    quickRules: {
      zh: [
        '分成绯红、湛蓝两队，各有一名队长。只有队长知道 25 张词卡各属于谁。',
        '轮到你们时，队长给一个词和一个数字，例如「海洋 3」：有 3 张卡跟海洋有关。桌上还没翻的词，里面的字都不能用。',
        '队友点卡片来商量，多数人指着同一张就能翻。不到多数的话，等 5 秒没人指别的，也能翻。',
        '翻到自己的卡可以继续，最多比数字多翻一张，也可以见好就收。翻到路人或对方的卡，或者时间到了，就换对方。',
        '先找齐自己所有卡的队获胜，对方帮你翻开的也算。翻到刺客，立刻输。赢的队每人加 2 分。',
      ],
      en: [
        'Ruby against Sapphire. Only the two captains know who owns each of the 25 words.',
        'On your turn, the captain gives one word and a number: “ocean, 3” means three cards relate to ocean. Words still open on the table are off limits, and so are parts of them.',
        'Teammates tap cards to discuss. Once most of you point at the same card, you can turn it. With fewer, wait 5 seconds: if nobody points elsewhere, you can turn it too.',
        'Your own card: keep going, up to one card more than the number, or stop while it is good. A bystander, a rival card or the clock ends your turn.',
        'The first team with all its cards found wins, even if the rivals turned the last one. Turn the assassin and you lose at once. Everyone on the winning team gets 2 points.',
      ],
    },
  },
  {
    id: 'oneword',
    title: { zh: '一字灵犀', en: 'One Word Apart' },
    subtitle: {
      zh: '全员合作猜词，提示撞车就作废',
      en: 'Everyone on one team. Matching clues cancel out.',
    },
    classicTag: { zh: '合作猜词', en: 'Co-op word guessing' },
    minPlayers: 3,
    maxPlayers: 10,
    bestPlayers: [4, 8],
    durationMins: [15, 25],
    coverImage: '/images/cover-oneword.webp',
    stageImage: '/images/stage-oneword.webp',
    bgmTrack: '/audio/bgm/party.mp3',
    accentColor: '#14B8A6',
    quickRules: {
      zh: [
        '每轮一个人猜，其他人的手机上都有谜底，别让猜的人看到。',
        '写的人各写一个词当提示，不能用谜底里的字。三个人玩时每人写两个。',
        '写得一样的提示全部作废。意思相同的，写的人过半数同意也作废。一条都不剩，这轮就跳过。',
        '猜的人看剩下的提示，只猜一次，也可以跳过。答案差一点点，写的人过半数同意就算对。',
        '猜对加 1 分，猜错扣 1 分（最低 0 分），跳过不加不扣。全队同一个分数。',
      ],
      en: [
        'One player guesses each round. Everyone else has the answer on their phone, so keep it hidden.',
        'Each writer gives one clue word that is no part of the answer. With three players, write two each.',
        'Identical clues are all cancelled. So are clues that mean the same, if most writers agree. No clue left: the round is skipped.',
        'The guesser sees what is left and gets one guess, or passes. A near miss counts if most writers agree.',
        'Right: plus 1. Wrong: minus 1, never below 0. Passing costs nothing. The whole table shares one score.',
      ],
    },
  },
  {
    id: 'guandan',
    title: { zh: '掼蛋：四方牌局', en: 'Guandan' },
    subtitle: {
      zh: '正好四人，两两搭档，两副牌打到 A',
      en: 'Exactly four players, two partnerships, two decks',
    },
    classicTag: { zh: '掼蛋', en: 'Guandan' },
    minPlayers: 4,
    maxPlayers: 4,
    bestPlayers: [4, 4],
    durationMins: [15, 90],
    coverImage: '/images/cover-guandan.webp',
    stageImage: '/images/stage-guandan.webp',
    bgmTrack: '/audio/bgm/lobby.mp3',
    accentColor: '#22C55E',
    quickRules: {
      zh: [
        '对家是搭档，每人 27 张，先出完的赢。轮流用同样的牌型压过桌上最大的牌，或者不出。没人再压，最大的那位重新出；他要是已经出完，就由他的对家出。',
        '牌型：单张、对子、三张、三带二、五张顺子、三连对、钢板（两个相连的三张）。四张以上同点数是炸弹，压一切：张数多的大，同花顺大过五张、小过六张，四王最大。',
        '每副打上一副赢家的级：这个点数的牌大过 A、小过王。其中的红桃是万能牌，能当王以外的任何牌。',
        '头游的一方升级：对家二游升 3 级，三游升 2 级，末游升 1 级。',
        '下一副，末游把最大的牌（万能牌除外）进贡给头游，头游还一张 10 或更小的。一方两人都没出完，就都要进贡。两张大王在进贡的人手里，就不用进贡。',
        '要赢下整场，得在自己打 A 的那一副拿头游，而且对家不是末游；三次没成就退回起点。只打一副时，头游的一方直接赢。',
      ],
      en: [
        'You partner with the player opposite. Everyone holds 27 cards; the first to play them all wins. Beat the highest play with the same kind of combination, or pass. When nobody beats it, that player leads again, or the partner if that player is out.',
        'Single, pair, triple, full house, straight of five, tube (three pairs in a row), plate (two triples in a row). Four or more of a rank are a bomb and beat everything: more cards win, a straight flush sits between five and six cards, and the four jokers are highest.',
        'Each deal is played at the level of the last winners: cards of that rank beat an ace but not a joker. The heart of that rank is wild and stands for anything but a joker.',
        'The side that finishes first climbs: three levels if the partner is second, two if third, one if last.',
        'Next deal, the last player gives the highest card (never the wild one) to the first and gets back a 10 or lower. If neither partner finished, both give. If those who should give hold both red jokers, nobody does.',
        'To win the match, come first in a deal at your own ace, with your partner not last; after three failures you go back to the start. In a one-deal match the side that finishes first simply wins.',
      ],
    },
  },
];

export interface AvatarMeta {
  id: string;
  image: string;
  label: LocalizedText;
}

const avatar = (id: string, zh: string, en: string): AvatarMeta => ({
  id,
  image: `/images/avatars/${id}.webp`,
  label: { zh, en },
});

/** More than twice as many as there are seats. Each has its own background colour. */
export const AVATARS: AvatarMeta[] = [
  avatar('fox', '狐狸', 'Fox'),
  avatar('cat', '黑猫', 'Black cat'),
  avatar('owl', '猫头鹰', 'Owl'),
  avatar('panda', '熊猫', 'Panda'),
  avatar('rabbit', '兔子', 'Rabbit'),
  avatar('tiger', '老虎', 'Tiger'),
  avatar('frog', '青蛙', 'Frog'),
  avatar('penguin', '企鹅', 'Penguin'),
  avatar('bear', '熊', 'Bear'),
  avatar('pig', '小猪', 'Pig'),
  avatar('octopus', '章鱼', 'Octopus'),
  avatar('wolf', '狼', 'Wolf'),
  avatar('crocodile', '鳄鱼', 'Crocodile'),
  avatar('hedgehog', '刺猬', 'Hedgehog'),
  avatar('whale', '鲸鱼', 'Whale'),
  avatar('dog', '柴犬', 'Shiba'),
  avatar('lion', '狮子', 'Lion'),
  avatar('goose', '大鹅', 'Goose'),
  avatar('shark', '鲨鱼', 'Shark'),
  avatar('bee', '蜜蜂', 'Bee'),
  avatar('dragon', '龙', 'Dragon'),
  avatar('ghost', '幽灵', 'Ghost'),
  avatar('alien', '外星人', 'Alien'),
  avatar('cactus', '仙人掌', 'Cactus'),
];

export const REACTION_EMOJIS = ['😂', '🔥', '😱', '🤔', '👏', '💀', '🎭', '💰'];

export const BOT_NAMES: LocalizedText[] = [
  { zh: '伯爵 AI', en: 'Earl Bot' },
  { zh: '公爵夫人 AI', en: 'Duchess Bot' },
  { zh: '黑桃K AI', en: 'King Spades' },
  { zh: '月光女巫 AI', en: 'Luna Bot' },
  { zh: '大亨先生 AI', en: 'Baron Bot' },
  { zh: '达芬奇 AI', en: 'Vinci Bot' },
  { zh: '夜莺 AI', en: 'Vesper Bot' },
  { zh: '金库管家 AI', en: 'Sterling Bot' },
  { zh: '怪盗 AI', en: 'Lupin Bot' },
];

export function getGameCatalogEntry(id: GameId): GameCatalogEntry {
  return GAME_CATALOG.find((g) => g.id === id) ?? GAME_CATALOG[0];
}

export function playerRange({ minPlayers, maxPlayers }: GameCatalogEntry): string {
  return minPlayers === maxPlayers ? String(minPlayers) : `${minPlayers}–${maxPlayers}`;
}

/** Whether a game can be played with `count` people, and whether it is at its best then. */
export function fitFor(game: GameCatalogEntry, count: number): 'best' | 'ok' | 'no' {
  if (count < game.minPlayers || count > game.maxPlayers) return 'no';
  return count >= game.bestPlayers[0] && count <= game.bestPlayers[1] ? 'best' : 'ok';
}
