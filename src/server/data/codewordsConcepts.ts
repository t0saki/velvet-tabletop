/**
 * What people say when one plain idea is not enough: famous names, places and moments that call
 * up several ideas at once. AI captains say them and AI guessers understand them.
 *
 * Chinese names ; English names | strong ideas | weak ideas
 */
const CONCEPT_LINES = `
泰坦尼克 ; titanic | sea boat disaster | cold film love
侏罗纪 ; jurassic | reptile history | danger film
大片 ; blockbuster | film | contest
哈利波特 霍格沃茨 ; potter hogwarts | magic | fly film school
蝙蝠侠 ; batman | night crime | fly film dark brave
蜘蛛侠 ; spiderman | insect string | film brave
超人 ; superman | fly brave | film city
绝地武士 星球大战 ; jedi starwars | space film fight | war
冰雪奇缘 ; elsa | cold fairytale royal | winter film
迪士尼 ; disneyland | fairytale child | film travel
史莱克 ; shrek | fairytale green | film
孙悟空 齐天大圣 ; wukong monkeyking | myth china fight | magic sky animal
西游记 ; pilgrimage | myth china travel | read holy
白骨精 ; demon | horror myth | body
嫦娥 ; moonlight | night light | love myth space
故宫 紫禁城 ; emperor | royal china history | building
长城 ; fortress | stone protect building | china history war long
兵马俑 ; terracotta | history war art | china stone
少林 少林寺 ; shaolin | fight china holy | body
太极 ; taichi | body china | slow fight
春晚 ; gala | festival stage party | china music
春天 ; spring | flower plant | green insect bird rain
秋天 ; autumn | tree landscape | orange yellow farm
丰收 收获 ; harvest | farm fruit vegetable | staple yellow
北极 南极 ; arctic antarctica | cold winter | white bird sea
猛犸象 冰河世纪 ; mammoth | cold history animal big | winter film
珠穆朗玛 ; everest | mountain tall cold | winter danger
黎明 ; dawn | light sky time | farm orange
傍晚 黄昏 ; dusk sunset | sky night | dark orange
失眠 ; insomnia | sleep night | horror drink
露水 ; dew | water plant | small weather
星座 ; zodiac | space night | luck symbol animal
流星雨 ; stargazing | space night sky | camping luck
外婆 ; granny | family person | slow fairytale kitchen
妈妈 ; mother mom | family child | kitchen love
爸爸 ; father dad | family | tool vehicle
兄弟 姐妹 ; brother sister sibling | family child | person
老人 ; elderly | family slow person | history feet
驯鹿 ; reindeer | christmas winter animal | forest cold
情人节 ; valentine | love flower sweet | party
约会 ; date | love restaurant | film flower
求婚 ; proposal | love wedding accessory | treasure
离婚 ; divorce | wedding | love crime
早高峰 堵车 ; commute | vehicle road city | slow office loud rail
车库 ; garage | vehicle machine tool | home
加班 ; overtime | office night | computer drink
高考 考试 ; exam | school write | contest read
毕业 ; graduation | school | party head photo
幼儿园老师 ; babysitter | child person job | family school
快递 ; courier | message vehicle job | paper shopping fast
外卖 ; takeaway | food restaurant | vehicle fast
自助餐 ; buffet | food restaurant | tableware meat seafood
下午茶 ; teatime | drink sweet bake | tableware
夜宵 ; supper | food night | fire hot
酒吧 ; bar pub | drink night | music glass party
茶 喝茶 ; tea | drink hot | china plant tableware
四川 重庆 ; sichuan | spicy hot | china food animal
食谱 ; recipe | food kitchen bake | read write
烧烤摊 ; grilling | fire meat | camping summer
钓鱼 渔夫 ; angler fisherman | seafood water | boat sea sharp
打猎 猎人 ; hunting hunter | wild forest | war animal danger
樵夫 ; lumberjack | forest wood tree | tool job sharp
裁缝 ; tailor | string clothes job | sharp
织毛衣 ; knitting | string soft clothes | winter family
木匠活 ; carpenter | wood tool | furniture job
程序员 黑客 ; hacker coder | computer | crime mystery office
短视频 抖音 ; tiktok | computer dance | funny photo music
微信 ; whatsapp | message computer | photo
赌场 ; casino vegas | luck money game | night
彩票 ; lottery | luck money | paper
抢银行 劫匪 ; robbery heist | crime money | danger face fast
破产 ; bankrupt | money | office disaster
警长 ; sheriff | crime west | brave job
福尔摩斯 ; holmes | mystery crime | head read
特工 ; agent | mystery danger film | fast fight
越狱 ; jailbreak | crime hole | night open_close
手术 ; surgery | medical body | sharp job
感冒 发烧 ; flu fever | medical | hot winter small
骨折 ; fracture | medical body | feet sport
牙医 ; dentist | medical face job | sharp horror
减肥 ; diet | food body | vegetable sport measure
健身房 ; gym | sport body | machine
世界杯 ; worldcup | ball sport contest | round
奥运冠军 ; olympian | sport contest | metal
铁人三项 ; triathlon | sport water wheel | feet long
沙滩排球 ; volleyball | ball sport summer | sea
水上乐园 ; waterpark | water summer child | jump
游乐园 ; funfair | child fast wheel | sweet loud circus
郊游 春游 ; roadtrip | travel road vehicle | camping food
蜜月旅行 ; honeymoon | love travel wedding | tropical
荒岛求生 鲁滨逊 ; castaway crusoe | tropical sea camping | fire boat
寻宝 ; quest | treasure pirate | hole mystery travel
木马 ; troy | wood war history | toy animal computer
古罗马 ; gladiator | fight history italy | war brave stone
凡尔赛 ; versailles | royal france | building history glass
埃菲尔 ; eiffel | france tall metal | building travel
威尼斯水城 ; gondola | boat water italy | city love
牛顿 ; newton | science | fruit history
爱因斯坦 ; einstein | science | head space time
达芬奇 ; davinci | art science italy | history face machine
梵高 凡高 ; vangogh | art flower | yellow night
莎士比亚 ; shakespeare | write stage read | history love
贝多芬 ; beethoven | music instrument | history
周杰伦 ; popstar | music stage | person instrument
摇滚 ; rockstar | music loud | instrument stage stone
演唱会 ; concert | music stage loud | light person
广场舞 ; zumba | dance loud | music body
睡前故事 ; bedtime | sleep child read | night fairytale
捉迷藏 ; hide-and-seek | game child mystery | dark
万圣夜 ; trick-or-treat | horror sweet child | night orange
鬼屋 ; haunted | horror building | dark night
地狱 ; hell | fire horror hot | dark hole
天堂 ; heaven | holy sky | white fly
上帝 佛 ; god buddha | holy | sky person
死亡 ; death | horror danger | dark body
德古拉 ; dracula | horror night | fly royal red
爆炸 ; explosion | fire loud danger | war disaster
停电 ; blackout | electric dark | light night
搬家 ; moving | home furniture vehicle | container
大扫除 ; chores | clean home | water
晾衣服 ; laundry | clothes clean | water electric string
露营地 ; campsite | camping forest | fire sleep food
打雪仗 ; snowball | winter cold child | game white fight
台风 ; hurricane typhoon | disaster weather rain | sea fast
沙尘暴 ; sandstorm | desert weather disaster | yellow
法老诅咒 ; curse | egypt horror magic | history
屠龙 ; dragonslayer | medieval myth fight | fire brave
尾巴 ; tail | animal long | reptile
四条腿 ; paws | animal feet | pet furniture
羊毛 ; wool | soft string farm | clothes winter white
考古 ; excavation | history hole | stone science egypt body
自拍 ; selfie | photo face | message beauty
化妆舞会 ; masquerade | party face dance | mystery clothes
`;

export interface CodewordConcept {
  zh: string[];
  en: string[];
  strong: string[];
  weak: string[];
}

const list = (text: string) => text.trim().split(/\s+/).filter(Boolean);

export const CODEWORD_CONCEPTS: readonly CodewordConcept[] = CONCEPT_LINES.trim()
  .split('\n')
  .map((line) => {
    const [names, strong, weak] = line.split('|');
    const [zh, en] = names.split(';').map(list);
    return { zh, en, strong: list(strong), weak: list(weak) };
  });
