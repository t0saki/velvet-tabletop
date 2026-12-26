import type { VoiceClipDefinition } from './clip.js';

export const DREAMS_VOICE: VoiceClipDefinition[] = [
  {
    key: 'dreams_start',
    zhText: '欢迎来到梦境画廊。出题的人挑一张画，给它一句谜面。别太直白，也别太玄。',
    enText: 'Welcome to the Gallery of Dreams. Storyteller, choose a picture and give it a clue. Not too plain, not too strange.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'dreams_show',
    zhText: '画都到齐了，请看墙上。',
    enText: 'The pictures are in. Look at the wall.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'dreams_reveal',
    zhText: '投票结束。到底是哪一张？',
    enText: 'The votes are in. Which one was it?',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'dreams_end',
    zhText: '画廊今晚打烊了。来看看今晚最妙的几句谜面。',
    enText: 'The gallery closes for tonight. Here are the finest clues of the evening.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
