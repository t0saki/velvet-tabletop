import React, { useEffect, useRef } from 'react';
import { getGameCatalogEntry } from '../../shared/catalog.js';
import type { CodewordsPrivateState, CodewordsPublicState } from '../../shared/types/codewords.js';
import { soundEngine } from '../audio/soundEngine.js';
import { useI18n } from '../i18n/useI18n.js';
import { PhoneSetup, TvSetup } from './codewords/Setup.js';
import { PhoneTable } from './codewords/PhoneTable.js';
import { OWNER_LOOK } from './codewords/shared.js';
import { TvTable } from './codewords/TvTable.js';
import type { GameViewProps } from './viewProps.js';

type Props = GameViewProps<CodewordsPublicState, CodewordsPrivateState>;

/** Reads each new clue out, but not the old ones after a reload. */
function useSpokenClues({ room, pub, canSpeakStage }: Props): void {
  const spoken = useRef(pub.clues.length);
  useEffect(() => {
    const clue = pub.clues.at(-1);
    if (!clue || pub.clues.length <= spoken.current) return;
    spoken.current = pub.clues.length;
    const lang = room.language;
    const line = `${OWNER_LOOK[clue.team].name[lang]}: ${clue.word[lang]}, ${clue.count}`;
    void soundEngine.speakDynamicLine(line, lang, lang === 'zh' ? 'zh_host_female' : 'en_host_female', canSpeakStage);
  }, [pub.clues, room.language, canSpeakStage]);
}

export const CodewordsView: React.FC<Props> = (props) => {
  const { pick } = useI18n();
  useSpokenClues(props);
  const setup = props.pub.phase === 'setup';
  if (!props.isTvMode) return setup ? <PhoneSetup {...props} /> : <PhoneTable {...props} />;
  const title = pick(getGameCatalogEntry('codewords').title);
  return setup ? <TvSetup room={props.room} pub={props.pub} title={title} /> : <TvTable {...props} title={title} />;
};
