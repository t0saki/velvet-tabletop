import type { DialScaleRow } from './dialScales.js';

/** Everyday things, home, food and feelings. */
export const LIFE_SCALES: DialScaleRow[] = [
  // ------------------------------------------------------------ everyday things
  ['cold-hot', ['冷', '热'], ['Cold', 'Hot'], [
    [3, '南极科考站', 'a base in Antarctica'], [17, '加冰的可乐', 'cola with ice'], [33, '深秋的早晨', 'a late autumn morning'],
    [50, '春天的傍晚', 'a spring evening'], [66, '刚晒过的被子', 'a blanket fresh from the sun'], [82, '刚出锅的小笼包', 'dumplings from the steamer'],
    [97, '太阳表面', 'the surface of the sun'],
  ]],
  ['soft-hard', ['软', '硬'], ['Soft', 'Hard'], [
    [3, '棉花糖', 'cotton candy'], [18, '羽绒枕头', 'a feather pillow'], [35, '吐司面包', 'a slice of toast'], [50, '橡皮', 'an eraser'],
    [66, '苹果', 'an apple'], [82, '没泡的方便面', 'dry instant noodles'], [97, '钻石', 'a diamond'],
  ]],
  ['light-heavy', ['轻', '重'], ['Light', 'Heavy'], [
    [3, '蒲公英', 'a dandelion seed'], [17, '一张明信片', 'a postcard'], [33, '手机', 'a phone'], [50, '装满书的书包', 'a school bag full of books'],
    [65, '出国的行李箱', 'a suitcase for a trip abroad'], [80, '冰箱', 'a fridge'], [97, '蓝鲸', 'a blue whale'],
  ]],
  ['quiet-loud', ['安静', '吵'], ['Quiet', 'Loud'], [
    [3, '下雪的深夜', 'a snowy night'], [18, '图书馆', 'a library'], [35, '空调的声音', 'an air conditioner'], [50, '咖啡馆', 'a café'],
    [66, '早高峰的地铁', 'the metro at rush hour'], [82, '婚礼上的司仪', 'the host at a wedding'], [96, '飞机起飞', 'a plane taking off'],
  ]],
  ['slow-fast', ['慢', '快'], ['Slow', 'Fast'], [
    [3, '指甲变长', 'a fingernail growing'], [15, '蜗牛', 'a snail'], [32, '陪奶奶逛菜市场', 'going to the market with grandma'],
    [50, '骑共享单车', 'riding a rental bike'], [67, '外卖小哥', 'a delivery rider'], [84, '高铁', 'a bullet train'], [98, '闪电', 'lightning'],
  ]],
  ['cheap-dear', ['便宜', '贵'], ['Cheap', 'Expensive'], [
    [4, '一根棒棒糖', 'a lollipop'], [18, '路边的煎饼', 'a pancake from a street stall'], [35, '一张电影票', 'a cinema ticket'],
    [50, '一双球鞋', 'a pair of sneakers'], [66, '新手机', 'a new phone'], [82, '婚礼', 'a wedding'], [97, '市中心的房子', 'a house downtown'],
  ]],
  ['useless-useful', ['没用', '有用'], ['Useless', 'Useful'], [
    [4, '没墨水的笔', 'a pen without ink'], [18, '只剩一只的袜子', 'one single sock'], [34, '旅游纪念品', 'a holiday souvenir'], [50, '计算尺', 'a slide rule'],
    [66, '雨伞', 'an umbrella'], [82, '充电宝', 'a power bank'], [96, '自来水', 'running water'],
  ]],
  ['ugly-pretty', ['丑', '好看'], ['Ugly', 'Beautiful'], [
    [4, '深海里的鱼', 'a deep-sea fish'], [18, '证件照', 'a passport photo'], [34, '洞洞鞋', 'rubber clogs'], [50, '校服', 'a school uniform'],
    [66, '刚剪完的草坪', 'a freshly cut lawn'], [82, '满墙的爬山虎', 'a wall covered in ivy'], [97, '极光', 'the northern lights'],
  ]],
  ['luxury-need', ['奢侈品', '必需品'], ['Luxury', 'Necessity'], [
    [4, '私人飞机', 'a private jet'], [18, '名牌包', 'a designer handbag'], [34, '扫地机器人', 'a robot vacuum'], [50, '咖啡', 'coffee'],
    [66, '空调', 'air conditioning'], [82, '手机', 'a phone'], [97, '饮用水', 'drinking water'],
  ]],
  ['rare-common', ['罕见', '常见'], ['Rare', 'Common'], [
    [3, '哈雷彗星', 'Halley’s comet'], [18, '四叶草', 'a four-leaf clover'], [34, '双胞胎', 'twins'], [50, '左撇子', 'a left-handed person'],
    [66, '下雨天', 'a rainy day'], [82, '麻雀', 'a sparrow'], [97, '早上没睡醒', 'being sleepy in the morning'],
  ]],
  ['fragile-tough', ['易碎', '耐摔'], ['Fragile', 'Unbreakable'], [
    [3, '肥皂泡', 'a soap bubble'], [15, '生鸡蛋', 'a raw egg'], [32, '手机屏幕', 'a phone screen'], [50, '眼镜', 'a pair of glasses'],
    [67, '保温杯', 'a thermos flask'], [84, '老款诺基亚', 'an old Nokia phone'], [97, '一块砖', 'a brick'],
  ]],
  ['smell', ['难闻', '好闻'], ['Smells bad', 'Smells good'], [
    [3, '夏天的垃圾桶', 'a bin in summer'], [18, '忘在书包里的运动袜', 'gym socks left in a bag'], [34, '新车', 'a new car'], [50, '加油站', 'a petrol station'],
    [66, '下过雨的泥土', 'the ground after rain'], [82, '洗衣液', 'fresh laundry'], [97, '刚出炉的面包', 'bread straight from the oven'],
  ]],
  ['temporary-forever', ['转眼就没', '一直都在'], ['Gone in a moment', 'Here forever'], [
    [3, '烟花', 'fireworks'], [16, '冰淇淋', 'an ice cream'], [33, '流行歌', 'a hit song'], [50, '一部手机', 'a phone'],
    [66, '老街的面馆', 'the old noodle shop'], [82, '长城', 'the Great Wall'], [97, '月亮', 'the moon'],
  ]],
  ['clean-dirty', ['干净', '脏'], ['Clean', 'Dirty'], [
    [3, '手术室', 'an operating room'], [18, '刚换的床单', 'fresh bed sheets'], [34, '酒店房间', 'a hotel room'], [50, '办公桌', 'an office desk'],
    [66, '手机屏幕', 'a phone screen'], [82, '电梯按钮', 'a lift button'], [97, '下水道', 'a sewer'],
  ]],
  ['old-modern', ['老古董', '高科技'], ['Ancient', 'High-tech'], [
    [3, '兵马俑', 'the Terracotta Army'], [17, '算盘', 'an abacus'], [34, '磁带', 'a cassette tape'], [50, '自行车', 'a bicycle'],
    [66, '微波炉', 'a microwave'], [82, '智能手表', 'a smartwatch'], [97, '脑机接口', 'a brain implant'],
  ]],
  ['round-square', ['圆', '方'], ['Round', 'Square'], [
    [3, '足球', 'a football'], [18, '橘子', 'a tangerine'], [34, '鸡蛋', 'an egg'], [50, '面包片', 'a slice of bread'],
    [66, '旧电视', 'an old television'], [82, '快递箱', 'a parcel'], [97, '骰子', 'a Rubik’s cube'],
  ]],
  ['nature-made', ['大自然造的', '人造的'], ['Made by nature', 'Made by people'], [
    [3, '喜马拉雅山', 'the Himalayas'], [18, '野花', 'a wild flower'], [34, '柴犬', 'a poodle'], [50, '豆腐', 'tofu'],
    [66, '公园里的湖', 'the lake in a city park'], [82, '塑料花', 'a plastic flower'], [97, '芯片', 'a microchip'],
  ]],
  ['one-hand', ['单手就行', '要叫人帮忙'], ['Easy with one hand', 'You need help'], [
    [3, '按电灯开关', 'switching on a light'], [18, '刷手机', 'scrolling on a phone'], [34, '系鞋带', 'tying your shoes'], [50, '套被套', 'changing a duvet cover'],
    [66, '拼大衣柜', 'building a wardrobe'], [82, '搬洗衣机', 'moving a washing machine'], [97, '抬钢琴上楼', 'getting a piano upstairs'],
  ]],
  ['throw-keep', ['可以扔了', '要留一辈子'], ['Throw it away', 'Keep it for life'], [
    [3, '过期的牛奶', 'sour milk'], [17, '用完的笔芯', 'an empty pen'], [33, '旧手机盒', 'an old phone box'], [50, '高中的课本', 'old school books'],
    [66, '以前的奖状', 'old certificates'], [82, '手写的信', 'a handwritten letter'], [97, '全家福', 'a family photo'],
  ]],
  ['gift', ['收到会失望', '收到会尖叫'], ['A disappointing gift', 'A gift to scream about'], [
    [3, '一本练习册', 'a maths workbook'], [18, '印着公司名字的杯子', 'a mug with a company logo'], [34, '一箱苹果', 'a box of apples'], [50, '围巾', 'a scarf'],
    [66, '手写的贺卡', 'a handwritten card'], [82, '演唱会门票', 'concert tickets'], [97, '一辆车', 'a car'],
  ]],
  ['lost', ['丢了无所谓', '丢了会崩溃'], ['Lose it, who cares', 'Lose it and panic'], [
    [3, '一根皮筋', 'a rubber band'], [17, '一支圆珠笔', 'a ballpoint pen'], [33, '雨伞', 'an umbrella'], [50, '一只耳机', 'one earbud'],
    [66, '家门钥匙', 'the front door key'], [82, '身份证', 'an ID card'], [97, '写完的论文', 'a finished thesis'],
  ]],
  ['chore', ['轻松的家务', '讨厌的家务'], ['Easy chore', 'Awful chore'], [
    [4, '浇花', 'watering the plants'], [18, '收快递', 'taking in a parcel'], [34, '叠衣服', 'folding clothes'], [50, '洗碗', 'doing the dishes'],
    [66, '拖地', 'mopping the floor'], [82, '清理冰箱', 'cleaning out the fridge'], [97, '通马桶', 'unblocking the toilet'],
  ]],
  ['borrow', ['随便借', '绝对不借'], ['Borrow it any time', 'Never lend it'], [
    [3, '一张纸巾', 'a tissue'], [18, '充电线', 'a charging cable'], [34, '一本小说', 'a novel'], [50, '自行车', 'a bike'],
    [66, '游戏机', 'a games console'], [82, '车', 'a car'], [97, '牙刷', 'a toothbrush'],
  ]],
  // ---------------------------------------------------------------------- food
  ['taste', ['难吃', '好吃'], ['Tastes awful', 'Tastes great'], [
    [3, '烤焦的鱼', 'burnt fish'], [18, '飞机餐', 'airline food'], [34, '白水煮西兰花', 'boiled broccoli'], [50, '食堂的炒青菜', 'canteen vegetables'],
    [66, '便利店饭团', 'a convenience store rice ball'], [82, '深夜的泡面', 'instant noodles at midnight'], [97, '妈妈做的红烧肉', 'mum’s best dish'],
  ]],
  ['healthy', ['不健康', '健康'], ['Unhealthy', 'Healthy'], [
    [3, '通宵喝可乐', 'cola all night long'], [18, '炸鸡桶', 'a bucket of fried chicken'], [34, '奶茶', 'milk tea'], [50, '白米饭', 'white rice'],
    [66, '酸奶', 'yoghurt'], [82, '一碗燕麦粥', 'a bowl of porridge'], [97, '水煮西兰花', 'steamed broccoli'],
  ]],
  ['mild-spicy', ['不辣', '辣'], ['Mild', 'Spicy'], [
    [3, '白粥', 'plain rice porridge'], [17, '番茄酱', 'ketchup'], [34, '生洋葱', 'raw onion'], [50, '黑胡椒牛排', 'black pepper steak'],
    [66, '泡菜', 'kimchi'], [82, '重庆火锅', 'Chongqing hot pot'], [97, '魔鬼椒', 'a ghost pepper'],
  ]],
  ['snack-meal', ['零食', '正餐'], ['A snack', 'A proper meal'], [
    [3, '瓜子', 'sunflower seeds'], [18, '薯片', 'crisps'], [34, '烤红薯', 'a roast sweet potato'], [50, '一个肉包子', 'a steamed bun'],
    [66, '泡面加蛋', 'instant noodles with an egg'], [82, '盖浇饭', 'rice with a hot topping'], [97, '年夜饭', 'New Year’s Eve dinner'],
  ]],
  ['breakfast', ['适合早饭', '适合宵夜'], ['For breakfast', 'For midnight'], [
    [4, '豆浆油条', 'cereal with milk'], [18, '煎蛋', 'a fried egg'], [34, '面包', 'bread and jam'], [50, '一碗面', 'a bowl of noodles'],
    [66, '炒饭', 'fried rice'], [82, '麻辣烫', 'a kebab'], [96, '烤串配啤酒', 'barbecue and beer'],
  ]],
  ['sweet-salty', ['甜', '咸'], ['Sweet', 'Salty'], [
    [3, '蜂蜜', 'honey'], [18, '巧克力', 'chocolate'], [34, '玉米', 'corn'], [50, '糖醋里脊', 'teriyaki chicken'],
    [66, '苏打饼干', 'a cracker'], [82, '薯条', 'French fries'], [97, '海水', 'sea water'],
  ]],
  ['cook', ['不会失败的菜', '大厨才会的菜'], ['Anyone can cook it', 'Only a chef can cook it'], [
    [3, '泡面', 'instant noodles'], [17, '拍黄瓜', 'cucumber salad'], [33, '番茄炒蛋', 'scrambled eggs'], [50, '可乐鸡翅', 'roast chicken wings'],
    [66, '手工饺子', 'homemade dumplings'], [82, '蛋糕', 'a layer cake'], [97, '佛跳墙', 'a soufflé'],
  ]],
  ['share-food', ['自己偷偷吃', '分给大家吃'], ['Eat it in secret', 'Share it with everyone'], [
    [4, '最后一颗巧克力', 'the last chocolate'], [18, '小蛋糕', 'a cupcake'], [34, '冰淇淋', 'an ice cream'], [50, '薯片', 'a bag of crisps'],
    [66, '一盒草莓', 'a box of strawberries'], [82, '披萨', 'a pizza'], [97, '火锅', 'hot pot'],
  ]],
  ['messy-food', ['吃相优雅', '吃相狼狈'], ['Elegant to eat', 'Messy to eat'], [
    [3, '马卡龙', 'a macaron'], [18, '寿司', 'sushi'], [34, '三明治', 'a sandwich'], [50, '汤面', 'noodle soup'],
    [66, '汉堡', 'a burger'], [82, '小龙虾', 'crayfish'], [97, '整只芒果', 'a whole mango'],
  ]],
  ['pineapple', ['绝不能放披萨上', '必须放披萨上'], ['Never on a pizza', 'Must be on a pizza'], [
    [3, '鱼腥草', 'gummy bears'], [18, '榴莲', 'durian'], [34, '菠萝', 'pineapple'], [50, '玉米粒', 'corn'],
    [66, '蘑菇', 'mushrooms'], [82, '香肠', 'pepperoni'], [97, '芝士', 'cheese'],
  ]],
  ['comfort', ['越吃越清醒', '越吃越困'], ['Wakes you up', 'Makes you sleepy'], [
    [3, '一口芥末', 'a spoonful of wasabi'], [17, '冰美式', 'iced black coffee'], [34, '薄荷糖', 'a peppermint'], [50, '苹果', 'an apple'],
    [66, '一碗米饭', 'a bowl of rice'], [82, '热牛奶', 'warm milk'], [97, '中午的自助餐', 'an all-you-can-eat lunch'],
  ]],
  ['restaurant', ['苍蝇馆子', '高级餐厅'], ['Hole in the wall', 'Fine dining'], [
    [3, '路边的塑料凳', 'plastic stools on the pavement'], [18, '兰州拉面', 'a noodle stall'], [34, '麦当劳', 'McDonald’s'], [50, '商场里的火锅店', 'a chain restaurant in a mall'],
    [66, '日料店', 'a sushi bar'], [82, '西餐牛排', 'a steakhouse'], [97, '要提前半年订位', 'booked out for six months'],
  ]],
  ['drink', ['小孩喝的', '大人喝的'], ['A drink for kids', 'A drink for grown-ups'], [
    [3, '草莓牛奶', 'strawberry milk'], [18, '橙汁', 'orange juice'], [34, '可乐', 'cola'], [50, '柠檬茶', 'lemon tea'],
    [66, '拿铁', 'a latte'], [82, '枸杞泡茶', 'black coffee without sugar'], [97, '白酒', 'whisky'],
  ]],
  ['first-bite', ['从小就爱吃', '长大才懂'], ['Loved it as a child', 'Learned to like it later'], [
    [3, '棉花糖', 'cotton candy'], [18, '炸鸡腿', 'chicken nuggets'], [34, '草莓', 'strawberries'], [50, '香菇', 'mushrooms'],
    [66, '芹菜', 'olives'], [82, '苦瓜', 'blue cheese'], [96, '折耳根', 'black coffee'],
  ]],
  // ------------------------------------------------------------------ feelings
  ['sad-happy', ['难过', '开心'], ['Sad', 'Happy'], [
    [3, '和最好的朋友绝交', 'falling out with your best friend'], [18, '好朋友搬走', 'a friend moving away'], [34, '周日晚上', 'Sunday evening'], [50, '普通的星期三', 'an ordinary Wednesday'],
    [66, '收到快递', 'getting a parcel'], [82, '放暑假', 'the first day of holidays'], [97, '中彩票', 'winning the lottery'],
  ]],
  ['calm-angry', ['一点不生气', '气炸了'], ['Not angry at all', 'Furious'], [
    [3, '听海浪', 'listening to the waves'], [18, '下雨没带伞', 'rain and no umbrella'], [34, '外卖晚到', 'a late food delivery'], [50, '网速太慢', 'slow internet'],
    [66, '被人插队', 'someone jumping the queue'], [82, '写了半天没保存', 'losing unsaved work'], [97, '车被人划了', 'someone scratching your car'],
  ]],
  ['scary', ['不吓人', '吓人'], ['Not scary', 'Terrifying'], [
    [3, '小奶猫', 'a kitten'], [18, '打雷', 'thunder'], [34, '一个人看牙医', 'the dentist'], [50, '半夜的敲门声', 'a knock at midnight'],
    [66, '床上有蜘蛛', 'a spider in bed'], [82, '走玻璃栈道', 'a glass bridge over a canyon'], [97, '跟鲨鱼对视', 'face to face with a shark'],
  ]],
  ['boring-exciting', ['无聊', '刺激'], ['Boring', 'Exciting'], [
    [3, '看油漆变干', 'watching paint dry'], [17, '排队办业务', 'queueing at the bank'], [34, '坐火车', 'a long train ride'], [50, '逛超市', 'going to the supermarket'],
    [66, '打牌', 'a card game'], [82, '过山车', 'a roller coaster'], [97, '跳伞', 'skydiving'],
  ]],
  ['stress', ['很放松', '压力大'], ['Relaxing', 'Stressful'], [
    [3, '泡温泉', 'a hot spring'], [18, '晒太阳', 'lying in the sun'], [34, '遛狗', 'walking the dog'], [50, '做饭请客', 'cooking for guests'],
    [66, '搬家', 'moving house'], [82, '面试', 'a job interview'], [97, '高考', 'the final exam'],
  ]],
  ['proud', ['没什么可骄傲的', '能吹一辈子'], ['Nothing to be proud of', 'Brag about it for life'], [
    [3, '按时起床', 'getting up on time'], [18, '一周没点外卖', 'a week without takeaway'], [34, '养活一盆花', 'keeping a plant alive'], [50, '学会做饭', 'learning to cook'],
    [66, '考过驾照', 'passing the driving test'], [82, '跑完全马', 'finishing a marathon'], [97, '拿奥运金牌', 'an Olympic gold medal'],
  ]],
  ['embarrassing', ['一点不尴尬', '尴尬到想消失'], ['Not awkward', 'So awkward you want to vanish'], [
    [3, '跟朋友吃饭', 'dinner with friends'], [18, '忘了密码', 'forgetting a password'], [34, '电梯里遇到同事', 'a colleague in the lift'], [50, '叫错名字', 'calling someone by the wrong name'],
    [66, '认错人还拍肩', 'hugging a stranger by mistake'], [82, '语音发错群', 'a message to the wrong group'], [97, '吐槽被本人听见', 'they heard you complain about them'],
  ]],
  ['wait', ['等多久都行', '一秒都不想等'], ['Worth any wait', 'Not a second longer'], [
    [3, '孩子出生', 'a baby being born'], [18, '喜欢的人回消息', 'a reply from your crush'], [34, '网红餐厅', 'a famous restaurant'], [50, '公交车', 'the bus'],
    [66, '红灯', 'a red light'], [82, '客服转接', 'customer service on hold'], [97, '憋着找厕所', 'the queue for the toilet'],
  ]],
  ['miss', ['不会怀念', '特别怀念'], ['Won’t miss it', 'Miss it badly'], [
    [3, '早读课', 'morning drills'], [17, '军训', 'military training camp'], [34, '宿舍的床', 'a dormitory bed'], [50, '小学的同桌', 'my first desk mate'],
    [66, '校门口的小吃', 'snacks by the school gate'], [82, '漫长的暑假', 'the long summer holidays'], [97, '外婆家的院子', 'grandma’s garden'],
  ]],
  ['surprise', ['意料之中', '意料之外'], ['Saw it coming', 'Total surprise'], [
    [3, '太阳升起', 'the sunrise'], [18, '周一堵车', 'traffic on Monday'], [34, '朋友迟到', 'a friend being late'], [50, '下雨', 'sudden rain'],
    [66, '前同学结婚', 'an old classmate getting married'], [82, '在国外碰到邻居', 'meeting a neighbour abroad'], [97, '外星人来访', 'aliens landing'],
  ]],
  ['romantic', ['不浪漫', '浪漫'], ['Unromantic', 'Romantic'], [
    [3, '一起倒垃圾', 'taking out the rubbish'], [18, '逛五金店', 'a trip to the hardware shop'], [34, '一起赶作业', 'doing homework together'], [50, '看电影', 'going to the cinema'],
    [66, '下雨共撑一把伞', 'sharing an umbrella'], [82, '海边看日落', 'sunset by the sea'], [97, '在巴黎求婚', 'a proposal in Paris'],
  ]],
  ['lonely', ['热闹', '孤单'], ['Lively', 'Lonely'], [
    [3, '跨年倒数', 'the New Year countdown'], [17, '夜市', 'a night market'], [34, '合租的客厅', 'a shared living room'], [50, '一个人看电影', 'the cinema on your own'],
    [66, '深夜的末班车', 'the last bus at night'], [82, '生日没人记得', 'a forgotten birthday'], [97, '守灯塔', 'keeping a lighthouse'],
  ]],
  ['weather', ['讨厌的天气', '完美的天气'], ['Horrible weather', 'Perfect weather'], [
    [3, '台风', 'a typhoon'], [17, '回南天', 'freezing fog'], [34, '闷热的下午', 'a muggy afternoon'], [50, '阴天', 'an overcast day'],
    [66, '下小雪', 'light snow'], [82, '有风的晴天', 'sunny with a breeze'], [97, '秋高气爽', 'a crisp golden autumn day'],
  ]],
  ['morning', ['早上做', '晚上做'], ['Do it in the morning', 'Do it at night'], [
    [3, '喝豆浆', 'fetching fresh rolls'], [17, '晨跑', 'going for a run'], [34, '洗头', 'washing your hair'], [50, '买菜', 'buying groceries'],
    [66, '追剧', 'watching a series'], [82, '讲鬼故事', 'telling ghost stories'], [97, '数羊', 'counting sheep'],
  ]],
  ['weekend', ['浪费周末', '完美周末'], ['A wasted weekend', 'A perfect weekend'], [
    [3, '加班改表格', 'fixing spreadsheets at work'], [18, '等人来修水管', 'waiting for the plumber'], [34, '大扫除', 'a big clean-up'], [50, '睡到中午', 'sleeping until noon'],
    [66, '逛公园', 'a walk in the park'], [82, '和朋友玩桌游', 'board games with friends'], [97, '海边露营', 'camping by the sea'],
  ]],
  ['hot-eat', ['凉了才好吃', '必须趁热吃'], ['Better when cold', 'Eat it while it is hot'], [
    [3, '冰粉', 'ice cream'], [18, '凉皮', 'potato salad'], [34, '西瓜', 'melon'], [50, '卤牛肉', 'apple pie'],
    [66, '披萨', 'pizza'], [82, '拉面', 'ramen'], [97, '刚炸的薯条', 'fries from the fryer'],
  ]],
  ['queue-worth', ['不值得排队', '值得排队'], ['Not worth queueing for', 'Worth queueing for'], [
    [3, '免费的气球', 'a free balloon'], [18, '网红奶茶', 'a trendy milk tea'], [34, '超市打折鸡蛋', 'cheap eggs'], [50, '老字号糕点', 'a famous bakery'],
    [66, '故宫雪景', 'the Louvre'], [82, '过山车', 'a roller coaster'], [97, '偶像签名会', 'meeting your idol'],
  ]],
  ['impulse', ['理性消费', '冲动消费'], ['A sensible purchase', 'An impulse purchase'], [
    [3, '卫生纸', 'toilet paper'], [18, '冬天的羽绒服', 'a winter coat'], [34, '人体工学椅', 'an office chair'], [50, '新耳机', 'new headphones'],
    [66, '第十支口红', 'yet another lipstick'], [82, '半夜直播间下单', 'shopping at midnight'], [97, '路过就买的吉他', 'a guitar you cannot play'],
  ]],
  ['plan', ['说走就走', '提前半年计划'], ['On a whim', 'Planned for months'], [
    [3, '下楼买雪糕', 'popping out for ice cream'], [18, '看晚场电影', 'a late film'], [34, '周末爬山', 'a weekend hike'], [50, '朋友聚餐', 'dinner with friends'],
    [66, '自驾去海边', 'a road trip'], [82, '出国旅游', 'a holiday abroad'], [97, '婚礼', 'a wedding'],
  ]],
  ['neighbour', ['邻居会喜欢', '邻居会投诉'], ['The neighbours love it', 'The neighbours complain'], [
    [3, '送自己烤的饼干', 'homemade cookies'], [18, '扫楼道', 'sweeping the stairs'], [34, '阳台种花', 'flowers on the balcony'], [50, '炖肉的味道', 'the smell of stew'],
    [66, '小孩跑来跑去', 'children running around'], [82, '周末早上电钻', 'a drill on Sunday morning'], [97, '凌晨练架子鼓', 'drums at midnight'],
  ]],
  ['fake', ['很容易装', '根本装不了'], ['Easy to fake', 'Impossible to fake'], [
    [3, '假装在忙', 'being busy'], [18, '假装睡着', 'being asleep'], [34, '对礼物的惊喜', 'joy at a present'], [50, '笑点一致', 'laughing at the joke'],
    [66, '很懂红酒', 'knowing wine'], [82, '会弹钢琴', 'playing the piano'], [97, '一口流利的方言', 'a perfect local accent'],
  ]],
  ['commute', ['适合在地铁上做', '别在地铁上做'], ['Fine on the metro', 'Not on the metro'], [
    [3, '听歌', 'listening to music'], [18, '看小说', 'reading a novel'], [34, '打瞌睡', 'dozing off'], [50, '化妆', 'putting on make-up'],
    [66, '讲电话', 'a long phone call'], [82, '吃韭菜盒子', 'eating garlic fries'], [97, '剪指甲', 'clipping your nails'],
  ]],
];
