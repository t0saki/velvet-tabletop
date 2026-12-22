import type { ClientEvent, Reply } from '../../shared/protocol.js';
import type { RoomPublicState } from '../../shared/types.js';

/**
 * What every game view receives. A view is remounted for every match, so local state never
 * carries over. `priv` is null on the TV and for guests who are only watching.
 */
export interface GameViewProps<TPublic, TPrivate> {
  room: RoomPublicState;
  pub: TPublic;
  priv: TPrivate | null;
  isTvMode: boolean;
  /** This device may use host controls. */
  isHost: boolean;
  /** This device plays the announcer's voice. */
  canSpeakStage: boolean;
  /** Send a move. Refusals are already shown to the player as a toast. */
  onAction: (action: Record<string, unknown>) => Promise<Reply<object>>;
  onEmit: (event: ClientEvent, payload?: object) => Promise<Reply<object>>;
}
