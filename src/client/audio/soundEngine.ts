import type { Language, RoomPublicState } from '../../shared/types.js';
import { VOICE_CLIP_CATALOG, type VoiceRolePreset } from '../../shared/voiceClips.js';

export type SfxName =
  | 'buttonTap'
  | 'cardFlip'
  | 'cardSlide'
  | 'chipClink'
  | 'diceRoll'
  | 'gavelBang'
  | 'tick'
  | 'urgentTick'
  | 'revealDrum'
  | 'victoryFanfare'
  | 'emojiPop'
  | 'swordClash'
  | 'wolfHowl'
  | 'cashRegister'
  | 'shutterClick';

/** A tenth of a second of silence: iOS lets an element play later only if a tap started it once. */
const SILENCE =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const BGM_VOLUME = 0.22;
const BGM_DUCKED = 0.07;
const VOICE_VOLUME = 0.95;
/** Voice lines older than this are history, not news (after a reload or a late join). */
const FRESH_VOICE_MS = 4_000;

type Channel = 'sfx' | 'bgm' | 'voice';
type Settings = Record<Channel, boolean>;

function loadSettings(): Settings {
  const defaults: Settings = { sfx: true, bgm: true, voice: true };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('vt_sound') ?? '{}') };
  } catch {
    return defaults;
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private settings = loadSettings();
  private bgm: HTMLAudioElement | null = null;
  private voice: HTMLAudioElement | null = null;
  private bgmUrl: string | null = null;
  private bgmWanted = false;
  private voiceDone: (() => void) | null = null;
  private room: { code: string; voiceSeq: number; sfxSeq: number } | null = null;
  private quiet = false;
  private listeners = new Set<() => void>();
  private snapshot = { unlocked: false, ...this.settings };

  constructor() {
    if (typeof document === 'undefined') return;
    // The first tap anywhere turns sound on; nobody has to look for a button.
    const onTap = () => this.unlock();
    document.addEventListener('click', onTap, { capture: true });
    document.addEventListener('visibilitychange', () => this.refreshBgm());
  }

  public subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  public getSnapshot = () => this.snapshot;

  private notify() {
    this.snapshot = { unlocked: this.unlocked, ...this.settings };
    this.listeners.forEach((fn) => fn());
  }

  public setEnabled(channel: Channel, on: boolean): void {
    this.settings = { ...this.settings, [channel]: on };
    try {
      localStorage.setItem('vt_sound', JSON.stringify(this.settings));
    } catch {
      // Not remembered in private mode
    }
    if (channel === 'voice' && !on) this.stopVoice();
    this.refreshBgm();
    this.notify();
  }

  /** Must run inside a tap. Safe to call again. */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx && Ctor) this.ctx = new Ctor();
    // iOS suspends the context again after a call or a screen lock.
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    if (this.unlocked) return;
    this.unlocked = true;

    this.voice = new Audio(SILENCE);
    void this.voice.play().catch(() => {});
    this.bgm = new Audio(SILENCE);
    this.bgm.loop = true;
    void this.bgm.play().catch(() => {});
    this.refreshBgm();
    this.notify();
  }

  // ---------------------------------------------------------------- room

  /** Call with every snapshot before it is shown, so entering a room replays nothing old. */
  public enterRoom(room: RoomPublicState): void {
    if (this.room?.code === room.roomCode) return;
    const clip = room.activeVoiceClip;
    const fresh = clip && room.serverTime - clip.ts < FRESH_VOICE_MS;
    this.room = {
      code: room.roomCode,
      voiceSeq: clip ? (fresh ? clip.seq - 1 : clip.seq) : 0,
      sfxSeq: room.lastSfx?.seq ?? 0,
    };
  }

  public leaveRoom(): void {
    this.room = null;
    this.stopBgm();
    this.stopVoice();
  }

  /** Play whatever is new in this snapshot, if this device speaks for the table. */
  public followRoom(room: RoomPublicState, speaks: boolean): void {
    const seen = this.room;
    if (!seen || seen.code !== room.roomCode) return;
    const clip = room.activeVoiceClip;
    if (clip && clip.seq > seen.voiceSeq) {
      seen.voiceSeq = clip.seq;
      if (speaks) this.playClip(clip.clipKey, room.language);
    }
    const sfx = room.lastSfx;
    if (sfx && sfx.seq > seen.sfxSeq) {
      seen.sfxSeq = sfx.seq;
      if (speaks) this.playSfx(sfx.name as SfxName);
    }
  }

  /**
   * While on, taps make no sound and no vibration on this phone. Used whenever a noise would
   * tell the table who is acting, such as at night in Werewolf.
   */
  public setQuiet(on: boolean): void {
    this.quiet = on;
  }

  // ---------------------------------------------------------------- music

  public playBgm(url: string): void {
    this.bgmUrl = url;
    this.bgmWanted = true;
    this.refreshBgm();
  }

  public stopBgm(): void {
    this.bgmWanted = false;
    this.refreshBgm();
  }

  private refreshBgm(): void {
    const el = this.bgm;
    if (!el) return;
    const on =
      this.bgmWanted && this.settings.bgm && this.bgmUrl && document.visibilityState === 'visible';
    if (!on || !this.bgmUrl) {
      el.pause();
      return;
    }
    if (!el.src.endsWith(this.bgmUrl)) el.src = this.bgmUrl;
    el.volume = this.voiceDone ? BGM_DUCKED : BGM_VOLUME;
    if (el.paused) void el.play().catch(() => {});
  }

  // ---------------------------------------------------------------- voice

  private playClip(clipKey: string, lang: Language): void {
    const entry = VOICE_CLIP_CATALOG.find((c) => c.key === clipKey);
    const spoken = entry && (lang === 'zh' ? entry.zhText : entry.enText);
    void this.speakUrl(`/audio/voices/${lang}/${clipKey}.mp3`).catch(() => {
      if (spoken) this.speakWithBrowser(spoken, lang);
    });
  }

  private stopVoice(): void {
    this.voice?.pause();
    window.speechSynthesis?.cancel();
    this.voiceDone?.();
  }

  /** Resolves when the line ends or is replaced; rejects when it cannot be played. */
  private speakUrl(url: string): Promise<void> {
    const el = this.voice;
    if (!el || !this.settings.voice) return Promise.resolve();
    this.stopVoice();
    return new Promise((resolve, reject) => {
      const finish = (then: () => void) => {
        if (this.voiceDone !== done) return;
        this.voiceDone = null;
        el.onended = null;
        el.onerror = null;
        this.refreshBgm();
        then();
      };
      const done = () => finish(resolve);
      this.voiceDone = done;
      el.onended = done;
      el.onerror = () => finish(() => reject(new Error(`cannot play ${url}`)));
      el.src = url;
      el.volume = VOICE_VOLUME;
      this.refreshBgm();
      el.play().catch((err: DOMException) => {
        // AbortError means a newer line took over, which already settled this one.
        if (err.name !== 'AbortError') finish(() => reject(err));
      });
    });
  }

  private speakWithBrowser(text: string, lang: Language): void {
    if (!this.settings.voice || !('speechSynthesis' in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  /** Read out text made during play, such as a guess in the sketch exhibition. */
  public async speakDynamicLine(
    text: string,
    lang: Language,
    role: VoiceRolePreset,
    speaks: boolean,
  ): Promise<void> {
    const line = [...text.trim()].slice(0, 80).join('');
    if (!line || !speaks || !this.settings.voice || !this.unlocked) return;
    let url: string | null = null;
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: line, lang, role }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      url = URL.createObjectURL(await res.blob());
      await this.speakUrl(url);
    } catch {
      this.speakWithBrowser(line, lang);
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }

  public haptic(ms = 12): void {
    if (!this.settings.sfx || this.quiet || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // Ignore on unsupported browsers
    }
  }

  public playSfx(name: SfxName): void {
    if (!this.settings.sfx || this.quiet) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    const tone = (
      freq: number,
      endFreq: number,
      dur: number,
      type: OscillatorType = 'sine',
      gainVal = 0.14,
      delay = 0,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(gainVal, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    const noiseBurst = (dur: number, filterFreq: number, gainVal = 0.1, delay = 0) => {
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + delay);
    };

    switch (name) {
      case 'buttonTap':
        tone(520, 320, 0.06, 'triangle', 0.08);
        break;
      case 'cardFlip':
        noiseBurst(0.07, 1800, 0.09);
        tone(340, 680, 0.09, 'sine', 0.07, 0.02);
        break;
      case 'cardSlide':
        noiseBurst(0.11, 2400, 0.08);
        break;
      case 'chipClink':
        tone(2200, 2600, 0.06, 'sine', 0.08);
        tone(3100, 2900, 0.07, 'triangle', 0.06, 0.03);
        break;
      case 'diceRoll':
        noiseBurst(0.05, 1100, 0.1, 0);
        noiseBurst(0.05, 1400, 0.09, 0.08);
        noiseBurst(0.06, 950, 0.11, 0.16);
        break;
      case 'gavelBang':
        tone(160, 55, 0.24, 'triangle', 0.22);
        noiseBurst(0.08, 650, 0.14);
        this.haptic(18);
        break;
      case 'tick':
        tone(880, 800, 0.04, 'sine', 0.05);
        break;
      case 'urgentTick':
        tone(1180, 960, 0.06, 'square', 0.06);
        break;
      case 'revealDrum':
        tone(110, 80, 0.18, 'triangle', 0.16, 0);
        tone(146, 110, 0.18, 'triangle', 0.16, 0.14);
        tone(220, 440, 0.35, 'sine', 0.14, 0.28);
        this.haptic(16);
        break;
      case 'victoryFanfare':
        tone(523.25, 523.25, 0.16, 'triangle', 0.14, 0);
        tone(659.25, 659.25, 0.16, 'triangle', 0.14, 0.12);
        tone(783.99, 783.99, 0.18, 'triangle', 0.14, 0.24);
        tone(1046.5, 1046.5, 0.45, 'triangle', 0.18, 0.36);
        this.haptic(25);
        break;
      case 'emojiPop':
        tone(540, 980, 0.1, 'sine', 0.07);
        break;
      case 'swordClash':
        noiseBurst(0.09, 3200, 0.12, 0);
        tone(1480, 920, 0.18, 'triangle', 0.12, 0.01);
        tone(2150, 1400, 0.14, 'sine', 0.09, 0.03);
        this.haptic(15);
        break;
      case 'wolfHowl':
        tone(260, 420, 0.32, 'sine', 0.12, 0);
        tone(420, 290, 0.48, 'sine', 0.11, 0.3);
        break;
      case 'cashRegister':
        tone(1320, 1320, 0.07, 'triangle', 0.12, 0);
        tone(2093, 2093, 0.26, 'sine', 0.14, 0.07);
        this.haptic(14);
        break;
      case 'shutterClick':
        noiseBurst(0.035, 3600, 0.13, 0);
        tone(900, 450, 0.04, 'square', 0.06, 0.02);
        this.haptic(10);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
