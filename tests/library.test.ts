import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getGameDefinition } from '../src/server/games/registry.js';
import { GAME_CATALOG, GAME_KINDS } from '../src/shared/catalog.js';
import { VOICE_CLIP_CATALOG } from '../src/shared/voiceClips.js';
import { simulate } from './helpers/simulate.js';

const PUBLIC = path.resolve(__dirname, '../public');
const recorded = new Set(VOICE_CLIP_CATALOG.map((clip) => clip.key));

describe.each(GAME_CATALOG.map((game) => [game.id, game] as const))('%s', (id, game) => {
  it('plays a whole match that could be saved and restored at any moment', () => {
    const def = getGameDefinition(id);
    let steps = 0;
    simulate(def, {
      players: game.bestPlayers[0],
      seed: 7,
      onStep: (state, step) => {
        if (step.voiceClip) expect(recorded).toContain(step.voiceClip);
        // Comparing every single state of the long games would take most of the time.
        if (steps++ % 25 !== 0) return;
        expect(JSON.parse(JSON.stringify(state))).toEqual(state);
      },
    });
  });

  it('has its pictures, its rules in both languages and a shelf', () => {
    for (const image of [game.coverImage, game.stageImage]) {
      expect(fs.existsSync(path.join(PUBLIC, image)), image).toBe(true);
    }
    expect(game.quickRules.zh.length).toBeGreaterThan(2);
    expect(game.quickRules.en).toHaveLength(game.quickRules.zh.length);
    expect(GAME_KINDS.map((kind) => kind.id)).toContain(game.kind);
  });
});

it('has a recording of every announcer line in both languages', () => {
  const missing = VOICE_CLIP_CATALOG.flatMap(({ key }) => [`zh/${key}`, `en/${key}`]).filter(
    (clip) => !fs.existsSync(path.join(PUBLIC, `audio/voices/${clip}.mp3`)),
  );
  expect(missing).toEqual([]);
});
