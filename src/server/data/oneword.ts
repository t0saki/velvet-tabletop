import type { LocalizedText } from '../../shared/types/common.js';
import type { Language } from '../../shared/types.js';
import type { OnewordAnswer } from '../../shared/types/oneword.js';
import { ONEWORD_PACKS } from './onewordPacks/index.js';

export interface OnewordEntry extends OnewordAnswer {
  /** A key of ONEWORD_CATEGORIES. */
  categoryId: string;
  /** What an AI player may write, the most obvious first. */
  clues: LocalizedText[];
}

/**
 * Chinese/other names | English/other names | clues, most obvious first: a Chinese and an English
 * word for the same idea, or for another one where that says more in the language.
 *
 * These are the everyday answers: things that children and grandparents both know. The themed
 * lists in onewordPacks hold what a fan or a student of the subject knows. Clues use the same few
 * words for the same idea (红色, 水果, 甜): AI writers then collide now and then, and an AI
 * guesser can mix up two answers that share them.
 */
const CLASSIC = `
苹果 | Apple | 红色 red, 牛顿 Newton, 白雪公主 Snow-White, 手机 phone, 甜 fruit, 脆 crunchy, 派 pie, 医生 doctor, 树 tree
香蕉 | Banana | 黄色 yellow, 猴子 monkey, 剥皮 peel, 弯 curved, 滑倒 slip, 水果 fruit, 热带 tropical, 船 boat, 奶昔 smoothie
西瓜 | Watermelon | 夏天 summer, 绿色 green, 籽 seeds, 红色 red, 水果 fruit, 圆 round, 勺子 spoon, 条纹 stripes, 解渴 juicy
葡萄/提子 | Grape/Grapes | 酒 wine, 紫色 purple, 一串 bunch, 水果 fruit, 狐狸 fox, 藤 vine, 新疆 Xinjiang, 圆 round, 晒干 raisin
草莓/士多啤梨 | Strawberry | 红色 red, 奶油 cream, 果酱 jam, 水果 fruit, 甜 sweet, 春天 spring, 籽 seeds, 蛋糕 cake, 采摘 picking
柠檬 | Lemon | 酸 sour, 黄色 yellow, 茶 tea, 维生素 vitamin, 水果 fruit, 清新 fresh, 皱眉 grimace, 蜂蜜 honey, 切片 slice
菠萝/凤梨 | Pineapple | 披萨 pizza, 刺 spiky, 热带 tropical, 黄色 yellow, 水果 fruit, 夏威夷 Hawaii, 海绵宝宝 SpongeBob, 盐水 saltwater, 皇冠 crown
椰子 | Coconut | 海南 Hainan, 沙滩 beach, 热带 tropical, 硬 hard, 吸管 straw, 树 tree, 牛奶 milk, 岛 island, 白色 white
桃子/桃/水蜜桃 | Peach | 粉色 pink, 孙悟空 Wukong, 毛 fuzzy, 水果 fruit, 长寿 longevity, 甜 sweet, 夏天 summer, 仙女 fairy, 核 pit
樱桃/车厘子 | Cherry | 红色 red, 小 small, 蛋糕 cake, 水果 fruit, 耳环 earring, 核 pit, 智利 Chile, 贵 expensive, 顶上 topping
西红柿/番茄 | Tomato | 鸡蛋 egg, 酱 ketchup, 薯条 fries, 蔬菜 vegetable, 沙拉 salad, 汤 soup, 圆 round, 意面 spaghetti, 多汁 juicy
胡萝卜/红萝卜 | Carrot | 兔子 rabbit, 橙色 orange, 雪人 snowman, 蔬菜 vegetable, 眼睛 eyes, 马 horse, 脆 crunchy, 土 soil, 维生素 vitamin
土豆/马铃薯/洋芋 | Potato | 薯条 fries, 地下 underground, 蔬菜 vegetable, 沙发 couch, 泥 mashed, 炖牛肉 stew, 发芽 sprout, 爱尔兰 Ireland, 削皮 peel
辣椒 | Chili/Chilli/Chili pepper/Pepper | 红色 red, 火锅 hotpot, 四川 Sichuan, 喝水 thirst, 墨西哥 Mexico, 冒汗 sweat, 烫 hot, 蔬菜 vegetable, 刺激 spicy
大蒜/蒜 | Garlic | 吸血鬼 vampire, 口臭 breath, 白色 white, 饺子 dumpling, 面包 bread, 臭 smelly, 厨房 kitchen, 瓣 clove, 调料 seasoning
洋葱 | Onion | 流泪 tears, 切 chop, 层 layers, 史莱克 Shrek, 蔬菜 vegetable, 圈 rings, 紫色 purple, 汉堡 burger, 厨房 kitchen
玉米/苞米 | Corn/Maize | 爆开 pop, 黄色 yellow, 农田 field, 烤 grill, 电影院 cinema, 须 silk, 粒 kernel, 蔬菜 vegetable, 鸡饲料 feed
蘑菇 | Mushroom | 森林 forest, 毒 poison, 马里奥 Mario, 伞 umbrella, 雨后 rain, 汤 soup, 云南 Yunnan, 真菌 fungus, 披萨 pizza
南瓜 | Pumpkin | 万圣节 Halloween, 橙色 orange, 灰姑娘 Cinderella, 灯笼 lantern, 秋天 autumn, 派 pie, 蔬菜 vegetable, 马车 carriage, 粥 porridge
鸡蛋/蛋 | Egg/Eggs | 早餐 breakfast, 壳 shell, 煎 fry, 番茄 tomato, 圆 oval, 复活节 Easter, 黄色 yolk, 孵化 hatch, 易碎 fragile
面包 | Bread | 早餐 breakfast, 法国 France, 黄油 butter, 烤箱 oven, 酵母 yeast, 小麦 wheat, 三明治 sandwich, 鸽子 pigeon, 超市 bakery
蛋糕/生日蛋糕 | Cake/Birthday cake | 生日 birthday, 蜡烛 candle, 奶油 cream, 甜 sweet, 婚礼 wedding, 许愿 wish, 切 slice, 草莓 strawberry, 庆祝 party
饼干/曲奇 | Cookie/Biscuit | 牛奶 milk, 圣诞老人 Santa, 甜 sweet, 脆 crunchy, 奥利奥 Oreo, 罐子 jar, 巧克力 chocolate, 零食 snack, 下午茶 tea
巧克力 | Chocolate | 情人节 Valentine, 甜 sweet, 黑色 dark, 可可 cocoa, 瑞士 Switzerland, 融化 melt, 礼物 gift, 狗 dog, 零食 snack
冰淇淋/冰激凌/雪糕 | Ice cream/Gelato | 夏天 summer, 甜 sweet, 融化 melt, 蛋筒 cone, 香草 vanilla, 冷 cold, 舔 lick, 意大利 Italy, 小孩 children
棉花糖 | Cotton candy/Candy floss/Marshmallow | 云 cloud, 甜 sweet, 粉色 pink, 游乐园 fair, 小孩 children, 软 soft, 蓬松 fluffy, 粘手 sticky, 白色 white
口香糖/泡泡糖 | Chewing gum/Gum/Bubblegum | 嚼 bubble, 薄荷 mint, 鞋底 shoe, 粘 sticky, 清新 breath, 新加坡 Singapore, 吹 blow, 甜 sweet, 牙齿 teeth
蜂蜜 | Honey | 甜 sweet, 小熊维尼 Winnie, 黄色 golden, 花 flower, 昆虫 insect, 粘 sticky, 柠檬 lemon, 罐子 jar, 熊 bear
米饭/白饭/大米 | Rice | 白色 white, 筷子 chopsticks, 碗 bowl, 亚洲 Asia, 农田 field, 寿司 sushi, 主食 staple, 南方 paddy, 炒 fried
面条/面 | Noodles/Noodle | 长 long, 筷子 chopsticks, 汤 soup, 兰州 Lanzhou, 生日 birthday, 意大利 Italy, 泡 instant, 吸 slurp, 碗 bowl
饺子/水饺 | Dumpling/Dumplings | 春节 festival, 醋 vinegar, 馅 filling, 北方 northern, 包 wrap, 除夕 reunion, 蒸 steamed, 大蒜 garlic, 硬币 coin
火锅 | Hotpot | 四川 Sichuan, 辣 spicy, 毛肚 tripe, 冬天 winter, 聚餐 gathering, 红汤 broth, 涮 dip, 筷子 chopsticks, 羊肉 lamb
寿司 | Sushi | 日本 Japan, 生鱼 fish, 米饭 rice, 芥末 wasabi, 海苔 seaweed, 卷 roll, 酱油 soy, 转盘 conveyor, 新鲜 raw
披萨/比萨 | Pizza | 意大利 Italy, 芝士 cheese, 外卖 delivery, 圆 round, 菠萝 pineapple, 三角形 triangle, 烤箱 oven, 忍者神龟 turtles, 分享 slice
汉堡/汉堡包 | Hamburger/Burger | 麦当劳 McDonald's, 薯条 fries, 牛肉 beef, 美国 America, 可乐 cola, 快餐 fast, 德国 Germany, 夹 bun, 芝士 cheese
薯条 | Fries/French fries/Chips | 番茄酱 ketchup, 土豆 potato, 麦当劳 McDonald's, 汉堡 burger, 炸 crispy, 盐 salt, 海鸥 seagull, 金色 golden, 快餐 fast
豆腐 | Tofu | 白色 white, 软 soft, 麻婆 mapo, 臭 smelly, 素食 vegetarian, 煎 soy, 方块 cube, 汤 soup, 嫩 silky
火腿 | Ham | 猪 pig, 金华 Jinhua, 三明治 sandwich, 西班牙 Spain, 咸 salty, 粉色 pink, 圣诞 Christmas, 切片 slice, 肉 meat
牛排 | Steak | 刀叉 knife, 五分熟 rare, 餐厅 restaurant, 红酒 wine, 煎 sizzling, 黑胡椒 peppercorn, 肉 meat, 约会 date, 贵 expensive
奶酪/芝士/起司 | Cheese | 老鼠 mouse, 披萨 pizza, 黄色 yellow, 洞 holes, 法国 France, 拍照 photo, 拉丝 melted, 瑞士 Switzerland, 臭 smelly
咖啡 | Coffee | 早晨 morning, 苦 bitter, 提神 awake, 星巴克 Starbucks, 豆 bean, 杯子 mug, 黑色 black, 拿铁 latte, 加班 office
奶茶/珍珠奶茶 | Milk tea/Bubble tea/Boba | 珍珠 pearls, 台湾 Taiwan, 吸管 straw, 甜 sweet, 排队 queue, 半糖 sugar, 外卖 delivery, 塑料杯 cup, 下午 afternoon
可乐/可口可乐 | Cola/Coke/Coca-Cola | 气泡 bubbles, 汉堡 burger, 黑色 black, 百事 Pepsi, 打嗝 burp, 甜 sweet, 冰 ice, 罐子 can, 曼妥思 Mentos
啤酒 | Beer | 德国 Germany, 青岛 Qingdao, 泡沫 foam, 烧烤 bar, 小龙虾 crayfish, 肚子 belly, 夏天 summer, 世界杯 football, 干杯 cheers
牛奶/奶 | Milk | 白色 white, 早餐 breakfast, 钙 calcium, 猫 cat, 婴儿 baby, 盒子 carton, 麦片 cereal, 咖啡 coffee, 草原 dairy
糖葫芦/冰糖葫芦 | Candied hawthorn/Tanghulu/Candied fruit | 山楂 red, 北京 Beijing, 串 skewer, 冬天 winter, 甜 sweet, 酸 sour, 街头 street, 脆 crunchy, 小孩 children
粽子 | Zongzi/Rice dumpling | 端午 dragon-boat, 屈原 Quyuan, 竹叶 leaf, 糯米 sticky, 绑 string, 三角形 triangle, 甜咸 debate, 龙舟 rowing, 五月 June
月饼 | Mooncake | 中秋 autumn, 嫦娥 Chang'e, 莲蓉 lotus, 圆 round, 礼盒 box, 团圆 reunion, 甜 sweet, 蛋黄 yolk, 节日 festival
汤圆/元宵 | Tangyuan/Sweet dumpling | 芝麻 sesame, 甜 sugar, 软 chewy, 团聚 reunion, 糯米 sticky, 灯笼 lantern, 白色 white, 冬至 solstice, 烫 hot
猫/猫咪/小猫 | Cat/Kitten | 老鼠 mouse, 宠物 pet, 胡子 whiskers, 鱼 fish, 九条命 nine, 傲娇 aloof, 爪子 claws, 盒子 box, 埃及 Egypt
狗/小狗/狗狗 | Dog/Puppy | 宠物 pet, 骨头 bone, 忠诚 loyal, 遛 walk, 汪 bark, 看门 guard, 尾巴 tail, 导盲 guide, 飞盘 frisbee
兔子/兔 | Rabbit/Bunny | 胡萝卜 carrot, 耳朵 ears, 白色 white, 乌龟 tortoise, 复活节 Easter, 跳 hop, 月亮 moon, 宠物 pet, 爱丽丝 Alice
老虎/虎 | Tiger | 条纹 stripes, 森林 jungle, 王 king, 武松 Wusong, 屁股 fierce, 动物园 zoo, 橙色 orange, 猛兽 predator, 东北 Siberia
狮子 | Lion | 非洲 Africa, 草原 savanna, 辛巴 Simba, 王 king, 鬃毛 mane, 动物园 zoo, 吼 roar, 新加坡 Singapore, 猛兽 predator
大象 | Elephant | 鼻子 trunk, 非洲 Africa, 泰国 Thailand, 灰色 grey, 动物园 zoo, 重 heavy, 曹冲 memory, 耳朵 ears, 牙 ivory
长颈鹿 | Giraffe | 脖子 neck, 高 tall, 非洲 Africa, 动物园 zoo, 斑点 spots, 叶子 leaf, 草原 savanna, 围巾 scarf, 黄色 yellow
熊猫/大熊猫 | Panda/Giant panda | 竹子 bamboo, 四川 Sichuan, 黑白 black, 国宝 treasure, 中国 China, 功夫 kung-fu, 可爱 cute, 动物园 zoo, 眼圈 bear
猴子/猴 | Monkey | 香蕉 banana, 孙悟空 Wukong, 爬树 climb, 动物园 zoo, 峨眉山 mountain, 尾巴 tail, 调皮 naughty, 进化 evolution, 马戏团 circus
企鹅 | Penguin | 南极 Antarctica, 冰 ice, 黑白 black, 冷 cold, 鸟 bird, 腾讯 Tencent, 燕尾服 tuxedo, 摇摆 waddle, 鱼 fish
袋鼠 | Kangaroo | 澳大利亚 Australia, 跳 jump, 妈妈 pouch, 拳击 boxing, 外卖 Joey, 尾巴 tail, 宝宝 mother, 动物园 zoo, 沙漠 outback
骆驼 | Camel | 沙漠 desert, 双峰 hump, 埃及 Egypt, 水 water, 丝绸之路 caravan, 稻草 straw, 动物园 zoo, 骑 ride, 耐力 endurance
马 | Horse | 骑 ride, 草原 prairie, 跑 gallop, 白龙 Mongolia, 牛仔 cowboy, 胡萝卜 carrot, 鞍 saddle, 特洛伊 Troy, 农场 farm
奶牛/牛 | Cow | 农场 farm, 黑白 spots, 草 grass, 哞 moo, 荷兰 Netherlands, 冰淇淋 milk, 草原 pasture, 印度 India, 皮革 leather
猪/小猪 | Pig/Piglet | 八戒 bacon, 懒 lazy, 粉色 pink, 佩奇 Peppa, 农场 farm, 胖 fat, 泥 mud, 储蓄罐 bank, 睡觉 snout
羊/绵羊/山羊 | Sheep/Lamb/Goat | 毛衣 wool, 白色 white, 农场 farm, 失眠 counting, 狼 wolf, 草 grass, 新西兰 New-Zealand, 咩 baa, 肖恩 Shaun
鸭子/鸭 | Duck | 北京 Peking, 黄色 yellow, 嘎嘎 quack, 游泳 swim, 唐老 Donald, 池塘 pond, 浴缸 bathtub, 丑小 ugly, 烤 roast
公鸡/鸡 | Rooster/Chicken/Cock | 早晨 morning, 打鸣 crow, 农场 farm, 闹钟 alarm, 法国 France, 羽毛 feather, 红冠 comb, 日出 sunrise, 太阳 wake
老鼠/鼠 | Mouse/Rat | 猫 cat, 奶酪 cheese, 杰瑞 Jerry, 米奇 Mickey, 小偷 tail, 电脑 computer, 洞 hole, 灰色 grey, 下水道 trap
蛇 | Snake | 毒 venom, 白娘子 Eden, 长 long, 冷血 cold-blooded, 草丛 grass, 蜕皮 shed, 滑 slither, 青色 green, 伊甸园 hiss
青蛙/蛙 | Frog | 绿色 green, 王子 prince, 池塘 pond, 荷叶 lily, 跳 jump, 蝌蚪 tadpole, 井底 well, 舌头 tongue, 夏夜 croak
乌龟/龟 | Turtle/Tortoise | 慢 slow, 壳 shell, 兔子 rabbit, 长寿 longevity, 忍者 ninja, 沙滩 beach, 绿色 green, 缩头 hide, 池塘 pond
鲨鱼 | Shark | 牙齿 teeth, 大海 ocean, 危险 danger, 血 blood, 鳍 fin, 大白 white, 斯皮尔伯格 Jaws, 尖叫 scream, 冲浪 predator
鲸鱼/鲸/蓝鲸 | Whale/Blue whale | 大海 ocean, 巨大 huge, 喷水 spout, 蓝色 blue, 哺乳动物 mammal, 歌声 song, 白色 Moby, 搁浅 beached, 匹诺曹 Jonah
海豚 | Dolphin | 聪明 smart, 跳 jump, 水族馆 aquarium, 表演 show, 声呐 sonar, 灰色 grey, 友好 friendly, 哺乳动物 mammal, 波浪 waves
章鱼/八爪鱼 | Octopus | 八 eight, 小丸子 takoyaki, 墨 ink, 触手 tentacles, 大海 ocean, 吸盘 suckers, 保罗 Paul, 软 soft, 紫色 purple
螃蟹/大闸蟹 | Crab | 横着走 sideways, 钳子 claws, 阳澄湖 pinch, 沙滩 beach, 红色 red, 秋天 autumn, 壳 shell, 海鲜 seafood, 醋 vinegar
蝴蝶 | Butterfly | 花 flower, 毛毛虫 caterpillar, 翅膀 wings, 梁祝 lovers, 飞 flutter, 彩色 colorful, 庄子 effect, 标本 specimen, 春天 spring
蜜蜂 | Bee/Honeybee | 花 flower, 刺 sting, 黄色 yellow, 嗡嗡 buzz, 勤劳 busy, 女王 queen, 巢 hive, 昆虫 insect, 舞蹈 dance
蚊子 | Mosquito | 夏天 summer, 血 blood, 痒 itchy, 嗡嗡 buzz, 包 bite, 夜晚 night, 花露水 net, 疟疾 malaria, 拍 slap
蜘蛛 | Spider | 网 web, 八 eight, 腿 legs, 彼得帕克 Parker, 害怕 scary, 角落 corner, 毒 venom, 黑色 black, 昆虫 Charlotte
蜗牛 | Snail | 慢 slow, 壳 shell, 法国 France, 雨后 rain, 房子 house, 粘液 slime, 花园 garden, 周杰伦 trail, 触角 antennae
恐龙 | Dinosaur | 灭绝 extinct, 侏罗纪 Jurassic, 化石 fossil, 霸王 T-Rex, 博物馆 museum, 巨大 huge, 陨石 meteor, 爬行动物 reptile, 小孩 children
龙 | Dragon | 中国 China, 火 fire, 传说 legend, 皇帝 emperor, 飞 fly, 公主 princess, 舞 dance, 珠子 scales, 宝藏 treasure
独角兽 | Unicorn | 彩虹 rainbow, 白马 horse, 传说 legend, 魔法 magic, 创业公司 startup, 公主 princess, 纯洁 pure, 森林 forest, 闪亮 sparkle
鹦鹉 | Parrot | 学舌 repeat, 海盗 pirate, 彩色 colorful, 说话 talk, 鸟 bird, 热带 tropical, 宠物 pet, 羽毛 feather, 绿色 green
猫头鹰 | Owl | 夜晚 night, 哈利波特 Hogwarts, 智慧 wise, 眼睛 eyes, 鸟 bird, 田鼠 mouse, 森林 forest, 树洞 hoot, 失眠 awake
孔雀 | Peacock | 开屏 tail, 骄傲 proud, 云南 Yunnan, 羽毛 feather, 鸟 bird, 蓝色 blue, 杨丽萍 dance, 眼睛 eyes, 彩色 colorful
太阳/日 | Sun | 热 hot, 早晨 morning, 夏天 summer, 天空 sky, 黄色 yellow, 防晒 burn, 圆 round, 向日葵 star, 东方 east
月亮/月球/月 | Moon | 夜晚 night, 嫦娥 Apollo, 圆 round, 中秋 lunar, 狼人 werewolf, 阿姆斯特朗 Armstrong, 天空 sky, 李白 tide, 奶酪 cheese
星星/星 | Star/Stars | 夜晚 night, 许愿 wish, 闪亮 twinkle, 天空 sky, 五角 five, 好莱坞 Hollywood, 望远镜 telescope, 梵高 galaxy, 圣诞树 bright
彩虹 | Rainbow | 七 seven, 雨后 storm, 颜色 colors, 天空 sky, 桥 bridge, 金币 gold, 独角兽 unicorn, 赤橙黄绿 spectrum, 骄傲 pride
闪电 | Lightning | 雷 thunder, 暴风雨 storm, 快 fast, 富兰克林 Franklin, 哈利波特 scar, 天空 sky, 麦昆 McQueen, 宙斯 Zeus, 危险 danger
雪花/雪 | Snowflake/Snow | 冬天 winter, 白色 white, 冷 cold, 六角 hexagon, 圣诞 Christmas, 艾莎 Elsa, 飘 fall, 融化 melt, 啤酒 unique
雪人 | Snowman | 冬天 winter, 胡萝卜 carrot, 奥拉夫 Olaf, 白色 white, 融化 melt, 围巾 scarf, 小孩 children, 纽扣 buttons, 喜马拉雅 Frosty
台风/飓风 | Typhoon/Hurricane | 沿海 coast, 停课 swirl, 夏天 summer, 名字 names, 眼 eye, 暴雨 rain, 毁坏 damage, 停电 storm, 旋转 spin
地震 | Earthquake | 摇 shake, 日本 Japan, 灾难 disaster, 裂缝 crack, 逃跑 escape, 板块 tectonic, 桌子底下 Richter, 四川 magnitude, 倒塌 collapse
火山 | Volcano | 岩浆 lava, 喷发 erupt, 热 hot, 富士 Fuji, 夏威夷 Hawaii, 庞贝 Pompeii, 危险 danger, 灰 ash, 温泉 crater
瀑布 | Waterfall | 李白 Niagara, 黄果树 cascade, 流水 river, 尼亚加拉 cliff, 高 high, 飞流直下 mist, 轰鸣 roar, 彩虹 rainbow, 桂林 barrel
沙漠 | Desert | 骆驼 camel, 干 dry, 热 hot, 仙人掌 cactus, 撒哈拉 Sahara, 绿洲 oasis, 金字塔 pyramid, 蜃景 mirage, 口渴 thirst
岛/岛屿/海岛 | Island | 椰子 coconut, 大海 ocean, 鲁滨逊 Crusoe, 度假 vacation, 孤独 lonely, 沙滩 beach, 台湾 Hawaii, 宝藏 treasure, 船 boat
森林/树林 | Forest/Woods | 树 tree, 绿色 green, 小红帽 wolf, 迷路 lost, 动物 animals, 氧气 oxygen, 蘑菇 mushroom, 露营 camping, 火灾 wildfire
沙滩/海滩 | Beach | 大海 sea, 夏天 summer, 比基尼 bikini, 贝壳 shell, 城堡 castle, 排球 volleyball, 防晒 sunscreen, 脚印 footprints, 度假 vacation
南极 | Antarctica/South Pole/Antarctic | 企鹅 penguin, 冷 cold, 冰 ice, 科考 expedition, 白色 white, 冰川 glacier, 磁场 compass, 融化 melting, 尽头 bottom
仙人掌 | Cactus | 沙漠 desert, 刺 spiky, 绿色 green, 墨西哥 Mexico, 干 dry, 花盆 pot, 电脑 plant, 骆驼 camel, 疼 ouch
玫瑰/玫瑰花 | Rose/Roses | 红色 red, 情人节 Valentine, 刺 thorns, 小王子 prince, 爱情 love, 花 flower, 礼物 gift, 香味 perfume, 泰坦尼克 Titanic
向日葵 | Sunflower | 梵高 Gogh, 黄色 yellow, 瓜子 seeds, 太阳 face, 花 blossom, 夏天 summer, 转头 turning, 植物大战僵尸 zombies, 高 tall
竹子/竹 | Bamboo | 熊猫 panda, 绿色 green, 笋 shoots, 节 segments, 凉席 chopsticks, 高 tall, 郑板桥 China, 空心 hollow, 生长 fast
圣诞树 | Christmas tree | 十二月 December, 礼物 presents, 星星 star, 灯 lights, 绿色 green, 冬天 winter, 装饰 ornaments, 松 pine, 袜子 Santa
雨伞/伞 | Umbrella | 天气 rain, 湿 wet, 撑 open, 许仙 handle, 蕾哈娜 Rihanna, 出门 weather, 蘑菇 Poppins, 忘记 forget, 英国 London
眼镜 | Glasses/Spectacles/Eyeglasses | 近视 nearsighted, 看 see, 鼻子 nose, 哈利波特 Potter, 读书 reading, 度数 lens, 书呆子 nerd, 框 frame, 老师 vision
手表/腕表 | Watch/Wristwatch | 时间 time, 瑞士 Switzerland, 劳力士 Rolex, 腕 wrist, 指针 hands, 滴答 tick, 贵 expensive, 詹姆斯邦德 Bond, 礼物 gift
钥匙 | Key/Keys | 锁 lock, 门 door, 忘带 lost, 汽车 car, 口袋 pocket, 金属 metal, 打开 open, 钢琴 piano, 串 ring
镜子 | Mirror | 白雪公主 Snow-White, 自己 self, 反射 reflection, 化妆 makeup, 浴室 bathroom, 打碎 broken, 魔法 magic, 美丽 vanity, 理发店 wall
牙刷 | Toothbrush | 早晨 morning, 薄荷 mint, 浴室 bathroom, 嘴巴 mouth, 白色 white, 电动 electric, 酒店 hotel, 泡沫 foam, 医生 dentist
肥皂/香皂 | Soap | 泡泡 bubbles, 洗手 hands, 滑 slippery, 浴室 bathroom, 干净 clean, 味道 scent, 细菌 germs, 手工 handmade, 油污 grease
枕头 | Pillow | 睡觉 sleep, 床 bed, 软 soft, 羽毛 feather, 大战 fight, 梦 dream, 脖子 neck, 酒店 hotel, 口水 drool
沙发 | Sofa/Couch | 客厅 lounge, 电视 television, 软 soft, 坐 sit, 宜家 IKEA, 躺平 lazy, 靠垫 cushion, 皮 leather, 老友记 Friends
椅子 | Chair | 坐 sit, 书桌 table, 四条腿 legs, 办公室 office, 木头 wood, 转 wheels, 音乐 musical, 家具 furniture, 教室 classroom
灯泡 | Light bulb/Lightbulb | 爱迪生 Edison, 发明 invention, 亮 bright, 点子 idea, 玻璃 glass, 电 electricity, 约会 filament, 圆 round, 天花板 ceiling
蜡烛 | Candle | 生日 birthday, 火 flame, 停电 blackout, 蛋糕 cake, 浪漫 romantic, 融化 wax, 香薰 scent, 老师 teacher, 教堂 church
冰箱 | Refrigerator/Fridge | 冷 cold, 厨房 kitchen, 食物 food, 剩菜 leftovers, 大象 elephant, 磁铁 magnet, 门 door, 牛奶 milk, 夜宵 snack
洗衣机 | Washing machine/Washer | 转 spin, 脏 dirty, 袜子 socks, 泡沫 foam, 阳台 laundry, 水 water, 甩干 dryer, 滚筒 drum, 干净 clean
空调/冷气 | Air conditioner/AC/Aircon | 夏天 summer, 冷 cold, 遥控器 remote, 电费 electricity, 西瓜 hot, 感冒 sneeze, 办公室 office, 二十六度 temperature, 救命 cool
电视/电视机 | Television/TV | 客厅 lounge, 遥控器 remote, 沙发 sofa, 新闻 news, 频道 channel, 连续剧 series, 屏幕 screen, 广告 commercials, 看 watch
手机/智能手机 | Phone/Smartphone/Mobile phone/Cellphone | 微信 WhatsApp, 充电 charger, 苹果 Apple, 自拍 selfie, 屏幕 screen, 低头 text, 华为 Samsung, 口袋 pocket, 上瘾 addiction
电脑/计算机 | Computer | 键盘 keyboard, 办公室 office, 游戏 games, 鼠标 mouse, 屏幕 screen, 程序员 programmer, 病毒 virus, 死机 crash, 联想 Lenovo
相机/照相机 | Camera | 拍照 photo, 旅行 travel, 微笑 smile, 佳能 Canon, 闪光 flash, 镜头 lens, 回忆 memories, 胶卷 film, 三脚架 tripod
耳机 | Headphones/Earphones/Earbuds | 音乐 music, 地铁 subway, 蓝牙 Bluetooth, 降噪 noise, 缠绕 tangled, 听 listen, 无线 wireless, 苹果 Apple, 安静 private
闹钟 | Alarm clock/Alarm | 早晨 morning, 起床 wake, 响 ring, 迟到 late, 讨厌 annoying, 时间 time, 赖床 snooze, 周一 Monday, 床头 bedside
雨衣 | Raincoat | 湿 wet, 黄色 yellow, 小孩 children, 外卖员 weather, 防水 waterproof, 电动车 storm, 塑料 plastic, 帽子 hood, 靴子 boots
帽子 | Hat/Cap | 头 head, 冬天 winter, 太阳 sun, 魔术师 magician, 变魔术 rabbit, 牛仔 cowboy, 分院 wizard, 圣诞 Santa, 秃 bald
袜子 | Sock/Socks | 脚 feet, 臭 smelly, 圣诞 Christmas, 一双 pair, 鞋 shoes, 洞 hole, 丢失 missing, 洗衣机 laundry, 多比 Dobby
高跟鞋 | High heels/Heels/Stilettos | 灰姑娘 Cinderella, 女人 woman, 疼 pain, 优雅 elegant, 红色 red, 派对 party, 扭脚 ankle, 模特 model, 婚礼 wedding
牛仔裤 | Jeans/Denim | 蓝色 blue, 李维斯 Levi's, 口袋 pocket, 破洞 ripped, 乔布斯 Jobs, 紧身 skinny, 休闲 casual, 美国 America, 西部 cowboy
领带 | Tie/Necktie | 西装 suit, 办公室 office, 脖子 neck, 父亲节 father, 正式 formal, 面试 interview, 打结 knot, 红色 stripes, 男人 businessman
口红/唇膏 | Lipstick | 嘴 mouth, 化妆 makeup, 亲吻 kiss, 迪奥 Dior, 女朋友 girlfriend, 色号 shade, 包 purse, 衬衫 collar, 礼物 gift
戒指 | Ring | 婚礼 wedding, 钻石 diamond, 求婚 propose, 无名 finger, 佛罗多 Frodo, 金 gold, 承诺 promise, 圆 circle, 珠宝 jewelry
钻石 | Diamond | 闪亮 sparkle, 求婚 propose, 贵 expensive, 硬 hardest, 永恒 forever, 珠宝 jewelry, 扑克 cards, 南非 Africa, 小偷 thief
书包/背包 | Backpack/Schoolbag | 学校 school, 重 heavy, 肩膀 shoulders, 旅行 hiking, 学生 student, 拉链 zipper, 课本 books, 开学 September, 午饭 carry
铅笔 | Pencil | 橡皮 eraser, 写 write, 学校 school, 素描 sketch, 考试 exam, 削 sharpen, 木头 wood, 黄色 yellow, 达芬奇 lead
剪刀 | Scissors | 石头 rock, 布 paper, 锋利 sharp, 理发 haircut, 裁缝 tailor, 爱德华 Edward, 两半 cut, 手工 crafts, 左撇子 hairdresser
书/书本 | Book/Books | 借 library, 读 read, 页 pages, 作家 author, 知识 knowledge, 哈利波트 Potter, 封面 cover, 考试 study, 虫 worm
字典/词典 | Dictionary | 单词 words, 新华 Oxford, 厚 thick, 学校 school, 查 lookup, 意思 meaning, 拼音 spelling, 牛津 Webster, 部首 alphabet
地图 | Map | 迷路 lost, 宝藏 treasure, 旅行 travel, 导航 navigation, 世界 world, 指南针 compass, 海盗 pirate, 高德 Google, 比例 scale
地球仪 | Globe | 圆 round, 学校 school, 世界 world, 转 spin, 国家 countries, 蓝色 blue, 上课 geography, 桌上 desk, 旅行 travel
望远镜 | Telescope/Binoculars | 星星 stars, 看 far, 伽利略 Galileo, 天文 astronomy, 月亮 moon, 哈勃 Hubble, 海盗 pirate, 两只眼 lens, 偷看 spy
温度计/体温计 | Thermometer | 发烧 fever, 水银 mercury, 医院 hospital, 热 hot, 三十八 degrees, 腋下 tongue, 冷 cold, 天气 weather, 感冒 flu
磁铁/吸铁石 | Magnet | 吸 attract, 南北 poles, 冰箱 fridge, 指南针 compass, 金属 iron, 科学 X-Men, 物理 physics, 异性 opposite, 红蓝 horseshoe
梯子 | Ladder | 爬 climb, 高 high, 消防员 firefighter, 屋顶 roof, 黑猫 unlucky, 蛇 snakes, 换灯泡 bulb, 步步 rungs, 刷墙 painter
锤子 | Hammer | 钉 nail, 雷神 Thor, 工具 tool, 法官 judge, 砸 smash, 拇指 thumb, 木工 carpenter, 铁匠 blacksmith, 墙 wall
胶水 | Glue | 粘 sticky, 纸 paper, 修补 repair, 手工 crafts, 白色 white, 手指 fingers, 学校 school, 固定 fix, 模型 model
气球 | Balloon | 生日 birthday, 飞屋环游记 Up, 氦 helium, 派对 party, 爆炸 pop, 小丑 clown, 飘 float, 红色 red, 小孩 children
风筝 | Kite | 春天 spring, 线 string, 天空 sky, 飞 fly, 公园 park, 潍坊 festival, 追 runner, 小孩 children, 富兰克林 Franklin
积木/乐高 | Building blocks/Lego/Blocks | 小孩 children, 丹麦 Denmark, 踩到 ouch, 城堡 castle, 彩色 colorful, 拼 assemble, 玩具 toy, 塑料 plastic, 想象力 imagination
拼图 | Jigsaw puzzle/Puzzle/Jigsaw | 一千块 pieces, 耐心 patience, 缺一块 missing, 桌子 table, 边角 edge, 雨天 rainy, 画 picture, 完整 complete, 玩具 toy
魔方 | Rubik's Cube/Magic cube | 六面 six, 颜色 colors, 转 twist, 天才 genius, 匈牙利 Hungary, 公式 algorithm, 还原 solve, 秒表 speed, 玩具 toy
骰子/色子 | Dice/Die | 六 six, 运气 luck, 赌场 casino, 点数 dots, 摇 roll, 方块 cube, 大话 Monopoly, 拉斯维加斯 Vegas, 随机 random
扑克/扑克牌 | Poker/Playing cards/Cards | 国王 king, 斗地主 bluff, 赌场 casino, 红桃 hearts, 五十四 deck, 小丑 joker, 洗 shuffle, 德州 Texas, 魔术 magic
麻将 | Mahjong | 四川 four, 四个人 tiles, 奶奶 grandma, 胡 Bamboo, 东南西北 winds, 过年 China, 通宵 gambling, 方块 wall, 熬夜 noisy
象棋/中国象棋/国际象棋 | Chess/Xiangqi | 将军 checkmate, 国王 king, 公园老头 queen, 策略 strategy, 黑白 knight, 深蓝 Kasparov, 对弈 opponent, 楚河汉界 board, 聪明 smart
秋千 | Swing | 公园 park, 小孩 children, 荡 sway, 绳子 rope, 高 high, 推 push, 花园 playground, 头晕 dizzy, 童年 childhood
滑梯/滑滑梯 | Slide | 小孩 children, 公园 park, 幼儿园 playground, 排队 queue, 水上乐园 waterpark, 快 fast, 屁股 bottom, 高 high, 童年 childhood
过山车/云霄飞车 | Roller coaster/Rollercoaster | 尖叫 scream, 游乐园 funfair, 刺激 thrill, 倒挂 loop, 迪士尼 Disney, 心跳 heartbeat, 呕吐 vomit, 轨道 tracks, 排队 queue
摩天轮 | Ferris wheel | 伦敦眼 London, 游乐园 fair, 浪漫 romantic, 高 high, 约会 date, 慢 slow, 转 rotate, 夜景 view, 接吻 kiss
旋转木马 | Carousel/Merry-go-round | 游乐园 fair, 音乐 music, 小孩 children, 公主 princess, 圆圈 circle, 童话 fairytale, 灯光 lights, 慢 slow, 白色 horses
自行车/单车/脚踏车 | Bicycle/Bike | 两个轮子 wheels, 荷兰 Netherlands, 链条 chain, 铃铛 bell, 共享 share, 环保 green, 环法 France, 踏板 pedal, 头盔 helmet
摩托车/摩托 | Motorcycle/Motorbike | 头盔 helmet, 哈雷 Harley, 轰鸣 roar, 两个轮子 wheels, 皮衣 leather, 快 fast, 警察 gang, 危险 danger, 汽油 engine
汽车/车/轿车 | Car/Automobile | 特斯拉 Tesla, 堵 traffic, 四个轮子 wheels, 驾照 license, 停 parking, 方向盘 steering, 德国 Germany, 加油 petrol, 洗 garage
公交车/公共汽车/巴士 | Bus | 站台 stop, 司机 driver, 拥挤 crowded, 伦敦 London, 投币 ticket, 让座 seat, 学校 school, 双层 double-decker, 早高峰 commute
地铁 | Subway/Metro/Underground | 钻洞 below, 拥挤 crowded, 换乘 transfer, 伦敦 London, 早高峰 commute, 站台 platform, 三明治 sandwich, 刷卡 ticket, 黑暗 tunnel
火车/高铁 | Train | 铁轨 tracks, 站台 platform, 长 long, 蒸汽 steam, 春运 station, 卧铺 sleeper, 隧道 tunnel, 哈利波特 Hogwarts, 汽笛 whistle
飞机 | Airplane/Plane/Aeroplane/Aircraft | 莱特兄弟 Wright, 天空 sky, 翅膀 wings, 护照 passport, 旅行 travel, 波音 Boeing, 云 cloud, 空姐 stewardess, 晚点 delay
直升机 | Helicopter | 螺旋桨 rotor, 天空 sky, 救援 rescue, 噪音 noisy, 悬停 hover, 阿帕奇 Apache, 屋顶 roof, 军队 army, 医生 blades
火箭 | Rocket | 太空 space, 发射 launch, 马斯克 Musk, 倒数 countdown, 月亮 moon, 点燃 flames, 酒泉 NASA, 快 fast, 宇航员 astronaut
轮船/船 | Ship/Boat | 大海 sea, 泰坦尼克 Titanic, 水手 captain, 锚 anchor, 港口 harbor, 晕 seasick, 海盗 pirate, 冰山 iceberg, 甲板 deck
潜水艇/潜艇 | Submarine | 深海 underwater, 大海 ocean, 黄色 yellow, 披头士 Beatles, 鱼雷 torpedo, 深 deep, 声呐 sonar, 军队 navy, 下沉 periscope
救护车 | Ambulance | 医院 hospital, 警笛 siren, 紧急 emergency, 120 911, 白色 white, 快 fast, 担架 stretcher, 事故 accident, 医生 doctor
消防车 | Fire engine/Fire truck | 红色 red, 119 911, 梯子 ladder, 警笛 siren, 水管 hose, 救援 rescue, 英雄 hero, 小孩 children, 紧急 emergency
红绿灯/交通灯 | Traffic light/Traffic lights/Stoplight | 路口 intersection, 黄色 yellow, 停 stop, 过马路 crossing, 三种颜色 three, 等待 wait, 汽车 cars, 司机 driver, 规则 rules
医院 | Hospital | 大夫 doctor, 白色 white, 生病 sick, 护士 nurse, 排队 waiting, 消毒水 smell, 手术 surgery, 出生 birth, 急诊 emergency
学校 | School | 老师 teacher, 上课 students, 考试 exam, 书包 backpack, 作业 homework, 铃声 bell, 操场 playground, 同桌 classmates, 暑假 September
图书馆 | Library | 安静 quiet, 借 borrow, 学生 students, 架子 shelves, 占座 study, 知识 knowledge, 亚历山大 Alexandria, 读 read, 罚款 fine
银行 | Bank | 钱 money, 抢劫 robbery, 排队 queue, 保险箱 vault, 贷款 loan, 密码 password, 瑞士 Switzerland, 工资 salary, 大富翁 Monopoly
超市/超级市场 | Supermarket/Grocery store | 推车 cart, 打折 discount, 收银台 checkout, 买菜 shopping, 塑料袋 bags, 沃尔玛 Walmart, 货架 shelves, 试吃 samples, 周末 weekend
电影院/影院 | Cinema/Movie theater/Movie theatre | 爆米花 popcorn, 黑暗 dark, 约会 date, 屏幕 screen, 座位 seat, 3D IMAX, 门票 ticket, 好莱坞 Hollywood, 安静 quiet
动物园 | Zoo | 狮子 lion, 笼子 cage, 猴子 monkey, 周末 weekend, 小孩 children, 熊猫 panda, 门票 ticket, 喂食 feeding, 马达加斯加 Madagascar
博物馆 | Museum | 历史 history, 恐龙 dinosaur, 故宫 Louvre, 安静 quiet, 古董 artifacts, 门票 ticket, 夜晚 night, 展览 exhibition, 小偷 thief
教堂 | Church | 婚礼 wedding, 钟声 bell, 十字架 cross, 周日 Sunday, 祈祷 pray, 神父 priest, 上帝 God, 蜡烛 candle, 彩色玻璃 organ
监狱 | Prison/Jail | 小偷 thief, 逃跑 escape, 铁窗 bars, 肖申克 Shawshank, 警察 police, 条纹 stripes, 自由 freedom, 探视 visit, 大富翁 Monopoly
酒店/宾馆/旅馆 | Hotel | 旅行 travel, 前台 reception, 早餐 breakfast, 床 bed, 房卡 key, 星级 stars, 布达佩斯 Budapest, 毛巾 towels, 度假 vacation
机场 | Airport | 护照 passport, 旅行 travel, 行李 luggage, 安检 security, 告别 goodbye, 晚点 delay, 起飞 flight, 免税店 duty-free, 跑道 runway
游泳池/泳池 | Swimming pool/Pool | 夏天 summer, 蓝色 blue, 救生员 lifeguard, 跳水 diving, 氯 chlorine, 湿 wet, 比基尼 bikini, 菲尔普斯 Phelps, 酒店 hotel
健身房 | Gym | 肌肉 muscles, 哑铃 dumbbell, 跑步 treadmill, 汗水 sweat, 办卡 membership, 教练 trainer, 减肥 diet, 镜子 mirror, 新年 January
理发店/发廊 | Barbershop/Hair salon/Barber | 剪刀 scissors, 头 head, 办卡 mirror, 托尼 razor, 镜子 chair, 胡子 beard, 吹风机 shave, 秃 bald, 围布 cut
厕所/洗手间/卫生间 | Toilet/Bathroom/Restroom | 纸 paper, 马桶 flush, 排队 queue, 臭 smelly, 冲水 plumber, 杜尚 Duchamp, 紧急 urgent, 坐 sit, 手机 private
长城/万里长城 | Great Wall/Great Wall of China | 北京 Beijing, 秦始皇 emperor, 孟姜女 China, 砖 bricks, 好汉 hero, 太空 space, 古代 ancient, 爬 climb, 蒙古 Mongolia
金字塔 | Pyramid/Pyramids | 埃及 Egypt, 法老 pharaoh, 三角形 triangle, 沙漠 desert, 木乃伊 mummy, 卢浮宫 Louvre, 古代 ancient, 诅咒 curse, 尼罗河 Nile
埃菲尔铁塔/巴黎铁塔 | Eiffel Tower | 法国 France, 浪漫 romantic, 高 tall, 钢 iron, 旅行 tourist, 约会 date, 夜景 lights, 香水 Paris, 地标 landmark
自由女神像/自由女神 | Statue of Liberty | 纽约 New-York, 火炬 torch, 美国 America, 法国 France, 绿色 green, 移民 immigrants, 皇冠 crown, 岛 island, 裙子 woman
城堡 | Castle | 公主 princess, 国王 king, 迪士尼 Disney, 沙子 sand, 吊桥 moat, 骑士 knight, 中世纪 medieval, 吸血鬼 Dracula, 石头 stone
灯塔 | Lighthouse | 大海 sea, 船 ship, 夜晚 night, 亮 beacon, 孤独 lonely, 礁石 rocks, 伍尔夫 Woolf, 高 tall, 雾 fog
风车 | Windmill | 荷兰 Netherlands, 堂吉诃德 Quixote, 转 spin, 郁金香 tulip, 面粉 flour, 小孩 blades, 能源 energy, 农场 farm, 高 tall
桥/大桥 | Bridge | 河 river, 赵州 London, 金门 Golden-Gate, 过去 cross, 彩虹 rainbow, 鼻子 nose, 牛郎织女 troll, 许仙 suspension, 石头 stone
医生/大夫 | Doctor | 看病 hospital, 白大褂 coat, 听诊器 stethoscope, 苹果 apple, 感冒 sick, 护士 nurse, 处方 prescription, 手术 surgery, 福尔摩斯 Watson
老师/教师 | Teacher | 学校 school, 黑板 blackboard, 作业 homework, 粉笔 chalk, 学生 students, 严格 strict, 蜡烛 apple, 孔子 Confucius, 暑假 knowledge
警察/公安 | Police officer/Policeman/Police/Cop | 小偷 thief, 110 911, 枪 gun, 手铐 handcuffs, 制服 uniform, 甜甜圈 doughnut, 抓 arrest, 柯南 detective, 巡逻 siren
消防员 | Firefighter/Fireman | 红色 red, 英雄 hero, 梯子 ladder, 水管 hose, 救援 rescue, 119 911, 头盔 helmet, 猫 cat, 勇敢 brave
厨师/大厨 | Chef/Cook | 白帽子 hat, 餐厅 restaurant, 刀 knife, 米其林 Michelin, 炒菜 kitchen, 炒锅 Ramsay, 菜谱 recipe, 新东方 Ratatouille, 好吃 delicious
宇航员/航天员 | Astronaut | 太空 space, 月亮 moon, 杨利伟 Armstrong, 失重 floating, 火箭 rocket, 头盔 helmet, 地球 Earth, 勇敢 brave, 梦想 NASA
魔术师 | Magician | 兔子 rabbit, 帽子 hat, 刘谦 Houdini, 扑克 cards, 消失 disappear, 鸽子 dove, 秘密 trick, 春晚 wand, 舞台 stage
小丑 | Clown/Joker | 红鼻子 nose, 马戏团 circus, 蝙蝠侠 Batman, 气球 balloon, 害怕 scary, 搞笑 funny, 扑克 cards, 麦当劳 McDonald's, 化妆 makeup
海盗 | Pirate | 船 ship, 宝藏 treasure, 骷髅 skull, 加勒比 Caribbean, 路飞 Luffy, 鹦鹉 parrot, 独眼 eyepatch, 朗姆酒 rum, 钩子 hook
忍者 | Ninja | 日本 Japan, 黑色 black, 飞镖 shuriken, 火影 Naruto, 安静 silent, 乌龟 turtles, 隐身 stealth, 刺客 assassin, 功夫 masked
牛仔 | Cowboy | 西部 west, 马 horse, 美国 America, 帽子 hat, 枪 gun, 伍迪 Woody, 套索 lasso, 德州 Texas, 靴子 boots
机器人 | Robot | 金属 metal, 未来 future, 瓦力 Wall-E, 变形金刚 Transformers, 智能 AI, 扫地 vacuum, 工厂 factory, 日本 Japan, 哆啦A梦 beep
外星人/ET | Alien/Extraterrestrial | 飞碟 UFO, 宇宙 Mars, 绿色 green, 太空 space, 斯皮尔伯格 Spielberg, 五十一区 Roswell, 神秘 mysterious, 绑架 abduction, 三体 invasion
吸血鬼 | Vampire | 大蒜 garlic, 德古拉 Dracula, 牙齿 fangs, 夜晚 night, 暮光之城 Twilight, 蝙蝠 bat, 棺材 coffin, 十字架 cross, 苍白 pale
僵尸/丧尸 | Zombie | 植物 plants, 跳 undead, 脑子 brains, 林正英 slow, 釜山 Busan, 符咒 apocalypse, 坟墓 grave, 病毒 virus, 害怕 scary
幽灵/鬼/鬼魂 | Ghost | 害怕 scary, 夜晚 night, 白色 white, 万圣节 Halloween, 老房子 haunted, 聊斋 Casper, 透明 transparent, 坟墓 grave, 吓人 boo
女巫/巫婆 | Witch | 扫帚 broom, 黑猫 cat, 魔法 magic, 毒苹果 Salem, 帽子 hat, 万圣节 Halloween, 奥兹国 Oz, 锅 cauldron, 狼人杀 potion
美人鱼/人鱼 | Mermaid | 尾巴 tail, 安徒生 Andersen, 大海 ocean, 爱丽儿 Ariel, 王子 prince, 泡沫 foam, 丹麦 Denmark, 歌声 song, 公主 princess
圣诞老人 | Santa Claus/Santa/Father Christmas | 礼物 gifts, 红色 red, 烟囱 chimney, 麋鹿 reindeer, 胡子 beard, 十二月 December, 袜子 stockings, 芬兰 Finland, 胖 jolly
蜘蛛侠 | Spider-Man | 网 web, 彼得帕克 Parker, 纽约 New-York, 漫威 Marvel, 红色 red, 墙 wall, 复仇者 Avengers, 倒挂 swing, 咬 bite
蝙蝠侠 | Batman | 哥谭 Gotham, 小丑 Joker, 黑色 black, 夜晚 night, 富豪 billionaire, 面具 mask, 管家 Alfred, 罗宾 Robin, 斗篷 cape
超人 | Superman | 飞 fly, 氪星 Krypton, 红色 red, 披风 cape, 内裤 underwear, 记者 Clark, 力量 strong, 电话亭 Metropolis, 救援 rescue
哈利波特/哈利·波特 | Harry Potter | 魔法 magic, 巫师 wizard, 罗琳 Rowling, 霍格沃茨 Hogwarts, 伤疤 scar, 眼镜 glasses, 猫头鹰 owl, 英国 England, 赫敏 Hermione
孙悟空/美猴王/齐天大圣 | Monkey King/Sun Wukong/Wukong | 金箍棒 staff, 西游记 Journey, 桃子 peach, 唐僧 pilgrim, 云 cloud, 七十二变 transform, 石头 stone, 八戒 Buddha, 花果山 heaven
白雪公主 | Snow White | 苹果 apple, 七个小矮人 dwarfs, 镜子 mirror, 王后 queen, 王子 prince, 迪士尼 Disney, 毒 poison, 睡 sleep, 吻 kiss
灰姑娘/辛德瑞拉 | Cinderella | 水晶鞋 slipper, 南瓜 pumpkin, 十二点 midnight, 王子 prince, 舞会 ball, 继母 stepmother, 老鼠 mice, 迪士尼 Disney, 马车 carriage
小红帽 | Little Red Riding Hood/Red Riding Hood | 狼 wolf, 外婆 grandmother, 森林 forest, 格林 Grimm, 篮子 basket, 童话 fairytale, 女孩 girl, 牙齿 teeth, 猎人 hunter
米老鼠/米奇 | Mickey Mouse/Mickey | 迪士尼 Disney, 耳朵 ears, 唐纳德 Donald, 手套 gloves, 女朋友 Minnie, 动画 cartoon, 上海 Orlando, 红色短裤 shorts, 布鲁托 Pluto
足球 | Football/Soccer | 梅西 Messi, 世界杯 World-Cup, 巴西 Brazil, 守门员 goalkeeper, 十一人 eleven, 草 grass, 黑白 kick, 越位 offside, 英国 England
篮球 | Basketball | 姚明 Yao, 乔丹 Jordan, 高 tall, 橙色 orange, 灌 dunk, 投 shoot, 三分 three, 湖人 Lakers, 拍 bounce
乒乓球/乒乓 | Table tennis/Ping-pong | 中国 China, 小 small, 白色 white, 桌子 paddle, 马龙 net, 国家 national, 快 fast, 拍子 racket, 双打 doubles
羽毛球 | Badminton | 林丹 shuttlecock, 网 net, 拍子 racket, 鹅 feather, 印尼 Indonesia, 双打 doubles, 高 smash, 公园 park, 轻 light
网球 | Tennis | 费德勒 Federer, 绿色 green, 拍子 racket, 温布尔登 Wimbledon, 草地 grass, 李娜 Serena, 双打 doubles, 狗 ball, 发 serve
高尔夫/高尔夫球 | Golf | 洞 hole, 老虎伍兹 Tiger, 草地 grass, 有钱人 rich, 小 small, 一杆进洞 club, 白色 white, 安静 quiet, 老板 green
保龄球 | Bowling | 重 heavy, 十个瓶子 pins, 全中 strike, 三个洞 holes, 滚 roll, 鞋 shoes, 轨道 lane, 圆 round, 周末 weekend
滑雪 | Skiing/Ski | 冬天 winter, 冷 cold, 谷爱凌 Alps, 山 mountain, 白色 white, 摔 fall, 快 downhill, 瑞士 Switzerland, 缆车 slope
溜冰/滑冰 | Ice skating/Skating | 冬天 winter, 冷 cold, 花样 figure, 羽生结弦 rink, 转圈 spin, 摔 fall, 鞋 blades, 迪士尼 Disney, 优雅 elegant
游泳 | Swimming/Swim | 夏天 summer, 水 water, 蛙式 Phelps, 池子 pool, 鱼 fish, 眼镜 goggles, 湿 wet, 救生圈 lifeguard, 孙杨 laps
跑步 | Running/Jogging/Run | 早晨 morning, 汗水 sweat, 马拉松 marathon, 鞋 shoes, 博尔特 Bolt, 快 fast, 公园 park, 阿甘 Gump, 减肥 fitness
瑜伽 | Yoga | 印度 India, 垫子 mat, 放松 relax, 呼吸 breathe, 柔软 flexible, 安静 calm, 拉伸 stretch, 冥想 meditation, 健身 pose
拳击 | Boxing/Box | 泰森 Tyson, 手套 gloves, 打 punch, 阿里 Ali, 洛奇 Rocky, 擂台 ring, 流血 knockout, 袋鼠 kangaroo, 沙袋 bag
钓鱼 | Fishing/Fish | 耐心 patience, 姜太公 rod, 河 river, 安静 quiet, 爸爸 dad, 虫子 worm, 钩 hook, 湖 lake, 早晨 morning
露营/野营 | Camping/Camp | 帐篷 tent, 森林 forest, 篝火 bonfire, 星星 stars, 睡袋 outdoors, 蚊子 mosquito, 周末 weekend, 烧烤 marshmallow, 熊 bear
爬山/登山 | Hiking/Mountain climbing/Climbing | 高 high, 累 tired, 步道 trail, 珠穆朗玛 Everest, 周末 weekend, 背包 backpack, 缆车 summit, 水 boots, 日出 view
钢琴 | Piano | 黑白 keys, 朗朗 Lang, 莫扎特 Mozart, 音乐 music, 肖邦 Chopin, 手指 fingers, 八十八 ivory, 优雅 elegant, 考级 lessons
吉他 | Guitar | 六根弦 strings, 摇滚 rock, 民谣 folk, 音乐 music, 弹 strum, 篝火 campfire, 西班牙 Spain, 校园 Hendrix, 木头 wood
小提琴 | Violin/Fiddle | 弦 strings, 弓 bow, 音乐 music, 梁祝 orchestra, 帕格尼尼 Paganini, 下巴 chin, 优雅 elegant, 爱因斯坦 Einstein, 难听 Stradivarius
鼓/架子鼓 | Drum/Drums | 吵 loud, 节奏 rhythm, 敲 beat, 摇滚 rock, 音乐 music, 棍子 sticks, 邻居 neighbors, 非洲 Africa, 圆 round
卡拉OK/KTV/唱K | Karaoke/KTV | 唱歌 sing, 麦克风 microphone, 朋友 friends, 日本 Japan, 跑调 off-key, 啤酒 beer, 包厢 lyrics, 周末 weekend, 麦霸 song
圣诞节/圣诞 | Christmas/Xmas | 礼物 gifts, 十二月 December, 雪 snow, 袜子 stockings, 红色 red, 耶稣 Jesus, 铃儿响叮当 jingle, 麋鹿 reindeer, 火鸡 turkey
春节/过年/农历新年 | Chinese New Year/Lunar New Year/Spring Festival | 红包 envelope, 饺子 dumpling, 鞭炮 firecrackers, 红色 red, 团圆 reunion, 二月 February, 亲戚 relatives, 除夕 zodiac, 回家 family
情人节 | Valentine's Day | 玫瑰 rose, 巧克力 chocolate, 二月 February, 爱 love, 约会 date, 单身 single, 丘比特 Cupid, 心 heart, 七夕 couple
万圣节 | Halloween | 南瓜 pumpkin, 糖果 candy, 鬼 ghost, 十月 October, 女巫 witch, 不给糖就捣蛋 trick, 化妆 costume, 骷髅 skeleton, 美国 America
生日 | Birthday | 蛋糕 cake, 蜡烛 candle, 礼物 gift, 派对 party, 许愿 wish, 妈妈 born, 每年 annual, 唱歌 song, 老 age
婚礼 | Wedding | 戒指 ring, 白色 white, 新娘 bride, 教堂 church, 红包 bouquet, 蛋糕 cake, 哭 vows, 爱 love, 伴娘 groom
烟花/烟火 | Fireworks/Firework | 过年 New-Year, 夜晚 night, 天空 sky, 爆炸 explosion, 彩色 colorful, 浏阳 bang, 短暂 brief, 庆祝 celebration, 噪音 noisy
红包 | Red envelope/Lucky money/Hongbao | 过年 New-Year, 钱 cash, 微信 WeChat, 抢 grab, 小孩 children, 奶奶 grandma, 婚礼 wedding, 压岁 gift, 谢谢 thanks
鞭炮/爆竹 | Firecracker/Firecrackers | 过年 New-Year, 响 loud, 噪音 noise, 一串 string, 害怕 scary, 除夕 bang, 狗 dog, 纸屑 smoke, 辟邪 explosion
奥运会/奥林匹克 | Olympics/Olympic Games | 五环 rings, 金牌 gold, 希腊 Greece, 火炬 torch, 四年 four, 北京 Beijing, 冠军 champion, 体育 sports, 国家 countries
时间 | Time | 钟 clock, 金钱 money, 沙漏 hourglass, 流逝 flies, 爱因斯坦 Einstein, 永远 forever, 手表 watch, 治愈 heals, 穿越 machine
梦/梦境/做梦 | Dream | 睡觉 sleep, 弗洛伊德 Freud, 盗 Inception, 马丁路德金 King, 夜晚 night, 奇怪 weird, 枕头 pillow, 飞 fly, 醒 wake
爱情/爱 | Love | 玫瑰 rose, 红色 red, 罗密欧 Romeo, 心 heart, 吻 kiss, 丘比特 Cupid, 泰坦尼克 Titanic, 甜 sweet, 盲目 blind
影子 | Shadow | 黑色 black, 太阳 sun, 跟随 follow, 彼得潘 Peter-Pan, 光 light, 地上 ground, 皮 puppet, 黄昏 dark, 自己 silhouette
秘密 | Secret | 不能说 whisper, 日记 diary, 花园 garden, 特工 agent, 耳朵 ears, 朋友 friend, 嘴巴 hush, 锁 lock, 知道 hidden
彩票 | Lottery/Lotto | 运气 luck, 数字 numbers, 百万 million, 刮 scratch, 做梦 jackpot, 双色球 balls, 有钱人 rich, 五百万 ticket, 概率 odds
口罩 | Face mask/Mask/Surgical mask | 脸 nose, 病毒 virus, 护士 nurse, 蓝色 blue, 眼镜 fog, 呼吸 breathe, 疫情 pandemic, 遮住 hide, 医院 hospital
身份证 | ID card/Identity card | 照片 photo, 名字 name, 十八岁 age, 数字 number, 警察 police, 钱包 wallet, 丑 ugly, 机场 airport, 酒店 hotel
护照 | Passport | 机场 airport, 旅行 travel, 签证 visa, 国家 country, 盖章 stamp, 寸头像 photo, 海关 customs, 小本子 booklet, 出国 abroad
行李箱/旅行箱 | Suitcase/Luggage | 轮子 wheels, 机场 airport, 出差 travel, 酒店 hotel, 打包 pack, 重 heavy, 衣服 clothes, 拉杆 handle, 丢失 lost
快递 | Package/Parcel/Express delivery | 盒子 box, 网购 online, 顺丰 courier, 门口 doorstep, 双十一 Amazon, 等待 waiting, 拆 unwrap, 驿站 cardboard, 惊喜 surprise
垃圾桶/垃圾箱 | Trash can/Garbage can/Rubbish bin/Bin | 臭 smelly, 脏 dirty, 分类 recycle, 香蕉皮 peel, 扔 throw, 街头 street, 老鼠 Oscar, 苍蝇 flies, 绿色 green
骷髅/骨架 | Skeleton/Skull | 骨头 bones, 万圣节 Halloween, 海盗 pirate, 死亡 death, 白色 white, 寻梦环游记 Coco, 害怕 scary, 医学 anatomy, 毒 poison
心脏/心 | Heart | 跳 beat, 爱 love, 红色 red, 血 blood, 左边 left, 手术 surgery, 医生 doctor, 扑克 cards, 碎 broken
牙齿/牙 | Tooth/Teeth | 白色 white, 糖 sugar, 医生 dentist, 刷 brush, 鲨鱼 shark, 疼 ache, 微笑 smile, 仙女 fairy, 智慧 wisdom
胡子/胡须 | Beard/Mustache/Moustache | 圣诞老人 Santa, 刮 shave, 男人 man, 爷爷 grandpa, 马克思 Marx, 关羽 Gandalf, 脸 face, 猫 chin, 长 long
花瓶 | Vase | 玫瑰 flower, 玻璃 glass, 易碎 fragile, 水 water, 康乃馨 rose, 桌子 table, 古董 antique, 明朝 Ming, 陶瓷 ceramic
井/水井 | Well | 青蛙 frog, 深 deep, 贞子 Sadako, 许愿 wish, 村子 village, 打水 bucket, 绳子 rope, 坑 hole, 石头 stone
护士 | Nurse | 医院 hospital, 打针 needle, 白色 white, 医生 doctor, 南丁格尔 Nightingale, 制服 uniform, 病人 patient, 照顾 care, 温柔 gentle
火柴 | Match/Matches/Matchstick | 小女孩 girl, 安徒生 Andersen, 点燃 ignite, 盒子 box, 蜡烛 candle, 木头 wood, 烫 burn, 磷 strike, 红头 tinder
石头/岩石 | Stone/Rock | 硬 hard, 剪刀 scissors, 山 mountain, 重 heavy, 灰色 grey, 孙悟空 pebble, 河 river, 扔 throw, 红楼梦 sculpture
`;

function parse(line: string, categoryId: string): OnewordEntry {
  const [zhNames, enNames, clues] = line.split(' | ');
  const [zh, ...zhAlso] = zhNames.split('/');
  const [en, ...enAlso] = enNames.split('/');
  return {
    categoryId,
    zh,
    en,
    also: [...zhAlso, ...enAlso],
    clues: clues.split(', ').map((pair) => {
      const [first, second] = pair.split(' ');
      return { zh: first, en: second };
    }),
  };
}

export const ONEWORDS: readonly OnewordEntry[] = Object.entries({ classic: CLASSIC, ...ONEWORD_PACKS }).flatMap(
  ([categoryId, lines]) =>
    lines
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => parse(line, categoryId)),
);

/** Treats that have no English name most guests would know. */
const CHINESE_ONLY = new Set(['糖葫芦', '粽子', '汤圆']);

/** The words a room may get: those of its categories, as far as they work in its language. */
export const wordsFor = (language: Language, categories: readonly string[]) =>
  ONEWORDS.filter(
    ({ zh, categoryId }) => categories.includes(categoryId) && (language === 'zh' || !CHINESE_ONLY.has(zh)),
  );
