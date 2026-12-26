import React, { useEffect, useLayoutEffect } from 'react';
import { soundEngine } from '../audio/soundEngine.js';
import { TapGuard } from '../ui/TapGuard.js';
import { useSeats } from '../ui/useSeats.js';
import { EndPhone } from './sketch/EndPhone.js';
import { RoundPhone } from './sketch/RoundPhone.js';
import { ShowPhone } from './sketch/ShowPhone.js';
import { TvStage } from './sketch/TvStage.js';
import { VotePhone } from './sketch/VotePhone.js';
import type { SketchProps } from './sketch/shared.js';
import { T } from './sketch/text.js';

/** The opening announcement of the exhibition is still being spoken when the first page shows. */
const ANNOUNCEMENT_MS = 4_500;
/** Read a sentence out as it appears, not before. */
const REVEAL_MS = 600;

/** The announcer reads every sentence of the exhibition. */
function useReadAloud({ room, pub, canSpeakStage }: SketchProps): void {
  const { nameOf } = useSeats(room);
  const position = pub.show?.position;
  useEffect(() => {
    const show = pub.show;
    if (!show || !canSpeakStage) return;
    const { language } = room;
    const entry = show.entries[show.frame];
    const last = show.entries[show.entries.length - 1];
    let line = '';
    if (entry?.text) line = `${T.by(entry.kind, nameOf(entry.authorId))[language]}: ${entry.text}`;
    else if (!entry && last.text) {
      line = `${T.first[language]}: ${show.entries[0].text}. ${T.last[language]}: ${last.text}`;
    }
    if (!line) return;
    const timer = setTimeout(
      () => void soundEngine.speakDynamicLine(line, language, `${language}_host_female`, canSpeakStage),
      show.position === 0 ? ANNOUNCEMENT_MS : REVEAL_MS,
    );
    return () => clearTimeout(timer);
  }, [position, canSpeakStage]);
}

export const SketchView: React.FC<SketchProps> = (props) => {
  useReadAloud(props);
  return props.isTvMode ? <TvStage {...props} /> : <Phone {...props} />;
};

const Phone: React.FC<SketchProps> = (props) => {
  const { pub, priv } = props;
  const screen = [pub.phase, pub.step, pub.show?.position, Boolean(priv?.submitted)].join();
  // Whoever had scrolled down to vote must still see the winners first.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  return (
    <TapGuard screen={screen}>
      <PhoneScreen {...props} />
    </TapGuard>
  );
};

const PhoneScreen: React.FC<SketchProps> = (props) => {
  switch (props.pub.phase) {
    case 'exhibition':
      return <ShowPhone {...props} />;
    case 'vote':
      return <VotePhone {...props} />;
    case 'game_over':
      return <EndPhone {...props} />;
    default:
      return <RoundPhone {...props} />;
  }
};
