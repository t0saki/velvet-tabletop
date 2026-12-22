export type VoiceRolePreset =
  | 'zh_judge_suspense'
  | 'zh_judge_solemn'
  | 'zh_dealer_female'
  | 'zh_host_female'
  | 'en_judge_werewolf'
  | 'en_judge_avalon'
  | 'en_dealer_male'
  | 'en_host_female';

export interface VoiceClipDefinition {
  key: string;
  zhText: string;
  enText: string;
  zhRole: VoiceRolePreset;
  enRole: VoiceRolePreset;
}

export const VOICE_CLIP_CATALOG: VoiceClipDefinition[] = [
  // Lobby
  {
    key: 'welcome_stage',
    zhText: '欢迎来到天鹅绒桌游盒，请各位玩家手机扫码入座，准备开启今晚的狂欢之夜。',
    enText: 'Welcome to Velvet Tabletop. Scan the QR code on your phone to take a seat and begin tonight’s party.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'game_starting',
    zhText: '全员就位，好戏正式开场！请按住卡片，看清自己的词。',
    enText: 'All seats are ready. Let the games begin! Hold your card to read your secret word.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },

  // Avalon (Crown & Chalice)
  {
    key: 'night_vision',
    zhText: '圆桌暗影已降临，请各位骑士按住查看自己的秘密身份与阵营视野。',
    enText: 'Shadows fall across the Round Table. Hold to peek at your secret role and night vision.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'team_vote',
    zhText: '队长已钦点出征名单，全体骑士请公开表决：赞成还是反对？',
    enText: 'The leader has nominated the expedition. All knights, cast your public vote now!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'quest_start',
    zhText: '队伍获准出征！请出征成员暗中抉择：守护圣杯，还是暗中破坏？',
    enText: 'The expedition departs! Chosen members, secretly choose success or sabotage.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'quest_success',
    zhText: '圣杯闪耀光芒，本轮任务顺利达成！',
    enText: 'The Chalice shines bright. This quest has succeeded!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'quest_fail',
    zhText: '阴影笼罩了任务，队伍中混入了背叛者，任务宣告失败！',
    enText: 'Betrayal strikes in the dark. This quest has failed!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'assassin_phase',
    zhText: '正义阵营已达成三次胜利！但刺客仍在暗处窥伺，请刺客指认先知梅林！',
    enText: 'Three quests succeeded, yet the Assassin lurks in the shadows. Name Merlin to steal victory!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'lady_phase',
    zhText: '湖中仙女现身。请持有她的人选一位玩家，看看他是好人还是坏人。',
    enText: 'The Lady of the Lake appears. Whoever holds her, choose one player and learn which side they serve.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'good_wins',
    zhText: '圆桌黎明降临，圣杯重归荣耀，正义阵营获得最终胜利！',
    enText: 'Dawn breaks over Camelot. The Chalice is safe, and the Loyalists claim victory!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'evil_wins',
    zhText: '暗影吞噬了王座，潜伏的邪恶势力赢得了这场博弈！',
    enText: 'Shadows claim the throne. The forces of Evil seize ultimate victory!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },

  // Werewolf (Moonlit Coven)
  {
    key: 'wolf_night',
    zhText: '夜幕降临古堡。请各位拿起手机，每个人都要悄悄选定一个人。',
    enText: 'Night falls over the manor. Everyone, pick up your phone and quietly choose one player.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'wolf_night_witch',
    zhText: '女巫，请决定要不要用药。其他人，请再选一次怀疑的人。',
    enText: 'Witch, decide whether to use a potion. Everyone else, name a suspect once more.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'dawn_peace',
    zhText: '天亮了。昨晚是个平安夜，古堡里无人倒下。',
    enText: 'Dawn breaks. Last night was peaceful—no one perished in the manor.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'dawn_death',
    zhText: '天亮了，钟声敲响。昨晚有人倒在了月影之下。',
    enText: 'Dawn breaks as the bell tolls. Tragedy struck in the night.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'hunter_shot',
    zhText: '猎人倒下前举起了银弹猎枪！请选择是否带走场上的一名玩家。',
    enText: 'The fallen Hunter raises a silver rifle! Choose a final target to take down with you.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'day_speech',
    zhText: '现在进入白天轮流发言阶段，请按顺序陈述你的线索与怀疑。',
    enText: 'Daytime discussion begins. Share your clues and suspicions in seat order.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'vote_exile',
    zhText: '发言结束！请全员同时投票，选出你认为最可疑的放逐目标。',
    enText: 'Discussion is over! Cast your votes simultaneously to exile the prime suspect.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'villagers_win',
    zhText: '狼影散尽，古堡重获光明！好人阵营赢得本局胜利！',
    enText: 'The coven is vanquished and light returns to the manor. Villagers win!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'wolves_win',
    zhText: '血月当空，暗夜狼群彻底掌控了古堡！狼人阵营获胜！',
    enText: 'Under the blood moon, the pack claims the manor. Werewolves win!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },

  // Texas Hold'em (Royal Hold'em)
  {
    key: 'new_hand',
    zhText: '新一手牌开始，盲注已下，各位请看底牌。',
    enText: 'New hand dealt. Blinds are posted—check your hole cards.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'flop',
    zhText: '翻牌圈，三张公共牌已发出，请行动。',
    enText: 'Here comes the flop. Three community cards are on the felt.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'turn',
    zhText: '转牌发出，局势逐渐明朗。',
    enText: 'Fourth street—here is the turn card.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'river',
    zhText: '河牌揭晓，最后的决胜时刻到了。',
    enText: 'Final card on the river. Make your decisive move.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'all_in',
    zhText: '全下！桌上的筹码已经推入底池中心！',
    enText: 'All in! The chips are pushed into the center pot!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'showdown',
    zhText: '亮牌比大小！让我们揭晓谁才是本手牌的真正赢家。',
    enText: 'Showdown! Reveal your hands to claim the pot.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_runout',
    zhText: '全下对决！底牌都翻开，看公共牌怎么说。',
    enText: 'All-in and called. The cards are up; the board decides.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_blinds_up',
    zhText: '盲注上涨，新一手牌开始。',
    enText: 'Blinds go up. New hand.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_last_hand',
    zhText: '最后一手牌，祝各位好运。',
    enText: 'This is the last hand. Good luck, everyone.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_end',
    zhText: '牌局落幕，来看看谁是今天的赢家。',
    enText: 'The session is over. Let’s see who came out on top.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },

  // Monopoly (Metropolis Tycoon)
  {
    key: 'tycoon_open',
    zhText: '大都市今日开盘！掷骰、买地、盖楼，看谁能登上首富宝座！',
    enText: 'The metropolis is open for business! Roll, buy, build, and claim the tycoon’s throne!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'auction_open',
    zhText: '全场拍卖开始！看中这块地的，拿起手机出价！',
    enText: 'The auction is open! If you want this property, bid on your phone!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'bankrupt',
    zhText: '资金链断裂，一位财阀黯然破产退场！',
    enText: 'Financial collapse! A tycoon has declared bankruptcy!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'tycoon_winner',
    zhText: '钟声敲响，帝国资产结算完成！恭喜新任大都市首富诞生！',
    enText: 'Final bell! Net worth tallied—hail the new Metropolis Tycoon!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },

  // Sketch Relay & Masquerade Undercover
  {
    key: 'start_drawing',
    zhText: '灵感来袭！请在倒计时结束前，用你的灵魂画技画出屏幕上的题目！',
    enText: 'Grab your brush! Sketch the prompt before the timer runs out!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'start_guessing',
    zhText: '画作传递完毕！快来看看上家的灵魂画作，猜出它到底画了什么！',
    enText: 'Sketch passed! Inspect the artwork and guess what on earth it represents!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'exhibition_reveal',
    zhText: '最爆笑的时刻到了！欢迎来到灵魂画展最终复盘大赏！',
    enText: 'The moment we all waited for! Welcome to the Grand Sketch Exhibition Finale!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'sketch_start',
    zhText: '每人先写一句话，越有画面越好。没想法就选一张题卡。',
    enText: 'Everyone, write one sentence that is fun to draw. No idea? Pick a card.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'sketch_vote',
    zhText: '画册都看完了。拿起手机，选出最好笑的画册，和你最喜欢的一幅画。',
    enText: 'That was the last album. On your phone, choose the funniest album and your favourite drawing.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_vote',
    zhText: '描述完毕！谁在浑水摸鱼？请投票指认你心中的卧底或白板！',
    enText: 'Clues are in! Who is faking it? Vote to unmask the Undercover!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_discuss',
    zhText: '都说完了。谁的话最可疑？大家聊一聊。',
    enText: 'Everyone has spoken. Whose clue sounded wrong? Talk it over.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_pk',
    zhText: '平票！请平票的几位各补一句，其他人重新投票。',
    enText: 'It is a tie! The tied players each add one clue, then the others vote again.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_guess',
    zhText: '白板还有一次机会：猜中平民的词，就独自获胜。',
    enText: 'The Blank gets one chance: name the civilians’ word and win alone.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'blank_wins',
    zhText: '猜对了！白板独自赢下这一局！',
    enText: 'That is the word! The Blank wins alone!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'civilians_win',
    zhText: '火眼金睛！所有潜伏卧底已被识破，平民阵营大获全胜！',
    enText: 'Sharp eyes! Every infiltrator has been unmasked—Civilians win!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_wins',
    zhText: '完美伪装！卧底成功潜伏至终局，夺得假面晚宴的胜利！',
    enText: 'Masterful deception! The Undercover team outlasted the salon and claims victory!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },

  // Liar's Dice
  {
    key: 'dice_start',
    zhText: '骰盅就位。各位摇好骰子，只看自己的，别让旁边的人瞧见。',
    enText: 'Cups on the table. Shake your dice, look at your own, and keep them hidden from your neighbours.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'dice_call',
    zhText: '开！掀起骰盅，一起来数。',
    enText: 'That is a call! Lift the cups, and let us count.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'dice_winner',
    zhText: '尘埃落定！桌上只剩一位还有骰子，恭喜骰王诞生！',
    enText: 'The dust settles! Only one player still has dice. Hail the king of dice!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },

  // Codewords (Cipher Courts)
  {
    key: 'codewords_teams',
    zhText: '双城对峙，绯红对湛蓝！先看看自己为哪一队效力，准备好了就点一下。',
    enText: 'Two rival courts, Ruby against Sapphire! See which side you serve, and tap when you are ready.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'codewords_assassin',
    zhText: '糟糕，碰上了刺客！',
    enText: 'Oh no. You have found the Assassin!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'codewords_ruby_wins',
    zhText: '密令之战落幕，绯红队夺得胜利！',
    enText: 'The battle of ciphers is over. Ruby claims victory!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'codewords_sapphire_wins',
    zhText: '密令之战落幕，湛蓝队夺得胜利！',
    enText: 'The battle of ciphers is over. Sapphire claims victory!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },

  // Guandan
  {
    key: 'guandan_start',
    zhText: '对面坐的就是你的搭档。理好手牌，先出完的赢。',
    enText: 'The player across the table is your partner. Sort your cards, and be the first to play them all.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_double',
    zhText: '头游二游都是自己人，双下！',
    enText: 'First and second for the same side. A double win!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_ace',
    zhText: '这一副打 A。拿下头游，搭档不垫底，就赢下整场。',
    enText: 'This deal is played at the ace. Come first, keep your partner off last place, and the match is yours.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_red_wins',
    zhText: '牌局落定，红方拿下整场，恭喜！',
    enText: 'The match is decided. Red takes it all. Congratulations!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_blue_wins',
    zhText: '牌局落定，蓝方拿下整场，恭喜！',
    enText: 'The match is decided. Blue takes it all. Congratulations!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },

  // One Word Apart
  {
    key: 'oneword_start',
    zhText: '猜词的人别看大家的手机。其他人，写下你的提示。',
    enText: 'Guesser, keep your eyes off the other phones. Everyone else, write your clue.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'oneword_clues',
    zhText: '提示揭晓！',
    enText: 'The clues are revealed!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'oneword_correct',
    zhText: '心有灵犀，猜对了！',
    enText: 'Perfectly in tune. That is correct!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'oneword_wrong',
    zhText: '可惜，不对。',
    enText: 'Sorry, that is not it.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];

export type VoiceClipKey = (typeof VOICE_CLIP_CATALOG)[number]['key'];
