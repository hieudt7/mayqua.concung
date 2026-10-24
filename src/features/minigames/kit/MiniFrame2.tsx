import type { ReactNode } from 'react';
import { KitStage } from './KitStage';
import type { MiniGame } from '../components/MiniFrame';
import type { MiniDef } from '../registry';

/** Thin wrapper kept so game files read the same as before: the design stage replaces the old CSS chrome. */
export function MiniFrame2({ gameId, def, game, voicePrompt, children }: { gameId: string; def: MiniDef; game: MiniGame<unknown>; voicePrompt: string; children: ReactNode }) {
  return <KitStage gameId={gameId} def={def} game={game} voicePrompt={voicePrompt}>{children}</KitStage>;
}
