import { useSyncExternalStore } from 'react';
import { connectivity } from '../../platform/network';

export const useOnline = () =>
  useSyncExternalStore(connectivity.subscribe, connectivity.isOnline);
