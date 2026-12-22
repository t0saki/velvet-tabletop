/**
 * The word cards: things you can picture, known to children and grandparents.
 * After the first bar the ideas a word stands for, after the second the ones it only brushes.
 * An AI captain builds clues from them. See codewordsTags.ts for the ideas.
 */
const WORD_LINES = `
鲸鱼 Whale | sea animal big | deep_sea blue water
鲨鱼 Shark | sea danger wild | sharp animal deep_sea
海豚 Dolphin | sea animal cute | jump water
章鱼 Octopus | sea seafood | deep_sea animal
螃蟹 Crab | seafood sea | red hard
龙虾 Lobster | seafood red | sea restaurant
企鹅 Penguin | cold bird animal | black white zoo winter
海龟 Turtle | slow reptile sea | animal egg hard
水母 Jellyfish | sea deep_sea | glass danger soft
贝壳 Shell | sea seafood | hard summer
珊瑚 Coral | sea tropical | red deep_sea
狮子 Lion | wild animal zoo | royal yellow loud danger
老虎 Tiger | wild stripe animal | zoo orange danger
大象 Elephant | big animal zoo | wild circus
长颈鹿 Giraffe | tall animal long | zoo wild stripe
猴子 Monkey | animal zoo tree | funny forest circus
熊猫 Panda | china animal cute | zoo black white
袋鼠 Kangaroo | australia jump animal | zoo
骆驼 Camel | desert animal | travel egypt
灰狼 Wolf | wild animal forest | fairytale night danger
狐狸 Fox | animal forest | orange wild fairytale
黑熊 Bear | forest wild animal | black big sleep
小鹿 Deer | forest animal | christmas cute
兔子 Rabbit | pet cute animal | jump fast white
松鼠 Squirrel | forest tree animal | cute small
刺猬 Hedgehog | sharp animal small | forest cute
蝙蝠 Bat | night fly horror | dark animal black hole
猫头鹰 Owl | bird night | forest fly magic
老鹰 Eagle | bird fly wild | sky mountain symbol
鹦鹉 Parrot | bird pet pirate | fly tropical green
孔雀 Peacock | bird beauty | zoo blue green
天鹅 Swan | bird white | dance beauty love fly
鸭子 Duck | bird farm | water yellow egg
公鸡 Rooster | farm bird loud | animal time
奶牛 Cow | farm dairy animal | big meat
绵羊 Sheep | farm animal soft | white sleep string
小猪 Pig | farm animal meat | pink pet
骏马 Horse | farm animal fast | west royal medieval
毛驴 Donkey | farm animal | slow
斑马 Zebra | stripe animal wild | black white zoo
考拉 Koala | australia cute animal | sleep tree zoo
小猫 Cat | pet cute animal | soft night
小狗 Puppy | pet cute animal | family loud
老鼠 Mouse | small animal | computer hole
仓鼠 Hamster | pet small cute | animal wheel
毒蛇 Snake | reptile danger long | animal desert
鳄鱼 Crocodile | reptile danger wild | water green sharp
青蛙 Frog | green reptile jump | water fairytale
恐龙 Dinosaur | history reptile big | animal toy danger
蜜蜂 Bee | insect sweet fly | flower yellow sharp stripe
蝴蝶 Butterfly | insect fly beauty | flower garden
蜘蛛 Spider | insect horror string | black danger
蜗牛 Snail | slow small | garden france animal
金鱼 Goldfish | pet water | orange small
鸽子 Pigeon | bird fly message | city white symbol
蚊子 Mosquito | insect summer fly | night small
萤火虫 Firefly | insect light night | summer fly
玫瑰 Rose | flower love red | sharp garden
向日葵 Sunflower | flower yellow | garden summer tall
郁金香 Tulip | flower garden | red plant
荷花 Lotus | flower china | pink water summer
仙人掌 Cactus | desert plant sharp | green
竹子 Bamboo | plant china green | forest tall long
蘑菇 Mushroom | forest vegetable | food danger fairytale
松树 Pine | tree forest christmas | green winter mountain
枫叶 Maple | tree red | symbol forest
四叶草 Clover | luck plant green | symbol
种子 Seed | plant small farm | garden
薰衣草 Lavender | purple flower smell | france plant
椰子 Coconut | tropical fruit | tree drink hard
棕榈树 Palm | tropical tree | summer sea tall
火山 Volcano | hot disaster mountain | fire danger landscape
瀑布 Waterfall | water landscape | loud mountain travel
湖泊 Lake | water landscape | boat blue camping
冰川 Glacier | cold landscape | slow mountain white
冰山 Iceberg | cold sea | big danger white
山洞 Cave | hole dark mountain | history stone camping
悬崖 Cliff | mountain danger | tall stone landscape
绿洲 Oasis | desert water | landscape green
小岛 Island | tropical sea | pirate landscape travel
沼泽 Swamp | water danger | landscape dark
草地 Meadow | plant landscape | green farm soft
彩虹 Rainbow | sky weather rain | light beauty
闪电 Lightning | weather electric light | fast danger sky
雷声 Thunder | weather loud | rain sky
云朵 Cloud | sky weather | white soft rain
暴风雨 Storm | weather disaster | rain loud danger
龙卷风 Tornado | disaster weather | fast danger wheel
地震 Earthquake | disaster danger | loud building
雪花 Snowflake | winter cold | white weather small
浓雾 Fog | weather | white dark mystery
日出 Sunrise | sky light | orange landscape
月亮 Moon | night space sky | round festival light
星星 Star | night space sky | light symbol film
彗星 Comet | space fast | sky night
行星 Planet | space round | big science
银河 Galaxy | space night | big light
陨石 Meteor | space stone disaster | fast sky fire
苹果 Apple | fruit red | round computer fairytale
香蕉 Banana | fruit yellow | long tropical
樱桃 Cherry | fruit red small | round sweet
柠檬 Lemon | sour fruit yellow | drink
葡萄 Grape | fruit purple | small round
西瓜 Watermelon | fruit summer | green red round big
桃子 Peach | fruit pink | sweet china
菠萝 Pineapple | fruit tropical | yellow sharp
芒果 Mango | fruit tropical | yellow sweet
橙子 Orange | fruit orange | round drink sour
胡萝卜 Carrot | vegetable orange | long farm
土豆 Potato | vegetable staple | farm food hole
番茄 Tomato | vegetable red | round fruit sour
洋葱 Onion | vegetable | smell round
大蒜 Garlic | smell vegetable | spicy white horror
辣椒 Chili | spicy red hot | vegetable
玉米 Corn | vegetable farm yellow | staple
南瓜 Pumpkin | horror vegetable orange | round fairytale
黄瓜 Cucumber | vegetable green | long
白菜 Cabbage | vegetable china | green farm
豆腐 Tofu | china soft food | white
米饭 Rice | staple food china | white japan
面条 Noodle | staple food long | china italy
饺子 Dumpling | food china festival | staple meat
面包 Bread | staple bake breakfast | food soft
三明治 Sandwich | food breakfast | staple camping
汉堡 Burger | food meat | restaurant round
披萨 Pizza | italy food | round bake party
寿司 Sushi | japan seafood food | restaurant
牛排 Steak | meat restaurant | food fire
香肠 Sausage | meat breakfast | long food
鸡蛋 Egg | egg breakfast | round food
奶酪 Cheese | dairy food | yellow france smell
黄油 Butter | dairy bake | yellow soft breakfast
牛奶 Milk | dairy drink breakfast | white
蜂蜜 Honey | sweet insect | yellow
食盐 Salt | spicy kitchen | white sea
巧克力 Chocolate | sweet love | black
糖果 Candy | sweet child | party
蛋糕 Cake | sweet party bake | wedding
饼干 Cookie | sweet bake | round
布丁 Pudding | sweet soft | dairy
爆米花 Popcorn | film | white food loud
松饼 Pancake | breakfast sweet round | bake
棒棒糖 Lollipop | sweet child | round
冰棍 Popsicle | cold sweet summer | food
月饼 Mooncake | festival china round | sweet bake
火锅 Hotpot | hot china food | spicy party
烧烤 Barbecue | fire meat camping | food summer
果酱 Jam | sweet fruit breakfast | red
陈醋 Vinegar | sour spicy | smell
浓汤 Soup | food hot | kitchen drink
咖啡 Coffee | drink breakfast | hot black office
抹茶 Matcha | drink japan green | hot plant sweet
红酒 Wine | drink red france | restaurant glass
汽水 Soda | drink sweet | cold summer
菜刀 Knife | sharp kitchen | metal danger tableware
叉子 Fork | tableware | metal sharp
勺子 Spoon | tableware | metal kitchen
筷子 Chopstick | tableware china | wood long
盘子 Plate | tableware round | kitchen
杯子 Cup | tableware drink | container
茶壶 Teapot | drink china | hot container
水壶 Kettle | hot kitchen | water electric
烤箱 Oven | bake hot kitchen | electric
冰箱 Fridge | cold kitchen electric | container food
平底锅 Skillet | kitchen hot | metal
瓶子 Bottle | glass container drink | party
蜡烛 Candle | light fire party | love
台灯 Lamp | light electric | home night
镜子 Mirror | glass face | beauty bathroom
沙发 Sofa | furniture soft home | sleep
椅子 Chair | furniture | wood home
书桌 Desk | furniture office | wood school
床铺 Bed | sleep furniture | soft home
枕头 Pillow | sleep soft | head home
毯子 Blanket | soft sleep | hot string
窗帘 Curtain | home | stage string
地毯 Carpet | home soft | fly
大门 Door | open_close | home building wood
窗户 Window | glass open_close home | building
钥匙 Key | open_close metal | mystery small
挂锁 Padlock | open_close protect metal | mystery
楼梯 Stairs | building feet | home tall
烟囱 Chimney | christmas building | fire home
阳台 Balcony | building home | love tall
浴缸 Bathtub | bathroom | water home clean
淋浴 Shower | bathroom clean water | home
肥皂 Soap | clean bathroom | smell
毛巾 Towel | bathroom soft | clean
牙刷 Toothbrush | clean bathroom | face
梳子 Comb | head beauty | bathroom
马桶 Toilet | bathroom | home water
扫把 Broom | clean magic | home fly
篮子 Basket | container | camping string
雨伞 Umbrella | rain protect | weather
闹钟 Alarm | time loud sleep | electric
花瓶 Vase | flower glass | home container
壁炉 Fireplace | fire home hot | christmas winter
电梯 Elevator | building electric tall | machine
风扇 Fan | summer electric | cold wheel
梯子 Ladder | tall tool | wood luck
锤子 Hammer | tool | metal hand loud
钉子 Nail | tool metal sharp | small
锯子 Saw | tool sharp wood | metal
剪刀 Scissors | sharp hand | metal stationery string
缝针 Needle | string sharp | small metal medical
纽扣 Button | clothes round small | string
绳子 Rope | string long | mountain
胶水 Glue | stationery | tool
铲子 Shovel | tool hole | garden metal
水桶 Bucket | water container | clean
斧头 Axe | tool sharp wood | forest metal war
电池 Battery | electric | small
灯泡 Bulb | light electric glass | science round
磁铁 Magnet | metal science | hard
指南针 Compass | travel | camping round pirate measure
望远镜 Telescope | space | science pirate glass
显微镜 Microscope | science small | glass medical
算盘 Abacus | china measure | money history
天平 Scale | measure | science crime
贝雷帽 Beret | clothes head | france art
皇冠 Crown | royal head treasure | symbol
手套 Glove | hand winter | clothes fight
围巾 Scarf | clothes winter soft | string
袜子 Sock | feet clothes | christmas smell
靴子 Boot | feet clothes | west winter
球鞋 Sneaker | feet sport | clothes
拖鞋 Slipper | feet home | soft
裙子 Skirt | clothes | dance beauty
西装 Suit | clothes office | wedding
领带 Necktie | clothes office | string long
皮带 Belt | clothes | long
睡衣 Pajamas | sleep clothes | soft home
雨衣 Raincoat | rain clothes protect | yellow
头盔 Helmet | head protect | war sport
面具 Mask | face mystery | party horror stage
眼镜 Glasses | face glass | read
项链 Necklace | accessory treasure | beauty love
戒指 Ring | wedding accessory love | hand treasure round
耳环 Earring | accessory | beauty round
香水 Perfume | smell beauty | france glass
口红 Lipstick | beauty red face | love
钱包 Wallet | money | shopping
书包 Backpack | school | travel container camping
行李箱 Suitcase | travel container | air_travel wheel
拉链 Zipper | clothes | metal open_close
假发 Wig | head funny | stage beauty
火车 Train | rail travel | vehicle long fast loud
地铁 Subway | rail city hole | vehicle fast
电车 Tram | vehicle city rail | electric
出租车 Taxi | vehicle city | yellow road money
自行车 Bicycle | wheel vehicle sport | road
摩托车 Motorbike | vehicle fast loud | wheel road
卡车 Truck | vehicle big road | machine
拖拉机 Tractor | farm vehicle machine | slow
救护车 Ambulance | medical vehicle | fast loud brave
消防车 Firetruck | fire vehicle red | brave loud
赛车 Racecar | fast vehicle contest | loud wheel
飞机 Airplane | fly air_travel travel | sky vehicle
火箭 Rocket | space fast | fly fire
卫星 Satellite | space message | science
热气球 Balloon | fly sky | hot round travel
降落伞 Parachute | sky air_travel | danger soft
轮船 Ship | boat sea | travel big
潜水艇 Submarine | deep_sea boat war | sea metal
帆船 Sailboat | boat sea | pirate sport
独木舟 Canoe | boat water | wood camping
船锚 Anchor | boat sea metal | pirate big
灯塔 Lighthouse | sea light | tall building boat
雪橇 Sled | winter christmas | fast
滑板 Skateboard | sport wheel | jump road
轮胎 Tire | wheel vehicle | round black
发动机 Engine | machine vehicle | loud metal
大桥 Bridge | building road | water travel city
隧道 Tunnel | hole dark road | rail
高速公路 Highway | road fast vehicle | travel
机场 Airport | air_travel travel | building
港口 Harbor | boat sea | travel
地图 Map | travel paper | treasure pirate school
护照 Passport | travel air_travel | paper
门票 Ticket | paper | film stage travel
帐篷 Tent | camping | sleep circus
城堡 Castle | royal medieval building | fairytale history
金字塔 Pyramid | egypt history | desert building stone
寺庙 Temple | holy china | history building
教堂 Church | holy wedding | building
博物馆 Museum | history art | building travel
图书馆 Library | read school | building
医院 Hospital | medical building | city
体育场 Stadium | sport building | loud big ball
剧院 Theater | stage | building dance
酒店 Hotel | travel sleep | building city
市场 Market | shopping food | loud city
工厂 Factory | machine | building job
监狱 Prison | crime | building dark open_close
宫殿 Palace | royal building | china history
铁塔 Tower | tall building france | metal
风车 Windmill | farm | building wheel
喷泉 Fountain | water | city garden
雕像 Statue | art stone | history city
公园 Park | garden child | city tree
水族馆 Aquarium | sea glass | building water
银行 Bank | money | building crime
谷仓 Barn | farm building | animal wood
冰屋 Igloo | cold building winter | white
迷宫 Maze | mystery | game garden
墓地 Graveyard | horror | dark stone
理发店 Barber | head job | beauty
医生 Doctor | medical job | person
护士 Nurse | medical job | white person
老师 Teacher | school job | person
厨师 Chef | kitchen job restaurant | person
农民 Farmer | farm job | person
飞行员 Pilot | air_travel job fly | person
水手 Sailor | boat job sea | person
士兵 Soldier | war job | brave person
警察 Police | crime job | brave protect person
侦探 Detective | mystery crime | person job
消防员 Fireman | fire brave job | person
宇航员 Astronaut | space job | person brave
科学家 Scientist | science job | person
画家 Painter | art job | person
歌手 Singer | music stage job | person
演员 Actor | film stage job | person
小丑 Clown | circus funny | person horror
魔术师 Magician | magic stage | person job
法官 Judge | crime job | person
国王 King | royal person | medieval game
女王 Queen | royal person | game
公主 Princess | royal fairytale | person beauty
骑士 Knight | medieval brave war | royal person
海盗 Pirate | pirate boat | treasure sea crime person
忍者 Ninja | japan fight | mystery night black
武士 Samurai | japan fight war | brave history
牛仔 Cowboy | west | person farm
巫师 Wizard | magic fairytale | person
女巫 Witch | magic horror | fairytale fly person
幽灵 Ghost | horror night | white
吸血鬼 Vampire | horror night | red
僵尸 Zombie | horror | slow
美人鱼 Mermaid | fairytale sea myth | beauty
巨龙 Dragon | myth fire | china big fly danger
独角兽 Unicorn | myth fairytale | white
天使 Angel | holy fly | white christmas
机器人 Robot | machine computer | metal toy
外星人 Alien | space | horror green
木乃伊 Mummy | egypt horror | history
巨人 Giant | big tall | fairytale person myth
精灵 Elf | fairytale magic | christmas forest small
圣诞老人 Santa | christmas | red person
雪人 Snowman | winter cold | white christmas child
和尚 Monk | holy | china person
宝宝 Baby | child family small | cute sleep
双胞胎 Twins | family child | person
新娘 Bride | wedding love | white beauty person
奶奶 Grandma | family | person slow
小偷 Thief | crime | night person
间谍 Spy | mystery | person danger film
足球 Football | ball sport | round contest
篮球 Basketball | ball sport | round tall orange
网球 Tennis | ball sport | green
乒乓球 Pingpong | ball sport china | small white
高尔夫 Golf | ball sport | green hole
保龄球 Bowling | ball game | round big
拳击 Boxing | fight sport | hand
滑雪 Skiing | winter sport mountain | fast cold
滑冰 Skating | sport cold | winter dance
冲浪 Surfing | sport sea | summer tropical
游泳 Swimming | sport water | summer
马拉松 Marathon | sport contest long | feet road
射箭 Archery | sport | sharp war
瑜伽 Yoga | body sport | soft
国际象棋 Chess | game contest | black white
骰子 Dice | game luck | small
扑克 Poker | game luck | money paper
麻将 Mahjong | game china | luck
拼图 Puzzle | game toy | mystery
风筝 Kite | toy sky fly | china
洋娃娃 Doll | toy child | cute
积木 Block | toy child | building wood
秋千 Swing | child | garden fly
滑梯 Slide | child | fast
奖杯 Trophy | contest | metal
奖牌 Medal | contest | metal round brave
口哨 Whistle | loud sport | small
飞镖 Dart | game sharp | fly
功夫 Kungfu | fight china | film
钢琴 Piano | instrument music | black white big
吉他 Guitar | instrument music | string camping
小提琴 Violin | instrument music | string wood
大鼓 Drum | instrument loud music | round
长笛 Flute | instrument music long |
小号 Trumpet | instrument loud | metal music
话筒 Microphone | music stage loud | electric
耳机 Headphone | music electric head | computer
收音机 Radio | news electric | music
歌剧 Opera | music stage | loud italy
芭蕾 Ballet | dance stage | france feet
相机 Camera | photo | travel electric
卡通 Cartoon | child film | funny
油画 Painting | art | history
蜡笔 Crayon | art child | stationery
诗歌 Poem | read love | write
日记 Diary | write | mystery read
报纸 Newspaper | news paper read | breakfast
杂志 Magazine | read paper news | beauty
字典 Dictionary | school read | big
信封 Envelope | message paper | write
邮票 Stamp | message paper | small
铅笔 Pencil | stationery write school | wood
墨水 Ink | write black | blue
橡皮 Eraser | stationery school | clean
尺子 Ruler | measure stationery school | long
笔记本 Notebook | write school stationery | paper computer
黑板 Blackboard | school write | black
日历 Calendar | time | paper office
烟花 Fireworks | festival loud light | sky party fire
灯笼 Lantern | festival light china | red
礼物 Gift | party christmas | love shopping
丝带 Ribbon | string | dance party
键盘 Keyboard | computer | music office write
手机 Phone | message electric | photo computer
打印机 Printer | office paper machine | computer
电子邮件 Email | message computer | office
密码 Password | mystery computer | open_close
无人机 Drone | fly machine | photo
激光 Laser | light science | red
病毒 Virus | medical danger computer | small
微波炉 Microwave | kitchen electric | hot fast
电视 Television | electric home news | film
硬币 Coin | money metal round | luck
宝箱 Chest | treasure pirate | container wood
钻石 Diamond | treasure hard | wedding glass
珍珠 Pearl | treasure sea accessory | round white
金条 Gold | money treasure metal | yellow
保险箱 Safe | money protect | metal open_close
宝剑 Sword | war medieval sharp | metal
盾牌 Shield | protect medieval war | metal
大炮 Cannon | war loud | pirate metal
炸弹 Bomb | war danger loud | round
弓箭 Arrow | war sharp | love fast
旗帜 Flag | symbol | contest boat
火把 Torch | fire light | hand dark
火柴 Match | fire | small wood
水晶 Crystal | glass treasure | magic stone
魔杖 Wand | magic | wood fairytale
魔药 Potion | magic | drink glass danger
骷髅 Skeleton | horror body | white pirate
沙漏 Hourglass | time glass | desert
化石 Fossil | history stone | animal science
骨头 Bone | body hard | white history
药片 Pill | medical small | round
绷带 Bandage | medical | white egypt
针筒 Syringe | medical sharp |
牙齿 Tooth | face white body | hard sharp
爱心 Heart | love body symbol | red
大脑 Brain | body | head science
眼睛 Eye | face | body round
胡子 Beard | face | pirate
影子 Shadow | dark | black mystery
脚印 Footprint | feet mystery |
噩梦 Nightmare | sleep horror | night dark
微笑 Smile | face | funny photo
眼泪 Tear | face water | love
手铐 Handcuffs | crime hand metal |
太阳 Sun | sky hot light | summer space round yellow
沙堡 Sandcastle | summer sea | child building
蹦床 Trampoline | jump child | sport circus
旋转木马 Carousel | child wheel | circus slow
牧羊人 Shepherd | farm job | person
鸟巢 Nest | bird egg | tree home
羽毛 Feather | bird soft | write fly small
蛛网 Cobweb | string horror | insect
沙丘 Dune | desert landscape | yellow
小木屋 Cabin | forest home wood | camping
路灯 Lamppost | light road city | night tall
垃圾桶 Trash | clean smell | container
洗衣机 Washer | clean electric | clothes machine water
吸尘器 Vacuum | clean electric loud | home machine
婴儿车 Stroller | wheel | child
水管 Hose | water garden | long
花盆 Flowerpot | garden plant | container
桑拿 Sauna | hot body | water wood
木筏 Raft | boat wood | water camping
渔网 Net | seafood | string boat hole
鱼钩 Hook | seafood sharp | pirate metal small
`;

export interface CodewordEntry {
  zh: string;
  en: string;
  strong: string[];
  weak: string[];
}

const list = (text: string) => text.trim().split(/\s+/).filter(Boolean);

export const CODEWORDS: readonly CodewordEntry[] = WORD_LINES.trim()
  .split('\n')
  .map((line) => {
    const [names, strong, weak] = line.split('|');
    const [zh, en] = list(names);
    return { zh, en, strong: list(strong), weak: list(weak) };
  });
