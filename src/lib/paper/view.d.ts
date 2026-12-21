import type { ISession } from '../api/types';
import type { View } from './board';
import type { Card } from './merge';
export function mountPaper(
  host: HTMLElement,
  session: ISession,
  commit: (cards: Card[]) => void,
  refresh: () => void,
  logout: () => Promise<unknown>,
  settingsOpen: boolean
): View;
