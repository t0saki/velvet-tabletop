# 天鹅绒桌游盒 · Velvet Tabletop

中文 | [English](README.en.md)

一套在家里聚会时玩的网页桌游。一台电脑运行服务，大家用手机扫码入座：手机是自己的手牌，电视或投影是公共牌桌。没有电视也能玩，公共信息会显示在每个人的手机上。

所有图片、配音、音乐和字体都在仓库里，局域网不连外网也能玩。界面、规则和语音支持中文和英文。

## 游戏

| 游戏 | 玩法 | 人数 | 时长 |
| :--- | :--- | :--- | :--- |
| 圆桌暗影：圣杯骑士 | 阿瓦隆 | 5–10 | 20–35 分钟 |
| 月蚀古堡：暗夜审判 | 狼人杀，不需要主持人 | 4–10 | 10–40 分钟 |
| 皇家德州：丝绒牌桌 | 无限注德州扑克 | 2–10 | 15–45 分钟 |
| 星耀大亨：财阀帝国 | 大富翁，带现场拍卖 | 2–10 | 20–35 分钟 |
| 灵魂画手：传声晚宴 | 传声画猜 | 4–10 | 10–25 分钟 |
| 假面卧底：谍影晚宴 | 谁是卧底 | 3–10 | 8–25 分钟 |
| 红绒骰局：大话骰 | 大话骰 | 2–10 | 5–15 分钟 |
| 双城密令 | 两队对抗，队长用一个词给提示 | 4–10 | 10–20 分钟 |
| 一字灵犀 | 全员合作猜词，重复的提示作废 | 3–10 | 15–25 分钟 |
| 掼蛋：四方牌局 | 掼蛋，两两搭档 | 4 | 15–90 分钟 |

大厅会按现在的人数推荐合适的游戏。人不够可以加 AI，每款游戏都支持。

## 运行

需要 Node.js 20.19 以上和 pnpm。

```bash
pnpm install
pnpm build
pnpm start
```

终端会列出地址。在接电视的电脑上打开 `http://localhost:3210/?mode=tv`，点「这台当大屏」，其他人用手机扫屏幕上的二维码。手机要和电脑连同一个 Wi-Fi；访客网络常常会隔离设备，扫码打不开时先检查这一点。

手机和电视的浏览器需要支持较新的 CSS：Chrome 或 Edge 111 以上，Safari 16.4 以上。

### Docker

容器看不到电脑在局域网里的地址，要用 `PUBLIC_URL` 告诉它，二维码才会正确：

```bash
docker build -t velvet-tabletop .
docker run -d --name velvet-tabletop -p 3210:3210 \
  -e PUBLIC_URL=http://192.168.1.20:3210 \
  -v velvet-data:/app/.cache \
  velvet-tabletop
```

`.cache` 里存着进行中的对局。挂载这个卷以后，更新容器不会中断牌局。

### 配置

全部可选。复制 `.env.example` 为 `.env.local` 后修改。

| 变量 | 作用 |
| :--- | :--- |
| `PORT` | 端口，默认 3210 |
| `PUBLIC_URL` | 手机要打开的地址，用于二维码 |
| `DOUBAO_API_KEY` | 豆包语音。用于朗读画猜里的句子和双城密令的提示，以及运行 `pnpm gen:audio` 生成配音。不设置时由浏览器朗读 |
| `ARK_API_KEY` | 火山方舟，只在运行 `pnpm gen:flagship-art`、`pnpm gen:flagship-videos` 和 `pnpm gen:videos` 时需要 |

## 聚会时会遇到的情况

- **有人掉线或锁屏**：重新打开页面会回到原来的座位和手牌。轮到他而人不在时，由 AI 代打或按弃权处理，牌局不会卡住。
- **有人中途离开**：座位由 AI 打完这一局。
- **有人迟到**：扫码后先旁观，下一局自动入座。
- **房主不在**：45 秒后房主身份转给别人，回来后还给他。没有房主在线时，电视可以操作房间。
- **所有手机都断开，或者服务重启**：对局暂停并保存，有人回来后继续。开着电视时，全部断开 20 秒后才暂停。
- **声音**：连了电视就由电视播报，没有电视则由房主手机播报，可以在菜单里改。浏览器要求先点一下屏幕才能出声。

房间没有密码。房间号只有四位，请只在可信的网络里运行，不要直接暴露到公网。

## 开发

```bash
pnpm dev         # 同一个端口提供服务和热更新
pnpm typecheck
pnpm test
```

在一台电脑上模拟多人时，给每个标签页一个不同的 `client` 参数：`http://localhost:3210/?client=p2`、`?client=p3`。

```text
src/shared/          两端共用：通信协议、游戏目录、房间选项、每款游戏的状态类型
src/server/rooms/    房间：座位、房主、断线、时钟、存盘
src/server/games/    每款游戏一个状态机，接口见 engine.ts
src/server/data/     词库和题库
src/client/shell/    对局外的框架：菜单、房主控制、游戏加载
src/client/games/    每款游戏的手机和电视界面
src/client/ui/       共用组件，PlayLayout.tsx 是手机和电视的基本版式
tests/               规则测试、AI 自动对局、真实 Socket 的房间测试
scripts/             生成配音、美术和标题字体
```

### 添加一款游戏

1. 在 `src/shared/types.ts` 加 id，在 `src/shared/types/` 写公开状态和私有状态的类型。
2. 在 `src/server/games/` 实现 `GameDefinition` 并登记到 `registry.ts`。状态必须是普通 JSON；`projectPublic` 会发给房间里的所有屏幕，不能包含也不能推出秘密。
3. 在 `src/shared/options/` 写房间选项，在 `src/shared/catalog.ts` 写介绍和规则。
4. 在 `src/client/games/` 写界面，登记到 `src/client/shell/GameStage.tsx`。
5. 用 `tests/helpers/simulate.ts` 让 AI 打完整局，检查每一步的规则。

标题字体只包含界面里出现过的字。改了标题后运行 `scripts/build-display-font.py`，用法写在文件开头。

## 素材

标题字体取自 [Noto Serif CJK](https://github.com/notofonts/noto-cjk)，使用 SIL Open Font License 1.1。图片、视频和配音由生成模型制作。
