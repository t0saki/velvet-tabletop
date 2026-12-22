import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SENTENCE_MAX_LENGTH } from '../../../shared/types/sketch.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { CountdownPill } from '../../components/CountdownPill.js';
import { useI18n } from '../../i18n/useI18n.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { DrawingCanvas } from '../DrawingCanvas.js';
import { loadDraft, saveDraft } from './draft.js';
import { FullScreen, Progress, Work, useAtDeadline, type SketchProps } from './shared.js';
import { T, isOwnSentence } from './text.js';

/** Writing, drawing and guessing, and the wait until everybody is done. */
export const RoundPhone: React.FC<SketchProps> = (props) => {
  const { room, pub, priv, onAction } = props;
  const { pick } = useI18n();
  const paused = room.status === 'paused';
  const keyFor = (step: number) => `${room.roomCode}:${room.matchId}:${priv?.playerId}:${step}`;
  const working = priv !== null && !priv.submitted;

  // A drawing that missed the round because the phone was offline is still welcome for a while.
  const lateStep = priv?.lateDrawingStep;
  useEffect(() => {
    if (lateStep === undefined || paused) return;
    const imageDataUrl = loadDraft('drawing', keyFor(lateStep));
    if (imageDataUrl) void onAction({ type: 'submit_drawing', step: lateStep, imageDataUrl });
  }, [lateStep, paused]);

  useEffect(() => {
    if (working && !paused) soundEngine.haptic(40);
  }, [pub.step, working, paused]);

  if (!working) return <Waiting {...props} />;

  const clock = <CountdownPill deadline={pub.phaseDeadline} paused={paused} />;
  if (pub.phase === 'draw') {
    return (
      <FullScreen>
        <div className="flex min-h-12 items-center gap-2 px-1 pb-2">
          <h1 className="title-display min-w-0 flex-1 text-base leading-snug break-words text-ivory">
            <span className="text-gold">{pick(isOwnSentence(pub) ? T.drawOwn : T.draw)}</span>
            {priv.given?.text}
          </h1>
          {clock}
        </div>
        <DrawingCanvas
          key={pub.step}
          draftKey={keyFor(pub.step)}
          deadline={pub.phaseDeadline}
          paused={paused}
          onSubmit={async (imageDataUrl) =>
            (await onAction({ type: 'submit_drawing', step: pub.step, imageDataUrl })).ok
          }
        />
      </FullScreen>
    );
  }
  return (
    <FullScreen>
      <div className="flex min-h-12 items-center gap-2 px-1 pb-2">
        <h1 className="title-display min-w-0 flex-1 text-lg text-ivory">
          {pick(pub.phase === 'prompt' ? T.writing : T.whatIsIt)}
        </h1>
        {clock}
      </div>
      <SentenceForm key={pub.step} {...props} draftKey={keyFor(pub.step)} paused={paused} />
    </FullScreen>
  );
};

