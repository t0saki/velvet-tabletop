import type { VoiceClipDefinition } from './clip.js';

export const SKETCH_VOICE: VoiceClipDefinition[] = [
  {
    key: 'start_drawing',
    zhText: '灵感来袭！请在倒计时结束前，用你的灵魂画技画出屏幕上的题目！',
    enText: 'Grab your brush! Sketch the prompt before the timer runs out!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'start_guessing',
    zhText: '画作传递完毕！快来看看上家的灵魂画作，猜出它到底画了什么！',
    enText: 'Sketch passed! Inspect the artwork and guess what on earth it represents!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'exhibition_reveal',
    zhText: '最爆笑的时刻到了！欢迎来到灵魂画展最终复盘大赏！',
    enText: 'The moment we all waited for! Welcome to the Grand Sketch Exhibition Finale!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'sketch_start',
    zhText: '每人先写一句话，越有画面越好。没想法就选一张题卡。',
    enText: 'Everyone, write one sentence that is fun to draw. No idea? Pick a card.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'sketch_vote',
    zhText: '画册都看完了。拿起手机，选出最好笑的画册，和你最喜欢的一幅画。',
    enText: 'That was the last album. On your phone, choose the funniest album and your favourite drawing.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
