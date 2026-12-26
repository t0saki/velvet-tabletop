import type { DialScaleRow } from './dialScales.js';

/** Friends and family, right and wrong, love, and questions nobody has ever asked. */
export const PEOPLE_SCALES: DialScaleRow[] = [
  // ---------------------------------------------------------- right and wrong
  ['forgive', ['可以原谅', '不可原谅'], ['Forgivable', 'Unforgivable'], [
    [3, '踩到我的脚', 'stepping on my foot'], [18, '忘了回消息', 'forgetting to reply'], [34, '吃了我的布丁', 'eating my pudding'], [50, '忘了我的生日', 'forgetting my birthday'],
    [66, '剧透大结局', 'spoiling the ending'], [82, '背后说坏话', 'talking behind my back'], [97, '伤害小动物', 'hurting an animal'],
  ]],
  ['lie', ['善意的谎言', '恶劣的谎言'], ['A white lie', 'A terrible lie'], [
    [3, '奶奶织的毛衣真好看', 'I love the sweater, grandma'], [18, '我马上到', 'I am nearly there'], [34, '我没看到消息', 'I did not see your message'], [50, '我已经写完作业了', 'I finished my homework'],
    [66, '简历写精通', 'fluent in French, on a CV'], [82, '我没有对象', 'I am single'], [97, '骗老人的养老钱', 'cheating a pensioner'],
  ]],
  ['polite', ['没礼貌', '有礼貌'], ['Rude', 'Polite'], [
    [3, '对服务员大喊', 'shouting at a waiter'], [18, '外放刷视频', 'loud videos on the train'], [34, '聊天时看手机', 'phone out while talking'], [50, '点点头', 'a nod'],
    [66, '说谢谢', 'saying thank you'], [82, '帮后面的人扶门', 'holding the door'], [97, '给老人让座', 'giving up your seat'],
  ]],
  ['crime', ['小毛病', '大罪过'], ['A small sin', 'A capital crime'], [
    [3, '抖腿', 'jiggling your leg'], [18, '打呼噜', 'snoring'], [34, '借书不还', 'keeping a borrowed book'], [50, '占着座位不来', 'saving seats for nobody'],
    [66, '电影院里打电话', 'phoning in the cinema'], [82, '往火锅里倒可乐', 'pouring cola into the soup'], [97, '偷别人的外卖', 'stealing someone’s food delivery'],
  ]],
  ['secret-keep', ['可以到处说', '打死也不说'], ['Tell everyone', 'Take it to the grave'], [
    [3, '哪家店打折', 'where the sale is'], [18, '新剪的头发', 'a new haircut'], [34, '工资多少', 'your salary'], [50, '你怕黑', 'you are afraid of the dark'],
    [66, '初中写的情诗', 'love poems from school'], [82, '朋友的暗恋对象', 'your friend’s crush'], [97, '偷偷弄坏的花瓶', 'who really broke the vase'],
  ]],
  ['selfish', ['自私', '大方'], ['Selfish', 'Generous'], [
    [3, '一人占两个车位', 'taking two parking spaces'], [18, '抢最后一块肉', 'grabbing the last piece'], [34, '假装没带钱包', 'forgetting your wallet again'], [50, '各付各的', 'splitting the bill'],
    [66, '分你半包薯片', 'sharing my crisps'], [82, '请全桌吃饭', 'treating the whole table'], [97, '匿名捐款', 'an anonymous donation'],
  ]],
  ['brave', ['胆小', '勇敢'], ['Timid', 'Brave'], [
    [3, '不敢关灯睡觉', 'sleeping with the light on'], [18, '绕开小狗走', 'crossing the road to avoid a puppy'], [34, '让别人先试', 'letting others go first'], [50, '一个人去吃火锅', 'eating out alone'],
    [66, '当众演讲', 'giving a speech'], [82, '蹦极', 'bungee jumping'], [97, '冲进火场救人', 'running into a burning house'],
  ]],
  ['mature', ['幼稚', '成熟'], ['Childish', 'Mature'], [
    [3, '输了就掀桌', 'flipping the table when you lose'], [18, '给同桌起外号', 'giving people nicknames'], [34, '收集玩偶', 'collecting plush toys'], [50, '在日历上画圈', 'marking days on a calendar'],
    [66, '自己做饭', 'cooking for yourself'], [82, '按时体检', 'yearly check-ups'], [97, '主动道歉', 'saying sorry first'],
  ]],
  ['trouble', ['随口一帮', '欠大人情'], ['A tiny favour', 'A huge favour'], [
    [3, '帮忙按电梯', 'holding the lift'], [18, '递一下盐', 'passing the salt'], [34, '拍张照', 'taking a photo'], [50, '帮忙喂猫', 'feeding the cat'],
    [66, '凌晨接机', 'an airport pick-up at dawn'], [82, '搬家出力', 'carrying a sofa upstairs'], [97, '借钱买房', 'lending money for a house'],
  ]],
  ['important', ['小事', '大事'], ['A small matter', 'A big matter'], [
    [3, '袜子穿反了', 'socks inside out'], [18, '中午吃什么', 'what to have for lunch'], [34, '换发型', 'a new hairstyle'], [50, '换手机号', 'a new phone number'],
    [66, '养一只狗', 'getting a dog'], [82, '换城市生活', 'moving to another city'], [97, '结婚', 'getting married'],
  ]],
  ['regret', ['做了会后悔', '不做会后悔'], ['Regret doing it', 'Regret not doing it'], [
    [3, '半夜给前任发消息', 'texting your ex at midnight'], [18, '自己剪刘海', 'cutting your own fringe'], [34, '熬夜追剧', 'one more episode'], [50, '染一头粉色', 'dyeing your hair pink'],
    [66, '学一样乐器', 'learning an instrument'], [82, '跟喜欢的人表白', 'telling your crush'], [97, '多陪陪爷爷奶奶', 'more time with grandparents'],
  ]],
  ['luck', ['靠运气', '靠实力'], ['Pure luck', 'Pure skill'], [
    [3, '刮刮乐', 'a scratch card'], [17, '抽盲盒', 'a mystery box'], [34, '猜拳', 'rock paper scissors'], [50, '打麻将', 'poker'],
    [66, '找工作', 'getting a job'], [82, '下围棋', 'chess'], [97, '百米赛跑', 'the hundred metres'],
  ]],
  // -------------------------------------------------------- love and friends
  ['first-date', ['适合第一次约会', '不适合第一次约会'], ['Good for a first date', 'Bad for a first date'], [
    [3, '喝咖啡散步', 'coffee and a walk'], [18, '看展览', 'an exhibition'], [34, '看电影', 'the cinema'], [50, '密室逃脱', 'an escape room'],
    [66, '爬一整天的山', 'a full day of hiking'], [82, '吃小龙虾', 'eating crab with your hands'], [97, '见家长', 'meeting the parents'],
  ]],
  ['like-you', ['普通朋友', '肯定喜欢你'], ['Just a friend', 'Definitely likes you'], [
    [3, '点了个赞', 'a thumbs up on one photo'], [18, '借你一支笔', 'lent you a pen'], [34, '一起拼单', 'shared a taxi'], [50, '记得你的口味', 'remembers your coffee order'],
    [66, '每天说晚安', 'says good night every day'], [82, '下雨专程来接', 'picks you up in the rain'], [97, '为你学织围巾', 'learned to knit you a scarf'],
  ]],
  ['red-flag', ['加分项', '赶紧跑'], ['A plus point', 'Run away'], [
    [3, '会做饭', 'can cook'], [18, '对小动物好', 'kind to animals'], [34, '有点害羞', 'a little shy'], [50, '每天玩游戏', 'plays games every day'],
    [66, '迟到一小时', 'an hour late'], [82, '一直聊前任', 'keeps talking about an ex'], [97, '对服务员发火', 'yells at the waiter'],
  ]],
  ['friend-level', ['刚认识就能聊', '十年朋友才能聊'], ['Small talk', 'For friends of ten years'], [
    [3, '今天真热', 'the weather'], [18, '最近看的剧', 'a series you watch'], [34, '老家在哪', 'where you grew up'], [50, '对工作的不满', 'hating your job'],
    [66, '分手的原因', 'why you broke up'], [82, '借钱', 'borrowing money'], [97, '最害怕的事', 'your deepest fear'],
  ]],
  ['parents', ['爸妈会支持', '爸妈会反对'], ['Parents would cheer', 'Parents would object'], [
    [3, '早睡早起', 'going to bed early'], [17, '考研究生', 'going to graduate school'], [34, '学跳舞', 'dance lessons'], [50, '去别的城市上班', 'a job in another city'],
    [66, '花半个月工资看演唱会', 'an expensive concert'], [82, '裸辞', 'quitting with no plan'], [97, '骑摩托环游世界', 'round the world on a motorbike'],
  ]],
  ['grandma', ['奶奶看不懂', '奶奶最爱'], ['Grandma would not get it', 'Grandma would love it'], [
    [3, '区块链', 'blockchain'], [18, '电子竞技', 'e-sports'], [34, '盲盒', 'mystery toy boxes'], [50, '自拍', 'selfies'],
    [66, '短视频', 'short videos'], [82, '跳广场舞', 'gardening'], [97, '你回家吃饭', 'you coming home for dinner'],
  ]],
  ['wedding', ['婚礼上千万别', '婚礼上一定要'], ['Never do it at a wedding', 'A must at a wedding'], [
    [3, '提新郎的前女友', 'mentioning the ex'], [18, '穿一身白', 'wearing white as a guest'], [34, '带狗来', 'bringing your dog'], [50, '放自己的孩子上台', 'letting the children sing'],
    [66, '抢捧花', 'catching the bouquet'], [82, '拍合影', 'a group photo'], [97, '说恭喜', 'saying congratulations'],
  ]],
  ['party', ['冷场', '嗨翻'], ['Kills the party', 'Makes the party'], [
    [3, '讲一小时工作', 'an hour about work'], [18, '放幻灯片', 'a slide show'], [34, '各玩各的手机', 'everyone on their phone'], [50, '一起包饺子', 'baking together'],
    [66, '玩桌游', 'board games'], [82, '唱卡拉OK', 'karaoke'], [97, '全场合唱', 'the whole room singing'],
  ]],
  ['roommate', ['室友可以忍', '室友忍不了'], ['Fine for a flatmate', 'Too much for a flatmate'], [
    [3, '爱喝茶', 'drinks a lot of tea'], [18, '养了盆仙人掌', 'keeps a cactus'], [34, '起得很早', 'gets up very early'], [50, '半夜打字', 'types at midnight'],
    [66, '打呼噜', 'snores'], [82, '从不洗碗', 'never washes up'], [97, '用你的牙刷', 'uses your toothbrush'],
  ]],
  ['small-talk', ['聊不下去', '能聊一整晚'], ['Conversation killer', 'Can talk about it all night'], [
    [3, '哦', 'OK.'], [18, '停车费', 'parking fees'], [34, '今天的天气', 'the weather'], [50, '新买的手机', 'a new phone'],
    [66, '旅行见闻', 'travel stories'], [82, '学生时代的糗事', 'silly things from school'], [97, '共同朋友的八卦', 'gossip on a mutual friend'],
  ]],
  ['introvert', ['社恐的天堂', '社恐的噩梦'], ['Heaven for introverts', 'Nightmare for introverts'], [
    [3, '在家看书', 'a book at home'], [18, '自助结账', 'self-checkout'], [34, '两个人吃饭', 'dinner for two'], [50, '理发时聊天', 'small talk at the barber'],
    [66, '公司聚餐', 'a company dinner'], [82, '陌生人的生日会', 'a stranger’s birthday party'], [97, '被拉上台互动', 'being pulled on stage'],
  ]],
  ['compliment', ['听了不高兴', '听了飘起来'], ['A bad compliment', 'The best compliment'], [
    [3, '你比上次看着好多了', 'you look less tired today'], [18, '你运气真好', 'you just got lucky'], [34, '你真老实', 'you are so harmless'], [50, '你字写得不错', 'nice handwriting'],
    [66, '你衣服真会搭', 'great outfit'], [82, '跟你聊天真舒服', 'you are easy to talk to'], [97, '认识你真好', 'I am glad I met you'],
  ]],
  ['apologize', ['发个表情就行', '要当面道歉'], ['A smiley will do', 'Apologise in person'], [
    [3, '打错字', 'a typo'], [18, '回得有点晚', 'a slow reply'], [34, '迟到十分钟', 'ten minutes late'], [50, '忘了约好的电话', 'forgetting a call'],
    [66, '放鸽子', 'standing someone up'], [82, '弄坏借来的相机', 'breaking a borrowed camera'], [97, '泄露朋友的秘密', 'telling a friend’s secret'],
  ]],
  ['age', ['小时候做', '老了再做'], ['Do it as a child', 'Do it when old'], [
    [3, '堆沙子', 'building sandcastles'], [18, '收集贴纸', 'collecting stickers'], [34, '背包穷游', 'backpacking'], [50, '开始攒钱', 'saving money'],
    [66, '学做木工', 'taking up woodwork'], [82, '写回忆录', 'writing your memoirs'], [97, '在公园下棋', 'feeding pigeons in the park'],
  ]],
  ['famous', ['没人听过', '全世界都认识'], ['Nobody has heard of it', 'Known all over the world'], [
    [3, '我表弟的乐队', 'my cousin’s band'], [18, '小区的保安', 'the man at the corner shop'], [34, '冷门的独立游戏', 'an indie game'], [50, '本地的早餐店', 'the local football club'],
    [66, '甄嬛', 'Mona Lisa’s painter'], [82, '功夫熊猫', 'Kung Fu Panda'], [97, '米老鼠', 'Mickey Mouse'],
  ]],
  ['overrated', ['名不副实', '名副其实'], ['Overrated', 'Lives up to the hype'], [
    [3, '网红打卡墙', 'a wall made for selfies'], [18, '跨年晚会', 'New Year’s Eve'], [34, '排队三小时的奶茶', 'a three-hour queue for tea'], [50, '五星酒店早餐', 'a hotel breakfast'],
    [66, '蒙娜丽莎', 'the Mona Lisa'], [82, '重庆火锅', 'Italian pizza'], [97, '第一次看海', 'seeing the sea for the first time'],
  ]],
  ['normal-odd', ['正常', '奇怪'], ['Normal', 'Weird'], [
    [3, '每天刷牙', 'brushing your teeth'], [18, '边走边哼歌', 'humming while walking'], [34, '跟猫说话', 'talking to your cat'], [50, '给车起名字', 'naming your car'],
    [66, '薯条蘸冰淇淋', 'fries dipped in ice cream'], [82, '收集停车票', 'collecting parking tickets'], [97, '穿潜水服逛街', 'shopping in a wetsuit'],
  ]],
  ['habit', ['好习惯', '坏习惯'], ['Good habit', 'Bad habit'], [
    [3, '饭后散步', 'a walk after dinner'], [18, '记账', 'writing down expenses'], [34, '睡前看书', 'reading in bed'], [50, '自言自语', 'talking to yourself'],
    [66, '抖腿', 'jiggling your leg'], [82, '咬指甲', 'biting your nails'], [97, '天天熬夜', 'staying up every night'],
  ]],
  ['talent', ['人人都会', '天才才会'], ['Everyone can', 'Only a genius can'], [
    [3, '打哈欠', 'yawning'], [18, '骑车', 'riding a bike'], [34, '游泳', 'swimming'], [50, '转笔', 'whistling with two fingers'],
    [66, '倒立走路', 'walking on your hands'], [82, '同时说四国语言', 'speaking four languages'], [97, '发现相对论', 'discovering relativity'],
  ]],
  ['rich', ['不花钱的快乐', '很花钱的快乐'], ['A joy that is free', 'A joy that costs a fortune'], [
    [3, '晒太阳', 'sunshine'], [18, '买菜送了把葱', 'a borrowed book'], [34, '一杯奶茶', 'a cup of tea'], [50, '新球鞋', 'new sneakers'],
    [66, '出国旅游', 'a trip abroad'], [82, '买跑车', 'a sports car'], [97, '买下一座岛', 'buying an island'],
  ]],
  ['childhood', ['小时候怕的', '长大才怕的'], ['Feared as a child', 'Feared as an adult'], [
    [3, '床底下的怪物', 'the monster under the bed'], [18, '打针', 'getting a jab'], [34, '黑漆漆的走廊', 'a dark corridor'], [50, '蟑螂', 'spiders'],
    [66, '周日晚上', 'Sunday evening'], [82, '体检报告', 'medical results'], [97, '月底的账单', 'the bill at the end of the month'],
  ]],
  // ------------------------------------------------------------------- silly
  ['weapon', ['打架没用', '打架无敌'], ['Useless in a fight', 'Unbeatable in a fight'], [
    [3, '一片羽毛', 'a feather'], [18, '枕头', 'a pillow'], [34, '拖鞋', 'a slipper'], [50, '雨伞', 'an umbrella'],
    [66, '平底锅', 'a frying pan'], [82, '一窝蜜蜂', 'a hive of bees'], [97, '一头霸王龙', 'a T. rex'],
  ]],
  ['zombie', ['丧尸来了先丢下', '丧尸来了必须带'], ['Zombies: leave it behind', 'Zombies: take it along'], [
    [3, '毕业证', 'your diploma'], [18, '吉他', 'a guitar'], [34, '一箱口红', 'a box of lipstick'], [50, '自行车', 'a bicycle'],
    [66, '手电筒', 'a torch'], [82, '罐头', 'canned food'], [97, '会修车的朋友', 'a friend who fixes cars'],
  ]],
  ['superhero-name', ['土气的名字', '霸气的名字'], ['A silly name', 'An epic name'], [
    [3, '土豆侠', 'Captain Potato'], [18, '狗蛋', 'Bob the Second'], [34, '小明', 'Steve'], [50, '子轩', 'Alexander'],
    [66, '黑桃王', 'the Black Spade'], [82, '夜行者', 'Nightwalker'], [97, '独孤求败', 'Lord of the Last Storm'],
  ]],
  ['pillow', ['不能当枕头', '能当枕头'], ['Not a pillow', 'A fine pillow'], [
    [3, '仙人掌', 'a cactus'], [18, '砖头', 'a brick'], [34, '一本词典', 'a dictionary'], [50, '书包', 'a school bag'],
    [66, '卷起来的外套', 'a rolled-up jacket'], [82, '同桌的肩膀', 'a friend’s shoulder'], [97, '毛绒大熊', 'a giant teddy bear'],
  ]],
  ['hat', ['不能戴头上', '戴头上很帅'], ['Do not wear it on your head', 'Great on your head'], [
    [3, '一锅热汤', 'a pot of soup'], [18, '仙人掌', 'a cactus'], [34, '西瓜皮', 'half a melon'], [50, '塑料袋', 'a paper bag'],
    [66, '安全帽', 'a hard hat'], [82, '牛仔帽', 'a cowboy hat'], [97, '皇冠', 'a crown'],
  ]],
  ['dragon', ['龙不想吃', '龙最爱吃'], ['Dragons hate to eat it', 'Dragons love to eat it'], [
    [3, '一盘沙拉', 'a green salad'], [18, '豆腐', 'tofu'], [34, '寿司', 'sushi'], [50, '一车西瓜', 'a cart of melons'],
    [66, '烤全羊', 'a roast sheep'], [82, '骑士', 'a knight'], [97, '一山洞的金子', 'a cave full of gold'],
  ]],
  ['cat-think', ['猫看不起', '猫很喜欢'], ['Cats despise it', 'Cats adore it'], [
    [3, '洗澡', 'a bath'], [18, '去看兽医', 'the vet'], [34, '昂贵的爬架', 'an expensive climbing tower'], [50, '主人的键盘', 'your keyboard'],
    [66, '窗外的麻雀', 'birds at the window'], [82, '阳光下的地板', 'a warm patch of floor'], [97, '空纸箱', 'an empty box'],
  ]],
  ['alien', ['外星人懂', '外星人不懂'], ['Aliens would understand', 'Aliens would not understand'], [
    [3, '一加一', 'counting'], [18, '重力', 'gravity'], [34, '搬家', 'moving house'], [50, '音乐', 'music'],
    [66, '生日蛋糕吹蜡烛', 'blowing out birthday candles'], [82, '排队买奶茶', 'queueing for coffee'], [97, '在群里说收到', 'office small talk'],
  ]],
  ['time-travel', ['古人会淡定', '古人会吓晕'], ['Would not surprise an ancient', 'Would shock an ancient'], [
    [3, '一碗米饭', 'a bowl of rice'], [18, '筷子', 'a spoon'], [34, '下象棋', 'chess'], [50, '眼镜', 'glasses'],
    [66, '自行车', 'a bicycle'], [82, '电灯', 'electric light'], [97, '视频通话', 'a video call'],
  ]],
  ['statue', ['不值得立雕像', '值得立雕像'], ['Deserves no statue', 'Deserves a statue'], [
    [3, '插队的人', 'people who jump queues'], [18, '发明闹钟的人', 'the inventor of the alarm clock'], [34, '停车收费员', 'a parking warden'], [50, '会修电脑的朋友', 'a friend who fixes computers'],
    [66, '深夜的外卖员', 'the midnight delivery rider'], [82, '发明空调的人', 'the inventor of air conditioning'], [97, '消防员', 'firefighters'],
  ]],
  ['button', ['绝对不按', '忍不住要按'], ['Never press it', 'Impossible not to press'], [
    [3, '自毁装置', 'self-destruct'], [18, '全选删除', 'delete all'], [34, '火警报警器', 'the fire alarm'], [50, '不知道干嘛的开关', 'an unlabelled switch'],
    [66, '钢琴的琴键', 'a piano key'], [82, '遥控器', 'the remote'], [97, '气泡膜', 'bubble wrap'],
  ]],
  ['last-day', ['假期第一天做', '假期最后一天做'], ['First day of the holidays', 'Last day of the holidays'], [
    [3, '扔掉闹钟', 'switching off the alarm'], [18, '赶去机场', 'rushing to the airport'], [34, '约老同学', 'meeting old friends'], [50, '看完一部剧', 'finishing a series'],
    [66, '洗一堆衣服', 'a mountain of laundry'], [82, '叹气', 'sighing'], [97, '通宵补作业', 'doing all the homework'],
  ]],
  ['ghost', ['鬼见了也怕', '鬼见了想抱抱'], ['Scares even ghosts', 'Ghosts want to hug it'], [
    [3, '周一早上的老板', 'the boss on Monday'], [18, '吸尘器', 'a vacuum cleaner'], [34, '大蒜', 'garlic'], [50, '镜子', 'a mirror'],
    [66, '怕黑的小孩', 'a child afraid of the dark'], [82, '毛毯', 'a blanket'], [97, '小奶狗', 'a puppy'],
  ]],
  ['million', ['一百万也不换', '一块钱就卖'], ['Not for a million', 'Yours for a penny'], [
    [3, '最好的朋友', 'my best friend'], [17, '童年的回忆', 'childhood memories'], [34, '自己的名字', 'my name'], [50, '头发', 'my hair'],
    [66, '游戏账号', 'my games account'], [82, '旧课本', 'old textbooks'], [97, '一颗蛀牙', 'a bad tooth'],
  ]],
  ['invention', ['最糟的发明', '最棒的发明'], ['Worst invention', 'Best invention'], [
    [3, '五点的闹钟', 'the snoozeless alarm clock'], [18, '点开才能关的弹窗', 'pop-up ads'], [34, '领带', 'the necktie'], [50, '电梯', 'the escalator'],
    [66, '拉链', 'the zip'], [82, '洗衣机', 'the washing machine'], [97, '抽水马桶', 'the flush toilet'],
  ]],
  ['costume', ['穿去上班没事', '穿去上班会上新闻'], ['Fine to wear to work', 'Makes the news at work'], [
    [3, '白衬衫', 'a white shirt'], [18, '卫衣', 'a hoodie'], [34, '花裤衩', 'flowery shorts'], [50, '睡衣', 'pyjamas'],
    [66, '汉服', 'a ball gown'], [82, '奥特曼皮套', 'a superhero suit'], [97, '充气恐龙', 'an inflatable dinosaur'],
  ]],
  ['rain', ['下雨天别做', '下雨天最适合'], ['Not on a rainy day', 'Perfect on a rainy day'], [
    [3, '放风筝', 'flying a kite'], [18, '洗车', 'washing the car'], [34, '晾被子', 'a picnic blanket'], [50, '逛商场', 'going to the mall'],
    [66, '煮火锅', 'making soup'], [82, '看老电影', 'an old film'], [97, '窝在被子里', 'staying under the blanket'],
  ]],
  ['noise', ['治愈的声音', '抓狂的声音'], ['A soothing sound', 'A maddening sound'], [
    [3, '猫打呼噜', 'a purring cat'], [18, '柴火噼啪响', 'a crackling fire'], [34, '翻书', 'turning pages'], [50, '键盘声', 'typing'],
    [66, '吧唧嘴', 'loud chewing'], [82, '蚊子嗡嗡', 'a mosquito at night'], [97, '指甲刮黑板', 'nails on a blackboard'],
  ]],
  ['handy', ['停电也不怕', '停电就没了'], ['Survives a power cut', 'Dies in a power cut'], [
    [3, '蜡烛', 'a candle'], [18, '扑克牌', 'a card game'], [34, '煤气灶', 'a gas cooker'], [50, '手机', 'a phone'],
    [66, '热水器', 'a hot shower'], [82, '冰箱里的雪糕', 'ice cream in the freezer'], [97, '吹空调', 'air conditioning'],
  ]],
  ['smalltown', ['小镇生活', '大都市生活'], ['Small-town life', 'Big-city life'], [
    [3, '公鸡叫早', 'woken by a rooster'], [18, '邻居送的青菜', 'vegetables from a neighbour'], [34, '赶集', 'market day'], [50, '骑电瓶车', 'riding a scooter'],
    [66, '商场', 'a shopping mall'], [82, '早高峰换乘', 'changing trains at rush hour'], [97, '凌晨三点的外卖', 'food delivery at dawn'],
  ]],
  ['movie-snack', ['电影院里别吃', '电影院里必吃'], ['Not in the cinema', 'A must in the cinema'], [
    [3, '榴莲', 'durian'], [18, '螺蛳粉', 'fish soup'], [34, '嗑瓜子', 'crunchy carrots'], [50, '汉堡', 'a burger'],
    [66, '软糖', 'jelly babies'], [82, '可乐', 'cola'], [97, '爆米花', 'popcorn'],
  ]],
  ['holiday', ['冷清的节日', '热闹的节日'], ['A quiet holiday', 'A big holiday'], [
    [3, '植树节', 'Arbor Day'], [18, '世界读书日', 'World Book Day'], [34, '愚人节', 'April Fools’ Day'], [50, '教师节', 'Mother’s Day'],
    [66, '中秋', 'Halloween'], [82, '国庆', 'Christmas'], [97, '春节', 'New Year’s Eve'],
  ]],
  ['museum', ['垃圾', '艺术'], ['Rubbish', 'Art'], [
    [3, '用过的纸巾', 'a used tissue'], [18, '没人要的传单', 'an unread flyer'], [34, '厕所的涂鸦', 'graffiti in a toilet'], [50, '墙上贴的香蕉', 'a banana taped to a wall'],
    [66, '小孩的画', 'a child’s drawing'], [82, '拉花咖啡', 'a photo of the desert'], [97, '星空', 'The Starry Night'],
  ]],
  ['nickname', ['叫了会翻脸', '叫了很亲切'], ['A nickname to fight over', 'A nickname with love'], [
    [3, '喂', 'hey, you'], [18, '笨蛋', 'Slowpoke'], [34, '老师傅', 'Professor'], [50, '老王', 'Buddy'],
    [66, '姐妹', 'Sis'], [82, '小可爱', 'Sunshine'], [97, '宝贝', 'Darling'],
  ]],
  ['alone-home', ['一个人在家才做', '当众也敢做'], ['Only when home alone', 'Even in public'], [
    [3, '对着镜子演戏', 'acting in front of the mirror'], [18, '拿梳子当话筒', 'singing into a hairbrush'], [34, '舔酸奶盖', 'licking the yoghurt lid'], [50, '自言自语', 'talking to yourself'],
    [66, '跟着音乐点头', 'nodding to the music'], [82, '伸懒腰', 'stretching'], [97, '喝水', 'drinking water'],
  ]],
  ['plant', ['一碰就死的植物', '怎么养都不死'], ['Dies if you look at it', 'Impossible to kill'], [
    [3, '买来的薄荷', 'basil from the supermarket'], [18, '兰花', 'an orchid'], [34, '玫瑰', 'a rose bush'], [50, '多肉', 'a tomato plant'],
    [66, '绿萝', 'ivy'], [82, '仙人掌', 'a cactus'], [97, '路边的野草', 'weeds'],
  ]],
  ['spicy-opinion', ['大家都同意', '一说就吵架'], ['Everyone agrees', 'Starts a fight'], [
    [3, '周末太短', 'weekends are too short'], [18, '小狗很可爱', 'puppies are cute'], [34, '早起对身体好', 'early birds do better'], [50, '猫比狗好', 'cats beat dogs'],
    [66, '空调开几度', 'how cold the air conditioning is'], [82, '豆腐脑吃甜的', 'pineapple on pizza'], [97, '过年回谁家', 'whose parents to visit at Christmas'],
  ]],
  ['effort', ['顺手就做了', '要下很大决心'], ['Done without thinking', 'Takes real willpower'], [
    [3, '关灯', 'switching off the light'], [18, '倒杯水', 'getting a glass of water'], [34, '铺床', 'making the bed'], [50, '下楼扔垃圾', 'emptying the bins'],
    [66, '去健身房', 'going to the gym'], [82, '冬天离开被窝', 'leaving a warm bed in winter'], [97, '戒奶茶', 'giving up sugar'],
  ]],
  // ----------------------------------------------- the scale is a comparison
  ['monday-friday', ['像星期一', '像星期五'], ['Feels like Monday', 'Feels like Friday'], [
    [3, '闹钟响第三遍', 'the third alarm'], [18, '没电的手机', 'a dead phone'], [34, '灰色西装', 'a grey suit'], [50, '午休', 'a lunch break'],
    [66, '下午茶', 'afternoon tea'], [82, '下班的电梯', 'the lift down after work'], [97, '机场免税店', 'the airport on the way out'],
  ]],
  ['cat-dog', ['像猫', '像狗'], ['Like a cat', 'Like a dog'], [
    [3, '叫了不理人', 'ignoring you when called'], [18, '独自待着', 'being happy alone'], [34, '半夜不睡', 'awake at midnight'], [50, '爱吃零食', 'loving snacks'],
    [66, '跟着你上厕所', 'following you everywhere'], [82, '见谁都热情', 'greeting every stranger'], [97, '捡球跑回来', 'fetching a ball'],
  ]],
  ['tea-coffee', ['像茶', '像咖啡'], ['Like tea', 'Like coffee'], [
    [3, '爷爷的院子', 'grandpa’s garden'], [18, '下雨的古镇', 'a rainy old town'], [34, '毛笔字', 'handwriting a letter'], [50, '周末的书店', 'a bookshop on Saturday'],
    [66, '爵士乐', 'jazz'], [82, '赶稿的深夜', 'a deadline'], [97, '早高峰的写字楼', 'an office tower at rush hour'],
  ]],
  ['comedy-horror', ['像喜剧', '像恐怖片'], ['Like a comedy', 'Like a horror film'], [
    [3, '企鹅走路', 'a penguin walking'], [18, '爸爸学跳街舞', 'dad learning to breakdance'], [34, '相亲', 'a blind date'], [50, '理发师说剪短一点点', 'the barber says just a trim'],
    [66, '半夜的婴儿哭声', 'a baby crying at midnight'], [82, '论文打不开了', 'the thesis file will not open'], [97, '衣柜里有人笑', 'laughter from the wardrobe'],
  ]],
  ['young-old', ['年轻人做的事', '老年人做的事'], ['What the young do', 'What the old do'], [
    [3, '通宵打游戏', 'gaming all night'], [18, '追音乐节', 'music festivals'], [34, '健身', 'going to the gym'], [50, '养狗', 'keeping a dog'],
    [66, '钓鱼', 'fishing'], [82, '五点起床', 'rising before dawn'], [97, '公园里打太极', 'feeding pigeons'],
  ]],
];
