import React from 'react';
import type { VaultPrivateState, VaultPublicState } from '../../shared/types/vault.js';
import { VaultMotion, usePictures } from './vault/look.js';
import { PhoneTable } from './vault/PhoneTable.js';
import { TvTable } from './vault/TvTable.js';
import { useVaultTable } from './vault/useVaultTable.js';
import type { GameViewProps } from './viewProps.js';

export type VaultProps = GameViewProps<VaultPublicState, VaultPrivateState> & {
  /** The choices of this turn are open; until then nothing may hint at them. */
  turned: boolean;
};

export const VaultView: React.FC<GameViewProps<VaultPublicState, VaultPrivateState>> = (props) => {
  const table = useVaultTable(props.pub, props.canSpeakStage);
  const Table = props.isTvMode ? TvTable : PhoneTable;
  usePictures();
  return (
    <>
      <VaultMotion />
      <Table {...props} {...table} />
    </>
  );
};
