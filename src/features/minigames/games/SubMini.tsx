import { ArithGame } from './Arith';
import { makeSub } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('sub')!;
export default function SubMini() {
  return <ArithGame gameId="sub" def={def} make={makeSub} voicePrompt={SPEECH.minigames.sub} />;
}
