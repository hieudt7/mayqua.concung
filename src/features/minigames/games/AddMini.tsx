import { ArithGame } from './Arith';
import { makeAdd } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('add')!;
export default function AddMini() {
  return <ArithGame gameId="add" def={def} make={makeAdd} voicePrompt={SPEECH.minigames.add} />;
}
