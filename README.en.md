# Velvet Tabletop · 天鹅绒桌游盒

[中文](README.md) | English

Web party games for one living room. One computer runs the server and everybody joins by scanning a QR code: the phone is your private hand, the TV or projector is the table. It also works without a TV; the phones then show the public side as well.

All pictures, voices, music and fonts are in the repository, so it runs on a LAN without internet. The interface, rules and voices come in Chinese and English.

## Games

| Game | Plays like | Players | Time |
| :--- | :--- | :--- | :--- |
| Crown & Chalice | Avalon | 5–10 | 20–35 min |
| Moonlit Coven | Werewolf, no moderator needed | 4–10 | 10–40 min |
| Masquerade Undercover | Undercover | 3–10 | 8–25 min |
| Velvet Liar’s Dice | Liar’s dice | 2–10 | 5–15 min |
| Palace Intrigue | Two hidden cards and a lot of bluffing | 3–6 | 5–15 min |
| Just One Night | One-night werewolf; your card may be swapped while you sleep | 3–10 | 5–10 min |
| Sketch Relay | Telephone with drawings | 4–10 | 10–25 min |
| Cipher Courts | Two teams, one-word clues | 4–10 | 10–20 min |
| One Word Apart | Cooperative guessing; identical clues cancel out | 3–10 | 15–25 min |
| Gallery of Dreams | Riddles for dreamlike pictures | 3–8 | 15–30 min |
| Somewhere Between | One hint, and everybody turns a needle on the scale | 3–10 | 10–20 min |
| Royal Hold'em: Velvet Stakes | No-limit Texas hold'em | 2–10 | 15–45 min |
| Guandan | Guandan, two partnerships | 4 | 15–90 min |
| One Too Many | Everybody plays at once; whoever squeezes into a full lift pays | 2–10 | 8–15 min |
| Last Card | Match colour or number, and call your last card | 2–10 | 8–20 min |
| In Silence | Cooperative: play the numbers in order without a word | 2–8 | 6–15 min |
| One More Door | Push your luck: one more door, or home with the gems | 3–10 | 5–10 min |
| The Slow Derby | Betting on tortoises that carry each other | 3–8 | 15–25 min |
| Kaiju Night | Dice brawl for the city | 3–6 | 15–35 min |
| Metropolis Tycoon | Property trading with live auctions | 2–10 | 20–35 min |
| Far Shores | Settle an island, gather, trade and build | 3–6 | 45–75 min |
| The Gem Cutters | Engine building with gems and workshops | 2–6 | 15–45 min |

The lobby lists the games that fit the number of people first. You can filter by kind and length, or let it pick one for you. Empty seats can be filled with AI players in every game.

## Running it

You need Node.js 20.19 or later and pnpm.

```bash
pnpm install
pnpm build
pnpm start
```

The terminal lists the addresses. On the computer connected to the TV, open `http://localhost:3210/?mode=tv` and choose "Use this screen as the TV"; everybody else scans the QR code on it. Phones must be on the same Wi-Fi as the computer. Guest networks often isolate devices from each other, so check that first if the page does not open.

Phones and TV need a fairly recent browser: Chrome or Edge 111, or Safari 16.4.

### Docker

A container cannot see the computer's address on the LAN. Set `PUBLIC_URL`, or the QR code will be wrong:

```bash
docker build -t velvet-tabletop .
docker run -d --name velvet-tabletop -p 3210:3210 \
  -e PUBLIC_URL=http://192.168.1.20:3210 \
  -v velvet-data:/app/.cache \
  velvet-tabletop
```

Running matches are saved in `.cache`. With this volume, updating the container does not end them.

### Configuration

Everything is optional. Copy `.env.example` to `.env.local` and edit it.

| Variable | Purpose |
| :--- | :--- |
| `PORT` | Port, 3210 by default |
| `PUBLIC_URL` | The address phones should open, used for the QR code |
| `DOUBAO_API_KEY` | Doubao speech, for reading sketch sentences and Cipher Courts clues aloud and for generating voice lines with `pnpm gen:audio`. Without it the browser reads them |
| `ARK_API_KEY` | Volcengine ARK, only for regenerating art with `pnpm gen:flagship-art`, `pnpm gen:flagship-videos` and `pnpm gen:videos` |

## What happens at a real party

- **A phone drops off or locks**: opening the page again returns to the same seat and hand. If it is that player's turn meanwhile, an AI plays or the move is skipped, so the game does not get stuck.
- **Someone leaves**: an AI finishes the match in their seat.
- **Someone arrives late**: they watch first and are seated for the next match.
- **The host is gone**: after 45 seconds somebody else becomes host, and the first host gets the role back on return. While no host is online, the TV can control the room.
- **Every phone disconnects, or the server restarts**: the match is paused and saved, and goes on when somebody is back. While a TV is open, it pauses 20 seconds after the last phone is gone.
- **Sound**: the TV speaks if there is one, otherwise the host's phone. You can change this in the menu. Browsers stay silent until the first tap on the screen.

Rooms have no password and the code has only four characters. Run this on a network you trust and do not expose it to the internet.

## Development

```bash
pnpm dev         # server and hot reload on one port
pnpm typecheck
pnpm test
```

To play several people on one computer, give each tab its own `client` parameter: `http://localhost:3210/?client=p2`, `?client=p3`.

```text
src/shared/          used by both sides: protocol, game catalog, room options, state types of each game
src/server/rooms/    rooms: seats, host, dropped connections, clock, saving
src/server/games/    one state machine per game; the interface is in engine.ts
src/server/data/     word lists and prompts
src/client/shell/    the frame around a match: menu, host controls, loading of games
src/client/games/    phone and TV views of each game
src/client/ui/       shared components; PlayLayout.tsx holds the basic phone and TV layouts
tests/               rule tests, AI-only matches, room tests over real sockets
scripts/             generate voices, art and the title font
```

### Adding a game

1. Add the id in `src/shared/types.ts` and the public and private state types in `src/shared/types/`.
2. Implement `GameDefinition` in `src/server/games/` and add it to `registry.ts`. States must be plain JSON. `projectPublic` goes to every screen in the room and must not contain or give away a secret.
3. Describe the room options in `src/shared/options/`, the game and its rules in `src/shared/catalog/`, and the announcer’s lines in `src/shared/voice/`. Add them to `options/index.ts`, `catalog.ts` and `voiceClips.ts`.
4. Write the view in `src/client/games/` and add it to `src/client/shell/GameStage.tsx`.
5. Put the cover `cover-<id>.webp` and the backdrop `stage-<id>.webp` into `public/images/`, and generate the voices with `pnpm gen:audio`.
6. Let AI players finish whole matches with `tests/helpers/simulate.ts` and check the rules at every step.

The title font contains only characters that appear in the interface. After changing a title, run `scripts/build-display-font.py`; its header explains how.

## Assets

The title font is a subset of [Noto Serif CJK](https://github.com/notofonts/noto-cjk), under the SIL Open Font License 1.1. Pictures, videos and voices were made with generative models.
