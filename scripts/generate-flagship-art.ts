import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadLocalEnv } from '../src/server/services/envLoader.js';

loadLocalEnv(process.cwd());

const ARK_API_KEY = process.env.ARK_API_KEY;
if (!ARK_API_KEY) {
  console.error('Missing ARK_API_KEY in .env.local');
  process.exit(1);
}

const ROLES_DIR = path.resolve(process.cwd(), 'public/images/roles');
const AVATARS_DIR = path.resolve(process.cwd(), 'public/images/avatars');
const TMP_DIR = path.resolve(process.cwd(), '.cache/raw_flagship_art');
const FFMPEG_BIN = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const CWEBP_BIN = fs.existsSync('/opt/homebrew/bin/cwebp') ? '/opt/homebrew/bin/cwebp' : 'cwebp';
fs.mkdirSync(ROLES_DIR, { recursive: true });
fs.mkdirSync(AVATARS_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

interface ArtJob {
  outPath: string;
  size: '960x1280' | '1024x1024';
  cropFilter: string;
  prompt: string;
}

// Everything looks like a hand-pulled print: a few flat inks and thick carved lines.
const FLAT =
  'Flat opaque ink shapes with crisp, slightly irregular hand-cut edges. Strictly no gradients, no glow, no light effects, no shading, no 3D, no photorealism, no fur texture, no ornamental frame. No text, no letters, no numbers, no signature, no watermark.';

const ROLE_STYLE =
  'Bust or half figure, centred, one plain disc behind the head. Style: bold woodcut print like an antique European playing card, thick carved lines, big simple shapes, one plain black line as border. Four inks: near-black, ivory, warm gold and';

const AVATAR_STYLE =
  'One single head facing front, perfectly centred, about 75 percent of the height, no clothes, no hat. Recognisable at 32 pixels. Style: hand-pulled linocut like 1950s matchbox labels, two or three inks. One solid muted background colour:';

const ROLE_JOBS: Array<{ id: string; desc: string; ink: string }> = [
  { id: 'merlin', desc: 'the wise wizard Merlin: long white beard, plain pointed hood, an owl on his shoulder, gold disc', ink: 'royal blue' },
  { id: 'percival', desc: 'the young knight Percival, helmet under his arm, short hair, looking with doubt at two small theatre masks he holds up, gold disc', ink: 'royal blue' },
  { id: 'loyal', desc: 'a loyal knight in simple armour with open visor, one hand on the heart, sword upright, gold disc', ink: 'royal blue' },
  { id: 'assassin', desc: 'an assassin: deep hood, only the eyes visible, a short dagger held upright in front of the face, red disc', ink: 'deep red' },
  { id: 'morgana', desc: 'the sorceress Morgana: a stern middle-aged queen with long black hair, high-necked dark robe, a raven on her raised hand, red disc', ink: 'deep red' },
  { id: 'mordred', desc: 'the traitor prince Mordred: closed black helmet with a spiked crown on top, broken sword, red disc', ink: 'deep red' },
  { id: 'oberon', desc: 'Oberon, a lonely masked forest king with stag antlers and a cloak of leaves, bare trees behind, red disc', ink: 'deep red' },
  { id: 'minion', desc: 'a henchman: broad face with an eye patch, simple kettle helmet, sly grin, a finger on the lips, red disc', ink: 'deep red' },
  { id: 'werewolf', desc: 'a werewolf: big wolf head and shoulders wearing a plain villager\'s coat, red disc', ink: 'deep red' },
  { id: 'villager', desc: 'a sleepy villager in a nightcap holding a lantern, gold disc', ink: 'moss green' },
  { id: 'seer', desc: 'an old seer woman with a headscarf, one hand over a plain crystal ball in which a single open eye is seen, gold disc', ink: 'royal blue' },
  { id: 'witch', desc: 'a village witch with a wide pointed hat holding up two small bottles, one with a heart, one with a skull, gold disc', ink: 'plum purple' },
  { id: 'hunter', desc: 'a grey-bearded hunter with a feathered hat, an old long hunting horn and a crossbow on his shoulder, gold disc', ink: 'moss green' },
  { id: 'guard', desc: 'a night watchman with a kettle helmet behind a big round shield, halberd upright, gold disc', ink: 'royal blue' },
  { id: 'civilian', desc: 'a pear with a friendly calm face wearing a small bow tie, gold disc', ink: 'moss green' },
  { id: 'undercover', desc: 'a red apple with a sly sideways look, holding a flat paper pear mask on a stick beside its face, plum disc', ink: 'plum purple and red' },
  { id: 'blank', desc: 'an egg with no face at all, wearing a small bow tie, grey-blue disc', ink: 'grey blue' },
];

const AVATAR_JOBS: Array<{ id: string; background: string }> = [
  { id: 'fox', background: 'brick red' },
  { id: 'cat', background: 'mustard' },
  { id: 'owl', background: 'deep teal' },
  { id: 'panda', background: 'dusty pink' },
  { id: 'rabbit', background: 'cobalt blue' },
  { id: 'tiger', background: 'moss green' },
  { id: 'frog', background: 'plum' },
  { id: 'penguin', background: 'burnt orange' },
  { id: 'bear', background: 'pale sky blue' },
  { id: 'pig', background: 'olive' },
  { id: 'octopus', background: 'sand' },
  { id: 'wolf', background: 'rust brown' },
  { id: 'crocodile', background: 'lavender' },
  { id: 'hedgehog', background: 'mint' },
  { id: 'whale', background: 'coral' },
  { id: 'dog', background: 'slate blue' },
  { id: 'lion', background: 'deep teal' },
  { id: 'goose', background: 'brick red' },
  { id: 'shark', background: 'warm cream' },
  { id: 'bee', background: 'cobalt blue' },
  { id: 'dragon', background: 'burnt orange' },
  { id: 'ghost', background: 'plum' },
  { id: 'alien', background: 'slate blue' },
  { id: 'cactus', background: 'dusty pink' },
];

const ALL_JOBS: ArtJob[] = [
  ...ROLE_JOBS.map((r) => ({
    outPath: path.join(ROLES_DIR, `${r.id}.webp`),
    size: '960x1280' as const,
    cropFilter: 'scale=480:640:force_original_aspect_ratio=increase,crop=480:640',
    prompt: `Playing-card illustration of ${r.desc}. ${ROLE_STYLE} ${r.ink}. ${FLAT}`,
  })),
  ...AVATAR_JOBS.map((a) => ({
    outPath: path.join(AVATARS_DIR, `${a.id}.webp`),
    size: '1024x1024' as const,
    cropFilter: 'scale=256:256:force_original_aspect_ratio=increase,crop=256:256',
    prompt: `Avatar of a ${a.id}. ${AVATAR_STYLE} ${a.background}. ${FLAT}`,
  })),
];

async function generateOne(job: ArtJob): Promise<void> {
  if (fs.existsSync(job.outPath) && fs.statSync(job.outPath).size > 4000) {
    console.log(`[skip] ${path.basename(job.outPath)}`);
    return;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://ark.cn-beijing.volces.com/api/v3/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ARK_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'doubao-seedream-5-5-261028',
          prompt: job.prompt,
          size: job.size,
          watermark: false,
          response_format: 'url',
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`HTTP ${res.status}: ${text}`);
      }
      const data = (await res.json()) as { data?: Array<{ url?: string }> };
      const url = data.data?.[0]?.url;
      if (!url) throw new Error('Missing image URL in Seedream response');

      const imgRes = await fetch(url);
      if (!imgRes.ok) throw new Error(`Image fetch HTTP ${imgRes.status}`);
      const base = path.basename(job.outPath, '.webp');
      const rawFile = path.join(TMP_DIR, `${base}.jpg`);
      const pngFile = path.join(TMP_DIR, `${base}.png`);
      fs.writeFileSync(rawFile, Buffer.from(await imgRes.arrayBuffer()));

      execFileSync(FFMPEG_BIN, [
        '-y',
        '-i',
        rawFile,
        '-vf',
        job.cropFilter,
        pngFile,
        '-loglevel',
        'error',
      ]);
      execFileSync(CWEBP_BIN, ['-quiet', '-q', '84', pngFile, '-o', job.outPath]);
      fs.unlinkSync(rawFile);
      fs.unlinkSync(pngFile);

      console.log(`[done] ${path.relative(process.cwd(), job.outPath)} (${fs.statSync(job.outPath).size} bytes)`);
      return;
    } catch (err) {
      if (attempt === 0) {
        console.warn(`[retry] ${path.basename(job.outPath)}:`, err);
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw err;
    }
  }
}

async function main() {
  for (let i = 0; i < ALL_JOBS.length; i += 4) {
    await Promise.all(ALL_JOBS.slice(i, i + 4).map((j) => generateOne(j)));
  }
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.log(`All ${ALL_JOBS.length} pictures are there.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
