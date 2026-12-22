/**
 * The ideas that connect the words, and what people call them. An AI captain says the names
 * before the bar; an AI guesser also understands the ones after it.
 *
 * id: Chinese names | understood ; English names | understood
 */
const TAG_LINES = `
sea: 海洋 大海 航海 | 海边 海底 海水 海里 出海 潜水 沙滩 海岸 ; ocean sea marine | beach nautical sail diving underwater coast shore wave
seafood: 海鲜 渔获 | 鱼 虾 水产 ; seafood | fish fishing fishy
animal: 动物 生灵 兽类 | 哺乳动物 毛茸茸 ; animal creature beast | mammal furry
wild: 野生 草原 猛兽 | 非洲 野兽 凶猛 捕猎 食肉 ; safari wildlife predator | savanna fierce hunt africa carnivore
zoo: 动物园 围栏 | 看动物 ; zoo | cage
pet: 宠物 陪伴 | 养 主人 可爱 ; pet companion | cute owner
farm: 农场 乡下 牧场 | 农村 种田 农民 田野 耕地 ; farm rural ranch | countryside agriculture barnyard field village
bird: 鸟类 羽毛 飞禽 | 鸟 家禽 ; bird feather | poultry beak nest
insect: 昆虫 虫子 | 蚊虫 ; insect bug | pest
reptile: 爬行动物 冷血 鳞片 | 两栖 ; reptile scales | amphibian lizard scaly
fly: 飞行 翅膀 飞翔 | 飞 起飞 翱翔 ; flying wings airborne | fly flight wing hover
forest: 森林 树林 丛林 | 林子 树木 ; forest woods jungle | woodland rainforest
plant: 植物 生长 发芽 | 绿植 草 种植 ; plant botany | grow vegetation grass
flower: 鲜花 花朵 绽放 | 花 花束 芬芳 ; flower blossom bloom | bouquet floral petal
garden: 花园 庭院 园艺 | 院子 浇水 ; garden yard | backyard gardener lawn
tree: 大树 树枝 | 树 树干 ; tree branch | trunk
fruit: 水果 果汁 果园 | 果子 多汁 ; fruit orchard | juicy berry
vegetable: 蔬菜 青菜 | 菜 素食 沙拉 ; vegetable salad | veggie vegetarian greens
food: 食物 美食 好吃 | 吃 餐 晚餐 午餐 小吃 肚子饿 ; food meal | eat dinner lunch hungry tasty snack
staple: 主食 碳水 面粉 | 米面 饱 ; carbs flour | starch grain wheat dough
sweet: 甜品 糖分 甜 | 甜蜜 点心 甜食 甜点 ; dessert sweet | sugary treat candy
sour: 酸味 酸 | 醋 ; sour | acid acidic
spicy: 辛辣 调味 重口味 | 辣 香料 佐料 湖南 ; spicy seasoning | spice flavor flavour mexico curry
dairy: 乳制品 奶制品 | 奶 牛奶 ; dairy | milky creamy
meat: 肉类 荤菜 | 肉 烤肉 ; meat | beef pork grill
drink: 饮料 解渴 喝 | 口渴 饮品 ; drink beverage | thirsty sip
breakfast: 早餐 早饭 | 早上吃 ; breakfast | brunch
kitchen: 厨房 烹饪 做饭 | 炒菜 厨具 下厨 ; kitchen cooking | cook chef culinary utensil
tableware: 餐具 餐桌 | 碗筷 ; tableware cutlery | dining silverware dish
bake: 烘焙 面包店 | 烤 烤箱 ; baking | bake bakery pastry
restaurant: 餐厅 服务员 | 饭店 点菜 ; restaurant waiter | diner menu
hot: 高温 热 烫 | 火热 炎热 温暖 炽热 ; hot heat | warm boiling burning
fire: 火焰 燃烧 着火 | 火 火灾 点火 ; fire flame | burn blaze
cold: 寒冷 冰冻 低温 | 冷 冰 冰凉 冷冻 冰块 ; cold ice frozen | freezing chilly icy freeze
winter: 冬天 冬季 | 下雪 雪地 雪 滑雪场 ; winter snow | snowy
summer: 夏天 夏季 暑假 | 盛夏 防晒 ; summer | july holiday
rain: 雨天 下雨 | 雨 淋湿 潮湿 雨季 ; rain wet | rainy damp umbrella
weather: 天气 气象 | 预报 气候 ; weather climate | forecast
sky: 天空 高空 天上 | 蓝天 空中 ; sky | heavens air above
space: 太空 宇宙 | 外星 航天 天文 星际 ; space cosmos universe | astronomy orbit nasa outer
night: 夜晚 半夜 深夜 | 晚上 夜里 夜行 黑夜 ; night midnight nocturnal | evening
light: 光芒 发光 照明 | 灯 光 亮 明亮 闪亮 ; light glow bright | shine lamp shining luminous
dark: 黑暗 昏暗 阴暗 | 暗 ; dark dim | darkness shady
water: 水 水流 | 液体 湿 水里 ; water liquid | river flow lake
mountain: 高山 登山 山 | 爬山 攀登 山峰 ; mountain climbing | hill peak summit climb hiking
desert: 沙漠 干旱 | 沙子 干燥 荒漠 ; desert dry | sand arid sahara
tropical: 热带 度假 | 海岛 夏威夷 椰林 ; tropical vacation | hawaii resort paradise
landscape: 风景 大自然 景色 | 地形 自然 地理 ; nature scenery landscape | geography terrain
disaster: 灾难 天灾 | 灾害 危机 毁灭 ; disaster catastrophe | destruction emergency
travel: 旅行 旅游 出国 | 出发 游客 行程 旅途 ; travel tourist journey | trip tourism abroad
vehicle: 交通工具 开车 司机 | 车 汽车 驾驶 交通 ; vehicle driver transport | car traffic drive driving
rail: 铁路 轨道 | 车站 地铁站 ; railway tracks | station rail
road: 马路 道路 | 公路 路 街道 ; road street | route path
air_travel: 航空 机场 | 坐飞机 航班 ; aviation airport | airline pilot
boat: 船只 水手 划船 | 船 帆 甲板 ; boat sailor nautical | shipping deck captain
city: 城市 都市 | 市区 大城市 ; city urban | downtown town metropolis
building: 建筑 盖楼 | 房子 大楼 楼房 建造 ; building architecture | construction structure house
home: 家居 家里 | 家 房间 住宅 客厅 ; home household | house indoors room living
furniture: 家具 木匠 | 坐 ; furniture | ikea seat
sleep: 睡觉 卧室 做梦 | 睡 床上 休息 困 梦 ; sleep bedroom | dream bed nap rest tired
bathroom: 浴室 洗澡 | 卫生间 厕所 洗手间 泡澡 ; bathroom bath | washroom toilet washing
clean: 清洁 打扫 | 干净 卫生 洗 ; clean hygiene | cleaning tidy wash dirt
clothes: 衣服 穿搭 时装 | 穿 服装 衣柜 打扮 ; clothing fashion wardrobe | wear clothes outfit
accessory: 配饰 装扮 | 饰品 首饰 ; accessory | jewelry jewellery ornament
feet: 双脚 走路 | 脚 鞋 鞋子 步行 腿 ; feet walking | foot shoe shoes walk leg legs
head: 头部 头顶 | 头 戴在头上 头发 ; head | hair headgear
face: 脸部 五官 | 脸 面孔 ; face facial | nose mouth
hand: 双手 手指 | 手 手工 ; hand finger | fingers grip
body: 身体 人体 器官 | 解剖 ; body anatomy organ | human
beauty: 美容 化妆 | 漂亮 美丽 美女 ; beauty makeup cosmetics | beautiful pretty
treasure: 宝藏 珍贵 珠宝 | 宝物 贵重 值钱 ; treasure precious jewel | gem valuable riches
money: 金钱 财富 有钱 | 钱 发财 富有 现金 ; money wealth rich | cash finance fortune
shopping: 购物 逛街 | 买 商店 超市 ; shopping store | shop mall buy retail
office: 办公室 上班 | 公司 工作 文件 开会 白领 ; office workplace | work job boss business meeting desk
stationery: 文具 办公用品 | 写字 ; stationery | supplies
school: 学校 上课 学生 | 考试 教室 读书 学习 作业 ; school classroom student | exam homework study education learn
write: 写字 文字 | 写 书写 写作 字 ; writing text | write author letters
read: 阅读 文学 | 书 看书 书籍 故事书 ; reading literature | books book read story
science: 科学 实验 研究 | 化学 物理 实验室 发明 ; science experiment research | chemistry physics laboratory lab invention
medical: 医疗 生病 健康 | 医院 看病 医生 治疗 药 ; medical sick health | hospital doctor medicine cure healing
sport: 体育 运动 奥运会 | 健身 锻炼 比赛 ; sport athlete olympics | exercise fitness game workout
ball: 球类 球场 | 球 踢球 打球 ; ball | court pitch goal
contest: 比赛 冠军 胜利 | 赢 竞争 竞技 获奖 荣誉 ; competition champion victory | win winner contest award prize
fight: 战斗 打架 武术 | 打 格斗 对抗 功夫 ; fight combat martial | battle duel punch
game: 游戏 娱乐 | 玩 桌游 棋牌 ; game gaming | play boardgame
toy: 玩具 童年 | 小朋友 儿童节 ; toy childhood | playtime
child: 儿童 小孩 幼儿园 | 孩子 宝宝 童年 ; child kid kindergarten | children kids nursery young
party: 派对 庆祝 生日 | 聚会 热闹 庆典 ; party celebration birthday | celebrate anniversary
love: 爱情 浪漫 恋爱 | 爱 情侣 约会 情人节 ; love romance romantic | dating couple valentine
wedding: 婚礼 结婚 | 嫁 求婚 蜜月 ; wedding marriage | married honeymoon
christmas: 圣诞节 圣诞 | 平安夜 驯鹿 ; christmas | xmas december
festival: 节日 春节 过年 | 新年 传统节日 中秋 元宵 ; festival holiday | celebration newyear lunar
music: 音乐 旋律 演奏 | 歌曲 唱歌 歌 乐队 ; music melody | song band tune sing
instrument: 乐器 交响乐 | 弹奏 琴 ; instrument orchestra | symphony
dance: 舞蹈 跳舞 | 舞 ; dance | dancing dancer
stage: 舞台 演出 表演 | 剧场 观众 ; performance stage show | audience theatre theater
film: 电影 影视 好莱坞 | 影片 导演 ; movie film hollywood | cinema director
art: 艺术 美术 | 画画 绘画 画家 画 创作 ; art artist creative | drawing draw paint
photo: 摄影 拍照 | 照片 镜头 自拍 ; photography photo | picture selfie
red: 红色 鲜红 | 红 ; red crimson | scarlet
orange: 橙色 橘色 | 橙 ; orange | amber
yellow: 黄色 金黄 | 黄 ; yellow | golden blonde
green: 绿色 碧绿 | 绿 环保 ; green | emerald eco
blue: 蓝色 蔚蓝 | 蓝 ; blue | azure navy
white: 白色 雪白 | 白 ; white | pale
black: 黑色 漆黑 | 黑 ; black | ebony
purple: 紫色 | 紫 ; purple violet | lilac
pink: 粉色 粉红 | 粉 ; pink | rosy
stripe: 条纹 花纹 | 斑纹 ; stripes pattern | striped spotted
round: 圆形 球形 | 圆 圆圈 圈 ; round circle | circular sphere loop
sharp: 锋利 尖锐 扎人 | 尖 刺 切 刀刃 ; sharp pointy | spike cut blade sting stab
long: 细长 长条 | 长 ; long | lengthy stretch
tall: 高大 高耸 | 高 高处 ; tall high | height towering
big: 巨大 庞大 | 大 大型 巨型 重 沉重 ; huge enormous giant | big large massive heavy gigantic
small: 微小 小巧 | 小 迷你 ; tiny small | little mini miniature
fast: 快速 高速 速度 | 快 飞快 加速 ; fast speed quick | rapid racing swift
slow: 缓慢 慢吞吞 | 慢 ; slow | sluggish lazy
soft: 柔软 蓬松 | 软 软绵绵 舒服 ; soft fluffy | cozy comfy gentle plush
hard: 坚硬 坚固 | 硬 结实 ; hard solid | tough sturdy
loud: 吵闹 响亮 噪音 | 吵 声音 大声 ; loud noise | noisy sound bang
glass: 玻璃 透明 易碎 | 碎 ; glass transparent fragile | clear breakable
metal: 金属 钢铁 | 铁 钢 ; metal steel | iron metallic
wood: 木头 木材 | 木 木制 ; wood timber | wooden lumber
paper: 纸张 折纸 | 纸 ; paper | sheet origami
stone: 石头 岩石 | 石 ; stone rock | marble boulder
electric: 电器 通电 充电 | 电 电力 插座 ; electric appliance | electricity power plug charge
computer: 电脑 上网 数码 | 互联网 网络 程序员 软件 ; computer digital internet | online software tech web programming
message: 通讯 联络 消息 | 联系 聊天 寄信 沟通 ; message communication | mail contact chat send
tool: 工具 修理 维修 | 工地 干活 ; tool repair | fix hardware builder
machine: 机械 机器 引擎 | 零件 ; machine mechanical | mechanic engineering
measure: 测量 精准 | 量 数字 数学 计算 ; measurement precise | measure math number count
time: 时间 时刻 | 钟表 几点 倒计时 ; time | hour minute deadline
history: 历史 古代 古老 | 博物馆 考古 从前 ; history ancient | old archaeology museum past
egypt: 埃及 法老 | 尼罗河 ; egypt pharaoh | cairo nile
china: 中国 东方 | 北京 中式 中华 ; china | chinese beijing asia oriental
japan: 日本 东京 | 日式 和风 ; japan tokyo | japanese
france: 法国 巴黎 | 法式 ; france paris | french
italy: 意大利 罗马 | 威尼斯 ; italy rome | italian venice
australia: 澳大利亚 悉尼 | 澳洲 ; australia sydney | aussie
west: 西部 牛仔片 | 美国 德州 ; western texas | wildwest rodeo
royal: 皇室 王国 贵族 | 国王 王 宫廷 皇家 ; royal kingdom | monarch crown noble palace
medieval: 中世纪 骑士团 | 城堡 欧洲 ; medieval | europe castle
war: 战争 武器 军队 | 军事 战场 打仗 兵 ; war weapon army | military battle soldier
pirate: 海盗 掠夺 | 加勒比 ; pirate buccaneer | caribbean plunder
magic: 魔法 咒语 巫术 | 哈利波特 魔术 神奇 ; magic spell sorcery | potter wizard magical
fairytale: 童话 灰姑娘 迪士尼 | 白雪公主 从前 睡前故事 ; fairytale cinderella disney | fable story
myth: 神话 传说 | 神 神兽 幻想 奇幻 ; myth legend fantasy | mythical mythology god
horror: 恐怖 吓人 万圣节 | 可怕 害怕 惊悚 ; scary horror halloween | spooky fear creepy monster
holy: 宗教 神圣 祈祷 | 信仰 拜佛 天堂 ; religion holy prayer | faith heaven sacred
crime: 犯罪 警察 坐牢 | 小偷 罪犯 法律 抓捕 偷 ; crime police jail | criminal law arrest steal
mystery: 秘密 悬疑 侦查 | 推理 谜 神秘 线索 福尔摩斯 ; secret mystery detective | clue hidden sherlock spying
danger: 危险 致命 有毒 | 警告 毒 小心 ; danger deadly poison | dangerous lethal toxic warning
luck: 运气 幸运 | 好运 赌博 许愿 ; luck lucky | gamble chance fortune
hole: 洞 地下 | 地底 挖掘 隧道 ; hole underground | tunnel dig digging
camping: 露营 野餐 户外 | 野外 探险 徒步 ; camping outdoor picnic | hike adventure explore expedition
circus: 马戏团 杂技 | 小丑 ; circus acrobat | juggling
funny: 搞笑 滑稽 | 好笑 笑 幽默 ; funny comedy | laugh joke humor
job: 职业 制服 | 工作服 工种 ; profession uniform | occupation career
person: 人物 角色 | 人 ; person character | human people
family: 家庭 亲人 | 家人 亲戚 长辈 ; family relative | parents
protect: 保护 防护 安全 | 防守 挡住 ; protection safety | protect defend security guard
open_close: 开关 封闭 | 打开 关上 锁住 ; entrance | open close entry
container: 容器 装东西 | 装 盛 收纳 ; container storage | hold store
string: 绳索 缝纫 针线 | 绳子 线 编织 ; sewing fabric | knit rope tie thread textile
wheel: 轮子 滚动 | 轮胎 转动 旋转 ; wheels rolling | roll spin rotate turning
jump: 跳跃 弹跳 | 跳 蹦 ; jumping bouncing | jump hop bounce
smell: 气味 香味 | 香 闻 臭 ; smell scent | aroma stink fragrance
symbol: 标志 象征 | 符号 ; symbol emblem | sign logo
cute: 萌 毛绒 | 可爱 ; cute cuddly | adorable
deep_sea: 深海 潜艇 | 海沟 ; deepsea | abyss submarine
egg: 下蛋 孵化 | 蛋 ; hatching eggs | egg lay
news: 新闻 媒体 | 记者 报道 ; news media | journalist press
brave: 勇敢 英雄 | 勇气 救人 救援 ; hero brave | courage rescue
`;

export interface ClueNames {
  /** Said by an AI captain, most natural first. */
  spoken: string[];
  /** Understood by an AI guesser, spoken names included. */
  understood: string[];
}

export interface CodewordTag {
  id: string;
  zh: ClueNames;
  en: ClueNames;
}

function parseNames(text: string): ClueNames {
  const [spoken, more] = text.split('|').map((part) => part.trim().split(/\s+/).filter(Boolean));
  return { spoken, understood: [...spoken, ...more] };
}

export const CODEWORD_TAGS: readonly CodewordTag[] = TAG_LINES.trim()
  .split('\n')
  .map((line) => {
    const [id, names] = [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)];
    const [zh, en] = names.split(';');
    return { id: id.trim(), zh: parseNames(zh), en: parseNames(en) };
  });
