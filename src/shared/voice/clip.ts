export type VoiceRolePreset =
  | 'zh_judge_suspense'
  | 'zh_judge_solemn'
  | 'zh_dealer_female'
  | 'zh_host_female'
  | 'en_judge_werewolf'
  | 'en_judge_avalon'
  | 'en_dealer_male'
  | 'en_host_female';

export interface VoiceClipDefinition {
  key: string;
  zhText: string;
  enText: string;
  zhRole: VoiceRolePreset;
  enRole: VoiceRolePreset;
}
