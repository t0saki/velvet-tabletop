import React, { useState } from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import { isKaijuUp, kaijuAttackersBefore, kaijuNextUp, type KaijuPublicState } from '../../../shared/types/kaiju.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Sheet } from '../../ui/Sheet.js';
import { useSeats } from '../../ui/useSeats.js';
import type { KaijuProps } from '../KaijuView.js';
import { Board, DiceHelp, Offer, OwnedCards, TableDice } from './PhoneBoard.js';
import { DiceTray, FleeButtons, MonsterPicker, Shop } from './PhoneControls.js';
import { PhoneResults } from './Results.js';
import { PlayerStats } from './Stats.js';
import { T, closeUpYou, headlineOf, lateNote, newsOf, outcomeText, roundTitle, threatTo } from './text.js';

export const PhoneTable: React.FC<KaijuProps> = ({ room, pub, priv, isHost, onAction, onEmit }) => {
  const { pick: read, lang } = useI18n();
  const pick = (text: LocalizedText) => closeUpYou(read(text));
  const seats = useSeats(room);
  const { seatOf } = seats;
  const [openId, setOpenId] = useState<string | null>(null);
  const me = pub.players.find((p) => p.playerId === priv?.playerId);
  // English verbs would have to change with it, so only Chinese calls the reader "you" mid-sentence.
  const nameOf = (id: string | null | undefined) => (lang === 'zh' && id && id === me?.playerId ? T.you.zh : seats.nameOf(id));
  const opened = pub.players.find((p) => p.playerId === openId);
  const decision = decisionOf(pub, me?.playerId);
  const outcome = pick(outcomeText(pub, nameOf));

  const roll = () => {
    soundEngine.haptic(60);
    void onAction({ type: 'roll', turn: pub.turn, roll: 0, keep: [] });
  };

  let prompt = pick(headlineOf(pub, nameOf));
  let controls: React.ReactNode;
  switch (decision) {
    case 'choose': {
      const left = pub.players.filter((p) => !p.monster).length;
      prompt = pick(me!.monster ? T.chosen(left) : T.choose);
      controls = <MonsterPicker pub={pub} me={me!.playerId} seatOf={seatOf} onAction={onAction} />;
      break;
    }
    case 'roll':
      prompt = pick(pub.beat?.changes[me!.playerId] ? headlineOf(pub, nameOf) : T.yourTurn);
      controls = (
        <button type="button" onClick={roll} className="btn-gold min-h-14 w-full text-lg">
          {pick(T.roll)}
        </button>
      );
      break;
    case 'dice':
      prompt = pick(pub.phase === 'decide' ? T.keepHint : pub.phase === 'landed' ? T.yourDice : T.rolling);
      controls = <DiceTray key={`${pub.turn}-${pub.rollsMade}`} pub={pub} outcome={outcome} onAction={onAction} />;
      break;
    case 'flee': {
      const attacker = nameOf(pub.flight!.attackerId);
      prompt = pick(T.fleeAsk(attacker, kaijuAttackersBefore(pub, me!.playerId)));
      controls = <FleeButtons pub={pub} attacker={attacker} onAction={onAction} />;
      break;
    }
    case 'shop':
      prompt = pick(T.shopPrompt(me!.energy));
      controls = <Shop pub={pub} me={me!} onAction={onAction} />;
      break;
    case null:
      if (pub.phase === 'game_over') {
        const mine = pub.rankings?.find((r) => r.playerId === me?.playerId);
        if (mine) prompt = pick(mine.place === 1 ? T.youWin : T.yourPlace(mine.place));
        controls = <MatchEndActions isHost={isHost} onEmit={onEmit} />;
      } else if (pub.phase === 'flee' && me && pub.flight!.answeredIds.includes(me.playerId)) {
        prompt = pick(T.fleeAnswered);
      } else if (pub.phase === 'resolve' || pub.phase === 'flee') {
        // What is happening stands below the dice already.
        prompt = pick(T.turnOf(nameOf(pub.activeId)));
      }
  }

  const playing = pub.phase !== 'choose' && pub.phase !== 'game_over';
  const settled = pub.phase === 'decide' || pub.phase === 'landed';
  const threat = settled ? threatTo(pub, me?.playerId) : 0;
  const late = lateNote(pub);
  const newsUnderDice = {
    decide: pick(T.ifStop) + outcome,
    landed: outcome,
    rolling: pick(T.rolling),
  }[pub.phase as string];
  // Whoever has never played finds out here what the first roll means.
  const helpFirst = pub.round === 1 && (decision === 'roll' || decision === 'dice');
  const isNext = playing && decision === null && me !== undefined && pub.activeId !== me.playerId && kaijuNextUp(pub) === me.playerId;
  return (
    <PhonePlay
      prompt={
        <>
          <span className="block leading-tight text-balance">{prompt}</span>
          {playing && me && (
            <span className="mt-1 flex h-6 items-center gap-3 whitespace-nowrap">
              {isKaijuUp(me) && <PlayerStats player={me} className="text-base" />}
              {isNext && <span className="text-xs text-gold-soft">{pick(T.youAreNext)}</span>}
            </span>
          )}
        </>
      }
      myTurn={decision !== null && !(decision === 'choose' && me?.monster)}
      deadline={['rolling', 'landed', 'resolve'].includes(pub.phase) ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={controls}
    >
      {pub.phase === 'choose' && <DiceHelp goal />}
      {pub.phase === 'game_over' && <PhoneResults pub={pub} me={me?.playerId} seatOf={seatOf} />}
      {playing && (
        <>
          <p className="-mt-1.5 -mb-0.5 text-center text-2xs font-bold text-gold">{pick(roundTitle(pub))}</p>
          {helpFirst && <DiceHelp />}
          {pub.dice.length > 0 && decision !== 'dice' && (
            <TableDice
              pub={pub}
              text={newsUnderDice ?? pick(newsOf(pub, nameOf))}
              warning={late ? pick(late) : threat > 0 ? pick(T.threat(threat)) : null}
            />
          )}
          <Board pub={pub} me={me?.playerId} seatOf={seatOf} onOpen={setOpenId} />
          {decision !== 'shop' && <Offer pub={pub} buyer={me} />}
          {!helpFirst && <DiceHelp />}
        </>
      )}
      <Sheet open={opened !== undefined} onClose={() => setOpenId(null)} title={pick(T.cardsOf(nameOf(openId)))}>
        {opened && <OwnedCards player={opened} />}
      </Sheet>
    </PhonePlay>
  );
};

type Decision = 'choose' | 'roll' | 'dice' | 'flee' | 'shop' | null;

/** What this player has to decide right now, if anything. */
function decisionOf(pub: KaijuPublicState, me: string | undefined): Decision {
  if (!me) return null;
  if (pub.phase === 'choose') return 'choose';
  if (pub.phase === 'flee') return pub.flight!.askedIds.includes(me) && !pub.flight!.answeredIds.includes(me) ? 'flee' : null;
  if (pub.activeId !== me) return null;
  if (pub.phase === 'ready') return 'roll';
  if (['rolling', 'decide', 'landed'].includes(pub.phase)) return 'dice';
  return pub.phase === 'shop' ? 'shop' : null;
}