const SentenceForm: React.FC<SketchProps & { draftKey: string; paused: boolean }> = ({
  pub,
  priv,
  onAction,
  draftKey,
  paused,
}) => {
  const { pick } = useI18n();
  const [text, setText] = useState(() => loadDraft('sentence', draftKey));
  const [sending, setSending] = useState(false);
  const [notSent, setNotSent] = useState(false);
  const inFlight = useRef(false);

  const write = (value: string) => {
    setText(value);
    saveDraft('sentence', draftKey, value);
  };

  const submit = async () => {
    if (!text.trim() || inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setNotSent(false);
    const type = pub.phase === 'prompt' ? 'submit_prompt' : 'submit_guess';
    const reply = await onAction({ type, step: pub.step, text });
    inFlight.current = false;
    setSending(false);
    setNotSent(!reply.ok);
  };
  useAtDeadline(pub.phaseDeadline, paused, () => void submit());

  return (
    <div inert={paused} className={`mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col gap-2 px-1 ${paused ? 'opacity-40' : ''}`}>
      {pub.phase === 'prompt' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm text-slate-300">{pick(T.orPickCard)}</span>
            <button
              type="button"
              onClick={() => void onAction({ type: 'refresh_prompts' })}
              className="btn-ghost inline-flex h-11 items-center gap-2 px-3 text-sm"
            >
              <RefreshCw className="h-4 w-4" />
              {pick(T.otherCards)}
            </button>
          </div>
          <div className="grid gap-2">
            {priv?.promptChoices?.map((card) => {
              const chosen = text === pick(card);
              return (
                <button
                  key={card.zh}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => write(pick(card))}
                  className={`title-display min-h-16 rounded-2xl border px-4 py-3 text-left text-base leading-snug ${
                    chosen ? 'border-gold-bright bg-gold/20 text-gold-soft' : 'border-white/15 bg-panel-raised text-ivory'
                  }`}
                >
                  {pick(card)}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <img
            src={priv?.given?.image}
            alt={pick(T.toGuess)}
            className="rounded-xl bg-white object-contain shadow-xl"
            style={{ width: 'min(100cqw, 133.33cqh)', aspectRatio: '4 / 3' }}
          />
        </div>
      )}
      <textarea
        rows={2}
        maxLength={SENTENCE_MAX_LENGTH}
        value={text}
        onChange={(e) => write(e.target.value.replace(/\n/g, ' '))}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          e.preventDefault();
          void submit();
        }}
        enterKeyHint="send"
        aria-label={pick(pub.phase === 'prompt' ? T.writing : T.whatIsIt)}
        placeholder={pick(pub.phase === 'prompt' ? T.sentenceHint : T.guessHint)}
        className="w-full shrink-0 resize-none rounded-2xl border border-gold/40 bg-ink px-4 py-2.5 text-lg text-ivory placeholder:text-slate-500 focus:border-gold-bright focus:outline-none"
      />
      {notSent && (
        <p role="alert" className="text-center text-sm font-semibold text-amber-200">
          {pick(T.notSent)}
        </p>
      )}
      <button
        type="button"
        disabled={!text.trim() || sending}
        onClick={() => void submit()}
        className="btn-gold h-12 w-full shrink-0 text-base"
      >
        {pick(sending ? T.sending : T.handIn)}
      </button>
    </div>
  );
};

const Waiting: React.FC<SketchProps> = ({ room, pub, priv, isHost, onAction }) => {
  const { pick } = useI18n();
  const missing = pub.playerIds.length - pub.doneIds.length;
  const { step } = pub;
  return (
    <PhonePlay
      prompt={pick(priv ? T.handedIn(missing) : T.waitingFor(missing))}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={
        priv && (
          <div className="flex gap-2">
            <button type="button" onClick={() => void onAction({ type: 'take_back', step })} className="btn-ghost h-12 flex-1 text-sm">
              {pick(T.change)}
            </button>
            {isHost && (
              <button type="button" onClick={() => void onAction({ type: 'more_time', step })} className="btn-ghost h-12 flex-1 text-sm">
                {pick(T.moreTime)}
              </button>
            )}
          </div>
        )
      }
    >
      <div className="flex items-baseline justify-between">
        <h1 className="title-display text-lg text-ivory">{pick(T.tableDoes(pub))}</h1>
        <span className="text-sm text-slate-300">{pick(T.step(step + 1, pub.totalSteps))}</span>
      </div>
      {priv?.submitted && (
        <section className="velvet-panel p-4 text-center">
          <p className="mb-2 text-xs text-slate-300">{pick(T.yourWork)}</p>
          <Work entry={priv.submitted} alt={pick(T.yourWork)} className="mx-auto w-full max-w-sm" />
        </section>
      )}
      <Progress seats={room.seats} playerIds={pub.playerIds} doneIds={pub.doneIds} />
    </PhonePlay>
  );
};
