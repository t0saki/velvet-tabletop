import type { DialScaleRow } from './dialScales.js';

/** School and office, internet and games, anime and films, travel and nature. */
export const WORLD_SCALES: DialScaleRow[] = [
  // --------------------------------------------------------- school and office
  ['subject', ['轻松的课', '要命的课'], ['An easy class', 'A brutal class'], [
    [3, '自习', 'study hall'], [18, '音乐', 'music'], [34, '美术史', 'art history'], [50, '地理', 'geography'],
    [66, '英语听力', 'a foreign language'], [82, '有机化学', 'organic chemistry'], [97, '高等数学', 'advanced maths'],
  ]],
  ['late-excuse', ['迟到的烂理由', '迟到的好理由'], ['Bad excuse for being late', 'Good excuse for being late'], [
    [3, '忘了今天星期几', 'forgot what day it is'], [18, '闹钟没响', 'the alarm did not ring'], [34, '挑衣服', 'could not choose an outfit'], [50, '堵车', 'traffic'],
    [66, '地铁坏了', 'the metro broke down'], [82, '送邻居去医院', 'took a neighbour to hospital'], [97, '救了一只猫', 'saved a cat from a fire'],
  ]],
  ['sick-day', ['必须硬撑上班', '马上请假'], ['Go to work anyway', 'Call in sick at once'], [
    [3, '打了个喷嚏', 'one sneeze'], [18, '没睡好', 'slept badly'], [34, '失恋', 'a broken heart'], [50, '感冒', 'a cold'],
    [66, '牙疼', 'toothache'], [82, '拉肚子', 'food poisoning'], [97, '骨折', 'a broken leg'],
  ]],
  ['dream-job', ['给多少钱都不干', '不给钱也想干'], ['Not for any money', 'I would do it for free'], [
    [3, '在高楼外面擦窗', 'washing skyscraper windows'], [17, '电话推销', 'telemarketing'], [34, '抄表员', 'reading gas meters'], [50, '会计', 'accounting'],
    [66, '开花店', 'running a flower shop'], [82, '试吃员', 'tasting chocolate'], [97, '熊猫饲养员', 'looking after pandas'],
  ]],
  ['meeting', ['纯属浪费时间', '每分钟都值'], ['A waste of time', 'Worth every minute'], [
    [3, '讨论下次几点开会', 'a meeting about meetings'], [18, '早会', 'the morning stand-up'], [34, '填表格', 'filling in forms'], [50, '团建', 'a team outing'],
    [66, '学新软件', 'learning new software'], [82, '学游泳', 'learning to swim'], [97, '陪家人', 'dinner with family'],
  ]],
  ['colleague', ['讨厌的同事', '神仙同事'], ['A nightmare colleague', 'A dream colleague'], [
    [3, '抢功劳的', 'takes credit for your work'], [18, '周末还发消息的', 'messages you at weekends'], [34, '键盘敲很响的', 'types very loudly'], [50, '从不说话的', 'never says a word'],
    [66, '爱讲笑话的', 'tells good jokes'], [82, '天天带零食的', 'brings snacks every day'], [97, '帮你背锅的', 'takes the blame for you'],
  ]],
  ['procrastinate', ['当天就做', '拖到最后一刻'], ['Done the same day', 'Left to the last minute'], [
    [3, '领红包', 'collecting a gift'], [18, '拆快递', 'opening a parcel'], [34, '回朋友消息', 'answering a friend'], [50, '交水电费', 'paying the bills'],
    [66, '剪头发', 'getting a haircut'], [82, '收拾行李', 'packing a suitcase'], [97, '写年终总结', 'the yearly report'],
  ]],
  ['boss', ['可以跟老板说', '不能让老板知道'], ['Fine to tell the boss', 'The boss must never know'], [
    [3, '项目做完了', 'the project is finished'], [18, '家里有事', 'a family matter'], [34, '想换椅子', 'I want a new chair'], [50, '最近有点累', 'I am a bit tired'],
    [66, '上班看小说', 'reading novels at my desk'], [82, '在面试别家', 'interviewing elsewhere'], [97, '偷偷起的外号', 'the nickname we gave them'],
  ]],
  ['group-work', ['一个人做更好', '一群人做更好'], ['Better alone', 'Better in a group'], [
    [3, '考试', 'an exam'], [18, '看小说', 'reading a novel'], [34, '跑步', 'jogging'], [50, '做饭', 'cooking'],
    [66, '搬家', 'moving house'], [82, '唱歌', 'karaoke'], [97, '拔河', 'tug of war'],
  ]],
  ['skill', ['一天学会', '学一辈子'], ['Learn it in a day', 'Takes a lifetime'], [
    [3, '系鞋带', 'tying a shoelace'], [17, '煮鸡蛋', 'boiling an egg'], [34, '骑自行车', 'riding a bike'], [50, '开车', 'driving'],
    [66, '弹吉他', 'the guitar'], [82, '小提琴', 'the violin'], [97, '跟父母沟通', 'talking to your parents'],
  ]],
  ['homework', ['抄一下没关系', '绝对不能抄'], ['Fine to copy', 'Never copy it'], [
    [3, '妈妈的菜谱', 'mum’s recipe'], [18, '朋友的旅游路线', 'a friend’s travel plan'], [34, '寒假作业', 'holiday homework'], [50, '好看的穿搭', 'someone’s outfit'],
    [66, '演讲稿', 'a speech'], [82, '毕业论文', 'a thesis'], [97, '别人的画', 'another artist’s painting'],
  ]],
  ['teacher', ['慈祥的老师', '可怕的老师'], ['A gentle teacher', 'A scary teacher'], [
    [3, '幼儿园阿姨', 'a kindergarten nurse'], [18, '发糖的老奶奶', 'an old lady with sweets'], [34, '熊猫功夫师父', 'a kung fu panda'], [50, '驾校教练', 'a driving instructor'],
    [66, '军训教官', 'a drill sergeant'], [82, '站在后门窗口的人', 'the face at the classroom window'], [97, '伏地魔', 'Lord Voldemort'],
  ]],
  ['office-item', ['办公室里很正常', '办公室里很奇怪'], ['Normal in an office', 'Strange in an office'], [
    [3, '打印机', 'a printer'], [18, '一盆绿萝', 'a potted plant'], [34, '拖鞋', 'slippers'], [50, '折叠床', 'a folding bed'],
    [66, '电饭煲', 'a rice cooker'], [82, '帐篷', 'a tent'], [97, '一匹马', 'a horse'],
  ]],
  // ------------------------------------------------------- internet and games
  ['group-chat', ['可以发群里', '发错群就完了'], ['Fine for the group chat', 'A disaster in the group chat'], [
    [3, '节日快乐', 'happy holidays'], [18, '猫的照片', 'a photo of the cat'], [34, '养生文章', 'a health tips article'], [50, '自拍', 'a selfie'],
    [66, '深夜的感慨', 'midnight poetry'], [82, '银行卡密码', 'your bank password'], [97, '吐槽群主的截图', 'a rant about someone in it'],
  ]],
  ['photo', ['秒删的照片', '设成壁纸的照片'], ['Delete it at once', 'Use it as wallpaper'], [
    [3, '误拍的地板', 'the floor, by accident'], [18, '闭眼的合照', 'a group shot with eyes shut'], [34, '停车位', 'where I parked'], [50, '昨天的午饭', 'yesterday’s lunch'],
    [66, '毕业照', 'graduation day'], [82, '雪山日出', 'sunrise over snowy peaks'], [97, '自家的狗', 'my own dog'],
  ]],
  ['trend', ['早就过时了', '现在正火'], ['Long out of fashion', 'Hot right now'], [
    [3, '传呼机', 'pagers'], [18, '非主流发型', 'frosted tips'], [34, '偷菜游戏', 'farming games online'], [50, '自拍杆', 'selfie sticks'],
    [66, '露营', 'glamping'], [82, '短视频', 'short videos'], [97, '跟 AI 聊天', 'chatting with AI'],
  ]],
  ['reply', ['晚点再回', '立刻就回'], ['Answer it later', 'Answer at once'], [
    [3, '推销短信', 'a sales text'], [18, '小学同学群', 'the old school group'], [34, '亲戚的养生链接', 'an aunt’s health link'], [50, '在吗', 'hey, are you there?'],
    [66, '老板的消息', 'a message from the boss'], [82, '外卖到楼下了', 'your food is downstairs'], [97, '发红包啦', 'free money here'],
  ]],
  ['app', ['可以卸载', '离不开的应用'], ['An app to delete', 'An app you cannot live without'], [
    [3, '手机自带的股票', 'the preinstalled stock ticker'], [18, '背单词', 'a vocabulary trainer'], [34, '健身打卡', 'a fitness tracker'], [50, '听歌软件', 'music'],
    [66, '打车', 'taxis'], [82, '地图', 'maps'], [97, '微信', 'messages'],
  ]],
  ['game-hard', ['手残也能玩', '高手才能玩'], ['Any beginner can play', 'Only for experts'], [
    [3, '石头剪刀布', 'rock paper scissors'], [18, '消消乐', 'match the sweets'], [34, '斗地主', 'rummy'], [50, '马里奥赛车', 'Mario Kart'],
    [66, '麻将', 'poker'], [82, '国际象棋', 'chess'], [97, '一命通关黑魂', 'Dark Souls without dying'],
  ]],
  ['game-rage', ['玩着解压', '玩着想砸手柄'], ['Relaxing to play', 'Makes you throw the controller'], [
    [3, '钓鱼小游戏', 'a fishing game'], [17, '模拟种田', 'a farming game'], [34, '俄罗斯方块', 'Tetris'], [50, '贪吃蛇', 'Snake'],
    [66, '赛车', 'a racing game'], [82, '排位赛队友掉线', 'a teammate leaving in ranked'], [97, '差一点打死的大魔王', 'a boss with one hit left'],
  ]],
  ['phone-battery', ['没电也无所谓', '没电就完蛋'], ['Fine without battery', 'Doomed without battery'], [
    [3, '电动牙刷', 'an electric toothbrush'], [18, '蓝牙音箱', 'a speaker'], [34, '电子书', 'an e-reader'], [50, '无线耳机', 'wireless earbuds'],
    [66, '遥控器', 'the remote control'], [82, '笔记本电脑', 'a laptop'], [97, '在外地用手机导航', 'a phone in a strange city'],
  ]],
  ['meme', ['冷笑话', '笑到肚子疼'], ['A groaner', 'Laugh until it hurts'], [
    [4, '企鹅和北极熊', 'a pun about penguins'], [18, '领导讲的段子', 'a joke by the boss'], [34, '谐音梗', 'wordplay'], [50, '猫摔下沙发', 'a cat falling off a sofa'],
    [66, '脱口秀', 'stand-up comedy'], [82, '上课憋笑', 'giggling in class'], [97, '朋友喝多了跳舞', 'a drunk friend dancing'],
  ]],
  ['online-buy', ['网上买就行', '必须去店里买'], ['Buy it online', 'Buy it in a shop'], [
    [3, '手机壳', 'a phone case'], [18, '书', 'books'], [34, 'T 恤', 'a T-shirt'], [50, '沙发', 'a sofa'],
    [66, '牛仔裤', 'jeans'], [82, '眼镜', 'glasses'], [97, '婚纱', 'a wedding dress'],
  ]],
  // ---------------------------------------------------------- anime and films
  ['hero-villain', ['好人', '坏人'], ['Hero', 'Villain'], [
    [3, '蜘蛛侠', 'Spider-Man'], [18, '哆啦A梦', 'Doraemon'], [34, '蝙蝠侠', 'Batman'], [50, '猫和老鼠里的汤姆', 'Tom from Tom and Jerry'],
    [66, '灰太狼', 'Loki'], [82, '伏地魔', 'Voldemort'], [97, '灭霸', 'Thanos'],
  ]],
  ['power', ['没用的超能力', '无敌的超能力'], ['A useless superpower', 'An unbeatable superpower'], [
    [3, '能让香蕉变黄', 'ripening bananas'], [18, '永远不打嗝', 'never getting hiccups'], [34, '跟植物聊天', 'talking to plants'], [50, '夜视', 'seeing in the dark'],
    [66, '隐身', 'being invisible'], [82, '瞬间移动', 'teleporting'], [97, '让时间停下来', 'stopping time'],
  ]],
  ['strong-character', ['战斗力为零', '毁天灭地'], ['No threat at all', 'Destroys worlds'], [
    [3, '海绵宝宝', 'SpongeBob'], [18, '野比大雄', 'Nobita'], [34, '皮卡丘', 'Pikachu'], [50, '名侦探柯南', 'Detective Conan'],
    [66, '蝙蝠侠', 'Batman'], [82, '鸣人', 'Naruto'], [97, '孙悟空', 'Goku'],
  ]],
  ['film-cry', ['看不哭', '哭到停不下来'], ['Never makes you cry', 'Cry your eyes out'], [
    [3, '憨豆先生', 'Mr Bean'], [18, '速度与激情', 'a car chase film'], [34, '侏罗纪公园', 'Jurassic Park'], [50, '玩具总动员', 'Toy Story'],
    [66, '狮子王', 'The Lion King'], [82, '泰坦尼克号', 'Titanic'], [97, '忠犬八公', 'a dog waiting for its owner'],
  ]],
  ['rewatch', ['看一遍就够', '看十遍都不腻'], ['Once is enough', 'Never get tired of it'], [
    [3, '公司的宣传片', 'a company video'], [18, '恐怖片', 'a horror film'], [34, '悬疑片', 'a murder mystery'], [50, '灾难片', 'a disaster film'],
    [66, '哈利波特', 'Harry Potter'], [82, '老友记', 'Friends'], [97, '西游记', 'Home Alone at Christmas'],
  ]],
  ['world-live', ['不想住进去的世界', '想住进去的世界'], ['A world to stay out of', 'A world to move into'], [
    [3, '生化危机', 'a zombie apocalypse'], [18, '进击的巨人', 'Attack on Titan'], [34, '侏罗纪公园', 'Jurassic Park'], [50, '海贼王', 'One Piece'],
    [66, '霍格沃茨', 'Hogwarts'], [82, '宝可梦', 'the land of Pokémon'], [97, '哆啦A梦的口袋', 'Doraemon’s pocket'],
  ]],
  ['anime-age', ['给小孩看的', '给大人看的'], ['For children', 'For adults'], [
    [3, '小猪佩奇', 'Peppa Pig'], [18, '喜羊羊', 'Paw Patrol'], [34, '宝可梦', 'Pokémon'], [50, '灌篮高手', 'Slam Dunk'],
    [66, '千与千寻', 'Spirited Away'], [82, '死亡笔记', 'Death Note'], [97, '攻壳机动队', 'Ghost in the Shell'],
  ]],
  ['sidekick', ['带着是累赘', '带着就赢了'], ['A burden on the team', 'Wins it for the team'], [
    [3, '一条金鱼', 'a goldfish'], [18, '猪八戒', 'Donkey from Shrek'], [34, '野比大雄', 'Nobita'], [50, '皮卡丘', 'Pikachu'],
    [66, '福尔摩斯', 'Sherlock Holmes'], [82, '哆啦A梦', 'Doraemon'], [97, '灭霸的手套', 'the Infinity Gauntlet'],
  ]],
  ['song', ['安静的歌', '炸场的歌'], ['A quiet song', 'Brings the house down'], [
    [3, '摇篮曲', 'a lullaby'], [18, '钢琴独奏', 'a piano solo'], [34, '民谣', 'a folk ballad'], [50, '生日歌', 'Happy Birthday'],
    [66, '校园广播里的歌', 'a radio hit'], [82, '广场舞神曲', 'a disco classic'], [97, '摇滚', 'heavy metal'],
  ]],
  ['ending', ['烂尾', '神结局'], ['A terrible ending', 'A perfect ending'], [
    [3, '原来都是梦', 'it was all a dream'], [18, '主角突然车祸', 'the lead gets hit by a bus'], [34, '敬请期待下一季', 'to be continued'], [50, '众人大笑定格', 'everyone laughs, freeze frame'],
    [66, '有情人成眷属', 'they marry at last'], [82, '前面的伏笔全收了', 'every clue falls into place'], [97, '凶手竟是旁白', 'the narrator did it'],
  ]],
  ['karaoke', ['唱歌时没人敢点', '唱歌时必点'], ['Nobody dares to sing it', 'Karaoke classic'], [
    [3, '国外的歌剧', 'an opera aria'], [18, '超快的说唱', 'very fast rap'], [34, '儿歌', 'a nursery rhyme'], [50, '电影主题曲', 'a film theme'],
    [66, '英文老歌', 'an old love song'], [82, '海阔天空', 'Bohemian Rhapsody'], [97, '朋友', 'Dancing Queen'],
  ]],
  // -------------------------------------------------------- travel and nature
  ['near-far', ['近', '远'], ['Near', 'Far'], [
    [3, '自己的鼻子', 'your own nose'], [17, '楼下便利店', 'the shop downstairs'], [34, '隔壁城市', 'the next town'], [50, '首都', 'the capital'],
    [66, '日本', 'the other side of the ocean'], [82, '南极', 'the South Pole'], [97, '银河的另一头', 'the other end of the galaxy'],
  ]],
  ['small-big', ['小', '大'], ['Small', 'Big'], [
    [3, '细菌', 'a germ'], [18, '蚂蚁', 'an ant'], [34, '仓鼠', 'a hamster'], [50, '人', 'a person'],
    [66, '公交车', 'a bus'], [82, '埃菲尔铁塔', 'the Eiffel Tower'], [97, '太阳', 'the sun'],
  ]],
  ['trip', ['去一次就后悔', '还想再去'], ['Regret going', 'Want to go again'], [
    [3, '国庆节的长城', 'the Great Wall on a holiday'], [18, '全是购物点的旅行团', 'a shopping tour'], [34, '蜡像馆', 'a wax museum'], [50, '动物园', 'the zoo'],
    [66, '古镇', 'an old town'], [82, '迪士尼', 'Disneyland'], [97, '马尔代夫', 'the Maldives'],
  ]],
  ['travel-mate', ['糟糕的旅伴', '完美的旅伴'], ['An awful travel mate', 'A perfect travel mate'], [
    [3, '永远在抱怨的人', 'someone who always complains'], [18, '每天睡到中午的人', 'someone who sleeps till noon'], [34, '四岁的小孩', 'a toddler'], [50, '自己的爸妈', 'your parents'],
    [66, '话少的朋友', 'a quiet friend'], [82, '会拍照的朋友', 'a friend who takes good photos'], [97, '做好攻略还不催的人', 'plans it all and never rushes'],
  ]],
  ['suitcase', ['旅行不用带', '忘带就完了'], ['Leave it at home', 'Never travel without it'], [
    [3, '电饭煲', 'a rice cooker'], [18, '三本厚书', 'a stack of thick books'], [34, '高跟鞋', 'high heels'], [50, '雨伞', 'an umbrella'],
    [66, '感冒药', 'cold medicine'], [82, '充电器', 'a charger'], [97, '护照', 'a passport'],
  ]],
  ['animal-cute', ['不可爱', '可爱'], ['Not cute', 'Cute'], [
    [3, '蟑螂', 'a cockroach'], [18, '秃鹫', 'a vulture'], [34, '蛤蟆', 'a toad'], [50, '骆驼', 'a camel'],
    [66, '刺猬', 'a hedgehog'], [82, '企鹅', 'a penguin'], [97, '熊猫宝宝', 'a baby panda'],
  ]],
  ['pet', ['养不了', '最适合养'], ['Impossible as a pet', 'The ideal pet'], [
    [3, '鳄鱼', 'a crocodile'], [18, '猫头鹰', 'an owl'], [34, '猴子', 'a monkey'], [50, '蜥蜴', 'a lizard'],
    [66, '仓鼠', 'a hamster'], [82, '乌龟', 'a tortoise'], [97, '金毛', 'a golden retriever'],
  ]],
  ['animal-smart', ['笨', '聪明'], ['Stupid', 'Clever'], [
    [3, '海参', 'a sea cucumber'], [18, '鸵鸟', 'an ostrich'], [34, '哈士奇', 'a husky'], [50, '山羊', 'a goat'],
    [66, '猪', 'a pig'], [82, '乌鸦', 'a crow'], [97, '海豚', 'a dolphin'],
  ]],
  ['survive', ['荒岛上没用', '荒岛上救命'], ['Useless on a desert island', 'A lifesaver on a desert island'], [
    [3, '信用卡', 'a credit card'], [18, '吹风机', 'a hairdryer'], [34, '一副扑克牌', 'a pack of cards'], [50, '望远镜', 'binoculars'],
    [66, '鱼竿', 'a fishing rod'], [82, '打火机', 'a lighter'], [97, '一把刀', 'a knife'],
  ]],
  ['transport', ['坐着受罪', '坐着享受'], ['Painful to ride', 'A joy to ride'], [
    [3, '春运的站票', 'standing room on a full train'], [18, '晕船的小渔船', 'a small boat in a storm'], [34, '乡间的拖拉机', 'a tractor'], [50, '公交车', 'the city bus'],
    [66, '观光缆车', 'a cable car'], [82, '高铁靠窗', 'a window seat on a fast train'], [97, '头等舱', 'first class'],
  ]],
  ['sport-watch', ['看着无聊的运动', '看着过瘾的运动'], ['Dull to watch', 'Thrilling to watch'], [
    [3, '钓鱼', 'fishing'], [18, '高尔夫', 'golf'], [34, '马拉松', 'a marathon'], [50, '体操', 'gymnastics'],
    [66, '乒乓球', 'table tennis'], [82, '篮球', 'basketball'], [97, '世界杯决赛', 'the World Cup final'],
  ]],
  ['sport-tired', ['不累的运动', '累瘫的运动'], ['Barely a workout', 'Completely exhausting'], [
    [3, '下棋', 'chess'], [18, '飞盘', 'frisbee'], [34, '太极', 'tai chi'], [50, '羽毛球', 'badminton'],
    [66, '爬山', 'hiking uphill'], [82, '拳击', 'boxing'], [97, '铁人三项', 'an ironman race'],
  ]],
  ['place-busy', ['没什么人', '人挤人'], ['Deserted', 'Packed'], [
    [3, '沙漠中间', 'the middle of the Sahara'], [18, '凌晨的街道', 'a street before dawn'], [34, '工作日的博物馆', 'a museum on a weekday'], [50, '周末的公园', 'a park on Sunday'],
    [66, '午饭时的食堂', 'the canteen at noon'], [82, '黄金周的景点', 'a landmark in high season'], [97, '早高峰的地铁', 'the metro at rush hour'],
  ]],
  ['season', ['适合冬天', '适合夏天'], ['Best in winter', 'Best in summer'], [
    [3, '滑雪', 'skiing'], [17, '吃火锅', 'hot chocolate'], [34, '看书', 'reading'], [50, '看电影', 'the cinema'],
    [66, '骑车', 'cycling'], [82, '吃西瓜', 'eating watermelon'], [97, '去海边', 'going to the beach'],
  ]],
  ['past-future', ['过去', '未来'], ['Past', 'Future'], [
    [3, '恐龙', 'dinosaurs'], [18, '金字塔', 'the pyramids'], [34, '蒸汽火车', 'steam trains'], [50, '今天的午饭', 'today’s lunch'],
    [66, '无人驾驶', 'self-driving cars'], [82, '去火星旅游', 'holidays on Mars'], [97, '太阳熄灭', 'the sun going out'],
  ]],
  ['mystery', ['已经弄明白了', '至今是个谜'], ['Fully explained', 'Still a mystery'], [
    [3, '彩虹', 'rainbows'], [18, '打雷', 'thunder'], [34, '打哈欠会传染', 'why yawning is catching'], [50, '人为什么做梦', 'why we dream'],
    [66, '猫在想什么', 'what cats think'], [82, '百慕大三角', 'the Bermuda Triangle'], [97, '宇宙的尽头', 'the edge of the universe'],
  ]],
  ['true-myth', ['肯定是真的', '肯定是编的'], ['Definitely real', 'Definitely made up'], [
    [3, '地球是圆的', 'the Earth is round'], [18, '章鱼有三颗心', 'an octopus has three hearts'], [34, '曹操爱写诗', 'Vikings loved combs'], [50, '尼斯湖水怪', 'aliens somewhere out there'],
    [66, '吃鱼变聪明', 'fish makes you smart'], [82, '转发就有好运', 'share this for good luck'], [97, '圣诞老人', 'Santa Claus'],
  ]],
];
